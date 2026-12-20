import type { CarQuery, SearchResultItem } from "./types";

const ALLOWED_HOSTS = ["sahibinden.com", "arabam.com"];

function isAllowedHost(hostname: string): boolean {
  return ALLOWED_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
}

export async function searchWeb(
  q: CarQuery,
  serpApiKey: string
): Promise<{
  queries: string[];
  results: SearchResultItem[];
  warnings: string[];
}> {
  const vehicle = `${q.yil} ${q.marka} ${q.model} ${q.motor}`;
  const queries = [
    `${vehicle} ikinci el fiyat site:sahibinden.com`,
    `${vehicle} ikinci el fiyat site:arabam.com`,
  ];

  const results: SearchResultItem[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];

  for (const query of queries) {
    try {
      const url = new URL("https://serpapi.com/search.json");
      url.searchParams.set("engine", "google");
      url.searchParams.set("q", query);
      url.searchParams.set("api_key", serpApiKey);
      url.searchParams.set("google_domain", "google.com");
      url.searchParams.set("gl", "tr");
      url.searchParams.set("hl", "tr");
      // no_cache gönderilmez: SerpAPI aynı sorguyu 1 saat önbellekten verir ve
      // önbellekten gelen aramalar kotadan düşmez (bkz. README maliyet bölümü).

      const response = await fetch(url.toString(), {
        signal: AbortSignal.timeout(40000),
      });

      if (!response.ok) {
        warnings.push(`SerpAPI HTTP ${response.status}: ${query}`);
        continue;
      }

      const data = await response.json();
      if (data.error) {
        warnings.push(`SerpAPI arama hatası: ${query}`);
        continue;
      }

      const organic = Array.isArray(data.organic_results)
        ? data.organic_results.slice(0, 10)
        : [];

      for (const item of organic) {
        const link = typeof item.link === "string" ? item.link : "";
        let parsed: URL | null = null;
        try {
          parsed = new URL(link);
        } catch {
          parsed = null;
        }

        if (
          !parsed ||
          (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
          !isAllowedHost(parsed.hostname) ||
          seen.has(link)
        ) {
          continue;
        }

        seen.add(link);
        results.push({
          id: `S${results.length + 1}`,
          title: String(item.title || "").slice(0, 300),
          link,
          snippet: String(item.snippet || "").slice(0, 600),
          date: String(item.date || "").slice(0, 60),
          query,
        });
      }
    } catch {
      warnings.push(`Arama bağlantısı veya yanıt hatası: ${query}`);
    }
  }

  return { queries, results, warnings };
}
