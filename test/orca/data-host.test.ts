import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createViewer } from '../../plugins/orca-agent-productivity/viewer.ts';
import { createDataHost } from '../../plugins/orca-agent-productivity/data-host.ts';
import { isUuid, signEnrollment } from '../../plugins/orca-agent-productivity/enrollment.ts';
import { signOperation } from '../../plugins/orca-agent-productivity/request-grant.ts';

const { createServer, request } = vi.hoisted(() => ({ createServer: vi.fn(), request: vi.fn() }));
vi.mock('node:https', () => ({ request }));
vi.mock('node:http', () => ({ createServer }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const owner = { ID: 1, LoginName: 'owner@example.test' };
const self = {
  ID: 'host',
  NodeID: 2,
  UserID: 1,
  HostName: 'Mini',
  DNSName: 'mini.test.ts.net.',
  OS: 'macOS',
  Online: true,
  ExitNode: false,
  TailscaleIPs: ['100.65.0.1'],
};
const peer = {
  ...self,
  ID: 'viewer',
  HostName: 'Laptop',
  NodeID: 3,
  DNSName: 'viewer.test.ts.net.',
  InNetworkMap: true,
  TailscaleIPs: ['100.65.0.2'],
};
const status = {
  BackendState: 'Running',
  Self: self,
  Peer: { viewer: peer },
  User: { '1': owner },
};
const whois = {
  Node: { StableID: 'viewer', ID: 3, User: 1, Online: true, Addresses: ['100.65.0.2/32'] },
  UserProfile: owner,
};
const target = { hostId: 'host', viewerId: 'viewer', version: '1.8.0' };
const authority = 'mini.test.ts.net:44691';
const key = generateKeyPairSync('ed25519');
function greeting(signer: typeof key) {
  return {
    ...target,
    publicKey: signer.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'),
  };
}
const hello = greeting(key);
const refresh = { method: 'POST', url: '/api/refresh' };
const bootstrap = { method: 'GET', url: '/api/bootstrap' };
const bootReply = { status: 200, body: JSON.stringify({ version: target.version }) };
const accepted = { status: 202, body: '{"id":123}' };
type Reply = { status: number; data: Record<string, unknown> };

function secretStore() {
  const map = new Map<string, string>();
  let enabled = false;
  return {
    map,
    enabled: async () => enabled,
    mark: async (value: boolean) => {
      enabled = value;
    },
    protection: vi.fn(async () => true),
    get: vi.fn(async (key: string) => map.get(key) ?? null),
    set: vi.fn(async (key: string, value: string) => {
      map.set(key, value);
    }),
  };
}
type Automatic = NonNullable<Parameters<typeof createDataHost>[0]['automatic']>;
function setup(store = secretStore(), automatic?: Automatic) {
  const listen = vi.fn(() => queueMicrotask(() => server.emit('listening')));
  const closed = vi.fn((cb: () => void) => cb());
  const server: EventEmitter = Object.assign(new EventEmitter(), {
    listen,
    address: () => ({ port: 50001 }),
    close: closed,
    closeAllConnections: vi.fn(),
  });
  createServer.mockReturnValue(server);
  const close = vi.fn(async () => {});
  const ports = {
    automatic,
    version: target.version,
    dispatch: vi.fn<Parameters<typeof createDataHost>[0]['dispatch']>(async (op) =>
      op.url === bootstrap.url ? bootReply : accepted,
    ),
    store,
    status: vi.fn<() => Promise<unknown>>(async () => status),
    whois: vi.fn<(ip: string) => Promise<unknown>>(async () => whois),
    openRoute: vi.fn<Parameters<typeof createDataHost>[0]['openRoute']>(async () => ({ close })),
  };
  const host = createDataHost(ports);
  async function post(
    url: string,
    value: unknown,
    override: Record<string, string[] | undefined> = {},
    method = 'POST',
  ) {
    const body = typeof value === 'string' ? value : JSON.stringify(value);
    const req = Object.assign(Readable.from([Buffer.from(body)]), {
      method,
      url,
      socket: { remoteAddress: '127.0.0.1' },
      headersDistinct: {
        'content-type': ['application/json'],
        'content-length': [String(Buffer.byteLength(body))],
        host: [authority],
        'x-forwarded-host': [authority],
        'x-forwarded-for': ['100.65.0.2'],
        'x-forwarded-proto': ['https'],
        'tailscale-user-login': [owner.LoginName],
        ...override,
      },
    });
    return new Promise<Reply>((resolve) => {
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        setHeader: vi.fn(),
        end(body: string) {
          resolve({ status: this.statusCode, data: JSON.parse(body) });
        },
      });
      const dispatch = createServer.mock.calls.at(-1)!.at(-1);
      dispatch(req, res);
    });
  }
  async function sign(request = refresh, signer = key) {
    const { status, data } = await post('/challenge', greeting(signer));
    expect(status).toBe(200);
    return signOperation(target, String(data.challenge), request, signer.privateKey);
  }
  return { host, ports, listen, closed, close, post, sign };
}
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

function automaticHost(store = secretStore()) {
  const eligible = vi.fn<Automatic['eligible']>(async () => peer.ID);
  const canRecover = vi.fn<NonNullable<Automatic['canRecover']>>(async () => true);
  const publish = vi.fn<Automatic['publish']>();
  function proof(attempt: string) {
    const line = publish.mock.calls.find(([s]) => s.split(' ')[1] === attempt)?.[0];
    const nonce = line?.split(' ')[2];
    if (!isUuid(nonce)) throw Error();
    expect(line).toBe('hq-enroll-v1 ' + attempt + ' ' + nonce);
    return { ...hello, attempt, nonce };
  }
  const confirm = vi.fn<Automatic['confirm']>(async (_, __, attempt, probe) =>
    signEnrollment(proof(attempt), probe, key.privateKey),
  );
  const h = setup(store, { eligible, canRecover, publish, confirm });
  async function begin(frame = hello) {
    const { status, data } = await h.post('/challenge', frame);
    expect(status).toBe(200);
    const { attempt } = data;
    if (!isUuid(attempt)) throw Error();
    expect(data).toEqual({ attempt });
    expect(proof(attempt).nonce).not.toBe(attempt);
    return { attempt };
  }
  return { ...h, begin, eligible, canRecover, publish, confirm, proof };
}

