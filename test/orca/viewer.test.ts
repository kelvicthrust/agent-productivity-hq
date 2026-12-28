import { createPublicKey, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { RequestOptions } from 'node:https';
import { Readable } from 'node:stream';
import { expect, it, vi } from 'vitest';
import type { OrcaHost, OrcaInventory } from '../../plugins/orca-agent-productivity/discovery.ts';
import { verifyEnrollment } from '../../plugins/orca-agent-productivity/enrollment.ts';
import { createViewer } from '../../plugins/orca-agent-productivity/viewer.ts';
import { viewerPins } from '../../plugins/orca-agent-productivity/viewer-pins.ts';
import { createRequestGrant } from '../../plugins/orca-agent-productivity/request-grant.ts';
import type { OrcaBinding } from '../../plugins/orca-agent-productivity/selection.ts';

const request = vi.hoisted(() => vi.fn());
vi.mock('node:https', () => ({ request }));

const mini: OrcaHost = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  label: 'Desk',
  runtimeId: 'runtime-one',
  installationId: 'installation-one',
  pairedDeviceId: 'device-one',
  pairingRevision: 12,
  tailnetHost: 'mini.example.ts.net',
  status: 'installed',
  pluginKey: 'local.agent-productivity-hq',
  sourceId: 'first',
};
const self = {
  ID: 'nViewer',
  NodeID: 101,
  UserID: 10,
  DNSName: 'viewer.example.ts.net.',
  OS: 'macOS',
  Online: true,
  ExitNode: false,
  TailscaleIPs: ['100.65.1.1'],
};
const mac = {
  ...self,
  ID: 'nHost',
  NodeID: 102,
  DNSName: 'mini.example.ts.net.',
  InNetworkMap: true,
  TailscaleIPs: ['100.65.1.2'],
};
const status = {
  BackendState: 'Running',
  Self: self,
  Peer: { mac },
  User: { '10': { ID: 10, LoginName: 'owner@example.test' } },
};
const binding = {
  id: mini.id,
  pairingRevision: 12,
  installationId: 'installation-one',
  pairedDeviceId: 'device-one',
  identity: 'nHost',
};
const signal = new AbortController().signal;
const caller = { panel: { id: 'one', surface: 'panel', contributionId: 'hq' }, signal };
const refresh = { method: 'POST', url: '/api/refresh', body: '{"sources":["codex"]}' };
const version = '1.8.0';
const boot = {
  setupComplete: false,
  timezone: 'UTC',
  today: '2026-12-22',
  lookbackStart: '2026-12-01',
  issues: [],
};
const accepted = { status: 202, body: '{"id":123}' };
type FakeReply = { status: number; text: string };

function fixture() {
  let privateValue: string | null = null;
  const io = {
    version,
    store: {
      protection: async () => true,
      get: async () => privateValue,
      set: async (_key: string, value: string) => {
        privateValue = value;
      },
    },
    inventory: vi.fn<(signal: AbortSignal) => Promise<OrcaInventory>>(async () => ({
      complete: true,
      hosts: [mini],
    })),
    status: vi.fn(async (): Promise<unknown> => status),
    read: vi.fn(async (): Promise<unknown> => null),
    save: vi.fn(async (saved: OrcaBinding) => {
      io.read.mockResolvedValue(saved);
    }),
  };
  const wire: { options: RequestOptions; frame: unknown }[] = [];
  const grants = new Map<string, ReturnType<typeof createRequestGrant>>();
  const intercept = vi.fn<() => FakeReply | undefined>();
  const verify = vi.fn<() => Promise<void>>(async () => {});
  request.mockImplementation((options: RequestOptions, respond: (stream: Readable) => void) => {
    const req = new EventEmitter();
    return Object.assign(req, {
      end(data: string) {
        const frame = JSON.parse(data.toString());
        wire.push({ options, frame });
        const override = intercept();
        let body: unknown;
        const address = String(options.hostname);
        if (options.path === '/challenge' && !grants.has(address)) {
          const hostId = address === '100.65.1.3' ? 'nOther' : 'nHost';
          grants.set(
            address,
            createRequestGrant(
              { hostId, viewerId: 'nViewer', version },
              createPublicKey({
                type: 'spki',
                format: 'der',
                key: Buffer.from(frame.publicKey, 'base64url'),
              }),
            ),
          );
        }
        const grant = grants.get(address)!;
        if (override) body = null;
        else if (options.path === '/challenge' || options.path === '/enroll') {
          body = { challenge: grant.challenge() };
        } else {
          const operation = grant.consume(frame);
          body =
            operation.url === '/api/bootstrap'
              ? { status: 200, body: JSON.stringify(boot) }
              : accepted;
        }
        const stream = Readable.from([Buffer.from(override?.text ?? JSON.stringify(body))]);
        const reply = Object.assign(stream, {
          statusCode: override?.status ?? 200,
          headers: { 'content-type': 'application/json' },
        });
        if (options.path === '/enroll')
          void verify().then(
            () => respond(reply),
            (error) => req.emit('error', error),
          );
        else respond(reply);
      },
    });
  });
  return { io, wire, intercept, verify, viewer: createViewer(io) };
}

