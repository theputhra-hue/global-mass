import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import App from '../src/app/App';
import { jsonResponse, mockApi, renderWithClient } from './helpers';

const summary = {
  completed_at: '2026-10-12T00:00:00Z',
  analyzed: 10, total: 12, domains: 3, cross_site: 4, same_site_only: 3, unmatched: 3,
  title_only: 6, stored_text: 4, peak_month: '2026-08', peak_articles: 9,
  pairs: 6, cross_pairs: 3, timed_pairs: 2, within_day: 1, neighbor_k: 5, min_similarity: 0.6,
};
const results = { release: 'active', published_at: '2026-10-12T18:00:00Z', summary };
const preview = {
  release: 'active', items: ['one', 'two', 'three', 'one'].map((domain, i) => ({
    id: String(i), title: 'Headline ' + i, domain: domain + '.org',
    url: i === 2 ? 'javascript:void(0)' : 'https://' + domain + '.org/',
  })),
  links: [
    { a: '0', b: '3', score: 1 }, { a: '0', b: 'missing', score: .99 },
    { a: '0', b: '2', score: .75 }, { a: '0', b: '1', score: .89 },
  ],
};

function openResults() {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  window.history.replaceState(null, '', '/#/results');
  renderWithClient(<App />);
}

it('uses article rather than pair counts for the homepage and loads examples only on Results', async () => {
  const requests = mockApi(endpoint => jsonResponse(endpoint === '/preview/results' ? results : preview));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  renderWithClient(<App />);
  const overview = within(await screen.findByRole('region', { name: 'What we found' }));
  expect(await overview.findByText('4 of 10 articles')).toBeTruthy();
  expect(overview.getAllByText('40.0%').length).toBeGreaterThan(0);
  expect(requests).toHaveBeenCalledTimes(1);
  window.location.hash = overview.getByRole('link', { name: /See results/ }).getAttribute('href')!;
  expect(await screen.findByRole('heading', { level: 1, name: 'What we found' })).toBeTruthy();
  expect(await screen.findByText('Headline 1')).toBeTruthy();
  expect(screen.getByText(/50.0% were within 24 hours/)).toBeTruthy();
  expect(screen.getByText(/Pair 1 of 2/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /Read original on two.org/ }).getAttribute('href')).toBe('https://two.org/');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('Headline 2')).toBeTruthy();
  expect(screen.getByText('Original link unavailable')).toBeTruthy();
  expect(screen.queryByText('Headline 1')).toBeNull();
  expect(requests.mock.calls.every(([url, options]) =>
    /\/preview\/(results|collection)$/.test(String(url)) && !new Headers(options?.headers).has('Authorization'))).toBe(true);
});

it('never mixes evidence from a different release with the headline', async () => {
  mockApi(endpoint => jsonResponse(endpoint === '/preview/results' ? results : { ...preview, release: 'other' }));
  openResults();
  expect(await screen.findByText(/public collection changed/i)).toBeTruthy();
  expect(screen.queryByText('Headline 1')).toBeNull();
});

it('distinguishes no analysis, failed requests, and a measured zero', async () => {
  let failed = true;
  const zero = { ...summary, cross_site: 0, same_site_only: 0, unmatched: 10,
    timed_pairs: 0, within_day: 0, pairs: 0, cross_pairs: 0 };
  mockApi(endpoint => failed ? jsonResponse({ detail: 'Incomplete network' }, 503) :
    jsonResponse(endpoint === '/preview/results' ? { ...results, summary: zero } : { ...preview, links: [] }));
  openResults();
  expect(await screen.findByText('Incomplete network')).toBeTruthy();
  expect(screen.queryByText('0.0%')).toBeNull();
  failed = false;
  fireEvent.click(screen.getByRole('button', { name: /Retry results/ }));
  expect(await screen.findByText('0 of 10 articles')).toBeTruthy();
  expect(await screen.findByText(/No pairs across sites are available/)).toBeTruthy();
  expect(screen.queryByText(/NaN/)).toBeNull();
});
