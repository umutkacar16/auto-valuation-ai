import type { CarQuery, Valuation } from "./types";

const tl = (n: number) => `${new Intl.NumberFormat("tr-TR").format(n)} TL`;

/** Doğrulanmış verilerden Markdown raporu üretir (arayüz bunu olduğu gibi gösterir). */
export function renderReport(q: CarQuery, v: Valuation): string {
  const lines: string[] = [];

  lines.push("## Tahmini piyasa değeri");
  if (v.veri_yetersiz) {
    lines.push(
      `Veri yetersiz: ${q.yil} ${q.marka} ${q.model} ${q.motor} için yalnızca ${v.ornek_sayisi} doğrulanmış fiyat gözlemi bulundu (en az 3 gerekir). Sayısal aralık üretilmedi.`
    );
  } else {
    lines.push(
      `- Alt: **${tl(v.alt!)}**`,
      `- Medyan: **${tl(v.medyan!)}**`,
      `- Üst: **${tl(v.ust!)}**`,
      `- Örneklem: ${v.ornek_sayisi} doğrulanmış gözlem (arama sonucu özeti; ilan sayısı değildir)`
    );
  }

  lines.push("", "## Kullanılabilir fiyat gözlemleri");
  if (v.gozlemler.length === 0) {
    lines.push("Doğrulanabilir fiyat gözlemi bulunamadı.");
  } else {
    for (const o of v.gozlemler) {
      lines.push(`- [${o.kaynak_id}] ${tl(o.fiyat_tl)}${o.not ? ` — ${o.not}` : ""}`);
    }
  }

  lines.push("", "## Fiyatı etkileyen faktörler");
  if (v.faktorler.length === 0) lines.push("Belirtilmedi.");
  for (const f of v.faktorler) lines.push(`- ${f}`);

  lines.push(
    "",
    "## Veri güvenilirliği ve sınırlamalar",
    "- Sonuçlar Google indeksindeki arama özetlerinden gelir; güncelliği garanti değildir.",
    "- İlan fiyatları satış fiyatı değildir; kilometre, hasar ve kondisyon bilinmiyor.",
    "- Alt, üst ve medyan değerleri model tarafından değil, doğrulanmış gözlemlerden kodla hesaplanmıştır.",
    "- Sonuç bilgi amaçlı bir tahmindir; alım-satım kararı kullanıcıya aittir."
  );
  for (const s of v.sinirlamalar) lines.push(`- ${s}`);
  if (v.elenen.length > 0) {
    lines.push(
      `- Model ${v.elenen.length} gözlemi önerdi ancak doğrulamadan geçemediği için elendi.`
    );
  }
  return lines.join("\n");
}
