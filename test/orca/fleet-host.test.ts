// A data Mac with several same-owner peers: any one of them may claim it, and
// only the first complete proof does.
import { generateKeyPairSync, type KeyObject } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { afterEach, expect, it, vi } from 'vitest';
import { createDataHost } from '../../plugins/orca-agent-productivity/data-host.ts';
import { isUuid, signEnrollment } from '../../plugins/orca-agent-productivity/enrollment.ts';
import { signOperation } from '../../plugins/orca-agent-productivity/request-grant.ts';

const { createServer } = vi.hoisted(() => ({ createServer: vi.fn() }));
vi.mock('node:http', () => ({ createServer }));
afterEach(() => vi.clearAllMocks());

const owner = { ID: 1, LoginName: 'owner@example.test' };
const mac = (ID: string, NodeID: number, HostName: string) => ({
  ID,
  NodeID,
  HostName,
  UserID: owner.ID,
  DNSName: ID + '.test.ts.net.',
  OS: 'macOS',
  Online: true,
  ExitNode: false,
  InNetworkMap: true,
  TailscaleIPs: ['100.65.0.' + NodeID],
});
const self = mac('host', 1, 'Mini');
const sibling = mac('sibling', 2, 'Studio');
const laptop = mac('viewer', 3, 'Laptop');
type Device = typeof laptop;
const status = {
  BackendState: 'Running',
  Self: self,
  Peer: { sibling, viewer: laptop },
  User: { '1': owner },
};
const version = '1.8.0';
const bootstrap = { method: 'GET', url: '/api/bootstrap' };
const refresh = { method: 'POST', url: '/api/refresh' };
const bootReply = { status: 200, body: JSON.stringify({ version }) };

function keyPair() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    privateKey,
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'),
  };
}
const keys = new Map([
  [sibling.ID, keyPair()],
  [laptop.ID, keyPair()],
]);

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function secretStore() {
  const map = new Map<string, string>();
  let enabled = false;
  return {
    map,
    enabled: async () => enabled,
    mark: async (value: boolean) => {
      enabled = value;
    },
    protection: async () => true,
    get: async (key: string) => map.get(key) ?? null,
    set: vi.fn(async (key: string, value: string) => {
      map.set(key, value);
    }),
  };
}

type Ports = Parameters<typeof createDataHost>[0];
type Automatic = NonNullable<Ports['automatic']>;
type Reply = { status: number; data: Record<string, unknown> };

