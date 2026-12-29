import { expect, it, vi } from 'vitest';
import activate, { createHqHandler } from '../../plugins/orca-agent-productivity/worker.ts';

const origin = 'http://127.0.0.1:4317';
const version = 'test-version';
const caller = {
  panel: { id: 'instance-7', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};
const health = { status: 'ok', version, schemaVersion: 42 };
const reset = { method: 'POST', url: '/api/setup/reset', body: '{"confirmed":true}' };

function server(reply: () => Response = () => Response.json({})) {
  return vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async (url) =>
    url === origin + '/api/health' ? Response.json(health) : reply(),
  );
}

it('only registers the dashboard method and checks the calling contribution, not its instance id', async () => {
  const handle = vi.fn();
  activate({ panels: { handle } });
  expect(handle).toHaveBeenCalledExactlyOnceWith('hq.request', expect.any(Function));
  const send = server();
  const request = createHqHandler(version, send);
  for (const panel of [
    { ...caller.panel, surface: 'editor' },
    { ...caller.panel, id: 'hq', contributionId: 'other' },
  ]) {
    await expect(request(reset, { ...caller, panel })).rejects.toThrow();
  }
  expect(send).not.toHaveBeenCalled();
});

it('forwards only the operation validated before the asynchronous probe', async () => {
  const send = server();
  const input = { ...reset };
  const pending = createHqHandler(version, send)(input, caller);
  input.url = '/api/paseo-handoff';
  await pending;
  expect(send).toHaveBeenLastCalledWith(origin + reset.url, expect.anything());
});

