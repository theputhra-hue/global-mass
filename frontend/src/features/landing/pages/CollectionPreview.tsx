import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CityNetworkCanvas } from '../../graph/components/CityNetworkCanvas';
import { topicColor } from '../../graph/lib/articleAtlas';
import type { CityScene } from '../../graph/lib/cityScene';
import { fetchPublicPreview, type PreviewArticle, type PreviewCollection } from '../../../shared/api/publicPreview';
import { QueryError } from '../../../shared/ui/QueryError';
import { ramPriceTopicHref } from '../data/ramPriceInvestigation';

const pageSize = 20;
const preview = '#/preview';
const map = '#/preview/map';

function publisher(article: PreviewArticle) {
  return article.publisher || article.domain;
}

function articleDate(article: PreviewArticle) {
  return article.published_at
    ? new Date(article.published_at).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
    : 'Publication date unavailable';
}

function sourceUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function ArticlePreview({ article, topic, back }: { article: PreviewArticle; topic?: string; back: string }) {
  const source = sourceUrl(article.url);
  return <article className="card-brutal-dark p-5 md:p-8 space-y-5">
    <a className="underline underline-offset-4 text-sm" href={back}>Back to {back === map ? 'Story map' : 'articles'}</a>
    <h2 className="font-display text-3xl md:text-5xl break-words">{article.title}</h2>
    <dl className="grid sm:grid-cols-3 gap-4 text-sm">
      <div><dt className="text-hermes-bone/65">Publisher</dt><dd>{publisher(article)}</dd></div>
      <div><dt className="text-hermes-bone/65">Published</dt><dd>{articleDate(article)}</dd></div>
      <div><dt className="text-hermes-bone/65">Topic</dt><dd>{topic || 'No topic assigned'}</dd></div>
    </dl>
    <div className="flex flex-wrap gap-3 items-center">
      {source ? <a className="btn-brutal" href={source} target="_blank" rel="noopener noreferrer">Read original article</a> : <p>Original source link unavailable.</p>}
      <a className="btn-outline-dark" href="#/signin">Sign in for the full collection</a>
    </div>
  </article>;
}

function ArticleBrowser({ items }: { items: PreviewArticle[] }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter(item => [item.title, publisher(item), item.domain].some(value => value.toLowerCase().includes(term)));
  }, [items, query]);
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  return <section className="space-y-4" aria-label="Browse preview articles">
    <label className="block text-sm">Search preview articles
      <input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }}
        placeholder="Headline or publisher" className="mt-2 w-full rounded-none border border-hermes-bone/25 bg-hermes-panel p-3" />
    </label>
    <p role="status" className="text-sm text-hermes-bone/75">{filtered.length.toLocaleString()} {filtered.length === 1 ? 'article' : 'articles'} found</p>
    <ul className="divide-y divide-hermes-bone/15 border-y border-hermes-bone/15">
      {filtered.slice(current * pageSize, (current + 1) * pageSize).map(article => <li key={article.id} className="py-4 space-y-1">
        <a className="font-display text-2xl hover:underline break-words" href={`${preview}/articles/${article.id}`}>{article.title}</a>
        <p className="text-xs text-hermes-bone/70">{publisher(article)} · {articleDate(article)}</p>
      </li>)}
    </ul>
    {filtered.length > pageSize && <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn-outline-dark" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
      <span className="text-sm">Page {current + 1} of {Math.ceil(filtered.length / pageSize)}</span>
      <button type="button" className="btn-outline-dark" disabled={(current + 1) * pageSize >= filtered.length} onClick={() => setPage(current + 1)}>Next</button>
    </div>}
  </section>;
}