async function recoverable() {
  const h = automaticHost();
  const old = generateKeyPairSync('ed25519');
  const oldSign = (request = refresh) => h.sign(request, old);
  await h.host.start(peer.ID);
  expect((await h.post('/operation', await oldSign(bootstrap))).status).toBe(202);
  await h.host.approve(h.host.state().pending!);
  expect((await h.post('/operation', await oldSign(bootstrap))).status).toBe(200);
  h.ports.dispatch.mockClear();
  h.ports.store.set.mockClear();
  h.eligible.mockResolvedValue(null);
  return { ...h, old, oldSign };
}

it('replaces a manual grant only after proof and requires a fresh signed bootstrap', async () => {
  const { host, ports, old, oldSign, sign, post, begin, eligible, canRecover } =
    await recoverable();
  const stale = await oldSign();
  const offer = await begin();
  expect(host.state()).toMatchObject({ automatic: false, remembered: true, pending: null });
  expect(ports.store.set).not.toHaveBeenCalled();
  const enrolled = await post('/enroll', offer);
  expect(enrolled.status).toBe(200);
  expect(eligible).not.toHaveBeenCalled();
  expect(canRecover).toHaveBeenCalledTimes(3);
  expect(ports.store.set).toHaveBeenCalledOnce();
  expect((await post('/operation', stale)).status).toBe(403);
  expect((await post('/operation', await sign())).status).toBe(403);
  expect(ports.dispatch).not.toHaveBeenCalled();
  const boot = signOperation(target, String(enrolled.data.challenge), bootstrap, key.privateKey);
  expect(await post('/operation', boot)).toEqual({ status: 200, data: bootReply });
  const fresh = await sign();
  const retired = signOperation(target, fresh.challenge, refresh, old.privateKey);
  expect((await post('/operation', retired)).status).toBe(403);
  expect((await post('/operation', fresh)).status).toBe(403);
  expect(await post('/operation', await sign())).toEqual({ status: 200, data: accepted });
  await host.stop();
  const resumed = automaticHost(ports.store);
  await resumed.host.restore();
  expect((await resumed.post('/operation', await resumed.sign(bootstrap))).status).toBe(200);
  expect(resumed.canRecover).not.toHaveBeenCalled();
  await resumed.host.stop();
});

it('keeps the approved session usable through rejected and replayed recovery proofs', async () => {
  const { host, post, ports, begin, oldSign, confirm, canRecover, publish } = await recoverable();
  const checking = deferred<void>();
  const decision = deferred<boolean>();
  canRecover.mockImplementationOnce(() => {
    checking.resolve();
    return decision.promise;
  });
  const candidate = post('/challenge', hello);
  await checking.promise;
  expect((await post('/operation', await oldSign())).status).toBe(200);
  decision.resolve(false);
  expect((await candidate).status).not.toBe(200);
  expect(publish).not.toHaveBeenCalled();
  const first = await begin();
  canRecover.mockResolvedValueOnce(false);
  expect((await post('/enroll', first)).status).not.toBe(200);
  expect((await post('/enroll', first)).status).toBe(403);
  expect(confirm).not.toHaveBeenCalled();
  const offer = await begin();
  confirm.mockImplementationOnce(async (_, __, attempt, probe) =>
    signEnrollment({ ...hello, attempt, nonce: randomUUID() }, probe, key.privateKey),
  );
  expect((await post('/enroll', offer)).status).toBe(403);
  expect((await post('/enroll', offer)).status).toBe(403);
  expect(confirm).toHaveBeenCalledOnce();
  expect(ports.store.set).not.toHaveBeenCalled();
  expect((await post('/operation', await oldSign())).status).toBe(200);
  expect(ports.dispatch).toHaveBeenCalledTimes(2);
  await host.stop();
});

it.each(['pairing', 'peer', 'route', 'grant', 'disabled'] as const)(
  'rejects recovery if the %s evidence changes during the callback',
  async (change) => {
    const { host, ports, post, begin, canRecover, proof, confirm } = await recoverable();
    const offer = await begin();
    confirm.mockImplementationOnce(async (_, __, attempt, probe) => {
      if (change === 'pairing') canRecover.mockResolvedValue(false);
      if (change === 'peer') {
        const other = {
          ...peer,
          ID: 'other',
          NodeID: 4,
          DNSName: 'other.test.ts.net.',
          TailscaleIPs: ['100.65.0.3'],
        };
        ports.status.mockResolvedValue({ ...status, Peer: { viewer: peer, other } });
      }
      if (change === 'route') ports.whois.mockResolvedValue({});
      if (change === 'disabled') await ports.store.mark(false);
      if (change === 'grant') {
        const saved = JSON.parse(ports.store.map.get('approved-viewer-v1')!);
        const changed = JSON.stringify({ ...saved, publicKey: hello.publicKey });
        ports.store.map.set('approved-viewer-v1', changed);
      }
      return signEnrollment(proof(attempt), probe, key.privateKey);
    });
    expect((await post('/enroll', offer)).status).not.toBe(200);
    expect(confirm).toHaveBeenCalledOnce();
    expect(ports.store.set).not.toHaveBeenCalled();
    await host.stop();
  },
);

