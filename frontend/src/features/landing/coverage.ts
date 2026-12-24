import type { PreviewCollection } from '../../shared/api/publicPreview';

export const count = (value: number) => value.toLocaleString('en-US');
export const percent = (part: number, total: number) =>
  total ? (100 * part / total).toFixed(1) + '%' : '—';

export function publicPairs(data: PreviewCollection) {
  const articles = new Map(data.items.map(article => [article.id, article]));
  const domain = (value: string) => value.trim().toLowerCase().replace(/\.$/, '');
  return data.links.flatMap(({ a, b, score }) => {
    const left = articles.get(a), right = articles.get(b);
    if (!left || !right || domain(left.domain) === domain(right.domain)) return [];
    return [{ left, right, score }];
  }).sort((a, b) => b.score - a.score);
}

export function displayDate(value: string, monthOnly = false) {
  const date = new Date(monthOnly ? value + '-01T00:00:00Z' : value);
  return date.toLocaleDateString('en-GB', {
    timeZone: 'UTC', month: monthOnly ? 'long' : 'short', year: 'numeric',
    ...(monthOnly ? {} : { day: 'numeric' }),
  });
}

export function sourceUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
