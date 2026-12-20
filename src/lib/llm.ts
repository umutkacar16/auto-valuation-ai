/**
 * Sağlayıcıdan bağımsız LLM istemcisi (OpenAI uyumlu /chat/completions).
 *
 * Aynı kod Gemini, Groq, OpenRouter veya OpenAI ile çalışır; yalnızca ortam
 * değişkenleri değişir:
 *   LLM_BASE_URL  (varsayılan: Gemini'nin OpenAI uyumlu ucu)
 *   LLM_API_KEY   (yoksa GEMINI_API_KEY)
 *   LLM_MODEL     (yoksa GEMINI_MODEL, o da yoksa gemini-3.5-flash-lite)
 */

export const DEFAULT_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai";
export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface LlmRequest {
  systemPrompt: string;
  userContent: string;
  jsonSchema: unknown;
}

export interface LlmUsage {
  prompt_tokens: number;
  completion_tokens: number;
}

export interface LlmResult {
  text: string;
  usage: LlmUsage | null;
  attempts: number;
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryAfterMs?: number
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export function llmConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): LlmConfig | null {
  const apiKey = env.LLM_API_KEY || env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return {
    baseUrl: (env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ""),
    apiKey,
    model: env.LLM_MODEL || env.GEMINI_MODEL || DEFAULT_MODEL,
  };
}

/** Yeniden denemeye değer geçici hatalar: 429, 5xx, zaman aşımı. */
export function isTransient(err: unknown): boolean {
  if (err instanceof LlmError && err.status !== undefined) {
    return err.status === 429 || err.status >= 500;
  }
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /503|UNAVAILABLE|high demand|TimeoutError|aborted/i.test(text);
}

/** Retry-After başlığını (saniye) milisaniyeye çevirir; en çok 30 sn. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const sec = Number(value);
  if (!Number.isFinite(sec) || sec < 0) return undefined;
  return Math.min(sec * 1000, 30000);
}

/** Geriye dönük uyumluluk için eski ad. */
export const isTransient503 = isTransient;

function stripCodeFence(s: string): string {
  return s.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
}

/** Şemaya uygun JSON metni ve token kullanımını döndürür; doğrulama çağıran tarafta (zod). */
export async function generateJson(
  config: LlmConfig,
  req: LlmRequest,
  opts: { maxRetries?: number; fetchImpl?: typeof fetch; delaysMs?: number[] } = {}
): Promise<LlmResult> {
  const maxRetries = opts.maxRetries ?? 3;
  const doFetch = opts.fetchImpl ?? fetch;
  const delaysMs = opts.delaysMs ?? [1500, 3000, 5000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await doFetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0,
          messages: [
            { role: "system", content: req.systemPrompt },
            { role: "user", content: req.userContent },
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: "fiyat_gozlemleri", schema: req.jsonSchema },
          },
        }),
        signal: AbortSignal.timeout(60000),
      });

      if (!res.ok) {
        // Gövde loglanmaz; anahtar veya istem sızmasın.
        throw new LlmError(
          `LLM HTTP ${res.status}`,
          res.status,
          parseRetryAfter(res.headers.get("retry-after"))
        );
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        throw new LlmError("LLM yanıtında metin yok");
      }
      const u = data?.usage;
      const usage =
        u && typeof u.prompt_tokens === "number" && typeof u.completion_tokens === "number"
          ? { prompt_tokens: u.prompt_tokens, completion_tokens: u.completion_tokens }
          : null;
      return { text: stripCodeFence(content), usage, attempts: attempt + 1 };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransient(err)) {
        const base = delaysMs[attempt] ?? 3000;
        const wait =
          err instanceof LlmError && err.retryAfterMs !== undefined
            ? Math.max(base, err.retryAfterMs)
            : base;
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      break;
    }
  }
  throw lastError;
}
