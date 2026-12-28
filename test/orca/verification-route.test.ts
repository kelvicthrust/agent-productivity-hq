import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { afterEach, expect, it, vi } from 'vitest';
import {
  confirmViewer,
  createVerificationRoute,
} from '../../plugins/orca-agent-productivity/verification-route.ts';

const { createServer, request } = vi.hoisted(() => ({ createServer: vi.fn(), request: vi.fn() }));
vi.mock('node:http', () => ({ createServer }));
vi.mock('node:https', () => ({ request }));

const input = {
  version: '1.8.0',
  hostId: randomUUID(),
  viewerId: randomUUID(),
  attempt: randomUUID(),
  nonce: randomUUID(),
  publicKey: 'A'.repeat(59),
};
const { attempt } = input;
const probe = randomUUID();
const signature = Buffer.alloc(64, 1).toString('base64url');
const dns = 'viewer.test.ts.net';
const ip = '100.65.0.2';
const authority = dns + ':44691';
const signal = new AbortController().signal;

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

function respond(body: string, statusCode = 200, type = 'application/json') {
  const response = Object.assign(Readable.from([Buffer.from(body)]), {
    statusCode,
    headersDistinct: { 'content-type': [type] },
  });
  const end = vi.fn();
  request.mockImplementationOnce((_, accept) => {
    accept(response);
    return Object.assign(new EventEmitter(), { end });
  });
  return end;
}

it('pins the direct IP and TLS name and sends only the attempt and probe', async () => {
  const end = respond(JSON.stringify({ signature }));
  expect(await confirmViewer(ip, dns, attempt, probe, signal)).toBe(signature);
  expect(request.mock.calls[0]![0]).toMatchObject({
    method: 'POST',
    path: '/verify',
    hostname: ip,
    port: 44691,
    servername: dns,
    agent: false,
    rejectUnauthorized: true,
    headers: { Host: authority, 'Content-Type': 'application/json' },
  });
  expect(end).toHaveBeenCalledWith(JSON.stringify({ attempt, probe }));
});

it('rejects invalid destinations and probes before connecting', async () => {
  for (const target of ['127.0.0.1', '100.128.0.1', '100.70.0.256', dns]) {
    await expect(confirmViewer(target, dns, attempt, probe, signal)).rejects.toThrow();
  }
  for (const name of [dns + '.invalid', 'https://' + dns, authority, 'test.ts.net']) {
    await expect(confirmViewer(ip, name, attempt, probe, signal)).rejects.toThrow();
  }
  await expect(confirmViewer(ip, dns, attempt, 'bad', signal)).rejects.toThrow();
  await expect(confirmViewer(ip, dns, attempt, probe, AbortSignal.abort())).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
});

it('never follows redirects or accepts malformed, ambiguous or oversized replies', async () => {
  const valid = JSON.stringify({ signature });
  const replies: [string, number?, string?][] = [
    [valid, 302],
    [valid, 200, 'text/html'],
    [JSON.stringify({ signature, attempt })],
    ['{"signature":"bad",' + valid.slice(1)],
    ['{"signature":"short"}'],
    [' '.repeat(2048) + valid],
  ];
  for (const [body, code, type] of replies) {
    respond(body, code, type);
    await expect(confirmViewer(ip, dns, attempt, probe, signal)).rejects.toThrow();
  }
  expect(request).toHaveBeenCalledTimes(replies.length);
});

const owner = { ID: 1, LoginName: 'owner@example.test' };
const self = {
  ID: input.viewerId,
  NodeID: 2,
  UserID: owner.ID,
  DNSName: dns + '.',
  OS: 'macOS',
  Online: true,
  ExitNode: false,
  TailscaleIPs: [ip],
};
const host = {
  ...self,
  ID: input.hostId,
  NodeID: 3,
  DNSName: 'mini.test.ts.net.',
  InNetworkMap: true,
  TailscaleIPs: ['100.65.0.1'],
};
const status = { BackendState: 'Running', Self: self, Peer: { host }, User: { '1': owner } };
const whois = {
  Node: { StableID: host.ID, ID: 3, User: 1, Online: true, Addresses: ['100.65.0.1/32'] },
  UserProfile: owner,
};

