export function median(values: number[]): number {
  if (values.length === 0) {
    throw new Error("Medyan için en az bir değer gerekir.");
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function priceRange(
  values: number[]
): { alt: number; medyan: number; ust: number } | null {
  if (values.length === 0) return null;
  return {
    alt: Math.min(...values),
    medyan: median(values),
    ust: Math.max(...values),
  };
}
