import { once } from 'node:events';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { request } from 'node:https';
import { isIPv4 } from 'node:net';
import { isDeepStrictEqual } from 'node:util';
import { verifyViewer, viewerTicket } from './device.ts';
import type { Enrollment } from './enrollment.ts';
import { cancellable } from './remote-session.ts';

const PORT = 44691;
const WINDOW_MS = 60_000;
const LIMIT = 256;
const unavailable = () => new Error('Viewer verification unavailable.');
const magicDNS = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2}ts\.net$/;

function uuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value)
  );
}

function signature(value: unknown) {
  if (
    typeof value !== 'string' ||
    !/^[\w-]{86}$/.test(value) ||
    Buffer.from(value, 'base64url').toString('base64url') !== value
  )
    throw unavailable();
  return value;
}

async function frame(message: IncomingMessage, fields: number) {
  const headers = message.headersDistinct;
  const lengths = headers['content-length'];
  const length = Number(lengths?.[0]);
  if (
    headers['content-type']?.length !== 1 ||
    headers['content-type'][0] !== 'application/json' ||
    headers['content-encoding'] ||
    (lengths && (lengths.length !== 1 || !Number.isSafeInteger(length) || length > LIMIT))
  )
    throw unavailable();
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of message) {
    if ((size += chunk.length) > LIMIT) throw unavailable();
    chunks.push(chunk);
  }
  if (lengths && length !== size) throw unavailable();
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    Buffer.concat(chunks),
  );
  const data: unknown = JSON.parse(text);
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(data).length !== fields ||
    JSON.stringify(data) !== text
  )
    throw unavailable();
  return data as Record<string, unknown>;
}

// The host supplies the IP and name from the same checked peer, never a callback URL.
export async function confirmViewer(
  ip: string,
  dnsName: string,
  attempt: string,
  probe: string,
  signal: AbortSignal,
): Promise<string> {
  if (
    signal.aborted ||
    !isIPv4(ip) ||
    !/^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) ||
    typeof dnsName !== 'string' ||
    !magicDNS.test(dnsName) ||
    !uuid(attempt) ||
    !uuid(probe)
  )
    throw unavailable();
  const stop = AbortSignal.any([signal, AbortSignal.timeout(WINDOW_MS)]);
  const body = JSON.stringify({ attempt, probe });
  let response: IncomingMessage | undefined;
  try {
    response = await new Promise<IncomingMessage>((resolve, reject) => {
      request(
        {
          hostname: ip,
          servername: dnsName,
          port: PORT,
          method: 'POST',
          path: '/verify',
          agent: false,
          rejectUnauthorized: true,
          maxHeaderSize: 8192,
          signal: stop,
          headers: {
            Host: dnsName + ':' + PORT,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
          },
        },
        resolve,
      )
        .once('error', reject)
        .end(body);
    });
    if (response.statusCode !== 200) throw unavailable();
    const data = await frame(response, 1);
    stop.throwIfAborted();
    return signature(data.signature);
  } catch {
    throw unavailable();
  } finally {
    response?.destroy();
  }
}

type Ports = {
  status: () => Promise<unknown>;
  whois: (ip: string) => Promise<unknown>;
  openRoute: typeof import('./private-route.ts').openRoute;
};

// Here the laptop is the listener, so the mini occupies the peer side of the ticket.
function identity(status: unknown, hostId: string, viewerId: string) {
  // Other peers may be present. The ticket requires this host to be unambiguous.
  const ticket = viewerTicket(status, hostId, Date.now());
  if (!ticket || ticket.hostId !== viewerId) throw unavailable();
  const { Self, Peer, User } = status as {
    Self: { DNSName: string; NodeID: number; TailscaleIPs: string[] };
    Peer: Record<string, { ID: string; NodeID: number; DNSName: string; TailscaleIPs: string[] }>;
    User: Record<string, { LoginName: string }>;
  };
  const peer = Object.values(Peer).find((node) => node.ID === hostId)!;
  return {
    ticket,
    ip: peer.TailscaleIPs.find(isIPv4)!,
    node: peer.NodeID,
    name: peer.DNSName,
    selfNode: Self.NodeID,
    selfIp: Self.TailscaleIPs.find(isIPv4)!,
    authority: Self.DNSName.slice(0, -1).toLowerCase() + ':' + PORT,
    login: User[String(ticket.userId)]!.LoginName,
  };
}

type Identity = ReturnType<typeof identity>;
async function readProbe(req: IncomingMessage, expected: Identity, attempt: string) {
  const headers = req.headersDistinct;
  function one(name: string) {
    const values = headers[name];
    return values?.length === 1 ? values[0] : undefined;
  }
  if (
    req.method !== 'POST' ||
    req.url !== '/verify' ||
    req.socket.remoteAddress !== '127.0.0.1' ||
    one('x-forwarded-host') !== expected.authority ||
    one('x-forwarded-proto') !== 'https' ||
    one('x-forwarded-for') !== expected.ip ||
    one('tailscale-user-login') !== expected.login ||
    !one('content-length') ||
    headers['origin'] ||
    headers['tailscale-funnel-request'] ||
    headers['transfer-encoding']
  )
    throw unavailable();
  const data = await frame(req, 2);
  if (data.attempt !== attempt || !uuid(data.probe)) throw unavailable();
  return data.probe;
}