type Enroll = NonNullable<Parameters<typeof createViewer>[0]['enroll']>;

function automatic() {
  const { io, intercept, wire, verify } = fixture();
  const attempt = randomUUID();
  const nonce = randomUUID();
  const probe = randomUUID();
  const offer = { status: 200, text: JSON.stringify({ attempt }) };
  intercept.mockReturnValueOnce(offer);
  const readNonce = vi.fn<NonNullable<Parameters<typeof createViewer>[0]['readNonce']>>(
    async () => nonce,
  );
  const enroll = vi.fn<Enroll>();
  const viewer = createViewer({ ...io, enroll, readNonce });
  return { viewer, io, intercept, wire, attempt, nonce, probe, offer, readNonce, enroll, verify };
}

it('binds a single probe to the paired nonce and bootstraps with the returned grant', async () => {
  const { viewer, io, wire, attempt, nonce, probe, readNonce, enroll, verify } = automatic();
  let valid = false;
  enroll.mockImplementationOnce(async (input, answer, confirm, stop) => {
    verify.mockImplementationOnce(async () => {
      const signature = await answer(probe);
      valid =
        verifyEnrollment(input, probe, signature) &&
        !verifyEnrollment({ ...input, nonce: randomUUID() }, probe, signature);
    });
    return confirm(stop);
  });
  const result = await viewer.scan(signal);
  expect(result.state).toBe('ready');
  expect(valid).toBe(true);
  expect(readNonce).toHaveBeenCalledExactlyOnceWith(
    mini.id,
    'local.agent-productivity-hq',
    attempt,
    expect.any(AbortSignal),
  );
  const [input, answer, confirm] = enroll.mock.calls[0]!;
  expect(input).toEqual({
    version,
    hostId: mac.ID,
    viewerId: self.ID,
    publicKey: expect.any(String),
    attempt,
    nonce,
  });
  expect(wire[0]!.frame).toMatchObject({ publicKey: input.publicKey });
  expect(wire.map((w) => w.options.path)).toEqual(['/challenge', '/enroll', '/operation']);
  expect(wire[1]!.frame).toEqual({ attempt });
  expect(wire[2]!.frame).toMatchObject({ request: { method: 'GET', url: '/api/bootstrap' } });
  expect(JSON.stringify(wire.map((w) => w.frame))).not.toContain(nonce);
  expect(JSON.stringify(result)).not.toContain(attempt);
  expect(io.save).toHaveBeenCalledExactlyOnceWith(binding);
  await expect(answer(randomUUID())).rejects.toThrow();
  await expect(confirm(signal)).rejects.toThrow();
  expect(wire).toHaveLength(3);
});

it('cancels the responder and rejects its late probe and confirmation after close', async () => {
  const { viewer, io, wire, enroll, probe } = automatic();
  let entered!: () => void;
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  enroll.mockImplementationOnce(async (_input, _answer, _confirm, stop) => {
    entered();
    await new Promise<void>((resolve) => stop.addEventListener('abort', () => resolve()));
  });
  const scan = viewer.scan(signal);
  await started;
  viewer.close();
  await expect(scan).rejects.toMatchObject({ name: 'AbortError' });
  const [, answer, confirm, stop] = enroll.mock.calls[0]!;
  expect(stop.aborted).toBe(true);
  await expect(answer(probe)).rejects.toThrow();
  await expect(confirm(signal)).rejects.toThrow();
  expect(wire).toHaveLength(1);
  expect(io.save).not.toHaveBeenCalled();
});

it.each([refresh, { method: 'GET', url: '/api/bootstrap' }])(
  'never enrolls on an established $method operation',
  async (operation) => {
    const { viewer, intercept, wire, offer, readNonce } = automatic();
    intercept.mockReset();
    expect((await viewer.scan(signal)).state).toBe('ready');
    intercept.mockReturnValueOnce(offer);
    await expect(viewer.request(operation, caller)).rejects.toThrow();
    expect(readNonce).not.toHaveBeenCalled();
    expect(wire).toHaveLength(3);
  },
);

it('refuses ambiguous or malformed offers before reading any logs', async () => {
  for (const data of [{ attempt: 'bad' }, { attempt: randomUUID(), challenge: randomUUID() }]) {
    const { viewer, intercept, readNonce } = automatic();
    intercept.mockReset().mockReturnValueOnce({ status: 200, text: JSON.stringify(data) });
    expect((await viewer.scan(signal)).state).not.toBe('ready');
    expect(readNonce).not.toHaveBeenCalled();
  }
});

it('does not enroll over a saved destination or regenerate a lost pinned key', async () => {
  const { viewer, io, intercept, offer, readNonce, wire } = automatic();
  intercept.mockReset();
  expect((await viewer.scan(signal)).state).toBe('ready');
  intercept.mockReturnValueOnce(offer);
  expect((await viewer.scan(signal)).state).not.toBe('ready');
  expect(readNonce).not.toHaveBeenCalled();
  io.store.get = async () => null;
  io.store.set = vi.fn();
  expect((await viewer.scan(signal)).state).toBe('locked');
  expect(io.store.set).not.toHaveBeenCalled();
  expect(wire).toHaveLength(3);
});

