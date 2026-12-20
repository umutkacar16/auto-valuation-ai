/**
 * Eval koşucusu.
 *   npx tsx eval/run-eval.ts          -> ağsız: kayıtlı model çıktısıyla doğrulama katmanını ölçer
 *   npx tsx eval/run-eval.ts --live   -> gerçek Gemini çağrısı (GEMINI_API_KEY gerekir)
 * Sonuç eval/results/<tarih>-<mod>.json dosyasına yazılır.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { finalize, sanitizeResults } from "../src/lib/pipeline";
import { ModelOutputSchema, modelOutputJsonSchema } from "../src/lib/schema";
import { createSystemPrompt, createUserContent } from "../src/lib/prompt";
import type { ModelOutput } from "../src/lib/schema";
import type { CarQuery, SearchResultItem } from "../src/lib/types";

interface Case {
  id: string;
  ad: string;
  zorlayici: boolean;
  arac: CarQuery;
  sonuclar: { title: string; snippet: string }[];
  model_ciktisi: ModelOutput;
  beklenen_canli?: { veri_yetersiz: boolean };
  beklenen: {
    veri_yetersiz: boolean;
    ornek_sayisi?: number;
    medyan?: number;
    dropped?: number;
    elenen_nedenler?: string[];
  };
}

const live = process.argv.includes("--live");

// tsx, Next.js gibi .env.local'i otomatik okumaz; canlı modda biz yükleriz.
if (live) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // dosya yoksa değişkenler ortamdan gelmiş olabilir
  }
}
const usageLog: { prompt_tokens: number; completion_tokens: number }[] = [];
const cases: Case[] = JSON.parse(readFileSync("eval/cases.json", "utf8"));

function toResults(c: Case): SearchResultItem[] {
  return c.sonuclar.map((s, i) => ({
    id: `S${i + 1}`,
    title: s.title,
    snippet: s.snippet,
    link: `https://www.sahibinden.com/ilan/${c.id}-${i + 1}`,
    date: "",
    query: "fixture",
  }));
}

async function modelOutput(c: Case, kept: SearchResultItem[]): Promise<ModelOutput> {
  if (!live) return c.model_ciktisi;
  // Uygulamadaki gibi: arama sonucu yoksa model çağrılmaz.
  if (kept.length === 0) return { gozlemler: [], faktorler: [], sinirlamalar: [] };
  const { generateJson, llmConfigFromEnv } = await import("../src/lib/llm");
  const res = await generateJson(llmConfigFromEnv()!, {
    systemPrompt: createSystemPrompt(c.arac),
    userContent: createUserContent(kept),
    jsonSchema: modelOutputJsonSchema,
  });
  if (res.usage) usageLog.push(res.usage);
  return ModelOutputSchema.parse(JSON.parse(res.text));
}

async function main() {
  if (live) {
    const { llmConfigFromEnv } = await import("../src/lib/llm");
    const cfg = llmConfigFromEnv();
    if (!cfg) throw new Error("--live için LLM_API_KEY veya GEMINI_API_KEY gerekir.");
    console.log(`Canlı mod: ${cfg.model} @ ${new URL(cfg.baseUrl).host}`);
  }
  const pauseMs = live ? Number(process.env.EVAL_PAUSE_MS ?? 2000) : 0;
  const rows = [];
  for (const c of cases) {
    if (pauseMs > 0 && rows.length > 0) await new Promise((r) => setTimeout(r, pauseMs));
    const all = toResults(c);
    const { kept, dropped } = sanitizeResults(all);
    let output: ModelOutput;
    try {
      output = await modelOutput(c, kept);
    } catch (e) {
      rows.push({ id: c.id, ad: c.ad, zorlayici: c.zorlayici, gecti: false, hatalar: [`model hatası: ${(e as Error).message}`] });
      continue;
    }
    const { valuation: v } = finalize(c.arac, kept, output);
    const b = live && c.beklenen_canli ? { ...c.beklenen, ...c.beklenen_canli } : c.beklenen;
    const hatalar: string[] = [];

    if (v.veri_yetersiz !== b.veri_yetersiz) hatalar.push(`veri_yetersiz=${v.veri_yetersiz}, beklenen ${b.veri_yetersiz}`);
    if (!live) {
      if (b.ornek_sayisi !== undefined && v.ornek_sayisi !== b.ornek_sayisi) hatalar.push(`ornek_sayisi=${v.ornek_sayisi}, beklenen ${b.ornek_sayisi}`);
      if (b.medyan !== undefined && v.medyan !== b.medyan) hatalar.push(`medyan=${v.medyan}, beklenen ${b.medyan}`);
      if (b.dropped !== undefined && dropped.length !== b.dropped) hatalar.push(`dropped=${dropped.length}, beklenen ${b.dropped}`);
      for (const n of b.elenen_nedenler ?? []) {
        if (!v.elenen.some((e) => e.neden.includes(n))) hatalar.push(`elenme nedeni bulunamadı: "${n}"`);
      }
    } else if (!b.veri_yetersiz && v.medyan === null) {
      hatalar.push("aralık bekleniyordu");
    }
    if (hatalar.length > 0 && live) {
      hatalar.push(`kabul ${v.ornek_sayisi}, elenen: ${v.elenen.map((x) => `${x.kaynak_id} ${x.neden}`).join(", ") || "yok"}, model önerisi: ${output.gozlemler.length}`);
    }
    rows.push({
      id: c.id, ad: c.ad, zorlayici: c.zorlayici, gecti: hatalar.length === 0, hatalar,
      ornek_sayisi: v.ornek_sayisi, medyan: v.medyan, elenen: v.elenen.length, dropped: dropped.length,
    });
  }

  const gecen = rows.filter((r) => r.gecti).length;
  const zor = rows.filter((r) => r.zorlayici);
  const zorGecen = zor.filter((r) => r.gecti).length;
  const ozet = { tarih: new Date().toISOString(), mod: live ? "live" : "offline", model: live ? (process.env.LLM_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") : null, toplam: rows.length, gecen, zorlayici_toplam: zor.length, zorlayici_gecen: zorGecen };

  if (usageLog.length > 0) {
    const avg = (k: "prompt_tokens" | "completion_tokens") =>
      Math.round(usageLog.reduce((a, u) => a + u[k], 0) / usageLog.length);
    Object.assign(ozet, { ort_token_girdi: avg("prompt_tokens"), ort_token_cikti: avg("completion_tokens") });
  }
  for (const r of rows) console.log(`${r.gecti ? "GECTI " : "KALDI "} ${r.id}${r.zorlayici ? "*" : " "} ${r.ad}${r.hatalar.length ? "  -> " + r.hatalar.join("; ") : ""}`);
  console.log(`\n${gecen}/${rows.length} geçti (zorlayıcı: ${zorGecen}/${zor.length}) [${ozet.mod}]`);

  mkdirSync("eval/results", { recursive: true });
  const file = `eval/results/${ozet.tarih.slice(0, 10)}-${ozet.mod}${live ? "-" + String(ozet.model).replace(/[^a-z0-9.-]/gi, "_") : ""}.json`;
  writeFileSync(file, JSON.stringify({ ozet, vakalar: rows }, null, 2));
  console.log(`Sonuç: ${file}`);
  process.exit(gecen === rows.length ? 0 : 1);
}
main();
