import { useEffect, useRef } from 'react';
import { Findings } from '../components/Findings';

export function ResultsPage() {
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const original = document.title;
    document.title = 'What we found | GMEE';
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return () => { document.title = original; };
  }, []);
  return <div className="min-h-screen bg-hermes-ink font-mono text-hermes-bone">
    <header className="border-b border-hermes-bone/15">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
        <a className="font-display text-3xl" href="#/">GMEE</a>
        <nav className="flex flex-wrap items-center gap-4 text-sm sm:gap-6" aria-label="Public results">
          <a className="hover:underline" href="#/preview">Browse articles</a>
          <a className="hover:underline" href="#/preview/map">Story map</a>
        </nav>
      </div>
    </header>
    <main id="main-content" ref={main} tabIndex={-1} className="focus:outline-none">
      <Findings detailed />
    </main>
  </div>;
}