it('retires competing proofs, unused attempts and late bootstrap replies', async () => {
  const { host, ports, begin, post, oldSign, sign, confirm, proof } = await recoverable();
  const dispatching = deferred<AbortSignal>();
  const result = deferred<typeof bootReply>();
  ports.dispatch.mockImplementationOnce((_, signal) => {
    dispatching.resolve(signal);
    return result.promise;
  });
  const reading = post('/operation', await oldSign(bootstrap));
  const signal = await dispatching.promise;
  const competitor = generateKeyPairSync('ed25519');
  const frame = greeting(competitor);
  const entered = deferred<AbortSignal>();
  const finish = deferred<void>();
  confirm.mockImplementationOnce(async (_, __, attempt, probe, signal) => {
    entered.resolve(signal);
    await finish.promise;
    return signEnrollment({ ...proof(attempt), ...frame }, probe, competitor.privateKey);
  });
  const late = post('/enroll', await begin(frame));
  const competing = await entered.promise;
  const unused = await begin(frame);
  expect((await post('/enroll', await begin())).status).toBe(200);
  expect(competing.aborted).toBe(true);
  expect(signal.aborted).toBe(true);
  finish.resolve();
  result.resolve(bootReply);
  expect((await late).status).not.toBe(200);
  expect((await post('/enroll', unused)).status).toBe(403);
  expect(await reading).toEqual({ status: 503, data: {} });
  expect((await post('/operation', await sign())).status).toBe(403);
  expect(ports.store.set).toHaveBeenCalledOnce();
  expect(ports.dispatch).toHaveBeenCalledOnce();
  await host.stop();
});

it.each(['stop', 'revoke'] as const)('cancels recovery proof on %s', async (action) => {
  const { host, ports, begin, post, proof, confirm } = await recoverable();
  const entered = deferred<AbortSignal>();
  const finish = deferred<void>();
  confirm.mockImplementationOnce(async (_, __, attempt, probe, signal) => {
    entered.resolve(signal);
    await finish.promise;
    return signEnrollment(proof(attempt), probe, key.privateKey);
  });
  const pending = post('/enroll', await begin());
  const signal = await entered.promise;
  await host[action]();
  expect(signal.aborted).toBe(true);
  finish.resolve();
  expect((await pending).status).not.toBe(200);
  expect(await ports.store.enabled()).toBe(action === 'stop');
  expect(ports.store.set).toHaveBeenCalledTimes(action === 'stop' ? 0 : 1);
});

it('blocks old writes during replacement and lets concurrent revocation win', async () => {
  const { host, ports, post, begin, oldSign } = await recoverable();
  const stale = await oldSign();
  const queued = await oldSign();
  const checking = deferred<void>();
  const evidence = deferred<unknown>();
  ports.whois.mockImplementationOnce(() => {
    checking.resolve();
    return evidence.promise;
  });
  const pending = post('/operation', queued);
  await checking.promise;
  const writing = deferred<void>();
  const finish = deferred<void>();
  ports.store.set.mockImplementationOnce(async (k, value) => {
    writing.resolve();
    await finish.promise;
    ports.store.map.set(k, value);
  });
  const enrolling = post('/enroll', await begin());
  await writing.promise;
  evidence.resolve(whois);
  expect((await pending).status).toBe(503);
  expect((await post('/operation', stale)).status).not.toBe(200);
  const revoking = host.revoke();
  finish.resolve();
  await revoking;
  expect((await enrolling).status).not.toBe(200);
  expect(ports.dispatch).not.toHaveBeenCalled();
  expect(await ports.store.enabled()).toBe(false);
  expect([...ports.store.map.values()]).toEqual(['revoked']);
  await host.restore();
  expect(host.state()).toMatchObject({ remembered: false, active: false });
});

it('fails closed across restart when replacement storage fails', async () => {
  const { host, ports, post, begin } = await recoverable();
  ports.store.set.mockRejectedValueOnce(Error('locked'));
  expect((await post('/enroll', await begin())).status).not.toBe(200);
  expect(host.state()).toMatchObject({ remembered: false, active: false });
  expect(await ports.store.enabled()).toBe(false);
  expect([...ports.store.map.values()]).toEqual(['revoked']);
  const resumed = automaticHost(ports.store);
  await resumed.host.restore();
  expect(resumed.ports.openRoute).not.toHaveBeenCalled();
});

it('withdraws the unclaimed route after rollback and permits manual recovery', async () => {
  const { host, ports, begin, post, close } = automaticHost();
  await host.autoStart();
  ports.store.set.mockRejectedValueOnce(Error('locked'));
  expect((await post('/enroll', await begin())).status).not.toBe(200);
  expect(host.state()).toMatchObject({ automatic: false, active: false, remembered: false });
  expect(close).toHaveBeenCalledOnce();
  expect(ports.store.map.get('approved-viewer-v1')).toBe('revoked');
  await host.autoStart();
  expect(ports.openRoute).toHaveBeenCalledOnce();
  await host.start(peer.ID);
  expect(host.state()).toMatchObject({ automatic: false, active: true });
  await host.stop();
});

