import { GoogleGenAI } from "@google/genai";

export interface LlmRequest {
  systemPrompt: string;
  userContent: string;
  jsonSchema: unknown;
}

export function isTransient503(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? "");
  return (
    text.includes("503") ||
    text.includes("UNAVAILABLE") ||
    text.includes("high demand")
  );
}

/**
 * Şemaya uygun JSON metni döndürür. Şu an Gemini'ye bağlı; sağlayıcı
 * değişikliği (madde 5) yalnızca bu dosyayı etkileyecek.
 */
export async function generateJson(
  apiKey: string,
  model: string,
  req: LlmRequest,
  maxRetries = 3
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const delaysMs = [1500, 3000, 5000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: req.userContent,
        config: {
          systemInstruction: req.systemPrompt,
          temperature: 0,
          responseMimeType: "application/json",
          responseJsonSchema: req.jsonSchema,
        },
      });
      return response.text ?? "";
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransient503(err)) {
        await new Promise((r) => setTimeout(r, delaysMs[attempt] ?? 3000));
        continue;
      }
      break;
    }
  }
  throw lastError;
}