it('can recover a lost viewer key by deliberately selecting a Mac for manual pairing', async () => {
  const { viewer, io, intercept } = fixture();
  io.read.mockResolvedValue(binding);
  const locked = await viewer.scan(signal);
  expect(locked.state).toBe('locked');
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 202, text: '{"pending":true}' });
  expect((await viewer.choose(locked.hosts[0]!.id, signal)).state).toBe('pending');
  expect(io.save).not.toHaveBeenCalled();
});

it('rejects a competing installation before the log read or after it returns', async () => {
  for (const before of [true, false]) {
    const { viewer, io, readNonce, enroll, wire } = automatic();
    const competing = {
      complete: true,
      hosts: [mini, { ...mini, id: randomUUID(), tailnetHost: 'other.example.ts.net' }],
    };
    if (before) {
      io.inventory.mockResolvedValueOnce({ complete: true, hosts: [mini] });
      io.inventory.mockResolvedValue(competing);
    } else {
      readNonce.mockImplementationOnce(async () => {
        io.inventory.mockResolvedValue(competing);
        return randomUUID();
      });
    }
    expect((await viewer.scan(signal)).state).not.toBe('ready');
    expect(readNonce).toHaveBeenCalledTimes(before ? 0 : 1);
    expect(enroll).not.toHaveBeenCalled();
    expect(wire).toHaveLength(1);
  }
});

it('keeps a folder pin from sending a challenge to a published install', async () => {
  const { io, viewer, wire } = fixture();
  io.read.mockResolvedValue(binding);
  io.inventory.mockResolvedValue({
    complete: true,
    hosts: [{ ...mini, pluginKey: 'kelvicthrust.agent-productivity-hq' }],
  });
  expect((await viewer.scan(signal)).state).toBe('changed');
  expect(wire).toHaveLength(0);
  expect(io.save).not.toHaveBeenCalled();
});

it('rechecks the installation after loading the protected key before a challenge', async () => {
  const { io, viewer, wire } = fixture();
  io.inventory
    .mockResolvedValueOnce({ complete: true, hosts: [mini] })
    .mockResolvedValue({ complete: true, hosts: [{ ...mini, sourceId: 'changed' }] });
  expect((await viewer.scan(signal)).state).toBe('changed');
  expect(wire).toHaveLength(0);
  expect(io.save).not.toHaveBeenCalled();
});

it('rejects source changes on either side of a published challenge read', async () => {
  for (const before of [true, false]) {
    const { viewer, io, readNonce, enroll, attempt } = automatic();
    const pluginKey = 'kelvicthrust.agent-productivity-hq' as const;
    const host = { ...mini, pluginKey };
    const initial = { complete: true, hosts: [host] };
    const changed = { complete: true, hosts: [{ ...host, sourceId: 'changed' }] };
    if (before)
      io.inventory
        .mockResolvedValueOnce(initial)
        .mockResolvedValueOnce(initial)
        .mockResolvedValue(changed);
    else {
      io.inventory.mockResolvedValue(initial);
      readNonce.mockImplementationOnce(async () => {
        io.inventory.mockResolvedValue(changed);
        return randomUUID();
      });
    }
    expect((await viewer.scan(signal)).state).toBe('changed');
    if (before) expect(readNonce).not.toHaveBeenCalled();
    else
      expect(readNonce).toHaveBeenCalledExactlyOnceWith(
        mini.id,
        pluginKey,
        attempt,
        expect.any(AbortSignal),
      );
    expect(enroll).not.toHaveBeenCalled();
    expect(io.save).not.toHaveBeenCalled();
  }
});

it('blocks source drift before a request but retains a folder pin across upgrades', async () => {
  const { io, viewer, wire } = fixture();
  expect((await viewer.scan(signal)).state).toBe('ready');
  io.inventory.mockResolvedValue({ complete: true, hosts: [{ ...mini, sourceId: 'next' }] });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(2);
  expect((await createViewer(io).scan(signal)).state).toBe('ready');
  expect(io.save).toHaveBeenCalledExactlyOnceWith(binding);
});

it('rechecks the protected key at callback time and pairing after confirmation', async () => {
  for (const rotate of [true, false]) {
    const { viewer, io, enroll, wire, probe } = automatic();
    enroll.mockImplementationOnce(async (_input, answer, confirm, stop) => {
      if (rotate) io.store.get = async () => null;
      await answer(probe);
      const reply = await confirm(stop);
      io.inventory.mockResolvedValue({ complete: true, hosts: [{ ...mini, pairingRevision: 13 }] });
      return reply;
    });
    expect((await viewer.scan(signal)).state).not.toBe('ready');
    expect(io.save).not.toHaveBeenCalled();
    expect(wire).toHaveLength(rotate ? 1 : 2);
  }
});

