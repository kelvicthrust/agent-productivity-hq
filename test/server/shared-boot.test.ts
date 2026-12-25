import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  boot,
  REFRESH_INTERVAL_MS,
  type BootDeps,
  type ListenFn,
  type RunningServer,
} from '../../src/server/boot.ts';
import { completeSetup } from '../../src/server/db/queries/setup.ts';
import type { PaseoRead } from '../../src/server/paseo-native.ts';
import { entry, fakeLiveDaemon } from '../collectors/paseo/liveHelpers.ts';
import {
  HOST,
  NOW,
  TZ,
  WRITE,
  call,
  memoryLogger,
  tempConfig,
  tempDir,
  unlockBrowser,
} from './helpers.ts';

const servers: RunningServer[] = [];
afterEach(async () => {
  vi.useRealTimers();
  for (const server of servers.splice(0)) await server.shutdown();
});

const page = (id: string) =>
  z.json().parse({
    entries: [entry({ id, title: 'Borrowed', status: 'running' })],
    pageInfo: { hasMore: false, nextCursor: null },
  });
const report = (usedPct: number) => ({
  fetchedAt: new Date(NOW).toISOString(),
  providers: [
    {
      providerId: 'codex',
      status: 'available',
      windows: [{ id: 'weekly', label: 'Weekly', usedPct }],
    },
  ],
});
const reader =
  (id: string, value: number): PaseoRead =>
  async (request) =>
    request.kind === 'agents' ? page(id) : report(value);

async function start(options: BootDeps = {}, corrupt = false) {
  const config = tempConfig();
  if (corrupt) {
    mkdirSync(config.dataDir);
    writeFileSync(config.dbPath, 'damaged');
  }
  const claims = { browser: false, plugin: undefined as PaseoRead | undefined };
  const listeners: Parameters<ListenFn>[0]['fetch'][] = [];
  const local = fakeLiveDaemon([entry({ id: 'local', title: 'Local', status: 'running' })]);
  const open = vi.fn(() => ({
    connect: async () => {},
    close: async () => {},
    agents: { list: async () => ({ entries: [], pageInfo: { hasMore: false, nextCursor: null } }) },
  }));
  const server = await boot(config, {
    logger: memoryLogger().logger,
    listen: async ({ fetch, port }) => {
      listeners.push(fetch);
      return { address: () => ({ port: port || 51111 }), close: (done) => done?.() };
    },
    cli: true,
    scheduler: false,
    now: () => NOW,
    timezone: TZ,
    shared: {
      active: () => claims.browser || !!claims.plugin,
      browserEnabled: () => claims.browser,
      paseoRead: () => claims.plugin,
    },
    hq: { open: local.open },
    paseo: { open },
    ...options,
  });
  servers.push(server);
  const browser = (enabled: boolean) => {
    claims.browser = enabled;
    server.claimsChanged!();
  };
  const plugin = (read?: PaseoRead) => {
    claims.plugin = read;
    server.claimsChanged!();
  };
  const http = (path: string, init: RequestInit = {}) =>
    listeners[0]!(new Request(server.url + path, { headers: HOST, ...init }));
  return { server, config, browser, plugin, http, listeners, local, open };
}

const get = async (app: RunningServer['app'], path: string) =>
  (await call(app, path, { headers: HOST })).json();

it('opens local browser routes only under a Terminal claim while the hook keeps its token check', async () => {
  const home = tempDir();
  const { server, http, browser, config, plugin } = await start({
    claude: { home, env: { CLAUDE_CONFIG_DIR: home } },
  });
  plugin(reader('managed', 14));
  expect((await http('/api/health')).status).toBe(404);
  await expect(
    boot(
      { ...config, port: config.port + 1 },
      {
        listen: async () => {
          throw Error('unexpected listener');
        },
      },
    ),
  ).rejects.toMatchObject({ port: null });
  browser(true);
  expect((await http('/api/health')).status).toBe(200);
  expect((await http('/api/health', { headers: { host: 'wrong.example' } })).status).toBe(421);
  expect((await http('/api/setup/complete', { method: 'POST' })).status).toBe(403);
  const settings = '/api/hq/claude-hooks';
  const { preview } = (await (await http(settings)).json()) as { preview: string };
  expect(
    (
      await http(settings, {
        method: 'PUT',
        headers: WRITE,
        body: JSON.stringify({ enabled: true, preview }),
      })
    ).ok,
  ).toBe(true);
  const { token } = JSON.parse(
    readFileSync(join(config.dataDir, 'claude-hooks', 'registry.json'), 'utf8'),
  ) as { token: string };
  const path = '/api/hq/hooks/claude';
  const post = {
    method: 'POST',
    headers: { ...WRITE, authorization: 'Bearer ' + token },
    body: JSON.stringify({
      hook_event_name: 'PermissionRequest',
      session_id: 's',
      cwd: '/invented',
    }),
  };
  for (const enabled of [true, false, true, false]) {
    browser(enabled);
    expect((await http('/api/bootstrap')).status).toBe(enabled ? 200 : 404);
    expect((await http(path, { ...post, headers: WRITE })).status).toBe(401);
    expect((await http(path, post)).status).toBe(204);
  }
  expect((await call(server.paseoApp!, path, post)).status).toBe(404);
  expect((await call(server.app, '/api/health', { headers: HOST })).ok).toBe(true);
});