it('records a durable off marker when automatic access is disabled before a grant', async () => {
  const { host, ports } = automaticHost();
  await host.autoStart();
  await host.revoke();
  expect(ports.store.map.get('approved-viewer-v1')).toBe('revoked');
  expect(await ports.store.enabled()).toBe(false);
});
it('waits beyond the manual window and requires both proofs before signed bootstrap', async () => {
  vi.useFakeTimers();
  const { host, ports, begin, post, confirm, sign } = automaticHost();
  await host.restore();
  await Promise.all([host.autoStart(), host.autoStart()]);
  expect(ports.openRoute).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(16 * 60_000);
  expect(host.state()).toMatchObject({ automatic: true, active: true, pending: null });
  await expect(host.start(peer.ID)).rejects.toThrow();
  const stranger = generateKeyPairSync('ed25519');
  const other = await begin({
    ...hello,
    publicKey: stranger.publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'),
  });
  const good = await begin();
  expect((await post('/enroll', other)).status).toBe(403);
  expect((await post('/enroll', other)).status).toBe(403);
  expect(confirm).toHaveBeenCalledOnce();
  const early = signOperation(target, good.attempt, bootstrap, key.privateKey);
  expect((await post('/operation', early)).status).toBe(403);
  await expect(host.approve('')).rejects.toThrow();
  expect(ports.store.set).not.toHaveBeenCalled();
  const enrolled = await post('/enroll', good);
  expect(enrolled).toEqual({ status: 200, data: { challenge: expect.any(String) } });
  const [ip, dns, attempt, probe] = confirm.mock.calls[1]!;
  expect([ip, dns, attempt]).toEqual(['100.65.0.2', 'viewer.test.ts.net', good.attempt]);
  expect(isUuid(probe)).toBe(true);
  expect(host.state()).toMatchObject({ automatic: false, remembered: true, pending: null });
  expect((await post('/enroll', good)).status).toBe(403);
  expect((await post('/operation', await sign())).status).toBe(403);
  expect(ports.dispatch).not.toHaveBeenCalled();
  const boot = signOperation(target, String(enrolled.data.challenge), bootstrap, key.privateKey);
  expect(await post('/operation', boot)).toEqual({ status: 200, data: bootReply });
  expect(await post('/operation', await sign())).toEqual({ status: 200, data: accepted });
  await host.revoke();
  await host.autoStart();
  expect(ports.openRoute).toHaveBeenCalledOnce();
});

it('requires exact route, eligibility and proof and rechecks after the probe', async () => {
  const { host, ports, post, begin, publish, eligible, confirm, proof } = automaticHost();
  eligible.mockResolvedValueOnce(null);
  await host.autoStart();
  const other = {
    ...peer,
    ID: 'other',
    NodeID: 4,
    DNSName: 'other.test.ts.net.',
    TailscaleIPs: ['100.65.0.3'],
  };
  ports.status.mockResolvedValueOnce({ ...status, Peer: { viewer: peer, other } });
  await host.autoStart();
  expect(ports.openRoute).not.toHaveBeenCalled();
  await host.autoStart();
  eligible.mockResolvedValueOnce('replacement');
  expect((await post('/challenge', hello)).status).not.toBe(200);
  expect((await post('/challenge', { ...hello, publicKey: 'bad' })).status).toBe(403);
  expect((await post('/challenge', { ...hello, version: 'old' })).status).toBe(409);
  ports.whois.mockResolvedValueOnce({});
  expect((await post('/challenge', hello)).status).toBe(403);
  expect(publish).not.toHaveBeenCalled();
  const first = await begin();
  const second = await begin();
  expect((await post('/enroll', { ...first, nonce: randomUUID() })).status).toBe(403);
  expect((await post('/enroll', first, { 'x-forwarded-for': ['100.65.0.3'] })).status).toBe(403);
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockImplementationOnce(async (_, __, ___, probe) =>
    signEnrollment(proof(second.attempt), probe, key.privateKey),
  );
  expect((await post('/enroll', first)).status).toBe(403);
  confirm.mockImplementationOnce(async (_, __, attempt, probe) =>
    signEnrollment({ ...hello, attempt, nonce: randomUUID() }, probe, key.privateKey),
  );
  expect((await post('/enroll', await begin())).status).toBe(403);
  confirm.mockImplementationOnce(async (_, __, attempt, probe) => {
    eligible.mockResolvedValueOnce(null);
    return signEnrollment(proof(attempt), probe, key.privateKey);
  });
  expect((await post('/enroll', second)).status).not.toBe(200);
  confirm.mockImplementationOnce(async (_, __, attempt, probe) => {
    const viewer = { ...peer, DNSName: 'other.test.ts.net.' };
    ports.status.mockResolvedValueOnce({ ...status, Peer: { viewer } });
    return signEnrollment(proof(attempt), probe, key.privateKey);
  });
  expect((await post('/enroll', await begin())).status).not.toBe(200);
  confirm.mockRejectedValueOnce(Error('private'));
  expect(await post('/enroll', await begin())).toEqual({ status: 403, data: {} });
  expect(ports.store.set).not.toHaveBeenCalled();
  expect(ports.dispatch).not.toHaveBeenCalled();
  await host.stop();
});

it('bounds live attempts and expires an outstanding callback', async () => {
  vi.useFakeTimers();
  const { host, ports, post, begin, confirm, publish, proof } = automaticHost();
  await host.autoStart();
  const oldest = await begin();
  for (let i = 1; i < 8; i++) await begin();
  expect((await post('/challenge', hello)).status).not.toBe(200);
  expect(publish).toHaveBeenCalledTimes(8);
  await vi.advanceTimersByTimeAsync(60_000);
  expect((await post('/enroll', oldest)).status).toBe(403);
  expect(confirm).not.toHaveBeenCalled();
  const next = await begin();
  const entered = deferred<AbortSignal>();
  const finish = deferred<void>();
  confirm.mockImplementationOnce(async (_, __, attempt, probe, signal) => {
    entered.resolve(signal);
    await finish.promise;
    return signEnrollment(proof(attempt), probe, key.privateKey);
  });
  const enrolling = post('/enroll', next);
  const signal = await entered.promise;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(signal.aborted).toBe(true);
  expect(await enrolling).toEqual({ status: 503, data: {} });
  finish.resolve();
  await vi.advanceTimersByTimeAsync(1);
  expect(ports.store.set).not.toHaveBeenCalled();
  await host.stop();
});

it.each(['stop', 'revoke'] as const)('cancels late automatic discovery on %s', async (action) => {
  const { host, ports, eligible } = automaticHost();
  const discovery = deferred<string>();
  eligible.mockReturnValueOnce(discovery.promise);
  const starting = host.autoStart();
  await host[action]();
  discovery.resolve(peer.ID);
  await starting;
  expect(eligible.mock.calls[0]![0].aborted).toBe(true);
  expect(ports.openRoute).not.toHaveBeenCalled();
});

