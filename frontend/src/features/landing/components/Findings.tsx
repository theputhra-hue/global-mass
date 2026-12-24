import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { fetchPublicResults, type PublicationFindings } from '../../../shared/api/publicPreview';
import { QueryError } from '../../../shared/ui/QueryError';
import { count, displayDate, percent } from '../coverage';
import { PublicPairs } from './PublicPairs';

function Breakdown({ data }: { data: PublicationFindings }) {
  const groups = [
    { name: 'Match on another site', value: data.cross_site, color: 'bg-hermes-red-bright' },
    { name: 'Match on the same site only', value: data.same_site_only, color: 'bg-hermes-paper' },
    { name: 'No match found', value: data.unmatched, color: 'bg-hermes-bone/35' },
  ];
  return <div className="min-w-0 space-y-4">
    <p className="text-xs uppercase tracking-widest text-hermes-paper">All {count(data.analyzed)} analyzed articles</p>
    <div aria-hidden="true" className="flex h-5 overflow-hidden">
      {groups.map(group => <div key={group.name} className={group.color}
        style={{ width: (100 * group.value / data.analyzed) + '%' }} />)}
    </div>
    <dl className="divide-y divide-hermes-bone/15 text-sm">
      {groups.map(group => <div className="flex items-center justify-between gap-3 py-3" key={group.name}>
        <dt className="flex items-center gap-3"><span aria-hidden="true" className={'size-2.5 shrink-0 ' + group.color} />{group.name}</dt>
        <dd className="flex shrink-0 gap-2 tabular-nums sm:gap-5">
          <strong>{count(group.value)}</strong>
          <span className="w-14 text-right text-hermes-bone/75">{percent(group.value, data.analyzed)}</span>
        </dd>
      </div>)}
    </dl>
  </div>;
}

function Method({ data, release }: { data: PublicationFindings; release: string }) {
  return <section className="border-t border-hermes-bone/20 pt-7" aria-labelledby="counting-method">
    <h2 id="counting-method" className="font-display text-4xl">How we counted</h2>
    <div className="mt-5 grid gap-6 text-sm leading-relaxed text-hermes-bone/80 md:grid-cols-2">
      <div className="space-y-3">
        <p>Of {count(data.total)} articles in the release, GMEE compared {count(data.stored_text)} using headlines and stored text and {count(data.title_only)} using headlines alone. We excluded {count(data.total - data.analyzed)} without usable input.</p>
        {data.peak_month && <p>{displayDate(data.peak_month, true)} accounted for {count(data.peak_articles)} analyzed articles ({percent(data.peak_articles, data.analyzed)}). These results describe the sources and dates in this collection.</p>}
      </div>
      <div className="space-y-3">
        <p>We kept a pair when each article was among the other’s {data.neighbor_k} closest matches and their cosine similarity was at least {data.min_similarity}. A site is the domain recorded for the article. Multiple domains can share an owner or a wire service.</p>
        <p>Each article counts once. If it matched both its own site and another site, we counted it under “Match on another site.” A missing match means no pair met these rules in this collection.</p>
      </div>
    </div>
    <p className="mt-5 break-all text-xs text-hermes-bone/60">Analysis completed {displayDate(data.completed_at)} · Release {release}</p>
  </section>;
}

export function Findings({ detailed = false }: { detailed?: boolean }) {
  const query = useQuery({
    queryKey: ['public-results'],
    queryFn: ({ signal }) => fetchPublicResults(signal),
    staleTime: 0,
    retry: false,
  });
  const result = query.data;
  const data = result?.summary;
  const Heading = detailed ? 'h1' : 'h2';
  return <section aria-labelledby="findings-title" className={detailed ? '' : 'border-t border-hermes-bone/15'}>
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-9 sm:px-8 md:space-y-10 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading id="findings-title" className="font-display text-4xl sm:text-5xl">What we found</Heading>
        {!query.isError && result?.release && <p className="text-xs uppercase tracking-widest text-hermes-paper">
          Full collection{data && ' · ' + count(data.total) + ' articles'}
        </p>}
      </div>
      {query.isPending ? <p role="status">Loading the published findings…</p>
        : query.isError ? <QueryError title="Results unavailable" error={query.error}
          onRetry={() => query.refetch()} retrying={query.isFetching} />
        : !result?.release || !data?.analyzed ? <p>There is no published article comparison yet.</p>
        : <>
          <div className="grid gap-7 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16">
            <div className="space-y-4">
              <p className="max-w-xl font-display text-3xl leading-tight sm:text-4xl">
                <strong className="mb-3 block text-[clamp(4.5rem,8vw,7rem)] font-normal leading-none text-hermes-paper">{percent(data.cross_site, data.analyzed)}</strong>
                of the articles we analyzed had a similar report on another news site.
              </p>
              <p className="max-w-xl text-sm leading-relaxed text-hermes-bone/80">
                GMEE found these matches for <strong className="text-hermes-bone">{count(data.cross_site)} of {count(data.analyzed)} articles</strong> across {count(data.domains)} news domains.
                {' '}For {count(data.title_only)} articles, only the headline was available for comparison.
                {' '}Similarity alone cannot establish copying, agreement or accuracy.
              </p>
              {!detailed && <a href="#/results" className="inline-flex items-center gap-2 py-2 text-sm underline underline-offset-4">
                See results and check the sources <ArrowRight size={16} aria-hidden="true" />
              </a>}
            </div>
            <Breakdown data={data} />
          </div>
          {detailed && <>
            <section className="grid gap-4 border-y border-hermes-bone/20 bg-hermes-panel-deep p-5 sm:p-7 md:grid-cols-2 md:gap-10" aria-label="Article pairs">
              <div className="space-y-2">
                <h2 className="font-display text-3xl">How many pairs came from different sites?</h2>
                <p className="text-sm leading-relaxed text-hermes-bone/80">Of {count(data.pairs)} similar pairs, <strong className="text-hermes-bone">{count(data.cross_pairs)} linked different domains</strong>. One article can belong to several pairs.</p>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-3xl">How close together were they published?</h2>
                <p className="text-sm leading-relaxed text-hermes-bone/80">
                  {data.timed_pairs > 0 ? <><strong className="text-hermes-bone">{percent(data.within_day, data.timed_pairs)} were within 24 hours</strong> of each other ({count(data.within_day)} of {count(data.timed_pairs)} pairs across sites with both publication times).</>
                    : 'No pairs across sites had both publication times.'}
                </p>
              </div>
            </section>
            <PublicPairs release={result.release} key={result.release} />
            <Method data={data} release={result.release} />
          </>}
        </>}
    </div>
  </section>;
}
