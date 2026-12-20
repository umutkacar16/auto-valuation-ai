import { z } from "zod";
import type { CarQuery } from "./types";

export const MIN_YEAR = 1980;

export function parseInput(
  body: unknown
): { ok: true; data: CarQuery } | { ok: false; error: string } {
  const schema = z.object({
    marka: z.string().trim().min(1).max(60),
    model: z.string().trim().min(1).max(80),
    motor: z.string().trim().min(1).max(80),
    yil: z.coerce
      .number()
      .int()
      .min(MIN_YEAR)
      .max(new Date().getFullYear() + 1),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      error: `Marka, model, motor ve geçerli bir model yılı (${MIN_YEAR}-${new Date().getFullYear() + 1}) zorunludur.`,
    };
  }
  return { ok: true, data: parsed.data };
}