type Held = {
  server: Server;
  route?: { close: () => Promise<void> };
  respond?: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
};

function reply(res: ServerResponse, value?: string) {
  if (res.destroyed) return;
  res.statusCode = value ? 200 : 403;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Connection', 'close');
  res.end(JSON.stringify({ signature: value }));
}

function listener(exit: () => void): Held {
  let busy = false;
  const server = createServer(
    { requestTimeout: 10_000, headersTimeout: 10_000, maxHeaderSize: 8192 },
    async (req, res) => {
      if (busy || !held.respond) return reply(res);
      busy = true;
      try {
        await held.respond(req, res);
      } catch {
        reply(res);
      } finally {
        busy = false;
      }
    },
  );
  const held: Held = { server };
  // Enforce the byte cap without silently truncating duplicate headers.
  server.maxHeadersCount = 0;
  server.maxConnections = 8;
  server.maxRequestsPerSocket = 1;
  server.on('error', exit);
  return held;
}

export function createVerificationRoute(ports: Ports) {
  let held: Held | undefined;
  let running: { cancel: () => void; drain: Promise<void> } | undefined;
  let retry: Promise<void> | undefined;

  async function release() {
    if (!held) return;
    // Drop the signer first. Keep the port reserved until Serve proves removal.
    held.respond = undefined;
    const { server, route } = held;
    await route?.close();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
    held = undefined;
  }

  function close() {
    if (running) {
      running.cancel();
      return running.drain;
    }
    if (!held) return Promise.resolve();
    return (retry ??= release().finally(() => {
      retry = undefined;
    }));
  }

  async function enroll(
    { hostId, viewerId, attempt, nonce }: Enrollment,
    answer: (probe: string) => Promise<string>,
    confirm: (signal: AbortSignal) => Promise<unknown>,
    caller: AbortSignal,
  ): Promise<unknown> {
    if (running || held || retry || caller.aborted || !uuid(attempt) || !uuid(nonce))
      throw unavailable();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const signal = AbortSignal.any([caller, controller.signal]);
    const deadline = Date.now() + WINDOW_MS;
    const timer = setTimeout(cancel, WINDOW_MS).unref();
    function check() {
      if (signal.aborted || Date.now() >= deadline) throw unavailable();
    }
    async function verify(expected?: Identity) {
      check();
      const status = await cancellable(ports.status(), signal);
      check();
      const peer = identity(status, hostId, viewerId);
      if (expected && !isDeepStrictEqual(peer, expected)) throw unavailable();
      const whois = await cancellable(ports.whois(peer.ip), signal);
      check();
      if (!verifyViewer(status, whois, peer.ticket, Date.now())) throw unavailable();
      return peer;
    }
    async function exchange() {
      const expected = await verify();
      check();
      const resource = (held = listener(cancel));
      const { server } = resource;
      const ready = once(server, 'listening', { signal });
      server.listen({ host: '127.0.0.1', port: 0 });
      await ready;
      check();
      const address = server.address();
      if (!address || typeof address === 'string' || address.address !== '127.0.0.1')
        throw unavailable();
      // Await activation even on cancellation. Its retained handle may arrive before rejection.
      resource.route = await ports.openRoute(
        PORT,
        'http://127.0.0.1:' + address.port,
        expected.authority,
        signal,
        cancel,
        server,
        (route) => {
          resource.route = route;
        },
      );
      check();
      let answered = false;
      resource.respond = async (req, res) => {
        const probe = await readProbe(req, expected, attempt);
        // Consume the attempt before any asynchronous identity checks or signing.
        resource.respond = undefined;
        await verify(expected);
        check();
        if (res.destroyed) throw unavailable();
        const signed = signature(await cancellable(answer(probe), signal));
        await verify(expected);
        check();
        if (res.destroyed) throw unavailable();
        reply(res, signed);
        answered = true;
      };
      const result = await cancellable(confirm(signal), signal);
      if (!answered) throw unavailable();
      return result;
    }

    // A concurrent close joins this same drain, including an unfinished openRoute.
    const work = Promise.resolve().then(exchange);
    const drain = work.then(release, () => {
      cancel();
      return release();
    });
    running = { cancel, drain };
    try {
      const result = await work.finally(() => drain);
      check();
      return result;
    } catch {
      throw unavailable();
    } finally {
      clearTimeout(timer);
      cancel();
      running = undefined;
    }
  }
  return { enroll, close, cleanupPending: () => !!held && !running };
}