it.each(['stop', 'revoke'] as const)('drains an interrupted grant on %s', async (action) => {
  const { host, ports, begin, post, confirm } = automaticHost();
  await host.autoStart();
  const first = await begin();
  const next = await begin();
  const entered = deferred<void>();
  const finish = deferred<void>();
  ports.store.set.mockImplementationOnce(async (k, v) => {
    entered.resolve();
    await finish.promise;
    ports.store.map.set(k, v);
  });
  const enrolling = post('/enroll', first);
  await entered.promise;
  expect((await post('/enroll', next)).status).toBe(403);
  expect(confirm).toHaveBeenCalledOnce();
  expect(host.state().remembered).toBe(false);
  const withdrawing = host[action]();
  finish.resolve();
  await withdrawing;
  expect([...ports.store.map.values()]).toEqual(['revoked']);
  expect((await enrolling).status).not.toBe(200);
  const resumed = setup(ports.store);
  await resumed.host.restore();
  expect(resumed.ports.openRoute).not.toHaveBeenCalled();
});

it('leaves manual pairing, remembered grants and locked storage out of discovery', async () => {
  const { host, ports, post, sign, eligible } = automaticHost();
  await host.start(peer.ID);
  await host.autoStart();
  expect(host.state().automatic).toBe(false);
  expect((await post('/enroll', { attempt: randomUUID() })).status).toBe(403);
  await post('/operation', await sign(bootstrap));
  await host.approve(host.state().pending!);
  await host.stop();
  expect(eligible).not.toHaveBeenCalled();
  const resumed = automaticHost(ports.store);
  ports.store.protection.mockResolvedValueOnce(false);
  await resumed.host.restore();
  await resumed.host.autoStart();
  resumed.ports.status.mockRejectedValueOnce(Error());
  await resumed.host.retryRestore();
  await resumed.host.autoStart();
  expect(resumed.host.state()).toMatchObject({ remembered: true, active: false });
  expect(resumed.eligible).not.toHaveBeenCalled();
});

it('returns JSON-safe panel status before, during and after pairing', async () => {
  const { host, post, sign } = setup();
  const check = () => expect(z.json().parse(host.state())).toEqual(host.state());
  check();
  await host.start('viewer');
  check();
  await post('/operation', await sign(bootstrap));
  check();
  expect(host.state().viewerLabel).toBe('Laptop');
  await host.approve(host.state().pending!);
  check();
  await host.revoke();
  check();
  expect(host.state().viewerLabel).toBeNull();
});

it('gates dashboard dispatch on approval, bootstrap and single-use signatures', async () => {
  const { host, ports, listen, closed, close, post, sign } = setup();
  await expect(host.start('unknown')).rejects.toThrow();
  expect(listen).not.toHaveBeenCalled();
  await host.start('viewer');
  await expect(host.start('viewer')).rejects.toThrow();
  expect(listen).toHaveBeenCalledWith(expect.objectContaining({ host: '127.0.0.1', port: 0 }));
  expect(ports.openRoute).toHaveBeenCalledWith(
    44691,
    'http://127.0.0.1:50001',
    authority,
    expect.any(AbortSignal),
    expect.any(Function),
    expect.objectContaining({ address: expect.any(Function) }),
    expect.any(Function),
  );
  expect((await post('/operation', await sign(bootstrap))).status).toBe(202);
  const stale = await sign();
  await host.approve(host.state().pending!);
  expect((await post('/operation', await sign())).status).toBe(403);
  expect(ports.dispatch).not.toHaveBeenCalled();
  expect(await post('/operation', await sign(bootstrap))).toEqual({ status: 200, data: bootReply });
  expect((await post('/operation', stale)).status).toBe(403);
  ports.whois.mockClear();
  const action = await sign();
  expect(await post('/operation', action)).toEqual({ status: 200, data: accepted });
  expect((await post('/operation', action)).status).toBe(403);
  expect(await post('/operation', await sign(bootstrap))).toEqual({ status: 200, data: bootReply });
  expect(ports.whois).toHaveBeenCalledWith('100.65.0.2');
  expect(ports.whois).toHaveBeenCalledTimes(7);
  expect(ports.dispatch).toHaveBeenCalledTimes(3);
  expect(host.state().active).toBe(true);
  await Promise.all([host.stop(), host.stop()]);
  expect(close).toHaveBeenCalledOnce();
  expect(closed).toHaveBeenCalledOnce();
  expect(ports.openRoute.mock.calls[0]![3].aborted).toBe(true);
  expect(host.state().active).toBe(false);
});

it('rejects invalid proxy evidence, routes and frames before inspecting an IP', async () => {
  const { host, ports, post } = setup();
  await host.start('viewer');
  for (const headers of [
    { 'x-forwarded-for': ['100.65.0.3'] },
    { 'x-forwarded-for': ['100.65.0.2', '100.65.0.2'] },
    { 'x-forwarded-host': ['other'] },
    { 'x-forwarded-proto': ['http'] },
    { 'tailscale-user-login': ['other'] },
    { 'tailscale-funnel-request': ['?1'] },
    { origin: ['null'] },
    { 'content-type': ['text/plain'] },
    { 'content-length': ['600000'] },
  ])
    expect((await post('/challenge', hello, headers)).status).toBe(403);
  for (const data of ['{', '[]', '{"a":1,"a":2}', 'a'.repeat(70000)])
    expect((await post('/challenge', data)).status).toBe(403);
  expect((await post('/challenge?redirect=/x', hello)).status).toBe(403);
  expect((await post('/challenge', hello, {}, 'GET')).status).toBe(403);
  expect(ports.whois).not.toHaveBeenCalled();
  await host.stop();
});

