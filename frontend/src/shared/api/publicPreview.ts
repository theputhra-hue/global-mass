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
