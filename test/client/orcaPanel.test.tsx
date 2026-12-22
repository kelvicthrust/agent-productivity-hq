// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createAppRouter } from '../../src/client/app/router';
import { apiGet, apiSend } from '../../src/client/lib/api';
import { openPanelLink } from '../../src/client/app/openPanelLink';

const schema = z.object({ n: z.number() });
const request = vi.fn();
const fetch = vi.fn();

beforeEach(() => {
  vi.stubEnv('MODE', 'orca');
  vi.stubGlobal('orca', { plugin: { request } });
  vi.stubGlobal('fetch', fetch);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it('sends relative URLs, cancellation and JSON writes through the panel bridge', async () => {
  const { signal } = new AbortController();
  request.mockResolvedValueOnce({ status: 200, body: '{"n":2}' });
  expect(await apiGet('/api/hq', schema, { query: { q: 'a b' }, signal })).toEqual({ n: 2 });
  expect(request).toHaveBeenCalledWith(
    'hq.request',
    { method: 'GET', url: '/api/hq?q=a+b' },
    { signal, timeoutMs: 120_000 },
  );
  request.mockResolvedValueOnce({ status: 204, body: '' });
  expect(await apiSend('POST', '/api/setup/reset', null, { confirmed: true })).toBeUndefined();
  expect(request).toHaveBeenLastCalledWith(
    'hq.request',
    { method: 'POST', url: '/api/setup/reset', body: '{"confirmed":true}' },
    { timeoutMs: 120_000 },
  );
  expect(fetch).not.toHaveBeenCalled();
});

it('preserves schema checks and error envelopes', async () => {
  request.mockResolvedValueOnce({ status: 200, body: '{"n":"two"}' });
  await expect(apiGet('/api/hq', schema)).rejects.toMatchObject({ code: 'unreadable' });
  const error = { code: 'refresh_running', message: 'Already refreshing.', retryable: true };
  request.mockResolvedValueOnce({ status: 409, body: JSON.stringify({ error }) });
  await expect(apiSend('POST', '/api/refresh', schema)).rejects.toMatchObject({
    ...error,
    status: 409,
  });
});

it('never falls back to fetch when the bridge is missing', async () => {
  vi.stubGlobal('orca', undefined);
  await expect(apiGet('/api/hq', schema)).rejects.toMatchObject({ code: 'network' });
  expect(fetch).not.toHaveBeenCalled();
});

it('does not forward absolute URLs or already cancelled calls to the worker', async () => {
  await expect(apiGet('https://example.test/api/hq', schema)).rejects.toMatchObject({
    code: 'network',
  });
  const controller = new AbortController();
  controller.abort();
  await expect(apiGet('/api/hq', schema, { signal: controller.signal })).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(request).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

it('uses the host for clicked HTTPS links and refuses other protocols', () => {
  const openExternal = vi.fn().mockResolvedValue({ opened: true });
  vi.stubGlobal('orca', { shell: { openExternal } });
  const link = document.createElement('a');
  link.target = '_blank';
  link.href = 'https://github.com/settings/apps/new';
  const label = link.appendChild(document.createElement('span'));
  link.addEventListener('click', openPanelLink);
  expect(fireEvent.click(label)).toBe(false);
  expect(openExternal).toHaveBeenCalledWith(link.href);
  link.href = 'file:///tmp/private';
  expect(fireEvent.click(label)).toBe(false);
  expect(openExternal).toHaveBeenCalledTimes(1);
});

it('leaves browser requests on fetch even if a bridge exists', async () => {
  vi.stubEnv('MODE', 'production');
  fetch.mockResolvedValueOnce(new Response('{"n":1}'));
  expect(await apiGet('/api/hq', schema)).toEqual({ n: 1 });
  expect(request).not.toHaveBeenCalled();
});

it('starts at HQ, explains offline recovery and routes to setup inside the panel', async () => {
  const original = window.location.href;
  const router = createAppRouter();
  expect(router.state.location.pathname).toBe('/hq');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockRejectedValueOnce(new Error('offline'));
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText(/127\.0\.0\.1:4317/)).toBeTruthy();
  const body = JSON.stringify({
    setupComplete: false,
    timezone: 'America/Los_Angeles',
    today: '2026-11-04',
    lookbackStart: '2025-11-05',
    issues: [],
  });
  request.mockResolvedValueOnce({ status: 200, body }).mockRejectedValue(new Error('no discovery'));
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('heading', { level: 1, name: /^Setup/ })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/setup');
  expect(window.location.href).toBe(original);
  router.dispose();
});
