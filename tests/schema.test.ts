import { describe, expect, it } from "vitest";
import {
  ModelOutputSchema,
  buildValuation,
  extractPrices,
  hasYear,
  type ModelOutput,
} from "../src/lib/schema";
import type { SearchResultItem } from "../src/lib/types";

function src(id: string, snippet: string, title = "2022 Hyundai i20"): SearchResultItem {
  return { id, title, link: `https://www.sahibinden.com/${id}`, snippet, date: "", query: "q" };
}

const results = [
  src("S1", "Satılık 2022 i20, 1.050.000 TL, 45.000 km"),
  src("S2", "Fiyat: 1.150.000 TL"),
  src("S3", "₺ 1.250.000 acil satılık"),
  src("S4", "Kiralık, aylık 25.000 TL"),
];

const out = (gozlemler: ModelOutput["gozlemler"]): ModelOutput => ({
  gozlemler,
  faktorler: [],
  sinirlamalar: [],
});

describe("extractPrices", () => {
  it("nokta ayraçlı TL fiyatını okur", () => {
    expect(extractPrices("Fiyat 1.250.000 TL")).toEqual([1_250_000]);
  });
  it("kuruş kısmını yok sayar", () => {
    expect(extractPrices("1.250.000,00 TL")).toEqual([1_250_000]);
  });
  it("₺ simgesini önde ve arkada tanır", () => {
    expect(extractPrices("₺ 985.000 ve 990.000₺")).toEqual([985_000, 990_000]);
  });
  it("ayraçsız fiyatı okur", () => {
    expect(extractPrices("1250000 TL")).toEqual([1_250_000]);
  });
  it("kilometreyi fiyat sanmaz", () => {
    expect(extractPrices("120.000 km, 2022 model")).toEqual([]);
  });
});

describe("ModelOutputSchema", () => {
  it("geçerli çıktıyı kabul eder", () => {
    expect(ModelOutputSchema.safeParse(out([])).success).toBe(true);
  });
  it("fiyatı metin olan çıktıyı reddeder", () => {
    const bad = out([{ kaynak_id: "S1", fiyat_tl: "1.050.000" as unknown as number }]);
    expect(ModelOutputSchema.safeParse(bad).success).toBe(false);
  });
});

describe("buildValuation", () => {
  it("3 doğrulanmış gözlemden aralığı kodla hesaplar", () => {
    const v = buildValuation(
      out([
        { kaynak_id: "S1", fiyat_tl: 1_050_000 },
        { kaynak_id: "S2", fiyat_tl: 1_150_000 },
        { kaynak_id: "S3", fiyat_tl: 1_250_000 },
      ]),
      results
    );
    expect(v).toMatchObject({
      veri_yetersiz: false,
      ornek_sayisi: 3,
      alt: 1_050_000,
      medyan: 1_150_000,
      ust: 1_250_000,
    });
  });

  it("3'ten az gözlemde aralık üretmez", () => {
    const v = buildValuation(
      out([
        { kaynak_id: "S1", fiyat_tl: 1_050_000 },
        { kaynak_id: "S2", fiyat_tl: 1_150_000 },
      ]),
      results
    );
    expect(v.veri_yetersiz).toBe(true);
    expect([v.alt, v.medyan, v.ust]).toEqual([null, null, null]);
  });

  it("var olmayan kaynak_id'yi eler", () => {
    const v = buildValuation(out([{ kaynak_id: "S99", fiyat_tl: 1_000_000 }]), results);
    expect(v.ornek_sayisi).toBe(0);
    expect(v.elenen[0].neden).toMatch(/kaynak_id/);
  });

  it("kaynak metninde geçmeyen (uydurma) fiyatı eler", () => {
    const v = buildValuation(out([{ kaynak_id: "S1", fiyat_tl: 900_000 }]), results);
    expect(v.ornek_sayisi).toBe(0);
    expect(v.elenen[0].neden).toMatch(/metninde/);
  });

  it("makul aralık dışındaki fiyatı eler", () => {
    const v = buildValuation(out([{ kaynak_id: "S4", fiyat_tl: 25_000 }]), results);
    expect(v.ornek_sayisi).toBe(0);
    expect(v.elenen[0].neden).toMatch(/aralığın/);
  });

  it("aynı kaynaktan ikinci gözlemi eler", () => {
    const v = buildValuation(
      out([
        { kaynak_id: "S1", fiyat_tl: 1_050_000 },
        { kaynak_id: "S1", fiyat_tl: 1_050_000 },
      ]),
      results
    );
    expect(v.ornek_sayisi).toBe(1);
    expect(v.elenen).toHaveLength(1);
  });
});

describe("extractPrices (kenar durumlar)", () => {
  it("model adındaki rakamı (i20) fiyat sanmaz", () => {
    expect(extractPrices("2022 Hyundai i20 ₺ 1.250.000 acil")).toEqual([1_250_000]);
  });
  it("çok uzun sayının ortasından fiyat çıkarmaz", () => {
    expect(extractPrices("12345678901 TL")).toEqual([]);
  });
});