function PreviewMap({ collection }: { collection: PreviewCollection }) {
  const [selected, setSelected] = useState('');
  const scene = useMemo<CityScene>(() => {
    const degree = new Map<string, number>();
    const edges = collection.links.map(({ a, b, score }) => {
      degree.set(a, (degree.get(a) || 0) + 1);
      degree.set(b, (degree.get(b) || 0) + 1);
      return { id: `${a}:${b}`, a, b, kind: 'street' as const, value: score };
    });
    const nodes = collection.items.flatMap(article => article.x === null || article.y === null ? [] : [{
      id: article.id, label: article.title, x: article.x, y: article.y, kind: 'article' as const,
      value: degree.get(article.id) || 0, topic: article.topic_id, color: topicColor(article.topic_id),
    }]);
    return { nodes, edges, degree, isolated: nodes.length - degree.size, unsupported: [] };
  }, [collection]);
  const article = collection.items.find(item => item.id === selected);
  if (!scene.nodes.length) return <p>No map positions are available in this preview. <a className="underline" href={preview}>Browse articles</a></p>;
  return <section className="city-workspace space-y-4" aria-label="Preview Story map">
    <p className="text-sm text-hermes-bone/75 leading-relaxed">
      {scene.nodes.length.toLocaleString()} mapped articles · {scene.edges.length.toLocaleString()} saved similarity links within the preview.
      Select a dot to look up its article. Similarity connects related wording and topics. It cannot establish copying or accuracy.
    </p>
    <div className="city-stage">
      <CityNetworkCanvas scene={scene} scaleScene={scene} selected={selected || null} selectedEdge={null}
        streets="all" uniform={false} onSelect={id => setSelected(id || '')} onRoute={id => {
          const edge = scene.edges.find(item => item.id === id);
          if (edge) setSelected(edge.a);
        }} />
    </div>
    <label className="block text-sm">Select a mapped article
      <select className="mt-2 w-full border border-hermes-bone/25 bg-hermes-panel p-3"
        value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">Choose an article</option>
        {scene.nodes.map(node => <option key={node.id} value={node.id}>{node.label}</option>)}
      </select>
    </label>
    {article && <div className="card-brutal-dark p-4 space-y-2">
      <h2 className="font-display text-2xl">{article.title}</h2>
      <p className="text-xs text-hermes-bone/75">{publisher(article)} · {articleDate(article)}</p>
      <a className="underline underline-offset-4" href={`${preview}/articles/${article.id}?from=map`}>Open article preview</a>
    </div>}
  </section>;
}

export function CollectionPreview({ view, articleId, fromMap }: { view: 'browse' | 'map' | 'article'; articleId?: string; fromMap?: boolean }) {
  const result = useQuery({
    queryKey: ['public-collection-preview'],
    queryFn: ({ signal }) => fetchPublicPreview(signal),
    retry: false,
    staleTime: 0,
  });
  const data = result.data;
  const article = data?.items.find(item => item.id === articleId);
  return <div className="min-h-screen bg-hermes-ink text-hermes-bone font-mono">
    <header className="border-b border-hermes-bone/15 px-4 md:px-8 py-5 flex justify-between items-center gap-4">
      <a href="#/" className="font-display text-3xl">GMEE</a>
      <a href="#/signin" className="btn-outline-dark">Sign in</a>
    </header>
    <main id="main-content" className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-4xl md:text-6xl">Explore the public collection</h1>
        {data && <p className="text-sm text-hermes-bone/75">{data.items.length.toLocaleString()} of {data.total.toLocaleString()} published articles · Up to 10% · No account required</p>}
      </div>
      <nav aria-label="Public collection" className="flex flex-wrap gap-3">
        <a className={view !== 'map' ? 'btn-brutal' : 'btn-outline-dark'} aria-current={view !== 'map' ? 'page' : undefined} href={preview}>Browse articles</a>
        <a className={view === 'map' ? 'btn-brutal' : 'btn-outline-dark'} aria-current={view === 'map' ? 'page' : undefined} href={map}>Story map</a>
        <a className="btn-outline-dark" href={ramPriceTopicHref}>RAM prices investigation</a>
      </nav>
      {result.isPending && <p role="status">Loading the published preview…</p>}
      {result.isError && <QueryError title="Public preview unavailable" error={result.error} onRetry={() => result.refetch()} retrying={result.isFetching} />}
      {!result.isError && data && (view === 'article' ? (
        article ? <ArticlePreview article={article} topic={data.topics.find(topic => topic.id === article.topic_id)?.label} back={fromMap ? map : preview} />
          : <p>This article is outside the current public preview. <a className="underline" href="#/signin">Sign in for the full collection</a>.</p>
      ) : data.items.length === 0 ? <p>The published collection has no preview articles yet.</p>
        : view === 'map' ? <PreviewMap key={data.release} collection={data} /> : <ArticleBrowser key={data.release} items={data.items} />)}
    </main>
  </div>;
}