function setup(store = secretStore()) {
  const server: EventEmitter = Object.assign(new EventEmitter(), {
    listen: () => queueMicrotask(() => server.emit('listening')),
    address: () => ({ port: 50001 }),
    close: (done: () => void) => done(),
    closeAllConnections: () => {},
  });
  createServer.mockReturnValue(server);
  const eligible = vi.fn<Automatic['eligible']>(async () => [sibling.ID, laptop.ID]);
  const publish = vi.fn<Automatic['publish']>();
  const offers = new Map<string, { hello: Record<string, string>; key: KeyObject }>();

  // What the offering device signs after its attempt's nonce is read over Orca.
  function prove(attempt: string, probe: string) {
    const line = publish.mock.calls.find(([text]) => text.split(' ')[1] === attempt)?.[0];
    const nonce = line?.split(' ')[2];
    const offer = offers.get(attempt);
    if (!isUuid(nonce) || !offer) throw Error();
    const { hostId, viewerId, publicKey } = offer.hello;
    const input = { hostId: hostId!, viewerId: viewerId!, publicKey: publicKey! };
    return signEnrollment({ ...input, version, attempt, nonce }, probe, offer.key);
  }
  const confirm = vi.fn<Automatic['confirm']>(async (_ip, _dns, attempt, probe) =>
    prove(attempt, probe),
  );
  const ports = {
    version,
    store,
    status: vi.fn<Ports['status']>(async () => status),
    whois: vi.fn<Ports['whois']>(async (ip) => {
      const peer = [sibling, laptop].find((device) => device.TailscaleIPs[0] === ip)!;
      return {
        UserProfile: owner,
        Node: {
          StableID: peer.ID,
          ID: peer.NodeID,
          User: owner.ID,
          Online: true,
          Addresses: [ip + '/32'],
        },
      };
    }),
    openRoute: vi.fn<Ports['openRoute']>(async () => ({ close: async () => {} })),
    dispatch: vi.fn<Ports['dispatch']>(async () => bootReply),
    automatic: { eligible, publish, confirm, canRecover: vi.fn(async () => true) },
  };
  const host = createDataHost(ports);

  function post(device: Device, url: string, value: unknown) {
    const body = JSON.stringify(value);
    const req = Object.assign(Readable.from([Buffer.from(body)]), {
      method: 'POST',
      url,
      socket: { remoteAddress: '127.0.0.1' },
      headersDistinct: {
        'content-type': ['application/json'],
        'content-length': [String(Buffer.byteLength(body))],
        'x-forwarded-host': ['host.test.ts.net:44691'],
        'x-forwarded-for': device.TailscaleIPs,
        'x-forwarded-proto': ['https'],
        'tailscale-user-login': [owner.LoginName],
      },
    });
    return new Promise<Reply>((resolve) => {
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        setHeader: vi.fn(),
        end(text: string) {
          resolve({ status: this.statusCode, data: JSON.parse(text) });
        },
      });
      createServer.mock.calls.at(-1)!.at(-1)(req, res);
    });
  }
  function hello(device: Device, signer = keys.get(device.ID)!) {
    return { hostId: self.ID, viewerId: device.ID, version, publicKey: signer.publicKey };
  }
  async function begin(device: Device, signer = keys.get(device.ID)!) {
    const frame = hello(device, signer);
    const { status, data } = await post(device, '/challenge', frame);
    expect(status).toBe(200);
    const { attempt } = data;
    if (!isUuid(attempt)) throw Error();
    offers.set(attempt, { hello: frame, key: signer.privateKey });
    return { attempt };
  }
  function operation(
    device: Device,
    challenge: unknown,
    request = bootstrap,
    signer = keys.get(device.ID)!,
  ) {
    const target = { hostId: self.ID, viewerId: device.ID, version };
    const frame = signOperation(target, String(challenge), request, signer.privateKey);
    return post(device, '/operation', frame);
  }
  const grantedViewer = () => JSON.parse(store.map.get('approved-viewer-v1')!).ticket.viewerId;
  const actions = { post, hello, begin, prove, operation, grantedViewer };
  return { host, ports, eligible, publish, confirm, ...actions };
}

it('lets the second candidate claim the host and denies the first from then on', async () => {
  const f = setup();
  await f.host.autoStart();
  expect(f.ports.openRoute).toHaveBeenCalledOnce();
  expect(f.host.state()).toMatchObject({ active: true, automatic: true, viewerLabel: null });

  // An offer alone locks nothing: both candidates hold live attempts.
  const early = await f.begin(sibling);
  const offer = await f.begin(laptop);
  expect((await f.post(sibling, '/enroll', offer)).status).toBe(403);
  expect(f.confirm).not.toHaveBeenCalled();

  const enrolled = await f.post(laptop, '/enroll', offer);
  expect(enrolled.status).toBe(200);
  expect(f.confirm).toHaveBeenCalledExactlyOnceWith(
    laptop.TailscaleIPs[0],
    'viewer.test.ts.net',
    offer.attempt,
    expect.any(String),
    expect.any(AbortSignal),
  );
  expect(f.grantedViewer()).toBe(laptop.ID);
  expect(f.host.state()).toMatchObject({
    automatic: false,
    remembered: true,
    viewerLabel: 'Laptop',
  });
  expect((await f.operation(laptop, enrolled.data.challenge)).status).toBe(200);

  f.publish.mockClear();
  f.ports.status.mockClear();
  f.ports.dispatch.mockClear();
  expect((await f.post(sibling, '/enroll', early)).status).toBe(403);
  expect((await f.post(sibling, '/challenge', f.hello(sibling))).status).toBe(403);
  // A claimed host refuses other addresses without spending a status check.
  expect(f.ports.status).not.toHaveBeenCalled();
  const { data } = await f.post(laptop, '/challenge', f.hello(laptop));
  expect((await f.operation(sibling, data.challenge, refresh)).status).toBe(403);
  expect(f.publish).not.toHaveBeenCalled();
  expect(f.ports.dispatch).not.toHaveBeenCalled();
  await f.host.stop();

  // The bound device survives a restart. The other candidate stays out.
  const resumed = setup(f.ports.store);
  await resumed.host.restore();
  expect((await resumed.post(sibling, '/challenge', resumed.hello(sibling))).status).toBe(403);
  expect((await resumed.post(laptop, '/challenge', resumed.hello(laptop))).status).toBe(200);
  expect(resumed.publish).not.toHaveBeenCalled();
  await resumed.host.stop();
});

