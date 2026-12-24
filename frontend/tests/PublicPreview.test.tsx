import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import App from '../src/app/App';
import { mockApi, renderWithClient } from './helpers';

vi.mock('../src/features/graph/components/CityNetworkCanvas', () => ({
  CityNetworkCanvas: () => <div>Interactive map</div>,
}));

const item = {
  id: 'preview-article', title: 'Memory prices rise', publisher: 'Example News',
  domain: 'example.org', published_at: null, url: 'https://example.org/memory',
  topic_id: 'topic-1', x: 15, y: 20,
};
const payload = {
  total: 19, release: 'public-release', items: [item],
  links: [], topics: [{ id: 'topic-1', label: 'Memory markets' }],
};

it('lets a signed-out visitor follow RAM prices to both primary reports without requesting workspace data', async () => {
  const requests = mockApi(() => new Response(JSON.stringify({ release: null, published_at: null, summary: null })));
  window.history.replaceState(null, '', '/#/');
  renderWithClient(<App />);
  const topic = screen.getByRole('link', { name: 'Try the RAM prices investigation' });
  window.location.hash = topic.getAttribute('href')!;
  expect(await screen.findByRole('heading', { name: 'RAM prices', level: 1 })).toBeTruthy();

  const change = screen.getByRole('link', { name: 'See what changed' });
  window.location.hash = change.getAttribute('href')!;
  expect(await screen.findByRole('heading', { name: 'What changed', level: 1 })).toBeTruthy();
  expect(screen.getByText(/both ends of the forecast range rose/i)).toBeTruthy();
  expect(screen.getAllByRole('blockquote')).toHaveLength(2);
  const january = screen.getByRole('link', { name: /Read the 5 January report/ });
  const february = screen.getByRole('link', { name: /Read the 2 February report/ });
  expect(january.getAttribute('href')).toBe('https://www.trendforce.com/presscenter/news/20260105-12860.html');
  expect(february.getAttribute('href')).toBe('https://www.trendforce.com/presscenter/news/20260202-12911.html');
  expect([january, february].every(link => link.getAttribute('target') === '_blank')).toBe(true);
  expect(screen.getByText(/two dated releases from the same analyst/i)).toBeTruthy();

  window.location.hash = screen.getByRole('link', { name: 'Back to RAM prices' }).getAttribute('href')!;
  expect(await screen.findByRole('heading', { name: 'RAM prices', level: 1 })).toBeTruthy();
  expect(requests).toHaveBeenCalledTimes(1);
  expect(String(requests.mock.calls[0][0]).endsWith('/preview/results')).toBe(true);
});

it('lets a signed-out visitor search the fixed preview and open an original source', async () => {
  const requests = mockApi(() => new Response(JSON.stringify(payload)));
  window.history.replaceState(null, '', '/#/preview');
  renderWithClient(<App />);
  expect(await screen.findByText(/1 of 19 published articles/)).toBeTruthy();
  const search = screen.getByRole('searchbox', { name: 'Search preview articles' });
  fireEvent.change(search, { target: { value: 'unknown' } });
  expect(screen.getByText('0 articles found')).toBeTruthy();
  fireEvent.change(search, { target: { value: 'memory' } });
  expect(screen.getByRole('link', { name: item.title }).getAttribute('href')).toBe('#/preview/articles/preview-article');
  window.location.hash = '#/preview/articles/preview-article';
  expect((await screen.findByRole('link', { name: 'Read original article' })).getAttribute('href')).toBe(item.url);
  expect(requests.mock.calls.every(([url, options]) =>
    String(url).endsWith('/preview/collection') && !(new Headers(options?.headers)).has('Authorization'))).toBe(true);
});

it('offers a keyboard-accessible article picker on the public Story map', async () => {
  mockApi(() => new Response(JSON.stringify(payload)));
  window.history.replaceState(null, '', '/#/preview/map');
  renderWithClient(<App />);
  const picker = await screen.findByLabelText('Select a mapped article');
  fireEvent.change(picker, { target: { value: item.id } });
  expect(screen.getByRole('link', { name: 'Open article preview' }).getAttribute('href'))
    .toBe('#/preview/articles/preview-article?from=map');
});
