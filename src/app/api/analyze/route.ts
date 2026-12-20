import { NextResponse } from "next/server";
import { carExists } from "@/lib/supabase";
import { searchWeb } from "@/lib/search";
import { createSystemPrompt, createUserContent } from "@/lib/prompt";
import { generateJson, isTransient, llmConfigFromEnv } from "@/lib/llm";
import { ModelOutputSchema, modelOutputJsonSchema } from "@/lib/schema";
import { finalize, sanitizeResults } from "@/lib/pipeline";
import { parseInput } from "@/lib/validate";
import { rateLimit } from "@/lib/rate-limit";
import type { AnalyzeResponse } from "@/lib/types";

function respond(
  status: number,
  body: Partial<AnalyzeResponse>,
  headers?: Record<string, string>
) {
  const full: AnalyzeResponse = {
    queries: [],
    results: [],
    warnings: [],
    valuation: null,
    answer: null,
    ...body,
  };
  return NextResponse.json(full, { status, headers });
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (
    fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown"
  );
}

export async function POST(req: Request) {
  try {
    const limit = rateLimit(clientIp(req));
    if (!limit.ok) {
      return respond(
        429,
        { error: "Çok fazla istek gönderdin. Biraz bekleyip tekrar dene." },
        { "Retry-After": String(limit.retryAfterSec) }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return respond(400, { error: "İstek gövdesi geçerli JSON değil." });
    }

    const input = parseInput(body);
    if (!input.ok) {
      return respond(400, { error: input.error });
    }
    const q = input.data;

    const llm = llmConfigFromEnv();
    const serpApiKey = process.env.SERPAPI_KEY;

    if (!llm || !serpApiKey) {
      console.error("Eksik ortam değişkeni: LLM_API_KEY/GEMINI_API_KEY veya SERPAPI_KEY");
      return respond(500, { error: "Sunucu yapılandırması eksik." });
    }

    // Katalogda olmayan değer sorguya ve talimata hiç girmez.
    if (!(await carExists(q.marka, q.model, q.motor))) {
      return respond(400, { error: "Seçilen araç kataloğda bulunamadı." });
    }

    const found = await searchWeb(q, serpApiKey);
    const { queries } = found;
    const { kept: results, dropped } = sanitizeResults(found.results);
    const warnings = [...found.warnings];
    if (dropped.length > 0) {
      warnings.push(
        `Talimat benzeri içerik taşıyan ${dropped.length} arama sonucu analizden çıkarıldı.`
      );
    }
    if (results.length === 0) {
      return respond(200, { queries, results, warnings });
    }

    const llmResult = await generateJson(llm, {
      systemPrompt: createSystemPrompt(q),
      userContent: createUserContent(results),
      jsonSchema: modelOutputJsonSchema,
    });

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(llmResult.text);
    } catch {
      parsedJson = null;
    }
    const output = ModelOutputSchema.safeParse(parsedJson);
    if (!output.success) {
      console.error("Model çıktısı şemaya uymadı:", output.error.message);
      return respond(502, {
        queries,
        results,
        warnings,
        error: "Model yanıtı doğrulanamadı. Lütfen tekrar dene.",
      });
    }

    const { valuation, answer } = finalize(q, results, output.data);

    // Çağrı logu: kişisel veri (IP, anahtar, istem metni) içermez.
    console.info(
      JSON.stringify({
        olay: "analiz",
        zaman: new Date().toISOString(),
        arac: `${q.yil} ${q.marka} ${q.model} ${q.motor}`,
        model: llm.model,
        sonuc_sayisi: results.length,
        filtrelenen: dropped.length,
        onerilen_gozlem: output.data.gozlemler.length,
        kabul: valuation.ornek_sayisi,
        elenen: valuation.elenen.map((e) => e.neden),
        veri_yetersiz: valuation.veri_yetersiz,
        llm_deneme: llmResult.attempts,
        token_girdi: llmResult.usage?.prompt_tokens ?? null,
        token_cikti: llmResult.usage?.completion_tokens ?? null,
      })
    );
    return respond(200, { queries, results, warnings, valuation, answer });
  } catch (err) {
    console.error("API /api/analyze hatası:", err);
    return respond(500, {
      error: isTransient(err)
        ? "Yapay zeka servisi şu an yoğun. Birkaç saniye sonra tekrar dene."
        : "Analiz sırasında beklenmeyen bir hata oluştu.",
    });
  }
}