it('refuses key replacement, invalid signatures, extra authority and changed identities', async () => {
  const { host, post, sign, ports } = setup();
  await host.start('viewer');
  const outsider = generateKeyPairSync('ed25519');
  expect((await post('/challenge', { ...hello, publicKey: 'bad' })).status).toBe(403);
  expect((await post('/challenge', { ...hello, role: 'admin' })).status).toBe(403);
  const action = await sign();
  expect(
    (
      await post('/challenge', {
        ...hello,
        publicKey: outsider.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'),
      })
    ).status,
  ).toBe(409);
  expect(
    (
      await post(
        '/operation',
        signOperation(target, action.challenge, refresh, outsider.privateKey),
      )
    ).status,
  ).toBe(403);
  for (const request of [
    { method: 'POST', url: '/api/setup/reset' },
    { ...refresh, body: '{}' },
  ])
    expect((await post('/operation', await sign(request))).status).toBe(403);
  const pending = await sign();
  ports.whois.mockResolvedValueOnce({ ...whois, Node: { ...whois.Node, StableID: 'other' } });
  expect((await post('/operation', pending)).status).toBe(403);
  ports.status.mockRejectedValueOnce(Error('private'));
  expect((await post('/operation', pending)).status).toBe(503);
  ports.status.mockResolvedValueOnce({ ...status, Self: { ...self, ID: 'replacement' } });
  expect((await post('/operation', pending)).status).toBe(409);
  expect(ports.dispatch).not.toHaveBeenCalled();
  await host.stop();
});

it('revokes during verification, discards stale exits and times out the next window', async () => {
  vi.useFakeTimers();
  const { host, post, sign, ports, close } = setup();
  await host.start('viewer');
  const action = await sign();
  const observer = ports.openRoute.mock.calls[0]![4];
  const pending = deferred<unknown>();
  const entered = deferred<void>();
  ports.whois.mockImplementationOnce(() => {
    entered.resolve();
    return pending.promise;
  });
  const reply = post('/operation', action);
  await entered.promise;
  observer();
  await host.stop();
  pending.resolve(whois);
  expect((await reply).status).toBe(503);
  expect(host.state().active).toBe(false);
  expect(ports.dispatch).not.toHaveBeenCalled();
  await host.start('viewer');
  observer();
  expect(host.state().active).toBe(true);
  expect((await post('/operation', action)).status).toBe(403);
  await vi.advanceTimersByTimeAsync(15 * 60_000);
  expect(host.state().active).toBe(false);
  expect(close).toHaveBeenCalledTimes(2);
});

it('does not resurrect a pending route on stop and cleans up failed launches', async () => {
  const { host, ports, closed, close } = setup();
  ports.openRoute.mockRejectedValueOnce(Error('occupied'));
  await expect(host.start('viewer')).rejects.toThrow();
  expect(closed).toHaveBeenCalledOnce();
  const opened = deferred<void>();
  const route = deferred<{ close: () => Promise<void> }>();
  ports.openRoute.mockImplementationOnce(() => {
    opened.resolve();
    return route.promise;
  });
  const start = host.start('viewer');
  await opened.promise;
  const stop = host.stop();
  route.resolve({ close });
  await expect(start).rejects.toThrow();
  await stop;
  expect(close).toHaveBeenCalledOnce();
  expect(host.state().active).toBe(false);
});

it('stops late authorization from executing a timed-out refresh', async () => {
  vi.useFakeTimers();
  const { host, post, sign, ports } = setup();
  await host.start('viewer');
  const action = await sign();
  const pending = deferred<unknown>();
  const entered = deferred<void>();
  ports.whois.mockImplementationOnce(() => {
    entered.resolve();
    return pending.promise;
  });
  const reply = post('/operation', action);
  await entered.promise;
  await vi.advanceTimersByTimeAsync(115_000);
  expect(await reply).toEqual({ status: 503, data: {} });
  pending.resolve(whois);
  await vi.advanceTimersByTimeAsync(1);
  expect(ports.dispatch).not.toHaveBeenCalled();
  await host.stop();
});

