import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { fetchPublicPreview, type PreviewArticle } from '../../../shared/api/publicPreview';
import { QueryError } from '../../../shared/ui/QueryError';
import { count, displayDate, publicPairs, sourceUrl } from '../coverage';

function Report({ article }: { article: PreviewArticle }) {
  const url = sourceUrl(article.url);
  return <article className="flex min-w-0 flex-col items-start gap-4 p-5 sm:p-7">
    <p className="break-all text-xs text-hermes-paper">{article.domain} · {article.published_at ? displayDate(article.published_at) : 'Date unavailable'}</p>
    <h3 className="flex-1 break-words font-display text-3xl leading-tight">{article.title}</h3>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-2 py-2 text-sm underline underline-offset-4">
      Read original <span className="sr-only">on {article.domain} (opens in a new tab)</span><ArrowUpRight size={16} aria-hidden="true" />
    </a> : <p className="text-sm">Original link unavailable</p>}
  </article>;
}

export function PublicPairs({ release }: { release: string }) {
  const [index, setIndex] = useState(0);
  const preview = useQuery({
    queryKey: ['public-collection-preview'],
    queryFn: ({ signal }) => fetchPublicPreview(signal),
    retry: false,
    staleTime: 0,
  });
  const data = preview.data;
  const pairs = useMemo(() => data?.release === release ? publicPairs(data) : [], [data, release]);
  const pair = pairs[index];
  return <section aria-labelledby="public-pairs" className="space-y-4">
    <h2 id="public-pairs" className="font-display text-4xl">Check the reporting</h2>
    {preview.isPending ? <p role="status">Loading public examples…</p>
      : preview.isError ? <QueryError title="Examples unavailable" error={preview.error}
        onRetry={() => preview.refetch()} retrying={preview.isFetching} />
      : !data || data.release !== release ? <p role="status">The public collection changed. <button className="underline" onClick={() => window.location.reload()}>Refresh results</button></p>
      : !pair ? <p>No pairs across sites are available in this public sample.</p>
      : <>
        <p className="max-w-3xl text-sm leading-relaxed text-hermes-bone/80">
          Both articles in each example belong to the {count(data.items.length)}-article public preview. These {count(pairs.length)} pairs are ordered by similarity. The overall figures above use the full collection.
        </p>
        <div className="border border-hermes-bone/20 bg-hermes-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hermes-bone/20 px-5 py-3 sm:px-7">
            <p aria-live="polite" aria-atomic="true" className="text-xs uppercase tracking-widest text-hermes-paper">
              Pair {index + 1} of {count(pairs.length)} · Similarity {pair.score.toFixed(3)}
            </p>
            <div className="flex gap-2">
              <button className="btn-outline-dark disabled:opacity-50" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                <ArrowLeft size={15} aria-hidden="true" /> Previous
              </button>
              <button className="btn-outline-dark disabled:opacity-50" disabled={index === pairs.length - 1} onClick={() => setIndex(index + 1)}>
                Next <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="grid divide-y divide-hermes-bone/20 md:grid-cols-2 md:divide-x md:divide-y-0">
            <Report article={pair.left} />
            <Report article={pair.right} />
          </div>
        </div>
      </>}
  </section>;
}