function setup() {
  const events = new EventEmitter();
  const server = Object.assign(events, {
    listen: vi.fn(() => queueMicrotask(() => events.emit('listening'))),
    address: () => ({ address: '127.0.0.1', port: 50123 }),
    close: vi.fn((done: () => void) => done()),
    closeAllConnections: vi.fn(),
  });
  createServer.mockReturnValue(server);
  const remove = vi.fn(async () => {});
  const ports = {
    status: vi.fn<() => Promise<unknown>>(async () => status),
    whois: vi.fn<(ip: string) => Promise<unknown>>(async () => whois),
    openRoute: vi.fn<Parameters<typeof createVerificationRoute>[0]['openRoute']>(async () => ({
      close: remove,
    })),
  };
  const route = createVerificationRoute(ports);
  const answer = vi.fn<(probe: string) => Promise<string>>(async () => signature);
  function post(
    headers: Record<string, string[]> = {},
    body = JSON.stringify({ attempt, probe }),
    url = '/verify',
  ) {
    const req = Object.assign(Readable.from([Buffer.from(body)]), {
      method: 'POST',
      url,
      socket: { remoteAddress: '127.0.0.1' },
      headersDistinct: {
        'content-type': ['application/json'],
        'content-length': [String(Buffer.byteLength(body))],
        host: [authority],
        'x-forwarded-host': [authority],
        'x-forwarded-for': ['100.65.0.1'],
        'x-forwarded-proto': ['https'],
        'tailscale-user-login': [owner.LoginName],
        ...headers,
      },
    });
    return new Promise<{ status: number; data: unknown }>((resolve) => {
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
  return { route, answer, ports, post, server, remove };
}

it('answers a single verified callback and releases Serve before the held socket', async () => {
  const { route, answer, ports, post, server, remove } = setup();
  const confirm = async () => {
    expect(server.listen).toHaveBeenCalledWith({ host: '127.0.0.1', port: 0 });
    expect(ports.openRoute).toHaveBeenCalledWith(
      44691,
      'http://127.0.0.1:50123',
      authority,
      expect.any(AbortSignal),
      expect.any(Function),
      server,
      expect.any(Function),
    );
    const replies = await Promise.all([post(), post()]);
    expect(replies.filter((reply) => reply.status === 200)).toEqual([
      { status: 200, data: { signature } },
    ]);
    expect((await post()).status).not.toBe(200);
    return 'confirmed';
  };
  expect(await route.enroll(input, answer, confirm, signal)).toBe('confirmed');
  expect(answer).toHaveBeenCalledExactlyOnceWith(probe);
  expect(ports.whois).toHaveBeenCalledWith('100.65.0.1');
  expect(remove).toHaveBeenCalledBefore(server.close);
  expect(server.closeAllConnections).toHaveBeenCalledOnce();
});

it('requires both identities and an unambiguous expected host before opening', async () => {
  const { route, answer, ports } = setup();
  const other = {
    ...host,
    NodeID: 4,
    ID: randomUUID(),
    DNSName: 'other.test.ts.net.',
    TailscaleIPs: ['100.65.0.3'],
  };
  for (const value of [
    { ...status, Self: { ...self, ID: randomUUID() } },
    { ...status, Peer: { other } },
    { ...status, Peer: { host, other: { ...other, TailscaleIPs: host.TailscaleIPs } } },
    { ...status, Peer: { host, other: { ...other, ID: host.ID } } },
    { ...status, Peer: { host: { ...host, UserID: 9 }, other } },
  ]) {
    ports.status.mockResolvedValueOnce(value);
    await expect(route.enroll(input, answer, vi.fn(), signal)).rejects.toThrow();
  }
  expect(ports.openRoute).not.toHaveBeenCalled();
});

it('answers only the expected host while other peers are present and changing', async () => {
  const { route, answer, ports, post } = setup();
  const other = {
    ...host,
    NodeID: 4,
    ID: randomUUID(),
    DNSName: 'other.test.ts.net.',
    TailscaleIPs: ['100.65.0.3'],
  };
  ports.status.mockResolvedValue({ ...status, Peer: { host, other } });
  const confirm = async () => {
    expect((await post({ 'x-forwarded-for': other.TailscaleIPs })).status).not.toBe(200);
    // An unrelated peer leaving is not identity drift.
    ports.status.mockResolvedValue(status);
    return post();
  };
  await expect(route.enroll(input, answer, confirm, signal)).resolves.toMatchObject({
    status: 200,
  });
  expect(answer).toHaveBeenCalledExactlyOnceWith(probe);
});

it('rejects forged headers, wrong paths and malformed frames without signing', async () => {
  const { route, answer, post, remove } = setup();
  const confirm = async () => {
    const forbidden = [
      'origin',
      'content-encoding',
      'transfer-encoding',
      'tailscale-funnel-request',
    ];
    for (const name of forbidden) {
      expect((await post({ [name]: ['x'] })).status).not.toBe(200);
    }
    for (const name of ['x-forwarded-host', 'x-forwarded-proto', 'tailscale-user-login']) {
      expect((await post({ [name]: ['wrong'] })).status).not.toBe(200);
    }
    expect((await post({ 'x-forwarded-for': ['100.65.0.1', ip] })).status).not.toBe(200);
    expect((await post({}, undefined, '/operation')).status).not.toBe(200);
    for (const body of [
      JSON.stringify({ attempt, probe, nonce: input.nonce }),
      JSON.stringify({ attempt: randomUUID(), probe }),
      JSON.stringify({ attempt, probe: 'bad' }),
      '{"probe":"bad",' + JSON.stringify({ attempt, probe }).slice(1),
      'x'.repeat(1024),
    ]) {
      expect((await post({}, body)).status).not.toBe(200);
    }
  };
  const checked = vi.fn(confirm);
  await expect(route.enroll(input, answer, checked, signal)).rejects.toThrow();
  expect(checked).toHaveBeenCalledOnce();
  await checked.mock.results[0]!.value;
  expect(answer).not.toHaveBeenCalled();
  expect(remove).toHaveBeenCalledOnce();
});

it('requires fresh matching status and WhoIs for the callback', async () => {
  const { route, answer, ports, post } = setup();
  for (const drift of [
    () => ports.status.mockResolvedValueOnce({ ...status, Peer: {} }),
    () => ports.whois.mockResolvedValueOnce({ ...whois, UserProfile: { ...owner, ID: 9 } }),
  ]) {
    const confirm = async () => {
      drift();
      return post();
    };
    await expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  }
  expect(answer).not.toHaveBeenCalled();
});

it('withholds a signature on identity drift during signing', async () => {
  const { route, answer, ports, post } = setup();
  answer.mockImplementationOnce(async () => {
    ports.status.mockResolvedValueOnce({ ...status, Self: { ...self, NodeID: 4 } });
    return signature;
  });
  const confirm = vi.fn(() => post());
  await expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  expect(answer).toHaveBeenCalledOnce();
  await expect(confirm.mock.results[0]!.value).resolves.toEqual({ status: 403, data: {} });
});

it('cancels a pending confirmation and suppresses late success', async () => {
  const { route, answer, post, remove } = setup();
  const caller = new AbortController();
  const confirm = vi.fn(async (stop: AbortSignal) => {
    await post();
    caller.abort();
    return stop.aborted;
  });
  await expect(route.enroll(input, answer, confirm, caller.signal)).rejects.toThrow();
  await expect(confirm.mock.results[0]!.value).resolves.toBe(true);
  expect(remove).toHaveBeenCalledOnce();
});

it('expires a stalled confirmation and blocks a concurrent enrollment', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const { route, answer, remove } = setup();
  const confirm = vi.fn(() => new Promise<never>(() => {}));
  const pending = expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(0);
  expect(confirm).toHaveBeenCalledOnce();
  await expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(60_000);
  await pending;
  expect(remove).toHaveBeenCalledOnce();
});

it('denies a late signature while a failed confirmation is draining', async () => {
  const { route, answer, post, remove } = setup();
  let finish!: (value: string) => void;
  const signed = new Promise<string>((resolve) => {
    finish = resolve;
  });
  let started!: () => void;
  const signing = new Promise<void>((resolve) => {
    started = resolve;
  });
  answer.mockImplementationOnce(() => {
    started();
    return signed;
  });
  let response!: ReturnType<typeof post>;
  const confirm = async () => {
    response = post();
    await signing;
    throw Error();
  };
  remove.mockImplementationOnce(async () => {
    finish(signature);
    await response;
  });
  await expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  expect(await response).toEqual({ status: 403, data: {} });
});

it('joins an in-progress activation on close without releasing the listener early', async () => {
  const { route, answer, ports, server, remove } = setup();
  let closing!: Promise<void>;
  const confirm = vi.fn();
  ports.openRoute.mockImplementationOnce(async (_port, _target, _name, stop) => {
    closing = route.close();
    expect(stop.aborted).toBe(true);
    expect(server.close).not.toHaveBeenCalled();
    return { close: remove };
  });
  await expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  await closing;
  expect(confirm).not.toHaveBeenCalled();
  expect(remove).toHaveBeenCalledBefore(server.close);
});

it('withholds successful confirmation until teardown is proven', async () => {
  const { route, answer, post, remove, server } = setup();
  remove.mockRejectedValueOnce(Error());
  const confirm = vi.fn(() => post());
  await expect(route.enroll(input, answer, confirm, signal)).rejects.toThrow();
  await expect(confirm.mock.results[0]!.value).resolves.toMatchObject({ status: 200 });
  expect(server.close).not.toHaveBeenCalled();
  await route.close();
  expect(server.close).toHaveBeenCalledOnce();
});

it('quarantines uncertain activation and retries only the retained cleanup handle', async () => {
  const { route, ports, answer, post, server, remove } = setup();
  ports.openRoute.mockImplementationOnce(async (_, _t, _a, _s, _e, _l, retain) => {
    retain!({ close: remove });
    throw Error();
  });
  remove.mockRejectedValueOnce(Error());
  await expect(route.enroll(input, answer, vi.fn(), signal)).rejects.toThrow();
  expect(server.close).not.toHaveBeenCalled();
  expect((await post()).status).not.toBe(200);
  await expect(route.enroll(input, answer, vi.fn(), signal)).rejects.toThrow();
  expect(route.cleanupPending()).toBe(true);
  expect(ports.openRoute).toHaveBeenCalledOnce();
  await Promise.all([route.close(), route.close()]);
  expect(route.cleanupPending()).toBe(false);
  expect(remove).toHaveBeenCalledTimes(2);
  expect(server.close).toHaveBeenCalledOnce();
});