it('reserves the loopback port until the route has withdrawn, even on a cleanup error', async () => {
  const { host, close, closed } = setup();
  await host.start('viewer');
  const pending = deferred<void>();
  const entered = deferred<void>();
  close.mockImplementationOnce(async () => {
    entered.resolve();
    await pending.promise;
    throw new Error('cleanup failed');
  });
  const stop = host.stop();
  await entered.promise;
  expect(host.state().active).toBe(false);
  expect(closed).not.toHaveBeenCalled();
  pending.resolve();
  await expect(stop).rejects.toThrow();
  expect(closed).not.toHaveBeenCalled();
  expect(host.state()).toMatchObject({ active: false, cleanupPending: true });
  await expect(host.start('viewer')).rejects.toThrow();
  await host.stop();
  expect(closed).toHaveBeenCalledOnce();
  expect(host.state().cleanupPending).toBe(false);
});
it('requires explicit approval and restores the exact viewer key across both worker restarts', async () => {
  const store = secretStore();
  const first = setup(store);
  await first.host.start('viewer');
  expect((await first.post('/operation', await first.sign())).status).toBe(403);
  expect((await first.post('/operation', await first.sign(bootstrap))).status).toBe(202);
  expect(first.ports.dispatch).not.toHaveBeenCalled();
  const proof = first.host.state().pending!;
  expect(proof).toBeTruthy();
  await expect(first.host.approve('wrong')).rejects.toThrow();
  await first.host.approve(proof);
  expect(first.host.state().remembered).toBe(true);
  await first.host.stop();
  const second = setup(store);
  await second.host.restore();
  expect(second.host.state().active).toBe(true);
  const stranger = generateKeyPairSync('ed25519');
  expect(
    (
      await second.post('/challenge', {
        ...hello,
        publicKey: stranger.publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'),
      })
    ).status,
  ).toBe(409);
  expect((await second.post('/operation', await second.sign(bootstrap))).status).toBe(200);
  expect((await second.post('/operation', await second.sign())).status).toBe(200);
  await second.host.revoke();
  expect(second.host.state().active).toBe(false);
  const third = setup(store);
  await third.host.restore();
  expect(third.ports.openRoute).not.toHaveBeenCalled();
});
it.each(['during verification', 'after issuance'])(
  'connects two isolated workers once with approval %s, resumes across sleep and both restarts, then revokes',
  pairAndResume,
);
async function pairAndResume(timing: string) {
  const signal = new AbortController().signal;
  const dataSecrets = secretStore(),
    clientSecrets = secretStore();
  let mini = setup(dataSecrets);
  const laptop = { ...status, Self: peer, Peer: { host: { ...self, InNetworkMap: true } } };
  const saved: { value: unknown } = { value: null };
  const viewer = () =>
    createViewer({
      version: target.version,
      store: clientSecrets,
      status: async () => laptop,
      inventory: async () => ({
        complete: true,
        hosts: [
          {
            id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
            label: 'Data Mac',
            pluginKey: 'local.agent-productivity-hq',
            sourceId: 'same-folder-build',
            installationId: 'installation',
            pairedDeviceId: 'device',
            pairingRevision: 1,
            runtimeId: 'runtime',
            tailnetHost: 'mini.test.ts.net',
            status: 'installed',
          },
        ],
      }),
      read: async () => saved.value,
      save: async (value) => {
        saved.value = value;
      },
    });
  let approveDuringChallenge: string | undefined;
  request.mockImplementation((options, respond) => {
    const req = new EventEmitter();
    return Object.assign(req, {
      end(body: string) {
        void mini.post(options.path, body).then(async (reply) => {
          if (approveDuringChallenge && options.path === '/challenge') {
            const fingerprint = approveDuringChallenge;
            approveDuringChallenge = undefined;
            await mini.host.approve(fingerprint);
          }
          const stream = Readable.from([Buffer.from(JSON.stringify(reply.data))]);
          respond(
            Object.assign(stream, {
              statusCode: reply.status,
              headers: { 'content-type': 'application/json' },
            }),
          );
        });
      },
    });
  });
  const first = viewer();
  await mini.host.start('viewer');
  const challenge = await first.scan(signal);
  if (challenge.state !== 'pending') throw Error('Missing fingerprint');
  expect(challenge.fingerprint).toBe(mini.host.state().pending);
  expect(saved.value).toBeNull();
  if (timing === 'during verification') {
    mini.ports.whois.mockImplementationOnce(async () => {
      await mini.host.approve(challenge.fingerprint!);
      return whois;
    });
  } else approveDuringChallenge = challenge.fingerprint;
  expect((await first.choose(challenge.id!, signal)).state).toBe('ready');
  const caller = { panel: { surface: 'panel', contributionId: 'hq', id: 'p' }, signal };
  const write = { ...refresh, body: '{"sources":["codex"]}' };
  expect(await first.request(write, caller)).toEqual(accepted);
  expect(mini.ports.dispatch).toHaveBeenLastCalledWith(write, expect.any(AbortSignal));
  expect(mini.ports.dispatch).toHaveBeenCalledTimes(2);
  await mini.host.stop();
  first.close();
  mini = setup(dataSecrets);
  mini.ports.status.mockRejectedValueOnce(Error('sleep'));
  await mini.host.restore();
  expect(mini.host.state()).toMatchObject({ active: false, remembered: true });
  await mini.host.restore();
  const resumed = viewer();
  expect(await resumed.scan(signal)).toMatchObject({ state: 'ready', label: 'Data Mac' });
  expect(mini.ports.dispatch).toHaveBeenCalledOnce();
  await mini.host.revoke();
  await expect(resumed.request(write, caller)).rejects.toThrow();
  expect(mini.ports.dispatch).toHaveBeenCalledOnce();
  await mini.host.restore();
  expect(mini.host.state().active).toBe(false);
  resumed.close();
}
it('refuses damaged grants and refuses a different owner or data Mac after restart', async () => {
  const store = secretStore();
  const a = setup(store);
  await a.host.start('viewer');
  await a.post('/operation', await a.sign(bootstrap));
  await a.host.approve(a.host.state().pending!);
  await a.host.stop();
  const b = setup(store);
  b.ports.status.mockResolvedValue({ ...status, Self: { ...status.Self, ID: 'replacement' } });
  await b.host.restore();
  expect(b.ports.openRoute).not.toHaveBeenCalled();
  for (const k of store.map.keys()) store.map.set(k, '{}');
  await b.host.restore();
  expect(b.host.state().blocked).toBe(true);
  expect(b.ports.openRoute).not.toHaveBeenCalled();
});
it('keeps a revocation in effect after a failed secret deletion and restart', async () => {
  const store = secretStore();
  const a = setup(store);
  await a.host.start('viewer');
  await a.post('/operation', await a.sign(bootstrap));
  await a.host.approve(a.host.state().pending!);
  store.set.mockRejectedValueOnce(Error('store failed'));
  await expect(a.host.revoke()).rejects.toThrow();
  expect(a.host.state()).toMatchObject({ blocked: true, active: false });
  const b = setup(store);
  await b.host.restore();
  expect(b.ports.openRoute).not.toHaveBeenCalled();
});
it('never enables a remembered route when approval is interrupted', async () => {
  const store = secretStore();
  const a = setup(store);
  await a.host.start('viewer');
  await a.post('/operation', await a.sign(bootstrap));
  const saving = deferred<void>();
  const began = deferred<void>();
  store.set.mockImplementationOnce(async (k, v) => {
    began.resolve();
    await saving.promise;
    store.map.set(k, v);
  });
  const approve = a.host.approve(a.host.state().pending!);
  await began.promise;
  const stop = a.host.revoke();
  saving.resolve();
  await expect(approve).rejects.toThrow();
  await stop;
  const b = setup(store);
  await b.host.restore();
  expect(b.ports.openRoute).not.toHaveBeenCalled();
});
it('holds the listener if activation and cleanup both fail', async () => {
  const { host, ports, closed, close } = setup();
  close.mockRejectedValueOnce(Error('still shared'));
  ports.openRoute.mockImplementationOnce(async (...args) => {
    args[6]({ close });
    throw Error('failed to activate');
  });
  await expect(host.start('viewer')).rejects.toThrow();
  expect(host.state().cleanupPending).toBe(true);
  expect(closed).not.toHaveBeenCalled();
  await host.stop();
  expect(closed).toHaveBeenCalledOnce();
});
it('invalidates secrets even when the opt-in marker cannot be cleared', async () => {
  const store = secretStore();
  const a = setup(store);
  await a.host.start('viewer');
  await a.post('/operation', await a.sign(bootstrap));
  await a.host.approve(a.host.state().pending!);
  store.mark = async () => {
    throw Error('storage offline');
  };
  await expect(a.host.revoke()).rejects.toThrow();
  expect(a.host.state().blocked).toBe(true);
  const b = setup(store);
  await b.host.restore();
  expect(b.ports.openRoute).not.toHaveBeenCalled();
});