it('requires the callback and the exact successful confirmation before any operation', async () => {
  for (const failure of ['no callback', 'substitution', 'redirect', 'invalid challenge']) {
    const { viewer, io, intercept, enroll, wire, probe } = automatic();
    if (failure === 'redirect') intercept.mockReturnValueOnce({ status: 302, text: '{}' });
    if (failure === 'invalid challenge')
      intercept.mockReturnValueOnce({ status: 200, text: '{"challenge":"invalid"}' });
    enroll.mockImplementationOnce(async (_input, answer, confirm, stop) => {
      if (failure !== 'no callback') await answer(probe);
      const reply = await confirm(stop);
      if (failure === 'substitution') return { state: 'ok', data: { challenge: randomUUID() } };
      return reply;
    });
    expect((await viewer.scan(signal)).state).not.toBe('ready');
    expect(io.save).not.toHaveBeenCalled();
    expect(wire.map((w) => w.options.path)).toEqual(['/challenge', '/enroll']);
  }
});

it('uses direct pinned TLS and signed dashboard operations, never exposing routing details to the panel', async () => {
  const { viewer, wire, io } = fixture();
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(0);
  const result = await viewer.scan(signal);
  expect(result).toStrictEqual({
    state: 'ready',
    label: 'Desk',
    id: expect.any(String),
    hosts: [{ id: expect.any(String), label: 'Desk' }],
    bootstrap: JSON.stringify(boot),
  });
  expect(JSON.stringify(result)).not.toMatch(/example|installation|nHost|nViewer|211d7917/);
  expect(io.save).toHaveBeenCalledExactlyOnceWith(binding);
  expect(await viewer.request(refresh, caller)).toEqual(accepted);
  expect(wire.map((w) => w.options.path)).toEqual([
    '/challenge',
    '/operation',
    '/challenge',
    '/operation',
  ]);
  expect(wire[0]!.frame).toEqual({
    version,
    hostId: 'nHost',
    viewerId: 'nViewer',
    publicKey: expect.any(String),
  });
  expect(wire[1]!.frame).toMatchObject({ request: { method: 'GET', url: '/api/bootstrap' } });
  expect(wire[3]!.frame).toMatchObject({ request: refresh });
  for (const { options } of wire)
    expect(options).toMatchObject({
      hostname: '100.65.1.2',
      servername: 'mini.example.ts.net',
      agent: false,
      rejectUnauthorized: true,
      method: 'POST',
      port: 44691,
      headers: {
        Host: 'mini.example.ts.net:44691',
        'Content-Type': 'application/json',
        'Content-Length': expect.any(Number),
      },
    });
});

it('returns the bootstrap from its one signed read and still sends later reads to the host', async () => {
  const { viewer, wire } = fixture();
  const operations = () => wire.filter((w) => w.options.path === '/operation');
  expect(await viewer.scan(signal)).toMatchObject({
    state: 'ready',
    bootstrap: JSON.stringify(boot),
  });
  expect(operations()).toHaveLength(1);
  const later = await viewer.request({ method: 'GET', url: '/api/bootstrap' }, caller);
  expect(later.body).toBe(JSON.stringify(boot));
  expect(operations()).toHaveLength(2);
});

it('omits a bootstrap too large to share the connection reply', async () => {
  const { viewer, intercept, wire } = fixture();
  const body = JSON.stringify({ ...boot, issues: [{ label: 'x'.repeat(64 * 1024) }] });
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 200, text: JSON.stringify({ status: 200, body }) });
  const result = await viewer.scan(signal);
  expect(result.state).toBe('ready');
  expect(result).not.toHaveProperty('bootstrap');
  expect(wire).toHaveLength(2);
});

it.each(['pending approval', 'failed save', 'pairing changed during save'])(
  'keeps the bootstrap from the panel on %s',
  async (failure) => {
    const { viewer, io, intercept } = fixture();
    if (failure === 'pending approval')
      intercept
        .mockReturnValueOnce(undefined)
        .mockReturnValueOnce({ status: 202, text: '{"pending":true}' });
    if (failure === 'failed save') io.save.mockRejectedValueOnce(new Error());
    if (failure === 'pairing changed during save')
      io.save.mockImplementationOnce(async (saved) => {
        io.read.mockResolvedValue(saved);
        io.inventory.mockResolvedValue({
          complete: true,
          hosts: [{ ...mini, pairingRevision: 13 }],
        });
      });
    const result = await viewer.scan(signal);
    expect(result.state).not.toBe('ready');
    expect(result).not.toHaveProperty('bootstrap');
  },
);

it('requires an offered choice when multiple hosts are installed, and rechecks the selected pairing', async () => {
  const { viewer, io, wire } = fixture();
  const other = {
    ...mini,
    id: '35b2ee83-0095-491b-9635-467b8c50ce42',
    tailnetHost: 'other.example.ts.net',
    label: 'Other',
  };
  io.inventory.mockResolvedValue({ complete: true, hosts: [mini, other] });
  io.status.mockResolvedValue({
    ...status,
    Peer: {
      mac,
      second: {
        ...mac,
        ID: 'nOther',
        NodeID: 103,
        DNSName: 'other.example.ts.net.',
        TailscaleIPs: ['100.65.1.3'],
      },
    },
  });
  const scan = await viewer.scan(signal);
  expect(scan.state).toBe('choose');
  expect(wire).toHaveLength(0);
  expect((await viewer.choose('https://spoof', signal)).state).not.toBe('ready');
  const next = await viewer.scan(signal);
  const choice = next.hosts.find((host) => host.label === 'Desk')!;
  expect((await viewer.choose(choice.id, signal)).state).toBe('ready');
  expect(io.save).toHaveBeenCalledExactlyOnceWith(binding);
  expect((await viewer.choose(choice.id, signal)).state).not.toBe('ready');
});

