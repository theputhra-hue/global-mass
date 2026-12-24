import { Archive, ArrowRight, Bookmark, FileSearch, FlaskConical, GitCompare, Network, Shield } from 'lucide-react';
import { ramPriceReports, ramPriceTopicHref } from '../data/ramPriceInvestigation';

const publicFeatures = [
  { title: 'Article archive', description: 'Search the public sample by headline or publisher and open the original reporting.', action: 'Browse articles', href: '#/preview', icon: Archive },
  { title: 'Story map', description: 'Explore articles and see where related wording and topics connect.', action: 'Open the Story map', href: '#/preview/map', icon: Network },
  { title: 'Project Lab', description: 'Inspect worked examples of how GMEE handles wording and quantity changes.', action: 'Visit Project Lab', href: '#/project', icon: FlaskConical },
];

const workspaceFeatures = [
  { title: 'Read the full collection', description: 'Browse the complete archive, then follow topics, related coverage, and timelines where available.', action: 'Open the full collection', href: '#/dashboard/browse', access: 'Approved account', icon: Archive, availableToViewer: true },
  { title: 'Extracted statements', description: 'Find statements the system extracted from articles and inspect saved assessments and evidence where available.', action: 'Open extracted statements', href: '#/dashboard/claims', access: 'Approved account', icon: FileSearch, availableToViewer: true },
  { title: 'Compare wording', description: 'Compare two texts to inspect changes in numbers, entities, and wording.', action: 'Open wording comparison', href: '#/dashboard/compare', access: 'Research access', icon: GitCompare, availableToViewer: false },
  { title: 'Saved investigations', description: 'Keep private notes and comparisons together so you can come back to your work.', action: 'Open saved investigations', href: '#/dashboard/casebook', access: 'Research access', icon: Bookmark, availableToViewer: false },
];

export function LandingShowcase({ signedIn, readOnly }: { signedIn: boolean; readOnly: boolean }) {
  return (
    <>
      <section aria-labelledby="public-features" className="border-y border-hermes-bone/15 bg-hermes-panel-deep">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-8 md:py-14">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <h2 id="public-features" tabIndex={-1} className="scroll-mt-6 font-display text-4xl md:text-5xl">Explore GMEE</h2>
            <p className="text-sm text-hermes-bone/65">No account required</p>
          </div>
          <article className="grid gap-6 border border-hermes-bone/20 border-t-hermes-red-bright/60 bg-hermes-panel p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-widest text-hermes-paper">Featured investigation</p>
              <h3 className="max-w-md font-display text-3xl leading-tight sm:text-4xl">How did the RAM price forecast change?</h3>
              <p className="max-w-md text-sm leading-relaxed text-hermes-bone/75">Follow a real forecast revision from the reported numbers to the original passages.</p>
              <a href={ramPriceTopicHref} className="btn-brutal">Try the RAM prices investigation <ArrowRight size={16} className="shrink-0" aria-hidden="true" /></a>
            </div>
            <div className="border border-hermes-bone/20 bg-hermes-ink">
              <p className="border-b border-hermes-bone/15 px-3 py-3 text-xs text-hermes-bone/75 sm:px-5">TrendForce forecast · Q1 2026 DRAM contract-price increase</p>
              <dl className="grid grid-cols-2">
                {ramPriceReports.map(report => (
                  <div key={report.dateTime} className="min-w-0 space-y-1 px-3 py-4 last:border-l last:border-hermes-bone/15 sm:px-5">
                    <dt className="text-[11px] text-hermes-bone/70"><time dateTime={report.dateTime}>{report.date}</time></dt>
                    <dd className="font-display text-3xl tabular-nums sm:text-5xl">{report.range}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </article>
          <div className="grid gap-4 md:grid-cols-3">
            {publicFeatures.map(({ title, description, action, href, icon: Icon }) => (
              <article key={title} className="flex min-w-0 flex-col items-start gap-3 border border-hermes-bone/20 bg-hermes-ink p-5 transition-colors focus-within:border-hermes-red-bright/70 hover:border-hermes-red-bright/70 sm:p-6">
                <Icon size={22} className="text-hermes-paper" aria-hidden="true" />
                <h3 className="font-display text-3xl">{title}</h3>
                <p className="flex-1 text-sm leading-relaxed text-hermes-bone/75">{description}</p>
                <a href={href} className="inline-flex items-center gap-2 py-2 text-sm underline underline-offset-4">{action}<ArrowRight size={14} className="shrink-0" aria-hidden="true" /></a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="workspace-features" className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-8 md:py-14">
        <div className="space-y-2">
          <h2 id="workspace-features" className="font-display text-4xl md:text-5xl">Inside the workspace</h2>
          <p className="text-sm text-hermes-bone/70">Sign in with an approved account. Available tools depend on your role.</p>
        </div>
        <div className="grid gap-x-8 md:grid-cols-2">
          {workspaceFeatures.map(({ title, description, action, href, access, icon: Icon, availableToViewer }) => (
            <article key={title} className="flex gap-4 border-t border-hermes-bone/20 py-5">
              <Icon size={21} className="mt-1 shrink-0 text-hermes-paper" aria-hidden="true" />
              <div className="space-y-2">
                <p className="text-[11px] text-hermes-bone/65">{access}</p>
                <h3 className="font-display text-2xl">{title}</h3>
                <p className="text-sm leading-relaxed text-hermes-bone/75">{description}</p>
                {(!readOnly || availableToViewer) && <a href={signedIn ? href : `#/signin?next=${encodeURIComponent(href)}`} className="inline-flex items-center gap-2 py-1 text-sm underline underline-offset-4">{action}<ArrowRight size={14} className="shrink-0" aria-hidden="true" /></a>}
              </div>
            </article>
          ))}
        </div>
        <article className="flex gap-4 border border-hermes-bone/20 bg-hermes-panel-deep p-5">
          <Shield size={21} className="mt-1 shrink-0 text-hermes-paper" aria-hidden="true" />
          <div className="space-y-2">
            <p className="text-[11px] text-hermes-bone/65">Developer access</p>
            <h3 className="font-display text-2xl">Review, publish, and manage access</h3>
            <p className="text-sm leading-relaxed text-hermes-bone/75">Approved developers can review analysis releases before publishing and manage visitor accounts.</p>
          </div>
        </article>
      </section>
    </>
  );
}
