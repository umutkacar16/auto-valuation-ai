import { z } from "zod";
import { priceRange } from "./stats";
import type {
  Observation,
  RejectedObservation,
  SearchResultItem,
  Valuation,
} from "./types";

export const MIN_OBSERVATIONS = 3;
export const PRICE_MIN_TL = 50_000;
export const PRICE_MAX_TL = 50_000_000;

/** Modelden beklenen çıktı. Alt/üst/medyan burada YOK; kod hesaplar. */
export const ModelOutputSchema = z.object({
  gozlemler: z
    .array(
      z.object({
        kaynak_id: z.string(),
        fiyat_tl: z.number().int(),
        not: z.string().max(200).optional(),
      })
    )
    .max(30),
  faktorler: z.array(z.string().max(300)).max(8),
  sinirlamalar: z.array(z.string().max(300)).max(8),
});

export type ModelOutput = z.infer<typeof ModelOutputSchema>;

/** LLM'e verilecek JSON Schema. */
export const modelOutputJsonSchema = z.toJSONSchema(ModelOutputSchema);

const AMOUNT = String.raw`(\d{1,3}(?:\.\d{3})+|\d{5,9})`;
const PRICE_RE = new RegExp(
  `₺\\s*${AMOUNT}(?!\\d|\\.\\d)|(?:^|[^\\d.,])${AMOUNT}(?:,\\d{1,2})?\\s*(?:TL|tl|Tl|₺)`,
  "g"
);

/**
 * Metindeki TL fiyatlarını çıkarır ("1.250.000 TL", "₺ 985.000", "1250000 TL").
 * Kilometre gibi TL ile bitmeyen sayılar ve model adındaki rakamlar alınmaz.
 */
export function extractPrices(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(PRICE_RE)) {
    const token = m[1] ?? m[2];
    if (token) out.push(Number(token.replace(/\./g, "")));
  }
  return out;
}

/**
 * Arama sonucunu "ilan parçalarına" böler. sahibinden/arabam liste sayfalarının
 * özeti birden çok ilanı ";" ile ayırır; tek ilan sayfasında başlık + özet
 * tek parça sayılır.
 */
export function listingSegments(source: SearchResultItem): string[] {
  if (source.snippet.includes(";")) return source.snippet.split(";");
  return [`${source.title} ${source.snippet}`];
}

export function hasYear(text: string, yil: number): boolean {
  return new RegExp(`(^|\\D)${yil}(\\D|$)`).test(text);
}

const normalizeNote = (n: string) => n.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Doğrulayıcılar:
 *  1. kaynak_id gerçekten arama sonuçlarında var mı
 *  2. fiyat makul aralıkta mı
 *  3. fiyat, o kaynağın başlık/özet metninde gerçekten geçiyor mu
 *  4. (yil verilirse) hedef model yılı, fiyatla AYNI ilan parçasında geçmeli
 *  5. her kaynaktan en fazla bir gözlem
 *  6. aynı fiyat + aynı açıklama başka kaynaktan gelirse tekrar ilan sayılır
 */
export function validateObservations(
  raw: ModelOutput["gozlemler"],
  results: SearchResultItem[],
  yil?: number
): { kabul: Observation[]; elenen: RejectedObservation[] } {
  const byId = new Map(results.map((r) => [r.id, r]));
  const kabul: Observation[] = [];
  const elenen: RejectedObservation[] = [];
  const used = new Set<string>();
  const seenListings = new Set<string>();

  for (const g of raw) {
    const reject = (neden: string) =>
      elenen.push({ kaynak_id: g.kaynak_id, fiyat_tl: g.fiyat_tl, neden });

    const source = byId.get(g.kaynak_id);
    if (!source) {
      reject("kaynak_id arama sonuçlarında yok");
    } else if (g.fiyat_tl < PRICE_MIN_TL || g.fiyat_tl > PRICE_MAX_TL) {
      reject("fiyat makul aralığın dışında");
    } else if (
      !extractPrices(`${source.title} ${source.snippet}`).includes(g.fiyat_tl)
    ) {
      reject("fiyat kaynak metninde bulunamadı");
    } else if (
      yil !== undefined &&
      !listingSegments(source).some(
        (seg) => extractPrices(seg).includes(g.fiyat_tl) && hasYear(seg, yil)
      )
    ) {
      reject(`${yil} model yılı fiyatla aynı ilan metninde doğrulanamadı`);
    } else if (used.has(g.kaynak_id)) {
      reject("aynı kaynaktan ikinci gözlem");
    } else if (
      g.not &&
      seenListings.has(`${g.fiyat_tl}|${normalizeNote(g.not)}`)
    ) {
      reject("aynı fiyat ve açıklama: tekrar ilan olabilir");
    } else {
      used.add(g.kaynak_id);
      if (g.not) seenListings.add(`${g.fiyat_tl}|${normalizeNote(g.not)}`);
      kabul.push({
        kaynak_id: g.kaynak_id,
        fiyat_tl: g.fiyat_tl,
        ...(g.not ? { not: g.not } : {}),
      });
    }
  }
  return { kabul, elenen };
}

export function buildValuation(
  output: ModelOutput,
  results: SearchResultItem[],
  yil?: number
): Valuation {
  const { kabul, elenen } = validateObservations(
    output.gozlemler,
    results,
    yil
  );
  const enough = kabul.length >= MIN_OBSERVATIONS;
  const range = enough ? priceRange(kabul.map((o) => o.fiyat_tl)) : null;

  return {
    ornek_sayisi: kabul.length,
    alt: range?.alt ?? null,
    medyan: range?.medyan ?? null,
    ust: range?.ust ?? null,
    veri_yetersiz: !enough,
    gozlemler: kabul,
    elenen,
    faktorler: output.faktorler,
    sinirlamalar: output.sinirlamalar,
  };
}