it('discards stale preflight and prevents stale writes after a target change', async () => {
  const { io, viewer, wire } = fixture();
  await viewer.scan(signal);
  io.inventory
    .mockResolvedValueOnce({ complete: true, hosts: [mini] })
    .mockResolvedValue({ complete: true, hosts: [{ ...mini, pairingRevision: 13 }] });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire.filter((w) => w.options.path === '/operation')).toHaveLength(1);
  expect(io.save).toHaveBeenCalledTimes(1);
});

it('does not auto-select a replacement or send to unverified devices', async () => {
  const { io, viewer, wire } = fixture();
  io.read.mockResolvedValueOnce({ ...binding, identity: 'nOther' });
  expect((await viewer.scan(signal)).state).toBe('changed');
  io.status.mockResolvedValue({ ...status, Peer: { mac: { ...mac, UserID: 42 } } });
  expect((await viewer.scan(signal)).state).toBe('unverified');
  expect(wire).toHaveLength(0);
  expect(io.save).not.toHaveBeenCalled();
});

it.each([
  [403, 'unverified'],
  [409, 'changed'],
  [503, 'unavailable'],
  [302, 'unavailable'],
] as const)('refuses HTTP %i without retrying or following redirects', async (code, state) => {
  const { viewer, wire, intercept, io } = fixture();
  intercept.mockReturnValueOnce({ status: code, text: 'private' });
  expect((await viewer.scan(signal)).state).toBe(state);
  expect(wire).toHaveLength(1);
  expect(io.save).not.toHaveBeenCalled();
});

it.each([
  'x'.repeat(1024 * 1024 + 1),
  JSON.stringify({ status: 200, body: JSON.stringify({ ...boot, version: 'old' }) }),
  JSON.stringify({ status: 200, body: JSON.stringify({ ...boot, paseoManaged: true }) }),
  JSON.stringify({ status: 200, body: '{"version":"old","version":"1.8.0"}' }),
  JSON.stringify({ status: 200, body: JSON.stringify({ ...boot, issues: [{ id: 1 }] }) }),
  JSON.stringify({ status: 200, body: JSON.stringify({ ...boot, today: '2026-02-30' }) }),
  JSON.stringify({ status: 202, body: JSON.stringify(boot) }),
  '{}',
])('rejects malformed and oversized responses before persistence', async (text) => {
  const { viewer, io, intercept } = fixture();
  intercept.mockReturnValueOnce(undefined).mockReturnValueOnce({ status: 200, text });
  expect((await viewer.scan(signal)).state).not.toBe('ready');
  expect(io.save).not.toHaveBeenCalled();
});

it('discards a late discovery after close with no effects', async () => {
  const { viewer, io, wire } = fixture();
  let resolve!: (inventory: OrcaInventory) => void;
  io.inventory.mockReturnValueOnce(
    new Promise<OrcaInventory>((done) => {
      resolve = done;
    }),
  );
  const scan = viewer.scan(signal);
  viewer.close();
  resolve({ complete: true, hosts: [mini] });
  await expect(scan).rejects.toMatchObject({ name: 'AbortError' });
  expect(wire).toHaveLength(0);
  expect(io.save).not.toHaveBeenCalled();
});

it('drops a late reply when the mini is unpaired and never retries an uncertain write', async () => {
  const { viewer, io, wire } = fixture();
  await viewer.scan(signal);
  const live = { complete: true, hosts: [mini] };
  io.inventory
    .mockResolvedValueOnce(live)
    .mockResolvedValueOnce(live)
    .mockResolvedValueOnce({ complete: true, hosts: [] });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire.filter((w) => w.options.path === '/operation')).toHaveLength(2);
  expect(io.save).toHaveBeenCalledTimes(1);
});

it('rechecks stored preferences before signing a refresh', async () => {
  const { viewer, io, wire } = fixture();
  await viewer.scan(signal);
  io.read.mockResolvedValueOnce(binding).mockResolvedValueOnce(null);
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire.filter((w) => w.options.path === '/operation')).toHaveLength(1);
});
it('retains the approved viewer identity after restart, never writes a preference before approval', async () => {
  const { io, viewer, wire, intercept } = fixture();
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 202, text: '{"pending":true}' });
  expect(await viewer.scan(signal)).toMatchObject({
    state: 'pending',
    fingerprint: expect.any(String),
  });
  expect(io.save).not.toHaveBeenCalled();
  viewer.close();
  const next = createViewer(io);
  expect((await next.scan(signal)).state).toBe('ready');
  expect(wire[2]!.frame).toEqual(wire[0]!.frame);
});
it('does not contact a host without protected viewer keys', async () => {
  const { io, viewer, wire } = fixture();
  io.store.protection = async () => false;
  expect((await viewer.scan(signal)).state).toBe('locked');
  expect(wire).toHaveLength(0);
});
it.each(['mini.example.ts.net', '100.65.1.2'])(
  'waits for a sleeping data Mac after reinstall with no saved selection (%s)',
  async (tailnetHost) => {
    const { io, viewer, wire } = fixture();
    io.inventory.mockResolvedValue({ complete: true, hosts: [{ ...mini, tailnetHost }] });
    io.status.mockResolvedValueOnce({ ...status, Peer: { mac: { ...mac, Online: false } } });
    expect((await viewer.scan(signal)).state).toBe('unavailable');
    expect(wire).toHaveLength(0);
    expect(io.save).not.toHaveBeenCalled();
    expect((await viewer.scan(signal)).state).toBe('ready');
    expect(io.save).toHaveBeenCalledOnce();
  },
);
it('waits for a sleeping pinned Mac and reconnects without sending to another device', async () => {
  const { io, viewer, wire } = fixture();
  await viewer.scan(signal);
  io.status.mockResolvedValueOnce({ ...status, Peer: { mac: { ...mac, Online: false } } });
  expect((await viewer.scan(signal)).state).toBe('unavailable');
  expect(wire).toHaveLength(2);
  expect((await viewer.scan(signal)).state).toBe('ready');
  expect(io.save).toHaveBeenCalledOnce();
});

