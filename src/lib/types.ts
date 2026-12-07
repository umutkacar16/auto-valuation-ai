export interface CarRow {
  marka: string | null;
  model: string | null;
  motor: string | null;
}

export interface SearchResultItem {
  id: string;
  title: string;
  link: string;
  snippet: string;
  date: string;
  query: string;
}

export interface AnalyzeResponse {
  queries: string[];
  results: SearchResultItem[];
  warnings: string[];
  answer: string | null;
  systemPrompt: string;
  error?: string;
}
