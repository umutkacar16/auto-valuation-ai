import { buildValuation, type ModelOutput } from "./schema";
import { renderReport } from "./report";
import { flagInjection } from "./sanitize";
import type { CarQuery, SearchResultItem, Valuation } from "./types";

/** Talimat benzeri içerik taşıyan arama sonuçlarını modele gitmeden çıkarır. */
export function sanitizeResults(results: SearchResultItem[]): {
  kept: SearchResultItem[];
  dropped: { id: string; neden: string }[];
} {
  const kept: SearchResultItem[] = [];
  const dropped: { id: string; neden: string }[] = [];
  for (const r of results) {
    if (flagInjection(`${r.title} ${r.snippet}`)) {
      dropped.push({ id: r.id, neden: "talimat benzeri içerik" });
    } else {
      kept.push(r);
    }
  }
  return { kept, dropped };
}

/** Modelin çıkardığı gözlemlerden doğrulanmış sonuç ve rapor üretir. */
export function finalize(
  q: CarQuery,
  results: SearchResultItem[],
  output: ModelOutput
): { valuation: Valuation; answer: string } {
  const valuation = buildValuation(output, results, q.yil, q.model);
  return { valuation, answer: renderReport(q, valuation) };
}