it('shares inventory checks across a burst while signing each operation separately', async () => {
  const { io, viewer, wire } = fixture();
  await viewer.scan(signal);
  io.inventory.mockClear();
  const burst = Array.from({ length: 64 }, () => viewer.request(refresh, caller));
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  const replies = await Promise.all(burst);
  expect(replies).toHaveLength(64);
  expect(replies.every((r) => r.status === accepted.status)).toBe(true);
  expect(wire).toHaveLength(130);
  expect(io.inventory.mock.calls.length >= 3 && io.inventory.mock.calls.length <= 6).toBe(true);
});

it('rejects client routing fields and protected key loss without contacting the host', async () => {
  const { io, viewer, wire } = fixture();
  await viewer.scan(signal);
  await expect(viewer.request({ ...refresh, host: mini.id }, caller)).rejects.toThrow();
  await expect(viewer.request({ method: 'GET', url: '/api/health' }, caller)).rejects.toThrow();
  io.store.protection = async () => false;
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(2);
});

it('rejects a changed owner even if both Tailscale machines still share a user', async () => {
  const { io, viewer, wire } = fixture();
  await viewer.scan(signal);
  io.status.mockResolvedValue({
    ...status,
    Self: { ...self, UserID: 11 },
    Peer: { mac: { ...mac, UserID: 11 } },
    User: { '11': { ID: 11, LoginName: 'other@example.test' } },
  });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(2);
});

it('accepts large dashboard results and rejects ambiguous replies without retry', async () => {
  const { viewer, wire, intercept } = fixture();
  await viewer.scan(signal);
  const large = { status: 200, body: JSON.stringify({ data: 'x'.repeat(512 * 1024) }) };
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 200, text: JSON.stringify(large) });
  expect(await viewer.request({ method: 'GET', url: '/api/overview' }, caller)).toEqual(large);
  intercept.mockReturnValueOnce(undefined).mockReturnValueOnce({
    status: 200,
    text: '{"status":200,"status":201,"body":"{}"}',
  });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(6);
});

it('drops outstanding results when a new selection starts', async () => {
  const { viewer, wire, intercept } = fixture();
  const result = await viewer.scan(signal);
  let switched!: ReturnType<typeof viewer.choose>;
  intercept.mockReturnValueOnce(undefined).mockImplementationOnce(() => {
    switched = viewer.choose(result.hosts[0]!.id, signal);
    return undefined;
  });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect((await switched).state).toBe('ready');
  expect(wire).toHaveLength(6);
});

it('cancels in-flight discovery when the last consumer closes', async () => {
  const { viewer, io } = fixture();
  let started!: (signal: AbortSignal) => void;
  const scanning = new Promise<AbortSignal>((resolve) => {
    started = resolve;
  });
  io.inventory.mockImplementationOnce(async (stop) => {
    started(stop);
    await new Promise<void>((resolve) => stop.addEventListener('abort', () => resolve()));
    return { complete: false, hosts: [] };
  });
  const result = viewer.scan(signal);
  const stop = await scanning;
  viewer.close();
  await expect(result).rejects.toThrow();
  expect(stop.aborted).toBe(true);
});

it('rejects ambiguous route metadata and invalid pairing revisions before any challenge', async () => {
  const { viewer, io, wire } = fixture();
  io.inventory.mockResolvedValueOnce({ complete: true, hosts: [{ ...mini, pairingRevision: 0 }] });
  expect((await viewer.scan(signal)).state).toBe('unverified');
  io.read.mockResolvedValue(binding);
  io.inventory.mockResolvedValue({
    complete: true,
    hosts: [
      mini,
      { ...mini, id: '35b2ee83-0095-491b-9635-467b8c50ce42', tailnetHost: '100.65.1.2' },
    ],
  });
  expect((await viewer.scan(signal)).state).toBe('unverified');
  expect(wire).toHaveLength(0);
});

