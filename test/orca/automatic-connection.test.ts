import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import type { RequestOptions } from 'node:https';
import { expect, it, onTestFinished, vi } from 'vitest';
import {
  automaticViewer,
  sharingSlot,
} from '../../plugins/orca-agent-productivity/automatic-host.ts';
import { createDataHost } from '../../plugins/orca-agent-productivity/data-host.ts';
import {
  folderKey,
  publisherKey,
  readEnrollmentNonce,
  type OrcaHost,
} from '../../plugins/orca-agent-productivity/discovery.ts';
import type { openRoute } from '../../plugins/orca-agent-productivity/private-route.ts';
import { accessStore } from '../../plugins/orca-agent-productivity/remembered-access.ts';
import {
  createMachines,
  serializeEnrollment,
} from '../../plugins/orca-agent-productivity/machines.ts';
import { viewerPins } from '../../plugins/orca-agent-productivity/viewer-pins.ts';
import { createViewer } from '../../plugins/orca-agent-productivity/viewer.ts';
import { viewerKeySlot } from '../../plugins/orca-agent-productivity/viewer-identity.ts';
import {
  createVerificationRoute,
  confirmViewer,
} from '../../plugins/orca-agent-productivity/verification-route.ts';

const { createServer, request } = vi.hoisted(() => ({ createServer: vi.fn(), request: vi.fn() }));
vi.mock('node:http', () => ({ createServer }));
vi.mock('node:https', () => ({ request }));

const owner = { ID: 1, LoginName: 'owner@example.test' };
const mac = (ID: string, NodeID: number) => ({
  ID,
  NodeID,
  UserID: 1,
  DNSName: ID + '.example.ts.net.',
  OS: 'macOS',
  Online: true,
  ExitNode: false,
  InNetworkMap: true,
  TailscaleIPs: ['100.65.0.' + NodeID],
});
const mini = mac('mini', 1),
  laptop = mac('laptop', 2);
const version = '1.8.0';
const signal = new AbortController().signal;
const caller = { panel: { id: 'p', surface: 'panel', contributionId: 'hq' }, signal };
function device(self: typeof mini, peer: typeof mini, routes: Map<string, EventEmitter>) {
  const secrets = new Map<string, string>();
  let enabled: boolean | null = null;
  let selection: unknown = null;
  const close = vi.fn(async () => {});
  const bind: typeof openRoute = async (_port, _target, _authority, _signal, _exit, listener) => {
    const ip = self.TailscaleIPs[0]!;
    if (routes.has(ip)) throw Error('Route already open');
    routes.set(ip, listener);
    return {
      async close() {
        if (routes.get(ip) !== listener) throw Error('Stale listener');
        routes.delete(ip);
        await close();
      },
    };
  };
  return {
    get selection() {
      return selection;
    },
    save: vi.fn(async (v: unknown) => {
      selection = v;
    }),
    read: async (key: string) => (key === sharingSlot ? enabled : selection),
    status: async () => ({
      BackendState: 'Running',
      Self: self,
      Peer: { peer },
      User: { '1': owner },
    }),
    whois: async () => ({
      UserProfile: owner,
      Node: {
        StableID: peer.ID,
        ID: peer.NodeID,
        User: 1,
        Online: peer.Online,
        Addresses: [peer.TailscaleIPs[0] + '/32'],
      },
    }),
    store: {
      protection: async () => true,
      enabled: async () => enabled === true,
      mark: async (v: boolean) => {
        enabled = v;
      },
      get: async (k: string) => secrets.get(k) ?? null,
      set: async (k: string, v: string) => {
        secrets.set(k, v);
      },
    },
    openRoute: bind,
    close,
  };
}