describe("yıl doğrulayıcısı", () => {
  const g = (kaynak_id: string, fiyat_tl: number, not?: string) =>
    ({ kaynak_id, fiyat_tl, ...(not ? { not } : {}) });
  const liste: SearchResultItem = {
    id: "S1",
    title: "Fiat Egea 1.3 Multijet Fiyatları & Modelleri",
    link: "https://www.sahibinden.com/liste",
    snippet:
      "SSÇELİK 2024 MODEL SERVİS BAKIMLI · 949.000 TL. İstanbul ; Emsalsiz ilk sahibinden. 1.245.000 TL. Ankara ; 2020 EGEA 1.3 MULTİJET 750.000 TL. Bursa",
    date: "",
    query: "q",
  };

  it("liste sayfasında yalnızca hedef yılın ilanını kabul eder", () => {
    const v = buildValuation(
      out([g("S1", 949_000), g("S1", 1_245_000), g("S1", 750_000)]),
      [liste],
      2020
    );
    expect(v.gozlemler.map((o) => o.fiyat_tl)).toEqual([750_000]);
    expect(v.elenen.filter((e) => /model yılı/.test(e.neden))).toHaveLength(2);
  });

  it("farklı yıla ait tek ilanı eler", () => {
    const tek = src("S1", "Satılık 2024 model, 1.050.000 TL", "2024 Hyundai i20");
    const v = buildValuation(out([g("S1", 1_050_000)]), [tek], 2022);
    expect(v.ornek_sayisi).toBe(0);
  });

  it("hedef yıl başlıkta geçen tek ilanı kabul eder", () => {
    const tek = src("S1", "Satılık, 1.050.000 TL", "2022 Hyundai i20");
    const v = buildValuation(out([g("S1", 1_050_000)]), [tek], 2022);
    expect(v.ornek_sayisi).toBe(1);
  });

  it("fiyat içindeki rakamları yıl sanmaz", () => {
    expect(hasYear("2.020.000 TL", 2020)).toBe(false);
    expect(hasYear("2020 model", 2020)).toBe(true);
  });

  it("aynı fiyat ve açıklamalı ikinci kaynağı tekrar sayar", () => {
    const a = src("S1", "2022 i20 Easy 620.000 TL");
    const b = src("S2", "2022 i20 Easy 620.000 TL");
    const v = buildValuation(
      out([g("S1", 620_000, "2022 i20 Easy"), g("S2", 620_000, "2022 I20  easy")]),
      [a, b],
      2022
    );
    expect(v.ornek_sayisi).toBe(1);
    expect(v.elenen[0].neden).toMatch(/tekrar/);
  });
});

describe("model eşleşmesi ve aykırı değer", () => {
  const mk = (id: string, title: string, snippet: string): SearchResultItem => ({
    id, title, snippet, link: `https://www.sahibinden.com/${id}`, date: "", query: "q",
  });
  const g = (kaynak_id: string, fiyat_tl: number) => ({ kaynak_id, fiyat_tl });

  it("Türkçe karakter farkını (Şahin/Sahin) aynı model sayar", () => {
    const r = [mk("S1", "1998 Tofaş Sahin 1.6", "150.000 TL")];
    const v = buildValuation(out([g("S1", 150_000)]), r, 1998, "Şahin");
    expect(v.ornek_sayisi).toBe(1);
  });
  it("başka model adını eler", () => {
    const r = [mk("S1", "2020 Fiat Linea", "600.000 TL")];
    const v = buildValuation(out([g("S1", 600_000)]), r, 2020, "Egea");
    expect(v.ornek_sayisi).toBe(0);
    expect(v.elenen[0].neden).toMatch(/model adı/);
  });
  it("medyanın 3 katından büyük fiyatı aykırı değer sayar", () => {
    const r = [
      mk("S1", "2020 Egea", "700.000 TL"),
      mk("S2", "2020 Egea", "720.000 TL"),
      mk("S3", "2020 Egea", "760.000 TL"),
      mk("S4", "2020 Egea", "9.500.000 TL"),
    ];
    const v = buildValuation(
      out([g("S1", 700_000), g("S2", 720_000), g("S3", 760_000), g("S4", 9_500_000)]),
      r, 2020, "Egea"
    );
    expect(v.ust).toBe(760_000);
    expect(v.elenen[0].neden).toMatch(/aykırı/);
  });
  it("aykırı filtresi 3'ten az gözlemde devreye girmez", () => {
    const r = [mk("S1", "2020 Egea", "700.000 TL"), mk("S2", "2020 Egea", "9.500.000 TL")];
    const v = buildValuation(out([g("S1", 700_000), g("S2", 9_500_000)]), r, 2020, "Egea");
    expect(v.ornek_sayisi).toBe(2);
  });
});
