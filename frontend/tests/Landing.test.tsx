import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Landing } from '../src/features/landing/pages/Landing';
import { emptyDashboardApi, jsonResponse, mockApi, renderWithClient, zeroDashboard, signInFixture } from './helpers';

describe('honest landing statistics', () => {
  it('requests only anonymous aggregate findings for signed-out visitors', async () => {
    const fetch = mockApi(() => jsonResponse({ release: null, published_at: null, summary: null }));
    renderWithClient(<Landing />);
    await screen.findByText('There is no published article comparison yet.');
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(String(url).endsWith('/preview/results')).toBe(true);
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
    expect(screen.getByRole('link', { name: 'Results' }).getAttribute('href')).toBe('#/results');
    expect(screen.getByText(/Browse the public preview without signing in/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore the public preview' }).getAttribute('href')).toBe('#/preview');
    expect(screen.queryByText('Connecting to real dashboard metrics…')).toBeNull();
    expect(screen.queryByText('claims indexed')).toBeNull();
    const showcase = within(screen.getByRole('region', { name: 'Explore GMEE' }));
    expect(showcase.getByRole('link', { name: 'Browse articles' }).getAttribute('href')).toBe('#/preview');
    expect(showcase.getByRole('link', { name: 'Open the Story map' }).getAttribute('href')).toBe('#/preview/map');
    expect(showcase.getByRole('link', { name: 'Visit Project Lab' }).getAttribute('href')).toBe('#/project');
    const workspace = within(screen.getByRole('region', { name: 'Inside the workspace' }));
    const comparison = workspace.getByRole('link', { name: 'Open wording comparison' });
    expect(comparison.getAttribute('href')).toBe(`#/signin?next=${encodeURIComponent('#/dashboard/compare')}`);
  });
  it('offers direct read-only routes to viewers and omits links to editing tools', async () => {
    mockApi(emptyDashboardApi);
    signInFixture({ role: 'viewer' });
    renderWithClient(<Landing />);
    expect(screen.getByRole('link', { name: 'Open extracted statements' }).getAttribute('href')).toBe('#/dashboard/claims');
    expect(screen.queryByRole('link', { name: 'Open wording comparison' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open saved investigations' })).toBeNull();
    await screen.findByText('3 / 3');
  });
  it('renders real zero counts without fabricated hero fallback counts', async () => {
    mockApi(emptyDashboardApi);
    signInFixture();
    renderWithClient(<Landing />);
    const claimLabel = screen.getByText('claims indexed');
    await screen.findByText('3 / 3');
    expect(within(claimLabel.parentElement!).getByText('0')).toBeTruthy();
    expect(within(screen.getByText('graph nodes').parentElement!).getByText('0')).toBeTruthy();
    expect(within(screen.getByText('graph relationships').parentElement!).getByText('0')).toBeTruthy();
    expect(screen.queryByText(/10,000\+|27,132|80,107/)).toBeNull();
    expect(screen.getByText(/decorative globe/i).tagName).toBe('FIGCAPTION');
    expect(screen.queryByText(/not telemetry/i)).toBeNull();
  });

  it('keeps initial/unavailable counts unknown and offers actual retry', async () => {
    let failure = true;
    const fetch = mockApi((endpoint) => endpoint === '/dashboard' ? failure ? jsonResponse({ detail: 'Dashboard unavailable' }, 503) : jsonResponse(zeroDashboard) : emptyDashboardApi(endpoint));
    signInFixture();
    renderWithClient(<Landing />);
    fireEvent.click(screen.getByText('More about the project & technical details'));
    expect(screen.getByText('Connecting to real dashboard metrics…')).toBeTruthy();
    expect(await screen.findByText('Dashboard unavailable')).toBeTruthy();
    expect(within(screen.getByText('claims indexed').parentElement!).getByText('—')).toBeTruthy();
    expect(screen.queryByText('3 / 3')).toBeNull();
    failure = false;
    fireEvent.click(screen.getByRole('button', { name: /Retry dashboard metrics/ }));
    expect(await screen.findByText('3 / 3')).toBeTruthy();
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/dashboard'))).toHaveLength(2);
  });
});