// Only the two sockets, CLI, protected storage and dashboard are simulated.
// Both workers exchange the real request bodies, challenge and signature.
function network(callbacks = new Map<string, typeof mini>()) {
  const routes = new Map<string, EventEmitter>();
  const paths: string[] = [];
  createServer.mockReset().mockImplementation((_options, handle) => {
    const server = Object.assign(new EventEmitter(), {
      listen: () => queueMicrotask(() => server.emit('listening')),
      address: () => ({ address: '127.0.0.1', port: 50002 }),
      close: (done: () => void) => done(),
      closeAllConnections: () => {},
    });
    return server.on('request', handle);
  });
  request
    .mockReset()
    .mockImplementation((options: RequestOptions, respond: (response: Readable) => void) => {
      const reverse = options.hostname === laptop.TailscaleIPs[0];
      return Object.assign(new EventEmitter(), {
        end(body: string) {
          paths.push(String(options.path));
          const headers = {
            'content-type': ['application/json'],
            'content-length': [String(Buffer.byteLength(body))],
          };
          const req = Object.assign(Readable.from([Buffer.from(body)]), {
            method: options.method,
            url: options.path,
            socket: { remoteAddress: '127.0.0.1' },
            headersDistinct: {
              ...headers,
              'x-forwarded-host': [options.servername + ':44691'],
              'x-forwarded-for': (reverse
                ? (callbacks.get(JSON.parse(body).attempt) ?? mini)
                : laptop
              ).TailscaleIPs,
              'x-forwarded-proto': ['https'],
              'tailscale-user-login': [owner.LoginName],
            },
          });
          const res = Object.assign(new EventEmitter(), {
            statusCode: 200,
            setHeader: vi.fn(),
            end(text: string) {
              respond(
                Object.assign(Readable.from([Buffer.from(text)]), {
                  statusCode: this.statusCode,
                  headers: { 'content-type': 'application/json' },
                  headersDistinct: { 'content-type': ['application/json'] },
                }),
              );
            },
          });
          const listener = routes.get(String(options.hostname));
          if (!listener) throw Error('Route closed');
          listener.emit('request', req, res);
        },
      });
    });
  return { routes, paths };
}

const enrollment = ['/challenge', '/enroll', '/verify', '/operation'];
const refresh = { method: 'POST', url: '/api/refresh', body: '{}' };

function connection(mode = 'paired') {
  const { paths, routes } = network();
  const remote = { ...mini };
  const peer = { ...laptop };
  const data = device(remote, peer, routes);
  const install = () => device(peer, remote, routes);
  const pluginKey = mode === 'paired git' ? publisherKey : folderKey;
  const environment: OrcaHost = {
    id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
    installationId: 'install',
    pairedDeviceId: 'device',
    pairingRevision: 1,
    runtimeId: 'runtime',
    label: 'Mini',
    tailnetHost: 'mini.example.ts.net',
    status: 'installed',
    pluginKey,
    sourceId: 'release',
  };
  const orca = {
    paired: mode !== 'paired after install',
    wrongNonce: mode === 'different challenge',
  };
  const logs: string[] = [];
  const dispatch = vi.fn<Parameters<typeof createDataHost>[0]['dispatch']>();
  const confirm = vi.fn(confirmViewer);
  let host: ReturnType<typeof createDataHost> | undefined;
  let closeLaptop: (() => Promise<void>) | undefined;

  async function startHost(build = version) {
    await host?.stop();
    dispatch.mockImplementation(async () => ({
      status: 200,
      body: JSON.stringify({ version: build, marker: 'mini only' }),
    }));
    host = createDataHost({
      ...data,
      version: build,
      dispatch,
      automatic: {
        eligible: (stop) =>
          automaticViewer(
            {
              ...data.store,
              read: data.read,
              noPairings: async () => true,
              devices: async () => [{ id: peer.ID }],
            },
            stop,
          ),
        canRecover: async () => true,
        publish: (line) => logs.push(line),
        confirm,
      },
    });
    await host.restore();
    await host.autoStart();
    return host;
  }

  async function open(screen: ReturnType<typeof install>, build = version) {
    await closeLaptop?.();
    const callback = createVerificationRoute(screen);
    const laptopHost = createDataHost({
      ...screen,
      version: build,
      dispatch,
      automatic: {
        eligible: async () => (orca.paired ? null : mini.ID),
        publish: vi.fn(),
        confirm: confirmViewer,
      },
    });
    const viewer = createViewer({
      ...screen,
      version: build,
      enroll: callback.enroll,
      read: async () => screen.selection,
      inventory: async () => ({
        complete: true,
        hosts: orca.paired ? [environment] : [],
      }),
      readNonce: (id, key, attempt, stop) =>
        readEnrollmentNonce(id, key, attempt, stop, async () => ({
          ok: true,
          result: {
            pluginKey,
            cursor: '1',
            lines:
              mode === 'no Orca access' || !orca.paired
                ? []
                : logs.map((line) => ({
                    level: 'info',
                    ts: Date.now(),
                    line: orca.wrongNonce
                      ? line.slice(0, -36) + '12345678-1234-4321-8321-123456789abc'
                      : line,
                  })),
          },
        })),
    });
    closeLaptop = async () => {
      viewer.close();
      await callback.close();
      await laptopHost.stop();
    };
    await laptopHost.autoStart();
    if (mode === 'paired after install' && !orca.paired) {
      expect(laptopHost.state().automatic).toBe(true);
      orca.paired = true;
      await laptopHost.autoStart();
      expect(screen.close).toHaveBeenCalledOnce();
    }
    expect(laptopHost.state().active).toBe(false);
    screen.close.mockClear();
    return viewer;
  }

  onTestFinished(async () => {
    await closeLaptop?.();
    await host?.stop();
    expect(routes.size).toBe(0);
  });
  const grant = accessStore(data.store).read;
  return {
    startHost,
    install,
    open,
    remote,
    peer,
    data,
    orca,
    paths,
    logs,
    dispatch,
    confirm,
    grant,
  };
}

