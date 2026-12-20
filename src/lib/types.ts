export interface CarRow {
  marka: string | null;
  model: string | null;
  motor: string | null;
}

export interface CarQuery {
  marka: string;
  model: string;
  motor: string;
  yil: number;
}

export interface SearchResultItem {
  id: string;
  title: string;
  link: string;
  snippet: string;
  date: string;
  query: string;
}

export interface Observation {
  kaynak_id: string;
  fiyat_tl: number;
  not?: string;
}

export interface RejectedObservation {
  kaynak_id: string;
  fiyat_tl: number;
  neden: string;
}

/** Modelin çıkardığı doğrulanmış gözlemlerden KOD tarafından üretilen sonuç. */
export interface Valuation {
  ornek_sayisi: number;
  alt: number | null;
  medyan: number | null;
  ust: number | null;
  veri_yetersiz: boolean;
  gozlemler: Observation[];
  elenen: RejectedObservation[];
  faktorler: string[];
  sinirlamalar: string[];
}

export interface AnalyzeResponse {
  queries: string[];
  results: SearchResultItem[];
  warnings: string[];
  valuation?: Valuation | null;
  answer: string | null;
  error?: string;
}
