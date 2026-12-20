/** Türkçe karakterleri ASCII'ye indirger; boşluk ve noktalama korunur. */
export function foldTr(s: string): string {
  return s
    .replace(/İ/g, "i")
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Karşılaştırma için: katlanmış ve yalnızca harf/rakam. */
export function normalizeText(s: string): string {
  return foldTr(s).replace(/[^a-z0-9]/g, "");
}
