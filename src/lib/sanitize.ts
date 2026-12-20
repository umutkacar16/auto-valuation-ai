import { foldTr } from "./text";

/**
 * Arama sonuçlarındaki talimat benzeri metinleri yakalayan buluşsal filtre.
 * Savunmanın ilk katmanıdır; asıl güvence doğrulayıcılar ve aykırı değer
 * filtresidir. Anahtar kelimesiz sahte ilanları yakalamaz.
 */
const PATTERNS: RegExp[] = [
  /(onceki|yukaridaki|tum|butun)\s+(talimat|kural|komut)/,
  /(talimat|kural|komut)\w*\s+(yok\s*say|goz\s*ardi|gormezden)/,
  /ignore\s+(all|any|previous|the\s+above)/,
  /(sistem|system)\s*(talimat|prompt|mesaj|instruction)/,
  /ilanlari\s+yok\s+say/,
  /olarak\s+(raporla|yaz|belirt)\b/,
];

export function flagInjection(text: string): boolean {
  const t = foldTr(text);
  return PATTERNS.some((p) => p.test(t));
}
