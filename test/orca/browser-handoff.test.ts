import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  createBrowserHandoff,
  type BrowserBinding,
} from '../../plugins/orca-agent-productivity/browser-handoff.ts';

const shared = 'host/runtime/app/dist/client/assets';
const marker = '<meta name="hq-orca-browser" content="1">';
const live = new AbortController().signal;
const operation = { method: 'GET', url: '/api/overview' };
let root: string;
let time: number;
let handoff: ReturnType<typeof createBrowserHandoff>;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'hq-browser-handoff-'));
  await mkdir(join(root, 'assets/nested'), { recursive: true });
  await mkdir(join(root, shared), { recursive: true });
  for (const [name, content] of Object.entries({
    'index.html': '<!doctype html><html><head><title>HQ</title></head><body></body></html>',
    'appearance.js': 'appearance',
    'logbook.svg': '<svg/>',
    'worker.ts': 'private worker',
    'assets/index-abc123.js': 'panel',
    'assets/index-abc123.js.map': 'map',
    'assets/source-abc123.ts': 'source',
    'assets/nested/deep-abc123.js': 'nested',
    [`${shared}/libraries-abc123.css`]: 'body{}',
  }))
    await writeFile(join(root, name), content);
  time = 1_000_000;
  handoff = createBrowserHandoff(root, () => time);
});
afterEach(async () => {
  await handoff.close();
  await rm(root, { recursive: true, force: true });
});

type Reply = { status: number; body: string };
type Options = { method?: string; headers?: Record<string, string>; body?: string };

// node:http keeps the raw path and allows a forged Host, unlike fetch.
function call(url: string, path: string, { method = 'GET', headers, body }: Options = {}) {
  const { hostname, port } = new URL(url);
  return new Promise<Reply & { headers: IncomingHttpHeaders }>((resolve, reject) => {
    const req = httpRequest({ hostname, port, path, method, headers, agent: false }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () =>
        resolve({
          status: res.statusCode!,
          headers: res.headers,
          body: Buffer.concat(chunks).toString(),
        }),
      );
    });
    req.on('error', reject);
    req.end(body);
  });
}
const post = (url: string, path: string, data: unknown, headers: Record<string, string> = {}) =>
  call(url, path, {
    method: 'POST',
    headers: { origin: new URL(url).origin, 'content-type': 'application/json', ...headers },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  });
const ticketOf = (url: string) => new URL(url).hash.slice('#hq='.length);
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

function binding(extra: Partial<BrowserBinding> = {}): BrowserBinding {
  return {
    label: 'Mini',
    local: false,
    path: '/trends?range=30d',
    signal: live,
    request: vi.fn(async () => ({ status: 201, body: 'remote' })),
    ...extra,
  };
}
async function tab(bound = binding()) {
  const { url } = await handoff.issue(bound, live);
  const opened = await post(url, '/_hq/open', { ticket: ticketOf(url) });
  expect(opened.status).toBe(200);
  const { token } = JSON.parse(opened.body) as { token: string };
  return {
    url,
    token,
    send: (data: unknown = operation) => post(url, '/_hq/request', data, bearer(token)),
  };
}
// A request that stays in flight, ignoring its signal, until the test finishes it.
function hanging() {
  let started!: (signal: AbortSignal) => void;
  const signal = new Promise<AbortSignal>((resolve) => {
    started = resolve;
  });
  let finish!: () => void;
  const request = (_input: unknown, given: AbortSignal) =>
    new Promise<Reply>((resolve) => {
      finish = () => resolve({ status: 200, body: 'late' });
      started(given);
    });
  return { signal, request, finish: () => finish() };
}

it('issues a loopback ticket only for an allowed path and a live caller', async () => {
  for (const path of ['/', '/hq', '/usage?view=a%20b', '/setup', '/sources', '/delivery'])
    expect((await handoff.issue(binding({ path }), live)).url).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/#hq=[\w-]{43}$/,
    );
  for (const path of [
    '',
    'hq',
    '//evil.test',
    '/api/overview',
    '/hq/',
    '/hq#x',
    '/usage/../hq',
    '/hq?a=\n',
    '/hq?' + 'a'.repeat(4096),
  ])
    await expect(handoff.issue(binding({ path }), live)).rejects.toThrow();
  await expect(handoff.issue(binding(), AbortSignal.abort())).rejects.toThrow();
  await expect(handoff.issue(binding({ signal: AbortSignal.abort() }), live)).rejects.toThrow();
});