it('withholds recovery details and managed surfaces in plugin-only mode', async () => {
  const { server, http, browser, config } = await start({}, true);
  expect(server.mode).toBe('recovery');
  expect(server.paseoApp).toBeUndefined();
  expect((await http('/')).status).toBe(404);
  browser(true);
  expect(await (await http('/api/health')).text()).toContain(config.dbPath);
  browser(false);
  expect(await (await http('/api/health')).text()).not.toContain(config.dbPath);
});

it('uses one borrowed connection for discovery, batch, quota and live data, keeping managed fields scoped', async () => {
  const { server, plugin, browser, open, local, listeners, config } = await start();
  browser(true);
  expect(await get(server.app, '/api/hq')).toMatchObject({ agents: [{ title: 'Local' }] });
  plugin(reader('private-1', 12));
  const managed = server.paseoApp!;
  expect(await get(managed, '/api/bootstrap')).toMatchObject({ paseoManaged: true });
  expect(await get(server.app, '/api/bootstrap')).not.toHaveProperty('paseoManaged');
  expect((await call(server.app, '/api/paseo-quota', { headers: HOST })).status).toBe(404);
  expect(await get(managed, '/api/paseo-quota')).toMatchObject({
    providers: expect.arrayContaining([expect.objectContaining({ usedPercent: 12 })]),
  });
  expect(await get(managed, '/api/hq')).toMatchObject({
    agents: [{ title: 'Borrowed', paseoAgentId: 'private-1' }],
  });
  const standalone = await get(server.app, '/api/hq');
  expect(standalone).toMatchObject({ agents: [{ title: 'Borrowed' }] });
  expect(JSON.stringify(standalone)).not.toContain('private-1');
  const access = { host: 'host.home.ts.net:8443', ownerLogin: 'owner@example.com' };
  const remote = await server.attachRemote!(access);
  const headers = await unlockBrowser(listeners[1]!, config.dataDir, access);
  const response = await listeners[1]!(
    new Request('https://' + access.host + '/api/bootstrap', { headers }),
  );
  expect(await response.json()).toMatchObject({ paseoManaged: true });
  expect(remote.issueBrowserTicket()).not.toBeNull();
  const post = { method: 'POST', headers: WRITE };
  expect(await (await call(managed, '/api/setup/discover', post)).json()).toMatchObject({
    sources: expect.arrayContaining([expect.objectContaining({ id: 'paseo', status: 'ok' })]),
  });
  expect((await call(server.app, '/api/refresh', post)).status).toBe(202);
  await server.idle!();
  expect(server.db!.prepare('SELECT id FROM paseo_agent').all()).toEqual([{ id: 'private-1' }]);
  expect(open).not.toHaveBeenCalled();
  plugin(reader('private-2', 34));
  expect(remote.issueBrowserTicket()).toBeNull();
  const stale = await listeners[1]!(
    new Request('https://' + access.host + '/api/bootstrap', { headers }),
  );
  expect(stale.status).toBe(503);
  await remote.close();
  expect(await get(managed, '/api/paseo-quota')).toMatchObject({
    providers: expect.arrayContaining([expect.objectContaining({ usedPercent: 34 })]),
  });
  expect(await get(managed, '/api/hq')).toMatchObject({ agents: [{ paseoAgentId: 'private-2' }] });
  plugin();
  expect((await call(managed, '/api/paseo-quota', { headers: HOST })).status).toBe(503);
  await expect(server.attachRemote!(access)).rejects.toThrow('unavailable');
  expect(await get(server.app, '/api/hq')).toMatchObject({ agents: [{ title: 'Local' }] });
  expect(local.opened).toHaveLength(2);
  await call(server.app, '/api/setup/discover', post);
  await call(server.app, '/api/refresh', post);
  await server.idle!();
  // The regular refresh still opens Paseo; first-run discovery outside the managed app does not.
  expect(open).toHaveBeenCalledOnce();
});

it('leaves Paseo out of first-run discovery outside the managed app: no probe and no record', async () => {
  const { server, browser, plugin, open, listeners, config } = await start();
  browser(true);
  const discover = async (app: RunningServer['app']) =>
    (await call(app, '/api/setup/discover', { method: 'POST', headers: WRITE })).json() as Promise<{
      sources: Array<{ id: string }>;
    }>;
  const paseoRows = () =>
    server.db!.prepare("SELECT source_id FROM source_state WHERE source_id = 'paseo'").all();

  expect((await discover(server.app)).sources.map((s) => s.id)).not.toContain('paseo');
  expect(open).not.toHaveBeenCalled();
  expect(paseoRows()).toEqual([]);

  // The owner browser shares managed quota with the plugin, but runs web Setup.
  plugin(reader('managed', 20));
  const access = { host: 'host.home.ts.net:8443', ownerLogin: 'owner@example.com' };
  const remote = await server.attachRemote!(access);
  const headers = await unlockBrowser(listeners[1]!, config.dataDir, access);
  const response = await listeners[1]!(
    new Request(`https://${access.host}/api/setup/discover`, {
      method: 'POST',
      headers: { ...WRITE, ...headers },
    }),
  );
  await remote.close();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ sources: [] });
  expect(paseoRows()).toEqual([]);

  // A row the managed app wrote stays stored, and the web dashboard's answer still leaves it out.
  expect((await discover(server.paseoApp!)).sources.map((s) => s.id)).toContain('paseo');
  expect(paseoRows()).toHaveLength(1);
  plugin();
  expect((await discover(server.app)).sources.map((s) => s.id)).not.toContain('paseo');
  expect(paseoRows()).toHaveLength(1);
  expect(open).not.toHaveBeenCalled();
});