it('recovers only the bound device while other peers are present', async () => {
  const f = setup();
  await f.host.autoStart();
  await f.post(laptop, '/enroll', await f.begin(laptop));
  f.eligible.mockResolvedValue(null);
  const replacement = keyPair();
  expect((await f.post(sibling, '/challenge', f.hello(sibling, replacement))).status).toBe(403);
  const offer = await f.begin(laptop, replacement);
  const enrolled = await f.post(laptop, '/enroll', offer);
  expect(enrolled.status).toBe(200);
  expect(f.grantedViewer()).toBe(laptop.ID);
  const { challenge } = enrolled.data;
  expect((await f.operation(laptop, challenge, bootstrap, replacement)).status).toBe(200);
  await f.host.stop();
});

it.each(['in turn', 'together'])('binds one of two proofs that finish %s', async (order) => {
  const f = setup();
  await f.host.autoStart();
  const gates = new Map(
    [sibling, laptop].map((device) => [
      device.TailscaleIPs[0]!,
      { entered: deferred(), finish: deferred() },
    ]),
  );
  f.confirm.mockImplementation(async (ip, _dns, attempt, probe) => {
    const gate = gates.get(ip)!;
    gate.entered.resolve();
    await gate.finish.promise;
    return f.prove(attempt, probe);
  });
  const first = f.post(sibling, '/enroll', await f.begin(sibling));
  const second = f.post(laptop, '/enroll', await f.begin(laptop));
  const [a, b] = [...gates.values()];
  await Promise.all([a!.entered.promise, b!.entered.promise]);
  b!.finish.resolve();
  if (order === 'in turn') expect((await second).status).toBe(200);
  a!.finish.resolve();
  const replies = await Promise.all([first, second]);
  const winners = [sibling, laptop].filter((_, index) => replies[index]!.status === 200);
  expect(winners).toHaveLength(1);
  expect(f.grantedViewer()).toBe(winners[0]!.ID);
  expect(f.ports.store.set).toHaveBeenCalledOnce();
  await f.host.stop();
});

it('does not bind on a forged proof', async () => {
  const f = setup();
  await f.host.autoStart();
  const forged = await f.begin(sibling);
  f.confirm.mockImplementationOnce(async (_ip, _dns, attempt, probe) => {
    const signature = f.prove(attempt, probe);
    return (signature.startsWith('A') ? 'B' : 'A') + signature.slice(1);
  });
  expect((await f.post(sibling, '/enroll', forged)).status).toBe(403);
  expect(f.ports.store.set).not.toHaveBeenCalled();
  expect((await f.post(laptop, '/enroll', await f.begin(laptop))).status).toBe(200);
  expect(f.grantedViewer()).toBe(laptop.ID);
  await f.host.stop();
});