it('checks health before each operation and preserves local API errors and consent inputs', async () => {
  const send = server(() => Response.json({ error: { code: 'conflict' } }, { status: 409 }));
  const request = createHqHandler(version, send);
  for (const input of [reset, reset]) {
    expect(await request(input, caller)).toEqual({
      status: 409,
      body: '{"error":{"code":"conflict"}}',
    });
  }
  expect(send.mock.calls.map(([url]) => url)).toEqual([
    origin + '/api/health',
    origin + reset.url,
    origin + '/api/health',
    origin + reset.url,
  ]);
  expect(send.mock.calls[0]?.[1]).toMatchObject({
    method: 'GET',
    redirect: 'error',
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  expect(send.mock.calls[1]?.[1]).toMatchObject({
    method: 'POST',
    redirect: 'error',
    credentials: 'omit',
    body: reset.body,
    headers: { 'Content-Type': 'application/json', 'X-Agent-Productivity-Request': '1' },
  });
});

it('forwards standalone dashboard paths including encoded repository groups and opaque PR ids', async () => {
  const send = server(() => new Response(null, { status: 204 }));
  const request = createHqHandler(version, send);
  const paths = {
    GET: [
      'bootstrap',
      'hq',
      'overview?start=2026-11-01',
      'series',
      'year',
      'models',
      'records',
      'sources',
      'hq/claude-hooks',
      'work-review',
      'work-review/account',
      'work-review/automation',
      'prs?q=two+words',
      'prs/legacy%2FPR%2B%3D',
      'usage/categories',
      'usage/groups',
      'usage/groups/__unknown/roots',
      'usage/groups/org%2Foo.bar/roots?cursor=a%2Fb',
      'repos',
      'repos/discover',
      'refresh/42',
      'accounts/github/connect/id-1',
      'accounts/chatgpt/connect/id-2',
      'accounts/claude/usage-capture/preview?action=remove',
    ],
    POST: [
      'refresh',
      'repos',
      'repos/org/repo/recheck',
      'accounts/github/connect',
      'accounts/github/disconnect',
      'accounts/chatgpt/connect',
      'accounts/chatgpt/disconnect',
      'work-review/generate?author=mine',
      'work-review/automation',
      'work-review/account/disconnect',
      'setup/discover',
      'setup/complete',
      'setup/reset',
    ],
    PUT: [
      'prs/legacy%2FPR%2B%3D/links/1',
      'hq/claude-hooks',
      'accounts/github/app',
      'accounts/claude/usage-capture',
    ],
    DELETE: ['prs/PR_id/links/7', 'repos/org/.github'],
  };
  for (const [method, urls] of Object.entries(paths)) {
    for (const path of urls) {
      const url = '/api/' + path;
      expect(await request({ method, url }, caller)).toEqual({ status: 204, body: '' });
      expect(send).toHaveBeenLastCalledWith(origin + url, expect.objectContaining({ method }));
    }
  }
});

it('never forwards a Claude subscription check, whether pressed or sent by Refresh', async () => {
  const send = server();
  const request = createHqHandler(version, send);
  const url = '/api/accounts/claude/plan-limits/check';
  for (const input of [
    { method: 'POST', url },
    { method: 'POST', url, body: '{}' },
    { method: 'POST', url, body: '{"mode":"refresh"}' },
    { method: 'POST', url: url + '?mode=refresh' },
  ]) {
    await expect(request(input, caller)).rejects.toThrow('unavailable');
  }
  expect(send).not.toHaveBeenCalled();
});

it('denies non-dashboard operations, malformed URLs, custom headers and oversize input before I/O', async () => {
  const send = server();
  const request = createHqHandler(version, send);
  for (const input of [
    null,
    [],
    { ...reset, method: 'GET' },
    { ...reset, method: 'PATCH' },
    { ...reset, headers: { Authorization: 'secret' } },
    { ...reset, body: 'not json' },
    { ...reset, body: {} },
    { ...reset, body: JSON.stringify('ü'.repeat(530_000)) },
    { method: 'GET', url: '/api/hq', body: '{}' },
    { method: 'DELETE', url: '/api/repos/org/..' },
    { method: 'GET', url: '/api/paseo-quota' },
    { method: 'GET', url: '/api/health' },
    ...[
      '/api/hq/hooks/claude',
      '/api/paseo-handoff',
      '/api/paseo-quota/claude/check',
      '/api/work-review/account/connect',
      'http://localhost/api/setup/reset',
      '//example.com/api/setup/reset',
      '/api/other/../setup/reset',
      '/api/%2e/setup/reset',
      '/api/setup/reset#hash',
      '/api/setup\\reset',
      '/api/setup/reset\n',
      '/api/setup/reset/more',
      '/api/repos/org/name%2Fother/recheck',
    ].map((url) => ({ ...reset, url })),
  ]) {
    await expect(request(input, caller)).rejects.toThrow('unavailable');
  }
  expect(send).not.toHaveBeenCalled();
});

it('stops before writing on incompatible, missing, redirected or malformed health', async () => {
  for (const probe of [
    Response.json({ ...health, version: 'old' }),
    Response.json({ ...health, status: 'failed' }),
    Response.json({ ...health, schemaVersion: null }),
    Response.json(health, { status: 503 }),
    Response.redirect('https://example.com/'),
    new Response('private'),
  ]) {
    const send = vi.fn(async () => probe);
    await expect(createHqHandler(version, send)(reset, caller)).rejects.toThrow('unavailable');
    expect(send).toHaveBeenCalledTimes(1);
  }
});

it('rejects a managed bootstrap and any redirect, and never replays failed writes', async () => {
  for (const reply of [
    () => Response.json({ paseoManaged: true }),
    () => Response.redirect('https://example.com/'),
    () => {
      throw new Error('secret diagnostic');
    },
  ]) {
    const send = server(reply);
    const request = createHqHandler(version, send);
    await expect(request({ method: 'GET', url: '/api/bootstrap' }, caller)).rejects.toThrow(
      /^Agent Productivity HQ is unavailable\.$/,
    );
    expect(send).toHaveBeenCalledTimes(2);
  }
  const send = server(() => {
    throw new Error('secret diagnostic');
  });
  await expect(createHqHandler(version, send)(reset, caller)).rejects.toThrow(
    /^Agent Productivity HQ is unavailable\.$/,
  );
  expect(send).toHaveBeenCalledTimes(2);
});

it('limits both raw bytes and the JSON string returned over the bridge', async () => {
  for (const value of ['x'.repeat(1024 * 1024), '"'.repeat(550_000)]) {
    const send = server(() => new Response(value));
    await expect(createHqHandler(version, send)(reset, caller)).rejects.toThrow('unavailable');
    expect(send.mock.calls[1]?.[1].signal?.aborted).toBe(true);
  }
});

it('propagates cancellation and timeouts without sending a subsequent write', async () => {
  const timer = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timer.signal);
  try {
    for (const source of ['panel', 'timeout']) {
      const panel = new AbortController();
      const send = server();
      const pending = createHqHandler(version, send)(reset, { ...caller, signal: panel.signal });
      (source === 'panel' ? panel : timer).abort();
      await expect(pending).rejects.toThrow('unavailable');
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0]?.[1].signal?.aborted).toBe(true);
    }
  } finally {
    timeout.mockRestore();
  }
});