it('refuses malformed pending metadata and a pending response to an established write', async () => {
  const { viewer, io, wire, intercept } = fixture();
  intercept.mockReturnValueOnce(undefined).mockReturnValueOnce({ status: 202, text: '{}' });
  expect((await viewer.scan(signal)).state).not.toBe('pending');
  expect(io.save).not.toHaveBeenCalled();
  expect((await viewer.scan(signal)).state).toBe('ready');
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 202, text: '{"pending":true}' });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(6);
});
it('offers the single eligible Mac without connecting or saving when managing destinations', async () => {
  const { io, viewer, wire } = fixture();
  const options = await viewer.list(signal);
  expect(options.state).toBe('choose');
  expect(options.hosts).toHaveLength(1);
  expect(io.save).not.toHaveBeenCalled();
  expect(wire).toHaveLength(0);
  expect((await viewer.choose(options.hosts[0]!.id, signal)).state).toBe('ready');
});
it('revalidates a displayed offer while automatic reconnect is awaiting a challenge', async () => {
  const { viewer, io, intercept } = fixture();
  const options = await viewer.list(signal);
  const choice = options.hosts[0]!.id;
  let selected!: ReturnType<typeof viewer.choose>;
  intercept.mockImplementationOnce(() => {
    selected = viewer.choose(choice, signal);
    return { status: 503, text: '{}' };
  });
  await expect(viewer.scan(signal)).rejects.toThrow();
  expect((await selected).state).toBe('ready');
  expect(io.save).toHaveBeenCalledExactlyOnceWith(binding);
  expect((await viewer.choose(choice, signal)).state).not.toBe('ready');
});
it('shares one retry across pending challenge and operation failures', async () => {
  const { viewer, intercept, wire } = fixture();
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 202, text: '{"pending":true}' });
  const result = await viewer.scan(signal);
  if (result.state !== 'pending') throw Error();
  intercept
    .mockReturnValueOnce({ status: 503, text: '{}' })
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 403, text: '{}' });
  expect((await viewer.choose(result.id!, signal)).state).toBe('unverified');
  expect(wire).toHaveLength(5);
});
it('bounds a fresh bootstrap retry to a pending choice and never repeats a write', async () => {
  const { viewer, intercept, wire } = fixture();
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 202, text: '{"pending":true}' });
  const result = await viewer.scan(signal);
  if (result.state !== 'pending') throw Error();
  intercept
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 403, text: '{}' })
    .mockReturnValueOnce(undefined)
    .mockReturnValueOnce({ status: 403, text: '{}' });
  expect((await viewer.choose(result.id!, signal)).state).toBe('unverified');
  expect(wire).toHaveLength(6);
  expect(wire[3]!.frame).not.toEqual(wire[5]!.frame);
});

const office: OrcaHost = {
  ...mini,
  id: '35b2ee83-0095-491b-9635-467b8c50ce42',
  label: 'Office',
  runtimeId: 'runtime-two',
  installationId: 'installation-two',
  pairedDeviceId: 'device-two',
  tailnetHost: 'other.example.ts.net',
};
const officeMac = {
  ...mac,
  ID: 'nOther',
  NodeID: 103,
  DNSName: 'other.example.ts.net.',
  TailscaleIPs: ['100.65.1.3'],
};
const twoMacs = { ...status, Peer: { mac, officeMac } };

function memory() {
  const data = new Map<string, unknown>();
  return {
    get: async (key: string) => structuredClone(data.get(key) ?? null),
    set: async (key: string, value: unknown) => {
      data.set(key, structuredClone(value));
    },
  };
}

function multiple() {
  const base = fixture();
  base.io.inventory.mockResolvedValue({ complete: true, hosts: [mini, office] });
  base.io.status.mockResolvedValue(twoMacs);
  const pins = viewerPins(memory());
  const open = (target: OrcaHost) =>
    createViewer({ ...base.io, target, ...pins.forTarget(target) });
  return { ...base, pins, open };
}

it('connects and pins each listed Mac separately while others stay eligible', async () => {
  const { open, pins } = multiple();
  const first = await open(mini).scan(signal);
  expect(first).toMatchObject({ state: 'ready', label: 'Desk', bootstrap: JSON.stringify(boot) });
  expect(first.hosts.map(({ label }) => label)).toEqual(['Desk']);
  expect(await open(office).scan(signal)).toMatchObject({ state: 'ready', label: 'Office' });
  expect((await open(mini).scan(signal)).state).toBe('ready');
  expect(await pins.forTarget(mini).read()).toEqual(binding);
  expect(await pins.forTarget(office).read()).toMatchObject({ id: office.id, identity: 'nOther' });
});

it('keeps one Mac usable while another is offline', async () => {
  const { io, open, wire } = multiple();
  io.inventory.mockResolvedValue({
    complete: false,
    hosts: [mini, { ...office, status: 'unavailable' }],
  });
  io.status.mockResolvedValue({
    ...status,
    Peer: { mac, officeMac: { ...officeMac, Online: false } },
  });
  expect((await open(mini).scan(signal)).state).toBe('ready');
  expect((await open(office).scan(signal)).state).toBe('unavailable');
  expect(wire.every(({ options }) => options.hostname === '100.65.1.2')).toBe(true);
});