async function authorized() {
  const h = setup();
  await h.host.start('viewer');
  await h.post('/operation', await h.sign(bootstrap));
  await h.host.approve(h.host.state().pending!);
  expect((await h.post('/operation', await h.sign(bootstrap))).status).toBe(200);
  h.ports.dispatch.mockClear();
  return h;
}

it('cancels dispatch on revoke and suppresses the late result', async () => {
  const { host, ports, sign, post } = await authorized();
  const entered = deferred<AbortSignal>();
  const result = deferred<typeof accepted>();
  ports.dispatch.mockImplementationOnce((_, signal) => {
    entered.resolve(signal);
    return result.promise;
  });
  const pending = post('/operation', await sign());
  const signal = await entered.promise;
  await host.revoke();
  expect(signal.aborted).toBe(true);
  result.resolve(accepted);
  expect(await pending).toEqual({ status: 503, data: {} });
  expect(ports.dispatch).toHaveBeenCalledOnce();
});

it('suppresses a reply when the remembered grant disappears during dispatch', async () => {
  const { host, ports, sign, post } = await authorized();
  ports.dispatch.mockImplementationOnce(async () => {
    await ports.store.mark(false);
    return accepted;
  });
  expect(await post('/operation', await sign())).toEqual({ status: 403, data: {} });
  expect((await post('/challenge', hello)).status).toBe(403);
  expect(ports.dispatch).toHaveBeenCalledOnce();
  await host.stop();
});

it('rejects wrong builds, managed service responses and oversized envelopes', async () => {
  const { host, ports, sign, post } = await authorized();
  expect((await post('/challenge', { ...hello, version: 'old' })).status).toBe(409);
  ports.dispatch.mockResolvedValueOnce({ status: 200, body: '"'.repeat(530_000) });
  expect((await post('/operation', await sign())).status).toBe(403);
  ports.dispatch.mockResolvedValueOnce({
    status: 200,
    body: JSON.stringify({ version: target.version, paseoManaged: true }),
  });
  expect((await post('/operation', await sign(bootstrap))).status).toBe(409);
  expect((await post('/operation', await sign())).status).toBe(403);
  expect(ports.dispatch).toHaveBeenCalledTimes(2);
  await host.stop();
});

it('revokes a persisted grant even while restart is reading it', async () => {
  const first = await authorized();
  await first.host.stop();
  const store = first.ports.store;
  const next = setup(store);
  const reading = deferred<void>();
  const unblock = deferred<void>();
  store.get.mockImplementationOnce(async (key) => {
    reading.resolve();
    await unblock.promise;
    return store.map.get(key) ?? null;
  });
  const restoring = next.host.restore();
  await reading.promise;
  const revoking = next.host.revoke();
  unblock.resolve();
  await Promise.all([restoring, revoking]);
  await next.host.restore();
  expect(next.ports.openRoute).not.toHaveBeenCalled();
});

it('coalesces peer checks across concurrent requests without sharing signatures or writes', async () => {
  const { host, ports, sign, post } = await authorized();
  ports.whois.mockClear();
  const frames = await Promise.all(Array.from({ length: 64 }, () => sign()));
  const replies = await Promise.all(frames.map((frame) => post('/operation', frame)));
  expect(replies.every((r) => r.status === 200)).toBe(true);
  expect(ports.dispatch).toHaveBeenCalledTimes(64);
  expect(ports.whois.mock.calls.length >= 3 && ports.whois.mock.calls.length <= 6).toBe(true);
  await host.stop();
});
it('retries a locked startup without losing the saved grant or retrying a failed revocation', async () => {
  const store = secretStore();
  const first = setup(store);
  await first.host.start('viewer');
  await first.post('/operation', await first.sign(bootstrap));
  await first.host.approve(first.host.state().pending!);
  await first.host.stop();
  const second = setup(store);
  store.protection.mockResolvedValueOnce(false);
  await second.host.restore();
  expect(second.host.state()).toMatchObject({ blocked: true, canRetry: true });
  expect(second.ports.openRoute).not.toHaveBeenCalled();
  store.set.mockClear();
  await second.host.retryRestore();
  expect(second.host.state()).toMatchObject({ active: true, remembered: true, blocked: false });
  expect(store.set).not.toHaveBeenCalled();
  store.set.mockRejectedValueOnce(Error('locked'));
  await expect(second.host.revoke()).rejects.toThrow();
  expect(second.host.state()).toMatchObject({ blocked: true, canRetry: false });
  await expect(second.host.retryRestore()).rejects.toThrow();
  expect(second.ports.openRoute).toHaveBeenCalledOnce();
});