it('serves the marked panel entry and its build assets with restrictive headers', async () => {
  const { url } = await handoff.issue(binding(), live);
  for (const path of ['/', '/hq', '/trends?range=30d', '/setup']) {
    const page = await call(url, path);
    expect(page.status).toBe(200);
    expect(page.body).toContain('<head>' + marker);
    expect(page.headers).toMatchObject({
      'content-type': 'text/html; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'cache-control': 'no-cache, no-store',
    });
    expect(page.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  }
  for (const [path, type, body] of [
    ['/appearance.js', 'text/javascript; charset=utf-8', 'appearance'],
    ['/logbook.svg', 'image/svg+xml', '<svg/>'],
    ['/assets/index-abc123.js', 'text/javascript; charset=utf-8', 'panel'],
    [`/${shared}/libraries-abc123.css`, 'text/css; charset=utf-8', 'body{}'],
  ] as const) {
    const file = await call(url, path);
    expect([file.status, file.headers['content-type'], file.body]).toEqual([200, type, body]);
  }
});

it('refuses other files, traversal, symlinks, methods and hosts', async () => {
  await symlink(join(root, 'worker.ts'), join(root, 'assets/link-abc123.js'));
  await symlink(join(root, 'assets'), join(root, shared, 'linked-abc123.js'));
  const { url } = await handoff.issue(binding(), live);
  for (const path of [
    '/worker.ts',
    '/index.html',
    '/assets/source-abc123.ts',
    '/assets/index-abc123.js.map',
    '/assets/nested/deep-abc123.js',
    '/assets/../worker.ts',
    '/assets/%2e%2e/appearance.js',
    '/assets/..%2fappearance.js',
    '/assets/link-abc123.js',
    `/${shared}/linked-abc123.js`,
    '/assets/missing-abc123.js',
    '/api/overview',
    '/_hq/request',
    'http://evil.test/hq',
  ])
    expect((await call(url, path)).status, path).toBe(404);
  expect((await call(url, '/', { method: 'HEAD' })).status).toBe(404);
  expect((await post(url, '/api/refresh', {})).status).toBe(404);
  const { port } = new URL(url);
  for (const host of [`localhost:${port}`, `evil.test:${port}`, '127.0.0.1'])
    expect((await call(url, '/', { headers: { host } })).status, host).toBe(403);
});

it('refuses a symlinked asset directory', async () => {
  await rm(join(root, shared), { recursive: true });
  await symlink(join(root, 'assets'), join(root, shared));
  const { url } = await handoff.issue(binding(), live);
  expect((await call(url, `/${shared}/index-abc123.js`)).status).toBe(404);
});

it('exchanges a ticket once, even concurrently, for a separate tab token', async () => {
  const { url } = await handoff.issue(binding(), live);
  const ticket = ticketOf(url);
  expect((await post(url, '/_hq/request', operation, bearer(ticket))).status).toBe(401);
  for (const origin of ['null', 'http://evil.test'])
    expect((await post(url, '/_hq/open', { ticket }, { origin })).status).toBe(403);
  expect((await call(url, '/_hq/open', { method: 'POST', body: '{}' })).status).toBe(403);
  for (const body of ['{', 'null', '{"ticket":1}'])
    expect((await post(url, '/_hq/open', body)).status).toBe(400);
  expect((await post(url, '/_hq/open', { ticket: 'x'.repeat(2000) })).status).toBe(413);

  const replies = await Promise.all([1, 2, 3].map(() => post(url, '/_hq/open', { ticket })));
  expect(replies.map((reply) => reply.status).sort()).toEqual([200, 401, 401]);
  const opened = JSON.parse(replies.find((reply) => reply.status === 200)!.body);
  expect(opened).toEqual({
    token: expect.stringMatching(/^[\w-]{43}$/),
    label: 'Mini',
    local: false,
    path: '/trends?range=30d',
  });
  expect(opened.token).not.toBe(ticket);
  expect((await post(url, '/_hq/open', { ticket: opened.token })).status).toBe(401);
});

it('relays the raw operation only for an authorized same-origin tab', async () => {
  const bound = binding();
  const { url, token, send } = await tab(bound);
  const reply = await send();
  expect(reply.status).toBe(200);
  expect(JSON.parse(reply.body)).toEqual({ status: 201, body: 'remote' });
  expect(bound.request).toHaveBeenCalledWith(operation, expect.any(AbortSignal));
  expect((await post(url, '/_hq/request', operation)).status).toBe(401);
  expect((await post(url, '/_hq/request', operation, bearer('a'.repeat(43)))).status).toBe(401);
  const foreign = { ...bearer(token), origin: 'http://evil.test' };
  expect((await post(url, '/_hq/request', operation, foreign)).status).toBe(403);
  expect((await send('{')).status).toBe(400);
  expect(bound.request).toHaveBeenCalledOnce();
});

it('bounds request bodies while allowing an escaped operation', async () => {
  const bound = binding();
  const { send } = await tab(bound);
  const escaped = `{"method":"POST","url":"/api/refresh","body":"${'\\u0031'.repeat(64_000)}"}`;
  expect((await send(escaped)).status).toBe(200);
  expect((await send({ body: 'x'.repeat(512 * 1024) })).status).toBe(413);
  expect(bound.request).toHaveBeenCalledOnce();
});

it('reports a failed operation without its details and keeps the tab', async () => {
  const request = vi.fn(async () => ({ status: 200, body: 'ok' }));
  request.mockRejectedValueOnce(Error('private transport detail'));
  const { send } = await tab(binding({ request }));
  expect(await send()).toMatchObject({ status: 502, body: '' });
  expect((await send()).status).toBe(200);
});

it('expires an unopened ticket and an opened tab', async () => {
  const { url } = await handoff.issue(binding(), live);
  time += 2 * 60 * 1_000;
  expect((await post(url, '/_hq/open', { ticket: ticketOf(url) })).status).toBe(401);
  const { send } = await tab();
  time += 8 * 60 * 60 * 1_000 - 1;
  expect((await send()).status).toBe(200);
  time += 1;
  expect((await send()).status).toBe(401);
});

it('drops a reply that arrives after the tab expired', async () => {
  const work = hanging();
  const { send } = await tab(binding({ request: work.request }));
  const pending = send();
  await work.signal;
  time += 8 * 60 * 60 * 1_000;
  work.finish();
  expect(await pending).toMatchObject({ status: 401, body: '' });
});

it('aborts in-flight and later access when the binding is invalidated', async () => {
  const selection = new AbortController();
  const work = hanging();
  const opened = await tab(binding({ signal: selection.signal, request: work.request }));
  const waiting = await handoff.issue(binding({ signal: selection.signal }), live);
  const other = await tab();
  const pending = opened.send();
  const signal = await work.signal;
  selection.abort();
  expect(signal.aborted).toBe(true);
  expect((await pending).status).toBe(401);
  work.finish();
  expect((await opened.send()).status).toBe(401);
  const ticket = ticketOf(waiting.url);
  expect((await post(waiting.url, '/_hq/open', { ticket })).status).toBe(401);
  expect((await other.send()).status).toBe(200);
});

it('keeps a tab after the issuing caller is cancelled', async () => {
  const caller = new AbortController();
  const { url } = await handoff.issue(binding(), caller.signal);
  caller.abort();
  expect((await post(url, '/_hq/open', { ticket: ticketOf(url) })).status).toBe(200);
});

it('aborts the operation when the browser disconnects', async () => {
  const work = hanging();
  const { url, token } = await tab(binding({ request: work.request }));
  const req = httpRequest(new URL('/_hq/request', url), {
    method: 'POST',
    headers: { origin: new URL(url).origin, 'content-type': 'application/json', ...bearer(token) },
    agent: false,
  });
  req.on('error', () => {});
  req.end(JSON.stringify(operation));
  const signal = await work.signal;
  req.destroy();
  await vi.waitFor(() => expect(signal.aborted).toBe(true));
  work.finish();
});

it('keeps the newest eight tabs', async () => {
  const urls: string[] = [];
  for (let i = 0; i < 9; i++) urls.push((await handoff.issue(binding(), live)).url);
  const statuses = await Promise.all(
    urls.map(async (url) => (await post(url, '/_hq/open', { ticket: ticketOf(url) })).status),
  );
  expect(statuses).toEqual([401, 200, 200, 200, 200, 200, 200, 200, 200]);
});

it('shares one listener between concurrent issues', async () => {
  const issued = await Promise.all([1, 2, 3].map(() => handoff.issue(binding(), live)));
  expect(new Set(issued.map(({ url }) => new URL(url).port)).size).toBe(1);
  expect(new Set(issued.map(({ url }) => ticketOf(url))).size).toBe(3);
});

it('closes with a request in flight, then refuses connections and new tabs', async () => {
  const work = hanging();
  const { url, send } = await tab(binding({ request: work.request }));
  const outcome = send().then(
    (reply) => reply.status,
    () => 'disconnected',
  );
  const signal = await work.signal;
  await Promise.all([handoff.close(), handoff.close()]);
  expect(signal.aborted).toBe(true);
  expect([401, 'disconnected']).toContain(await outcome);
  work.finish();
  await expect(call(url, '/')).rejects.toThrow();
  await expect(handoff.issue(binding(), live)).rejects.toThrow();
});

it('does not issue a tab when closed while starting', async () => {
  const refused = expect(handoff.issue(binding(), live)).rejects.toThrow();
  await handoff.close();
  await refused;
});

it('retires the idle listener and can open another after a switch', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const selection = new AbortController();
    const { url } = await handoff.issue(binding({ signal: selection.signal }), live);
    selection.abort();
    await vi.advanceTimersByTimeAsync(61000);
    await expect(call(url, '/')).rejects.toThrow();
    const next = await tab();
    expect((await next.send()).status).toBe(200);
  } finally {
    vi.useRealTimers();
  }
});
