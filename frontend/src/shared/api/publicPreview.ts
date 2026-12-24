import { apiClient } from './client';

export interface PreviewArticle {
  id: string;
  title: string;
  domain: string;
  publisher: string | null;
  published_at: string | null;
  url: string | null;
  topic_id: string | null;
  x: number | null;
  y: number | null;
}

export interface PreviewCollection {
  release: string | null;
  total: number;
  items: PreviewArticle[];
  topics: Array<{ id: string; label: string }>;
  links: Array<{ a: string; b: string; score: number }>;
}

export const fetchPublicPreview = (signal?: AbortSignal) =>
  apiClient.get<PreviewCollection>('/preview/collection', { anonymous: true, signal, timeoutMs: 60_000 });

export interface PublicationFindings {
  completed_at: string;
  total: number;
  analyzed: number;
  domains: number;
  title_only: number;
  stored_text: number;
  cross_site: number;
  same_site_only: number;
  unmatched: number;
  pairs: number;
  cross_pairs: number;
  timed_pairs: number;
  within_day: number;
  peak_month: string | null;
  peak_articles: number;
  neighbor_k: number;
  min_similarity: number;
}

export interface ResultsResponse {
  release: string | null;
  published_at: string | null;
  summary: PublicationFindings | null;
}

export const fetchPublicResults = (signal?: AbortSignal) =>
  apiClient.get<ResultsResponse>('/preview/results', { anonymous: true, signal, timeoutMs: 60_000 });
