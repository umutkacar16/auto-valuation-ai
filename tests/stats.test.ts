import { describe, expect, it } from "vitest";
import { median, priceRange } from "../src/lib/stats";

describe("median", () => {
  it("tek sayıda elemanda ortadakini verir", () => {
    expect(median([3, 1, 2])).toBe(2);
  });
  it("çift sayıda elemanda ortadaki ikisinin ortalamasını verir", () => {
    expect(median([1_000_000, 1_200_000, 1_100_000, 1_300_000])).toBe(1_150_000);
  });
  it("girdi dizisini değiştirmez", () => {
    const input = [3, 1, 2];
    median(input);
    expect(input).toEqual([3, 1, 2]);
  });
  it("boş dizide hata fırlatır", () => {
    expect(() => median([])).toThrow();
  });
});

describe("priceRange", () => {
  it("alt, medyan ve üstü hesaplar", () => {
    expect(priceRange([900_000, 1_100_000, 1_000_000])).toEqual({
      alt: 900_000,
      medyan: 1_000_000,
      ust: 1_100_000,
    });
  });
  it("boş girdide null döner", () => {
    expect(priceRange([])).toBeNull();
  });
});