it.each(['unknown', 'ambiguous', 'unoffered', 'impersonating', 'whois', 'host', 'status'])(
  'refuses a %s candidate without publishing a challenge',
  async (fault) => {
    const f = setup();
    await f.host.autoStart();
    let device: Device = sibling;
    let frame = f.hello(sibling);
    if (fault === 'unknown') device = { ...sibling, TailscaleIPs: ['100.65.0.9'] };
    if (fault === 'ambiguous')
      f.ports.status.mockResolvedValue({
        ...status,
        Peer: { sibling, viewer: { ...laptop, TailscaleIPs: sibling.TailscaleIPs } },
      });
    if (fault === 'unoffered') f.eligible.mockResolvedValue(laptop.ID);
    if (fault === 'impersonating') frame = f.hello(laptop);
    if (fault === 'whois') f.ports.whois.mockResolvedValue({});
    if (fault === 'host')
      f.ports.status.mockResolvedValue({ ...status, Self: { ...self, NodeID: 9 } });
    if (fault === 'status') f.ports.status.mockRejectedValue(Error('private'));
    const expected = fault === 'impersonating' ? 409 : fault === 'status' ? 503 : 403;
    expect((await f.post(device, '/challenge', frame)).status).toBe(expected);
    expect(f.publish).not.toHaveBeenCalled();
    expect(f.ports.store.set).not.toHaveBeenCalled();
    await f.host.stop();
  },
);

it('refuses an attempt after its device changes between challenge and enrollment', async () => {
  const f = setup();
  await f.host.autoStart();
  const offer = await f.begin(laptop);
  const renamed = { ...laptop, DNSName: 'renamed.test.ts.net.' };
  f.ports.status.mockResolvedValue({ ...status, Peer: { sibling, viewer: renamed } });
  expect((await f.post(laptop, '/enroll', offer)).status).toBe(403);
  expect(f.confirm).not.toHaveBeenCalled();
  expect(f.ports.store.set).not.toHaveBeenCalled();
  await f.host.stop();
});

it('keeps revocation final for every candidate, including a proof in progress', async () => {
  const f = setup();
  await f.host.autoStart();
  const entered = deferred();
  const finish = deferred();
  f.confirm.mockImplementationOnce(async (_ip, _dns, attempt, probe) => {
    entered.resolve();
    await finish.promise;
    return f.prove(attempt, probe);
  });
  const pending = f.post(laptop, '/enroll', await f.begin(laptop));
  await entered.promise;
  await f.host.revoke();
  finish.resolve();
  expect((await pending).status).not.toBe(200);
  expect([...f.ports.store.map.values()]).toEqual(['revoked']);
  await f.host.restore();
  await f.host.autoStart();
  expect(f.ports.openRoute).toHaveBeenCalledOnce();
  expect(f.host.state()).toMatchObject({ active: false, remembered: false });
});

it('keeps one listener as candidates change and releases it when none remain', async () => {
  const f = setup();
  f.eligible.mockResolvedValue(laptop.ID);
  f.ports.status.mockResolvedValueOnce({ ...status, Peer: { viewer: laptop } });
  await f.host.autoStart();
  expect(f.host.state().viewerLabel).toBe('Laptop');
  f.eligible.mockResolvedValue([sibling.ID, laptop.ID]);
  await f.host.autoStart();
  expect(f.host.state()).toMatchObject({ active: true, automatic: true, viewerLabel: null });
  await f.begin(sibling);
  expect(f.ports.openRoute).toHaveBeenCalledOnce();
  f.eligible.mockResolvedValue(null);
  await f.host.autoStart();
  expect(f.host.state().active).toBe(false);
});

it('does not open when the offered candidates differ from the current peers', async () => {
  const f = setup();
  f.eligible.mockResolvedValue([sibling.ID, 'gone']);
  await f.host.autoStart();
  expect(f.ports.openRoute).not.toHaveBeenCalled();
  expect(f.host.state().active).toBe(false);
});

it('does not claim a host for a viewer that disconnected during proof, leaving the other Mac eligible', async () => {
  const f = setup();
  await f.host.autoStart();
  try {
    const attempt = await f.begin(sibling);
    f.confirm.mockImplementationOnce(async (_ip, _dns, id, probe) => {
      f.ports.status.mockResolvedValue({ ...status, Peer: { viewer: laptop } });
      f.eligible.mockResolvedValue(laptop.ID);
      return f.prove(id, probe);
    });
    expect((await f.post(sibling, '/enroll', attempt)).status).toBe(403);
    expect(f.ports.store.set).not.toHaveBeenCalled();
    expect((await f.post(laptop, '/enroll', await f.begin(laptop))).status).toBe(200);
    expect(f.grantedViewer()).toBe(laptop.ID);
  } finally {
    await f.host.stop();
  }
});