it('enrolls a fresh target with another Mac present', async () => {
  const { io, enroll, readNonce, probe, attempt } = automatic();
  io.inventory.mockResolvedValue({ complete: true, hosts: [mini, office] });
  io.status.mockResolvedValue(twoMacs);
  enroll.mockImplementationOnce(async (_input, answer, confirm, stop) => {
    await answer(probe);
    return confirm(stop);
  });
  const viewer = createViewer({ ...io, enroll, readNonce, target: mini });
  expect((await viewer.scan(signal)).state).toBe('ready');
  expect(readNonce).toHaveBeenCalledExactlyOnceWith(
    mini.id,
    'local.agent-productivity-hq',
    attempt,
    expect.any(AbortSignal),
  );
  expect(io.save).toHaveBeenCalledExactlyOnceWith(binding);
});

it.each([
  { tailnetHost: '100.65.1.2' },
  { tailnetHost: 'mini.example.ts.net' },
  { installationId: 'installation-one' },
  { pairedDeviceId: 'device-one' },
  { runtimeId: 'runtime-one' },
  { id: mini.id },
])('refuses a target that another row also names (%o)', async (alias) => {
  const { io, wire } = multiple();
  io.inventory.mockResolvedValue({
    complete: true,
    hosts: [mini, { ...office, status: 'unavailable', ...alias }],
  });
  expect((await createViewer({ ...io, target: mini }).scan(signal)).state).toBe('unverified');
  expect(wire).toHaveLength(0);
  expect(io.save).not.toHaveBeenCalled();
});

it.each(['missing', 'disabled', 'incompatible', 'unverified', 'unavailable'] as const)(
  'reports a %s target without choosing another Mac',
  async (state) => {
    const { io, wire } = multiple();
    io.inventory.mockResolvedValue({
      complete: false,
      hosts: [{ ...mini, status: state }, office],
    });
    expect((await createViewer({ ...io, target: mini }).scan(signal)).state).toBe(state);
    expect(wire).toHaveLength(0);
  },
);

it('refuses a changed or removed target, a foreign pin and any manual choice', async () => {
  const { io, wire } = multiple();
  const viewer = createViewer({ ...io, target: mini });
  io.inventory.mockResolvedValueOnce({
    complete: true,
    hosts: [{ ...mini, pairingRevision: 13 }, office],
  });
  expect(await viewer.scan(signal)).toEqual({ state: 'changed', hosts: [] });
  io.inventory.mockResolvedValueOnce({ complete: true, hosts: [office] });
  expect(await viewer.scan(signal)).toEqual({ state: 'revoked', hosts: [] });
  io.read.mockResolvedValue({ ...binding, id: office.id });
  expect((await viewer.scan(signal)).state).toBe('changed');
  io.read.mockResolvedValue('local');
  expect((await viewer.scan(signal)).state).toBe('unverified');
  expect((await viewer.choose('any', signal)).state).toBe('unverified');
  expect((await viewer.list(signal)).state).toBe('unverified');
  expect(wire).toHaveLength(0);
  expect(io.save).not.toHaveBeenCalled();
});

it('stops replies once the connected target becomes ambiguous', async () => {
  const { io, wire } = multiple();
  const viewer = createViewer({ ...io, target: mini });
  expect((await viewer.scan(signal)).state).toBe('ready');
  io.inventory.mockResolvedValue({
    complete: true,
    hosts: [mini, { ...office, installationId: mini.installationId }],
  });
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(2);
});

it('drops a reply when an endpoint alias appears while it is awaited', async () => {
  const { io, wire, intercept } = multiple();
  const viewer = createViewer({ ...io, target: mini });
  // Let the challenge through, then list the alias while the operation is in flight.
  const aliasDuringOperation = () =>
    intercept.mockReturnValueOnce(undefined).mockImplementationOnce(() => {
      io.inventory.mockResolvedValue({
        complete: true,
        hosts: [mini, { ...office, status: 'unavailable', tailnetHost: '100.65.1.2' }],
      });
      return undefined;
    });
  aliasDuringOperation();
  const first = await viewer.scan(signal);
  expect(first.state).toBe('unverified');
  expect(first).not.toHaveProperty('bootstrap');
  expect(io.save).not.toHaveBeenCalled();
  expect(wire).toHaveLength(2);
  io.inventory.mockResolvedValue({ complete: true, hosts: [mini, office] });
  expect((await viewer.scan(signal)).state).toBe('ready');
  aliasDuringOperation();
  await expect(viewer.request(refresh, caller)).rejects.toThrow();
  expect(wire).toHaveLength(6);
});

it('blocks a new endpoint that resolves to another pin before any challenge', async () => {
  const { pins, io, open, wire } = multiple();
  await pins.forTarget(mini).save(binding);
  const alias = { ...office, tailnetHost: mini.tailnetHost };
  io.inventory.mockResolvedValue({ complete: true, hosts: [alias] });
  expect((await open(alias).scan(signal)).state).toBe('changed');
  expect(wire).toHaveLength(0);
});
it('never generates a fresh viewer key while another pairing is pinned', async () => {
  const { pins, io, open, wire } = multiple();
  await pins.forTarget(mini).save(binding);
  const set = vi.spyOn(io.store, 'set');
  expect((await open(office).scan(signal)).state).toBe('locked');
  expect(set).not.toHaveBeenCalled();
  expect(wire).toHaveLength(0);
});