it.each([
  { held: 'connect', detach: false },
  { held: 'list', detach: false },
  { held: 'list', detach: true },
])(
  'discards a pending local $held when Paseo attaches (detach again: $detach)',
  async ({ held, detach }) => {
    let release!: () => void;
    let started!: () => void;
    const pending = new Promise<void>((done) => {
      release = done;
    });
    const waiting = new Promise<void>((done) => {
      started = done;
    });
    const list = vi.fn(async () => {
      if (held === 'list') {
        started();
        await pending;
      }
      return {
        entries: [{ agent: { id: 'stale-local', provider: 'codex' } }],
        pageInfo: { hasMore: false, nextCursor: null },
      };
    });
    const close = vi.fn(async () => {});
    const { server, browser, plugin } = await start({
      paseo: {
        open: () => ({
          async connect() {
            if (held === 'connect') {
              started();
              await pending;
            }
          },
          agents: { list },
          close,
        }),
      },
    });
    browser(true);
    expect(
      (await call(server.app, '/api/refresh', { method: 'POST', headers: WRITE })).status,
    ).toBe(202);
    await waiting;
    const read = vi.fn(reader('borrowed', 10));
    plugin(read);
    if (detach) plugin();
    release();
    await server.idle!();
    expect(server.db!.prepare('SELECT id FROM paseo_agent').all()).toEqual([]);
    expect(list).toHaveBeenCalledTimes(held === 'list' ? 1 : 0);
    expect(read).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  },
);

it('drains accepted operations without applying stale callback replies to a replacement', async () => {
  const { server, plugin } = await start();
  let release!: () => void;
  const held = new Promise<void>((done) => {
    release = done;
  });
  const calls = vi.fn<PaseoRead>(async (request) => {
    await held;
    return reader('stale', 11)(request);
  });
  plugin(calls);
  const quota = call(server.paseoApp!, '/api/paseo-quota', { headers: HOST });
  await call(server.app, '/api/refresh', { method: 'POST', headers: WRITE });
  await vi.waitFor(() => expect(calls).toHaveBeenCalledTimes(2));
  plugin(reader('fresh', 55));
  const current = await get(server.paseoApp!, '/api/paseo-quota');
  expect(JSON.stringify(current)).toContain('"usedPercent":55');
  release();
  expect((await quota).status).toBe(503);
  await server.idle!();
  expect(server.db!.prepare('SELECT id FROM paseo_agent').all()).toEqual([]);
  expect(await get(server.paseoApp!, '/api/paseo-quota')).toEqual(current);
  expect(calls).toHaveBeenCalledTimes(2);
});

it('waits for accepted operations and the background refresh they start after the last claim ends', async () => {
  let release!: () => void;
  const pending = new Promise<void>((done) => {
    release = done;
  });
  const { server, plugin } = await start({
    adapters: [
      {
        id: 'codex',
        async refresh() {
          await pending;
          return { result: 'succeeded' };
        },
      },
    ],
  });
  plugin(reader('busy', 17));
  let run!: () => void;
  const request = new Promise<void>((done) => {
    run = done;
  }).then(async () => {
    await call(server.app, '/api/refresh', {
      method: 'POST',
      headers: WRITE,
      body: JSON.stringify({ sources: ['codex'] }),
    });
  });
  server.trackManagedOperation!(request);
  plugin();
  const drained = vi.fn();
  const idle = server.idle!().then(drained);
  run();
  await request;
  await new Promise<void>((done) => setImmediate(done));
  expect(drained).not.toHaveBeenCalled();
  release();
  await idle;
  expect(drained).toHaveBeenCalledOnce();
});

it('defers the startup run until a claim and skips scheduled refresh while idle', async () => {
  vi.useFakeTimers();
  const { server, browser, open } = await start({
    scheduler: true,
    local: { env: {}, home: tempDir() },
    adapters: [],
  });
  completeSetup(server.db!, { at: NOW, timezone: TZ });
  await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
  await server.idle!();
  expect(open).not.toHaveBeenCalled();
  browser(true);
  await server.idle!();
  expect(open).toHaveBeenCalledTimes(1);
  browser(false);
  await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
  await server.idle!();
  expect(open).toHaveBeenCalledTimes(1);
  browser(true);
  await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
  await server.idle!();
  expect(open).toHaveBeenCalledTimes(2);
});
