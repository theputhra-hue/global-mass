import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { ramPriceReports, ramPriceTopicHref } from '../data/ramPriceInvestigation';

export function RamPriceInvestigation({ view }: { view: 'topic' | 'changes' }) {
  const isTopic = view === 'topic';
  return (
    <div className="min-h-screen bg-hermes-ink text-hermes-bone font-mono">
      <header className="border-b border-hermes-bone/15 px-4 py-5 md:px-8">
        <a href="#/" className="font-display text-3xl">GMEE</a>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl space-y-7 px-4 py-8 focus:outline-none sm:space-y-9 sm:px-8 sm:py-12">
        <a href={isTopic ? '#/preview' : ramPriceTopicHref} className="inline-flex items-center gap-2 text-sm underline underline-offset-4">
          <ArrowLeft size={16} aria-hidden="true" />{isTopic ? 'Back to public preview' : 'Back to RAM prices'}
        </a>
        {isTopic ? (
          <>
            <div className="space-y-3">
              <p className="text-sm text-hermes-bone/70">Public investigation · No account required</p>
              <h1 className="font-display text-5xl sm:text-6xl">RAM prices</h1>
              <p className="max-w-2xl text-sm leading-relaxed text-hermes-bone/80">Follow two public market reports to see how an analyst’s forecast changed between January and February 2026.</p>
            </div>
            <article className="card-brutal-dark space-y-5 p-5 sm:p-8">
              <h2 className="max-w-2xl font-display text-3xl leading-tight sm:text-4xl">How did the Q1 2026 DRAM price forecast change?</h2>
              <p className="max-w-2xl text-sm leading-relaxed text-hermes-bone/80">Both reports cover conventional DRAM contract prices for the same quarter. Compare the forecast ranges and open each original report to check the wording.</p>
              <a href={`${ramPriceTopicHref}/changes`} className="btn-brutal">See what changed <ArrowRight size={16} aria-hidden="true" /></a>
            </article>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <h1 className="font-display text-5xl sm:text-6xl">What changed</h1>
              <p className="max-w-3xl text-sm leading-relaxed text-hermes-bone/85">
                TrendForce raised its forecast for the Q1 2026 increase in conventional DRAM contract prices from <strong>{ramPriceReports[0].range}</strong> to <strong>{ramPriceReports[1].range}</strong> compared with the previous quarter. Both ends of the forecast range rose by <strong>35 percentage points</strong>.
              </p>
            </div>
            <section aria-labelledby="ram-source-heading" className="space-y-4">
              <h2 id="ram-source-heading" className="font-display text-3xl">Check both sources</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {ramPriceReports.map(report => (
                  <article key={report.dateTime} className="card-brutal-dark flex min-w-0 flex-col items-start gap-3 p-5 sm:p-6">
                    <p className="text-xs text-hermes-bone/75">TrendForce · <time dateTime={report.dateTime}>{report.date}</time></p>
                    <h3 className="font-display text-2xl">{report.label}</h3>
                    <p className="font-display text-5xl tabular-nums text-hermes-bone">{report.range}</p>
                    <blockquote className="flex-1 border-l-2 border-hermes-red-bright/60 pl-3 text-sm leading-relaxed text-hermes-bone/85">“{report.excerpt}”</blockquote>
                    <a href={report.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-2 text-sm underline underline-offset-4">
                      {report.linkLabel}<ExternalLink size={14} className="shrink-0" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </article>
                ))}
              </div>
            </section>
            <section aria-labelledby="ram-limit-heading" className="space-y-2 border-t border-hermes-bone/20 pt-5">
              <h2 id="ram-limit-heading" className="font-display text-2xl">What the reports establish</h2>
              <p className="max-w-3xl text-sm leading-relaxed text-hermes-bone/80">These are two dated releases from the same analyst. They document a forecast revision. Actual contract prices, store prices for individual RAM kits, and independent confirmation would each require separate evidence.</p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