it.each(['paired', 'paired git', 'paired after install', 'no Orca access', 'different challenge'])(
  'first connection with %s',
  async (mode) => {
    const { paths, data, install, startHost, open, logs, dispatch } = connection(mode);
    const screen = install();
    const host = await startHost();
    const viewer = await open(screen);
    expect(host.state()).toMatchObject({ active: true, automatic: true, remembered: false });
    const result = await viewer.scan(signal);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatch(/^hq-enroll-v1 [a-f\d-]{36} [a-f\d-]{36}$/);
    if (!mode.startsWith('paired')) {
      expect(result.state).not.toBe('ready');
      expect(dispatch).not.toHaveBeenCalled();
      expect(screen.save).not.toHaveBeenCalled();
      expect(await data.store.enabled()).toBe(false);
      return;
    }
    expect(result.state).toBe('ready');
    expect(paths).toEqual(enrollment);
    expect(screen.close).toHaveBeenCalledOnce();
    expect(data.close).not.toHaveBeenCalled();
    expect(host.state()).toMatchObject({ remembered: true, automatic: false });
    expect(screen.save).toHaveBeenCalledOnce();
    if (mode === 'paired git') expect(screen.selection).toMatchObject({ pluginKey: publisherKey });
    expect(dispatch).toHaveBeenCalledOnce();
    expect((await viewer.request({ method: 'GET', url: '/api/bootstrap' }, caller)).body).toContain(
      'mini only',
    );
    await host.revoke();
    await expect(
      viewer.request({ method: 'GET', url: '/api/bootstrap' }, caller),
    ).rejects.toThrow();
    expect(dispatch).toHaveBeenCalledTimes(2);
  },
);

async function connected() {
  const f = connection();
  const original = f.install();
  const host = await f.startHost();
  const viewer = await f.open(original);
  expect((await viewer.scan(signal)).state).toBe('ready');
  expect(f.paths.splice(0)).toEqual(enrollment);
  const grant = await f.grant();
  expect(grant).toMatchObject({ ticket: { hostId: mini.ID, viewerId: laptop.ID } });
  return { f, original, host, viewer, grant };
}

it('keeps the grant on upgrade and replaces only the lost laptop installation', async () => {
  const { f, original, grant } = await connected();
  const build = '1.8.1';
  await f.data.save('local');
  await f.startHost(build);
  const upgraded = await f.open(original, build);
  expect((await upgraded.scan(signal)).state).toBe('ready');
  expect(f.paths.splice(0)).toEqual(['/challenge', '/operation']);
  expect(await f.grant()).toEqual(grant);
  expect(original.save).toHaveBeenCalledOnce();
  expect(f.logs).toHaveLength(1);

  // Reinstall on the same Mac. Only Orca's pairing and the mini's state survive.
  const clean = f.install();
  expect(clean.selection).toBeNull();
  expect(await clean.store.get(viewerKeySlot)).toBeNull();
  const replacement = await f.open(clean, build);
  f.dispatch.mockClear();
  expect((await replacement.scan(signal)).state).toBe('ready');
  expect(f.paths.splice(0)).toEqual(enrollment);
  expect(f.dispatch).toHaveBeenCalledExactlyOnceWith(
    { method: 'GET', url: '/api/bootstrap' },
    expect.any(AbortSignal),
  );
  expect(f.logs).toHaveLength(2);
  const [, attempt, nonce] = f.logs[1]!.split(' ');
  expect(f.logs[0]!.split(' ')).not.toContain(attempt);
  expect(f.logs[0]!.split(' ')).not.toContain(nonce);
  const renewed = await f.grant();
  expect(renewed?.ticket).toEqual(grant?.ticket);
  expect(renewed?.publicKey).not.toBe(grant?.publicKey);
  expect(clean.save).toHaveBeenCalledOnce();
  expect((await replacement.request({ method: 'GET', url: '/api/hq' }, caller)).body).toContain(
    'mini only',
  );
  f.dispatch.mockClear();
  await replacement.request(refresh, caller);
  expect(f.dispatch).toHaveBeenCalledExactlyOnceWith(refresh, expect.any(AbortSignal));

  // A saved copy of the old installation cannot use its key or silently re-enroll.
  f.dispatch.mockClear();
  f.paths.length = 0;
  const stale = await f.open(original, build);
  expect((await stale.scan(signal)).state).not.toBe('ready');
  expect(f.paths.splice(0)).toEqual(['/challenge']);
  expect(f.dispatch).not.toHaveBeenCalled();
  expect(await f.grant()).toEqual(renewed);

  await f.startHost(build);
  const reopened = await f.open(clean, build);
  expect((await reopened.scan(signal)).state).toBe('ready');
  f.remote.Online = false;
  expect((await reopened.scan(signal)).state).toBe('unavailable');
  f.remote.Online = true;
  expect((await reopened.scan(signal)).state).toBe('ready');
  expect(f.paths).toEqual(['/challenge', '/operation', '/challenge', '/operation']);
  expect(clean.save).toHaveBeenCalledOnce();
  expect(await f.grant()).toEqual(renewed);
});

