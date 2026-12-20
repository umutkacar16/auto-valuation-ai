import { createClient } from "@supabase/supabase-js";
import type { CarRow } from "./types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function getAllCars(): Promise<CarRow[]> {
  const cars: CarRow[] = [];
  const size = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("arabalar")
      .select("marka,model,motor")
      .order("marka", { ascending: true })
      .order("model", { ascending: true })
      .order("motor", { ascending: true })
      .range(offset, offset + size - 1);

    if (error) {
      throw new Error(error.message);
    }

    const rows = data ?? [];
    cars.push(...rows);

    if (rows.length < size) {
      return cars;
    }
    offset += size;
  }
}

/** Sunucu tarafı katalog doğrulaması: marka/model/motor tabloda var mı. */
export async function carExists(
  marka: string,
  model: string,
  motor: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("arabalar")
    .select("marka")
    .eq("marka", marka)
    .eq("model", model)
    .eq("motor", motor)
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []).length > 0;
}
