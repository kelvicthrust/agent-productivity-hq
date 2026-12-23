import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import type { RequestOptions } from 'node:https';
import { expect, it, vi } from 'vitest';
import { createDataHost } from '../../plugins/orca-agent-productivity/data-host.ts';
import { createViewer } from '../../plugins/orca-agent-productivity/viewer.ts';
import {
  createVerificationRoute,
  confirmViewer,
} from '../../plugins/orca-agent-productivity/verification-route.ts';
import { readEnrollmentNonce } from '../../plugins/orca-agent-productivity/discovery.ts';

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
function device(self: typeof mini, peer: typeof mini) {
  const secrets = new Map<string, string>();
  let enabled = false;
  const close = vi.fn(async () => {});
  return {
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
        Online: true,
        Addresses: [peer.TailscaleIPs[0] + '/32'],
      },
    }),
    store: {
      protection: async () => true,
      enabled: async () => enabled,
      mark: async (v: boolean) => {
        enabled = v;
      },
      get: async (k: string) => secrets.get(k) ?? null,
      set: async (k: string, v: string) => {
        secrets.set(k, v);
      },
    },
    openRoute: vi.fn(async () => ({ close })),
    close,
  };
}

// Only the two sockets, CLI, protected storage and dashboard are simulated.
// Both workers exchange the real request bodies, challenge and signature.
function network() {
  const paths: string[] = [];
  createServer.mockReset().mockImplementation(() => {
    const server = Object.assign(new EventEmitter(), {
      listen: () => queueMicrotask(() => server.emit('listening')),
      address: () => ({ address: '127.0.0.1', port: 50002 }),
      close: (done: () => void) => done(),
      closeAllConnections: () => {},
    });
    return server;
  });
  request
    .mockReset()
    .mockImplementation((options: RequestOptions, respond: (response: Readable) => void) => {
      const reverse = options.hostname === laptop.TailscaleIPs[0];
      const handle = createServer.mock.calls.at(reverse ? -1 : 0)![1];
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
              'x-forwarded-for': (reverse ? mini : laptop).TailscaleIPs,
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
          handle(req, res);
        },
      });
    });
  return paths;
}
it.each(['paired', 'paired git', 'paired after install', 'no Orca access', 'different challenge'])(
  'first connection with %s',
  async (mode) => {
    const pluginKey =
      mode === 'paired git' ? 'kelvicthrust.agent-productivity-hq' : 'local.agent-productivity-hq';
    const paths = network();
    const data = device(mini, laptop),
      screen = device(laptop, mini);
    const logs: string[] = [];
    const dispatch = vi.fn(async () => ({
      status: 200,
      body: JSON.stringify({ version, marker: 'mini only' }),
    }));
    const host = createDataHost({
      ...data,
      version,
      dispatch,
      automatic: {
        eligible: async () => laptop.ID,
        publish: (line) => logs.push(line),
        confirm: confirmViewer,
      },
    });
    const callback = createVerificationRoute(screen);
    let paired = mode !== 'paired after install';
    const laptopHost = createDataHost({
      ...screen,
      version,
      dispatch,
      automatic: {
        eligible: async () => (paired ? null : mini.ID),
        publish: vi.fn(),
        confirm: confirmViewer,
      },
    });
    const save = vi.fn(async (v: unknown) => {
      preference = v;
    });
    let preference: unknown = null;
    const viewer = createViewer({
      ...screen,
      version,
      enroll: callback.enroll,
      save,
      read: async () => preference,
      inventory: async () => ({
        complete: true,
        hosts: [
          {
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
          },
        ],
      }),
      readNonce: (id, key, attempt, stop) =>
        readEnrollmentNonce(id, key, attempt, stop, async () => ({
          ok: true,
          result: {
            pluginKey,
            cursor: '1',
            lines:
              mode === 'no Orca access'
                ? []
                : logs.map((line) => ({
                    level: 'info',
                    ts: Date.now(),
                    line: mode.startsWith('paired')
                      ? line
                      : line.slice(0, -36) + '12345678-1234-4321-8321-123456789abc',
                  })),
          },
        })),
    });
    try {
      await host.autoStart();
      await laptopHost.autoStart();
      if (!paired) {
        expect(laptopHost.state().automatic).toBe(true);
        paired = true;
        await laptopHost.autoStart();
        expect(screen.close).toHaveBeenCalledOnce();
      }
      expect(laptopHost.state().active).toBe(false);
      screen.close.mockClear();
      expect(host.state()).toMatchObject({ active: true, automatic: true, remembered: false });
      const result = await viewer.scan(signal);
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatch(/^hq-enroll-v1 [a-f\d-]{36} [a-f\d-]{36}$/);
      if (!mode.startsWith('paired')) {
        expect(result.state).not.toBe('ready');
        expect(dispatch).not.toHaveBeenCalled();
        expect(save).not.toHaveBeenCalled();
        expect(await data.store.enabled()).toBe(false);
        return;
      }
      expect(result.state).toBe('ready');
      expect(paths).toEqual(['/challenge', '/enroll', '/verify', '/operation']);
      expect(screen.close).toHaveBeenCalledOnce();
      expect(data.close).not.toHaveBeenCalled();
      expect(host.state()).toMatchObject({ remembered: true, automatic: false });
      expect(save).toHaveBeenCalledOnce();
      if (mode === 'paired git') expect(preference).toMatchObject({ pluginKey });
      expect(dispatch).toHaveBeenCalledOnce();
      expect(
        (await viewer.request({ method: 'GET', url: '/api/bootstrap' }, caller)).body,
      ).toContain('mini only');
      await host.revoke();
      await expect(
        viewer.request({ method: 'GET', url: '/api/bootstrap' }, caller),
      ).rejects.toThrow();
      expect(dispatch).toHaveBeenCalledTimes(2);
    } finally {
      viewer.close();
      await callback.close();
      await laptopHost.stop();
      await host.stop();
    }
  },
);