it.each(['wrong nonce', 'different device'])(
  'rejects recovery with a %s and keeps the original grant usable',
  async (fault) => {
    const { f, original, grant } = await connected();
    if (fault === 'wrong nonce') f.orca.wrongNonce = true;
    else f.peer.ID = 'other-laptop'; // Same name, IP and owner.
    const clean = f.install();
    const replacement = await f.open(clean);
    expect((await replacement.scan(signal)).state).not.toBe('ready');
    expect(f.paths).toEqual(
      fault === 'wrong nonce' ? ['/challenge', '/enroll', '/verify'] : ['/challenge'],
    );
    expect(clean.save).not.toHaveBeenCalled();
    expect(f.dispatch).toHaveBeenCalledOnce();
    expect(await f.grant()).toEqual(grant);
    f.peer.ID = laptop.ID;
    const restored = await f.open(original);
    expect((await restored.scan(signal)).state).toBe('ready');
  },
);

it('stops the viewer when Orca removes the pairing', async () => {
  const { f, viewer, grant } = await connected();
  f.orca.paired = false;
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect((await viewer.scan(signal)).state).toBe('revoked');
  expect(f.paths).toEqual([]);
  expect(await f.grant()).toEqual(grant);
});

it('honors HQ revocation during recovery and after restart', async () => {
  const { f, host } = await connected();
  f.confirm.mockImplementationOnce(async (...args) => {
    const signature = await confirmViewer(...args);
    await host.revoke();
    return signature;
  });
  const clean = f.install();
  const replacement = await f.open(clean);
  expect((await replacement.scan(signal)).state).not.toBe('ready');
  expect(f.paths).toEqual(['/challenge', '/enroll', '/verify']);
  expect(clean.save).not.toHaveBeenCalled();
  expect(await f.grant()).toBeNull();
  const restarted = await f.startHost();
  expect(restarted.state()).toMatchObject({ active: false, remembered: false });
  const fresh = await f.open(f.install());
  expect((await fresh.scan(signal)).state).not.toBe('ready');
  expect(await f.grant()).toBeNull();
  expect(f.logs).toHaveLength(2);
  expect(f.dispatch).toHaveBeenCalledOnce();
});

