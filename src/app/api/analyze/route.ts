import { NextResponse } from "next/server";
import { carExists } from "@/lib/supabase";
import { searchWeb } from "@/lib/search";
import { createSystemPrompt, createUserContent } from "@/lib/prompt";
import { generateJson, isTransient503 } from "@/lib/llm";
import {
  ModelOutputSchema,
  buildValuation,
  modelOutputJsonSchema,
} from "@/lib/schema";
import { renderReport } from "@/lib/report";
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

    const geminiApiKey = process.env.GEMINI_API_KEY;
    const serpApiKey = process.env.SERPAPI_KEY;
    const geminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    if (!geminiApiKey || !serpApiKey) {
      console.error("Eksik ortam değişkeni: GEMINI_API_KEY / SERPAPI_KEY");
      return respond(500, { error: "Sunucu yapılandırması eksik." });
    }

    // Katalogda olmayan değer sorguya ve talimata hiç girmez.
    if (!(await carExists(q.marka, q.model, q.motor))) {
      return respond(400, { error: "Seçilen araç kataloğda bulunamadı." });
    }

    const { queries, results, warnings } = await searchWeb(q, serpApiKey);
    if (results.length === 0) {
      return respond(200, { queries, results, warnings });
    }

    const raw = await generateJson(geminiApiKey, geminiModel, {
      systemPrompt: createSystemPrompt(q),
      userContent: createUserContent(results),
      jsonSchema: modelOutputJsonSchema,
    });

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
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

    const valuation = buildValuation(output.data, results, q.yil);
    return respond(200, {
      queries,
      results,
      warnings,
      valuation,
      answer: renderReport(q, valuation),
    });
  } catch (err) {
    console.error("API /api/analyze hatası:", err);
    return respond(500, {
      error: isTransient503(err)
        ? "Yapay zeka servisi şu an yoğun. Birkaç saniye sonra tekrar dene."
        : "Analiz sırasında beklenmeyen bir hata oluştu.",
    });
  }
}
