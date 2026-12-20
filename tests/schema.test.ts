import { describe, expect, it } from "vitest";
import {
  ModelOutputSchema,
  buildValuation,
  extractPrices,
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
