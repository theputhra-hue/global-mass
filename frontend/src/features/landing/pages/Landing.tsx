import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { useSession } from '../../../shared/session/session';
import { fetchDashboard } from '../../../shared/api/dashboard';
import { AsciiGlobe } from '../../../shared/ui/decorative/AsciiGlobe';
import { QueryError } from '../../../shared/ui/QueryError';
import { LandingShowcase } from '../components/LandingShowcase';

export function Landing() {
  const { user } = useSession();
  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: ({ signal }) => fetchDashboard({ signal }), enabled: Boolean(user), staleTime: 60_000 });
  const snapshot = user ? dashboard.data : undefined;
  const stats = useMemo(() => {
    const format = (value: number | undefined) => value === undefined ? '—' : value.toLocaleString();
    const graph = snapshot?.graph?.available ? snapshot.graph : null;
    return [
      ['claims indexed', format(snapshot?.claims_total)],
      ['graph nodes', format(graph ? Object.values(graph.nodes).reduce((sum, n) => sum + n, 0) : undefined)],
      ['graph relationships', format(graph?.relationships)],
      ['ready services', snapshot?.services ? `${Object.values(snapshot.services).filter(s => s === 'ok').length} / 3` : '—'],
    ];
  }, [snapshot]);
  return <div className="min-h-screen bg-hermes-ink text-hermes-bone font-mono relative isolate">
    <div className="fixed inset-0 -z-10 pointer-events-none grain-overlay" aria-hidden="true" />
    <header className="border-b border-hermes-bone/15">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <a href="#/" className="font-display text-4xl">GMEE</a>
        <nav className="flex items-center gap-4 sm:gap-6" aria-label="Main navigation">
          <a href="#/preview/map" className="hidden py-2 text-sm text-hermes-bone/75 hover:text-hermes-bone sm:inline-block">Story map</a>
          <a href={user ? '#/dashboard' : '#/signin'} className="btn-outline-dark">{user ? 'Open workspace' : 'Sign in'} <ArrowRight size={16} aria-hidden="true" /></a>
        </nav>
      </div>
    </header>
    <main id="main-content">
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-8 md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] md:py-16">
        <div className="space-y-6">
          <p className="text-xs uppercase tracking-widest text-hermes-paper">News &amp; claim research</p>
          <h1 className="font-display text-[clamp(3.4rem,7.5vw,6.8rem)] leading-[0.93]">Find a story.<br /> <span className="text-hermes-paper">Look closer.</span></h1>
          <p className="max-w-lg text-sm leading-relaxed text-hermes-bone/80 sm:text-base">Follow a story across reports, see what changed, and read the original sources for yourself.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href="#/preview" className="btn-brutal">Explore the public preview <ArrowRight size={16} aria-hidden="true" /></a>
            <a href="#public-features" className="inline-flex items-center gap-2 py-2 text-sm underline underline-offset-4">See features <ArrowDown size={14} aria-hidden="true" /></a>
          </div>
        </div>
        <div className="relative hidden min-w-0 place-items-center border border-hermes-bone/15 bg-hermes-panel-deep md:grid">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(165,14,29,.25),transparent_67%)]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-[10%] border border-hermes-bone/10" />
          <figure className="relative grid w-full max-w-[420px] gap-1 px-3 pb-5 pt-2">
            <AsciiGlobe className="relative aspect-square w-full" />
            <figcaption className="text-center text-[10px] uppercase tracking-widest text-hermes-bone/65">Decorative globe · illustration only</figcaption>
          </figure>
        </div>
      </section>
      <LandingShowcase signedIn={Boolean(user)} readOnly={user?.role === 'viewer'} />
      <section aria-labelledby="reading-results" className="border-y border-hermes-bone/15 bg-hermes-panel-deep">
        <div className="mx-auto max-w-7xl space-y-3 px-4 py-8 sm:px-8">
          <h2 id="reading-results" className="font-display text-3xl">How to read the results</h2>
          <p className="max-w-3xl text-sm leading-relaxed text-hermes-bone/75">Extracted statements and model assessments can be incomplete. A similarity link points to related reporting. Use original sources and their context to judge what the evidence supports.</p>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
        <details className="border border-hermes-bone/20 p-5"><summary className="cursor-pointer text-sm">More about the project &amp; technical details</summary><div className="pt-5 space-y-5"><p className="text-sm text-hermes-bone/65">GMEE stands for Global Misinformation Evolution Engine. It supports research into differences between reports. Technical tools, methods and authored analyzer controls are available separately.</p><a href="#/project" className="btn-outline-dark">Try engineering controls <ArrowRight className="w-4 h-4" /></a>
          {!user && <p className="text-xs">Browse the public preview without signing in. Approved accounts can explore the full collection.</p>}
          {user && dashboard.isPending && <p role="status" className="text-xs">Connecting to real dashboard metrics…</p>}
          {user && dashboard.isError && <QueryError title="Dashboard metrics unavailable" error={dashboard.error} onRetry={() => dashboard.refetch()} />}
          {user && <dl className="grid grid-cols-2 md:grid-cols-4 gap-5">{stats.map(([label, value]) => <div key={label}><dt className="text-[10px] uppercase text-hermes-bone/55">{label}</dt><dd className="font-display text-2xl mt-2">{value}</dd></div>)}</dl>}
          {user && <p className="text-xs text-hermes-bone/60">These counts describe stored records and service responses.</p>}
        </div></details>
      </section>
    </main>
    <footer className="border-t border-hermes-bone/15 px-4 md:px-8 py-5 text-[10px] text-hermes-bone/50 uppercase tracking-widest">GMEE · Sources first. Interpret results with context.</footer>
  </div>;
}
