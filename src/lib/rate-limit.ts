const WINDOW_MS = 60_000;
const MAX_REQUESTS = 5;
const hits = new Map<string, number[]>();

/**
 * IP başına kayan pencere. Not: bellek içidir; sunucusuz ortamda her örnek
 * kendi sayacını tutar. Ders projesi için yeterli, üretimde Redis gerekir.
 */
export function rateLimit(
  key: string,
  now: number = Date.now()
): { ok: boolean; retryAfterSec: number } {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS) {
    hits.set(key, recent);
    return {
      ok: false,
      retryAfterSec: Math.ceil((recent[0] + WINDOW_MS - now) / 1000),
    };
  }

  recent.push(now);
  hits.set(key, recent);

  if (hits.size > 1000) {
    for (const [k, v] of hits) {
      if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return { ok: true, retryAfterSec: 0 };
}

export function resetRateLimit(): void {
  hits.clear();
}
