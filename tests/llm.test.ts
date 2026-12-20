import { describe, expect, it } from "vitest";
import {
  parseRetryAfter,
  DEFAULT_BASE_URL,
  generateJson,
  isTransient,
  llmConfigFromEnv,
  LlmError,
} from "../src/lib/llm";

const cfg = { baseUrl: "https://llm.example/v1", apiKey: "k", model: "m" };
const req = { systemPrompt: "s", userContent: "u", jsonSchema: { type: "object" } };
const ok = (content: string, usage?: object) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], usage }), { status: 200 });

describe("llmConfigFromEnv", () => {
  it("anahtar yoksa null döner", () => {
    expect(llmConfigFromEnv({})).toBeNull();
  });
  it("yalnız Gemini değişkenleriyle Gemini'nin OpenAI uyumlu ucuna düşer", () => {
    expect(llmConfigFromEnv({ GEMINI_API_KEY: "g", GEMINI_MODEL: "gm" })).toEqual({
      baseUrl: DEFAULT_BASE_URL, apiKey: "g", model: "gm",
    });
  });
  it("LLM_* değişkenleri önceliklidir (ör. Groq)", () => {
    const c = llmConfigFromEnv({
      LLM_BASE_URL: "https://api.groq.com/openai/v1/", LLM_API_KEY: "x", LLM_MODEL: "llama",
      GEMINI_API_KEY: "g",
    });
    expect(c).toEqual({ baseUrl: "https://api.groq.com/openai/v1", apiKey: "x", model: "llama" });
  });
});

describe("generateJson", () => {
  it("OpenAI uyumlu istek gövdesi gönderir", async () => {
    let url = "";
    let body: any;
    let auth = "";
    const fetchImpl = (async (u: string, init: RequestInit) => {
      url = u;
      body = JSON.parse(String(init.body));
      auth = (init.headers as Record<string, string>).Authorization;
      return ok('{"gozlemler":[]}', { prompt_tokens: 3200, completion_tokens: 450 });
    }) as unknown as typeof fetch;
    const out = await generateJson(cfg, req, { fetchImpl });
    expect(out.text).toBe('{"gozlemler":[]}');
    expect(out.usage).toEqual({ prompt_tokens: 3200, completion_tokens: 450 });
    expect(out.attempts).toBe(1);
    expect(url).toBe("https://llm.example/v1/chat/completions");
    expect(auth).toBe("Bearer k");
    expect(body.model).toBe("m");
    expect(body.temperature).toBe(0);
    expect(body.messages.map((m: any) => m.role)).toEqual(["system", "user"]);
    expect(body.response_format.type).toBe("json_schema");
  });

  it("```json kod bloğunu temizler", async () => {
    const fetchImpl = (async () => ok('```json\n{"a":1}\n```')) as unknown as typeof fetch;
    const r = await generateJson(cfg, req, { fetchImpl });
    expect(r.text).toBe('{"a":1}');
    expect(r.usage).toBeNull();
  });

  it("503 ve 429'da yeniden dener", async () => {
    const statuses = [503, 429, 200];
    let calls = 0;
    const fetchImpl = (async () => {
      const s = statuses[calls++];
      return s === 200 ? ok("{}") : new Response("busy", { status: s });
    }) as unknown as typeof fetch;
    const r = await generateJson(cfg, req, { fetchImpl, delaysMs: [0, 0, 0] });
    expect(r.text).toBe("{}");
    expect(r.attempts).toBe(3);
    expect(calls).toBe(3);
  });

  it("401'de yeniden denemez ve hata gövdesini mesaja koymaz", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls++;
      return new Response("invalid key sk-SECRET", { status: 401 });
    }) as unknown as typeof fetch;
    await expect(generateJson(cfg, req, { fetchImpl, delaysMs: [0] })).rejects.toThrow("LLM HTTP 401");
    expect(calls).toBe(1);
  });
});

describe("isTransient", () => {
  it("durum koduna göre karar verir", () => {
    expect(isTransient(new LlmError("x", 503))).toBe(true);
    expect(isTransient(new LlmError("x", 429))).toBe(true);
    expect(isTransient(new LlmError("x", 400))).toBe(false);
  });
});

describe("parseRetryAfter", () => {
  it("saniyeyi milisaniyeye çevirir ve 30 sn ile sınırlar", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("120")).toBe(30000);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("abc")).toBeUndefined();
  });

  it("429 yanıtındaki Retry-After süresini hataya taşır", async () => {
    const fetchImpl = (async () =>
      new Response("slow down", { status: 429, headers: { "retry-after": "0" } })) as unknown as typeof fetch;
    const err = await generateJson(cfg, req, { fetchImpl, maxRetries: 0 }).catch((e) => e);
    expect(err).toBeInstanceOf(LlmError);
    expect(err.status).toBe(429);
    expect(err.retryAfterMs).toBe(0);
  });
});