it('independently verifies two data Macs, opens the chosen dashboard and isolates a revocation', async () => {
  const studio = mac('studio', 3);
  const callbacks = new Map<string, typeof mini>();
  const { routes, paths } = network(callbacks);
  const screen = device(laptop, mini, routes);
  const callback = createVerificationRoute({
    ...screen,
    status: async () => ({ ...(await screen.status()), Peer: { mini, studio } }),
    whois: async (ip) =>
      device(laptop, ip === studio.TailscaleIPs[0] ? studio : mini, routes).whois(),
  });
  const enroll = serializeEnrollment(callback.enroll);
  const settings = new Map<string, unknown>();
  const pins = viewerPins({
    get: async (k) => settings.get(k) ?? null,
    set: async (k, v) => {
      settings.set(k, v);
    },
  });
  const logs = new Map<string, string[]>();
  const endpoints = [mini, studio].map((self, index) => {
    const sibling = index ? mini : studio;
    const data = device(self, laptop, routes);
    const id = (index ? '8' : '2') + '11d7917-2b77-4b9f-909a-9cf1bab71016';
    const lines: string[] = [];
    logs.set(id, lines);
    const day = '2026-12-23',
      timezone = 'UTC';
    const dispatch = vi.fn(async (op: { url: string }) => ({
      status: 200,
      body: JSON.stringify(
        op.url === '/api/bootstrap'
          ? { setupComplete: true, timezone, today: day, lookbackStart: '2026-11-01', issues: [] }
          : op.url.startsWith('/api/overview')
            ? {
                scope: {
                  start: day,
                  end: day,
                  timezone,
                  provider: 'all',
                  author: 'mine',
                  repos: [],
                },
                kpis: { rootSessions: { value: 4 + index } },
                coverage: {},
              }
            : { from: self.ID },
      ),
    }));
    const host = createDataHost({
      ...data,
      version,
      dispatch,
      status: async () => ({ ...(await data.status()), Peer: { laptop, sibling } }),
      automatic: {
        eligible: (stop) =>
          automaticViewer(
            {
              ...data.store,
              read: data.read,
              noPairings: async () => true,
              devices: async () => [{ id: sibling.ID }, { id: laptop.ID }],
            },
            stop,
          ),
        canRecover: async () => true,
        publish: (line) => lines.push(line),
        confirm: (ip, dns, attempt, probe, signal) => {
          callbacks.set(attempt, self);
          return confirmViewer(ip, dns, attempt, probe, signal);
        },
      },
    });
    const environment: OrcaHost = {
      id,
      installationId: 'installation-' + index,
      pairedDeviceId: 'paired-' + index,
      pairingRevision: 1,
      runtimeId: 'runtime-' + index,
      label: self.ID,
      tailnetHost: self.ID + '.example.ts.net',
      status: 'installed',
      pluginKey: folderKey,
      sourceId: 'build',
    };
    return { host, dispatch, environment };
  });
  const hosts = endpoints.map((e) => e.environment);
  const fleet = createMachines({
    list: async () => hosts,
    label: 'Book',
    local: async () => {
      throw Error();
    },
    create: (target) =>
      createViewer({
        target,
        version,
        store: screen.store,
        enroll,
        ...pins.forTarget(target),
        inventory: async () => ({ complete: true, hosts }),
        status: async () => ({ ...(await screen.status()), Peer: { mini, studio } }),
        readNonce: (id, key, attempt, stop) =>
          readEnrollmentNonce(id, key, attempt, stop, async () => ({
            ok: true,
            result: {
              pluginKey: key,
              cursor: '1',
              lines: logs.get(id)!.map((line) => ({ ts: Date.now(), level: 'info', line })),
            },
          })),
      }),
  });
  onTestFinished(async () => {
    fleet.reset();
    await callback.close();
    for (const { host } of endpoints) await host.stop();
    expect(routes.size).toBe(0);
  });
  for (const { host } of endpoints) await host.autoStart();
  const { machines } = await fleet.list(caller);
  const remote = machines.slice(1);
  expect(await Promise.all(remote.map((m) => fleet.summary(m.id, caller)))).toMatchObject([
    { sessions: 4 },
    { sessions: 5 },
  ]);
  expect(paths.filter((p) => p === '/verify')).toHaveLength(2);
  expect(routes.size).toBe(2);
  const chosen = await fleet.select(remote[1]!.id, caller);
  if (chosen.state !== 'ready') throw Error('Expected Studio');
  try {
    expect((await chosen.request(refresh, caller)).body).toBe('{"from":"studio"}');
    expect(endpoints[0]!.dispatch.mock.calls.some(([op]) => op.url === '/api/refresh')).toBe(false);
    await endpoints[0]!.host.revoke();
    expect((await chosen.request({ method: 'GET', url: '/api/hq' }, caller)).body).toBe(
      '{"from":"studio"}',
    );
  } finally {
    chosen.close();
  }
  const next = await fleet.list(caller);
  expect((await fleet.summary(next.machines[1]!.id, caller)).state).not.toBe('ready');
  expect(await fleet.summary(next.machines[2]!.id, caller)).toMatchObject({ sessions: 5 });
  expect(paths.filter((p) => p === '/verify')).toHaveLength(2);
});
