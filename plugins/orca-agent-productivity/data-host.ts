import { createPublicKey, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { isIPv4 } from 'node:net';
import { isDeepStrictEqual } from 'node:util';
import { DEADLINE_MS, REQUEST_LIMIT, type Operation } from '../../src/shared/orca-request.ts';
import { listViewers, verifyViewer, viewerTicket, type ViewerTicket } from './device.ts';
import { enrollmentLine, isUuid, verifyEnrollment, type Enrollment } from './enrollment.ts';
import { batchReads, cancellable, checkedReply } from './remote-session.ts';
import { createRequestGrant, validBootstrap } from './request-grant.ts';
import { bundleStartup, startupKind, startupOperation } from './startup.ts';
import { accessStore, sameDevice, type Grant, type HostStore } from './remembered-access.ts';
import { fingerprint } from './viewer-identity.ts';

// Proxy headers never authorize a key. Require manual approval or a verified
// return probe signed with the nonce read over the paired Orca connection.
const PORT = 44691;
const WINDOW_MS = 15 * 60_000;
const ATTEMPT_MS = 60_000;
type Route = { close: () => Promise<void> };
type Ports = {
  version: string;
  automatic?: {
    // A list offers several candidates. None is bound until its proof completes.
    eligible: (signal: AbortSignal) => Promise<string | string[] | null>;
    canRecover?: (signal: AbortSignal) => Promise<boolean>;
    publish: (line: string) => void;
    confirm: (
      ip: string,
      dnsName: string,
      attempt: string,
      probe: string,
      signal: AbortSignal,
    ) => Promise<string>;
  };
  dispatch: (
    operation: Operation,
    signal: AbortSignal,
  ) => Promise<{ status: number; body: string }>;
  store: HostStore;
  status: () => Promise<unknown>;
  whois: (ip: string) => Promise<unknown>;
  openRoute: (
    port: number,
    target: string,
    authority: string,
    signal: AbortSignal,
    onExit: () => void,
    listener: Server,
    retain: (route: Route) => void,
  ) => Promise<Route>;
};

function identity(status: unknown, viewerId: string) {
  const now = Date.now();
  const ticket = viewerTicket(status, viewerId, now);
  if (!ticket) return null;
  // viewerTicket validated the row shape, same-owner peer and unique IPv4 assignment.
  const { Self, Peer, User } = status as {
    Self: { DNSName: string; NodeID: number };
    Peer: Record<string, { ID: string; TailscaleIPs: string[]; DNSName: string; NodeID: number }>;
    User: Record<string, { LoginName: string }>;
  };
  const peer = Object.values(Peer).find((row) => row.ID === viewerId)!;
  return {
    ticket,
    label: listViewers(status, now).find((device) => device.id === viewerId)!.label,
    ip: peer.TailscaleIPs.find(isIPv4)!,
    dnsName: peer.DNSName.slice(0, -1).toLowerCase(),
    hostNode: Self.NodeID,
    viewerNode: peer.NodeID,
    login: User[String(ticket.userId)]!.LoginName,
    authority: Self.DNSName.slice(0, -1).toLowerCase() + ':' + PORT,
  };
}
type Identity = NonNullable<ReturnType<typeof identity>>;
type Hello = NonNullable<ReturnType<typeof checkedHello>>;
type Attempt = { viewer: Identity; hello: Hello; input: Enrollment; expires: number };
type Verify = (signal: AbortSignal) => Promise<number>;
type Checks = { expected: Identity; verify: Verify; verifyCandidate: Verify };
type Session = {
  controller: AbortController;
  opening?: Promise<void>;
  saving?: Promise<void>;
  server?: Server;
  route?: Route;
  deadline: number;
  timer?: NodeJS.Timeout;
  approved?: Grant;
  pending?: Grant;
  unclaimed: boolean;
  attempts: Map<string, Attempt>;
  requests: AbortController;
  // The listener's host as checked at launch.
  anchor?: Identity;
  // The one viewer served. Unset while unclaimed: each request is checked alone.
  expected?: Identity;
  label?: string;
  checks: Map<string, Checks>;
  ready?: boolean;
  pinned?: { key: string; grant: ReturnType<typeof createRequestGrant> };
};

// The forwarded address only selects which unambiguous peer to check. WhoIs
// and the signed callback must still prove that it is the caller.
function claimant(anchor: Identity, from: string[] | undefined, status: unknown) {
  if (from?.length !== 1) return;
  const matches = listViewers(status, Date.now())
    .map(({ id }) => identity(status, id))
    .filter((peer) => peer?.ip === from[0]);
  const peer = matches.length === 1 ? matches[0] : undefined;
  if (
    !peer ||
    peer.ticket.hostId !== anchor.ticket.hostId ||
    peer.ticket.userId !== anchor.ticket.userId ||
    peer.hostNode !== anchor.hostNode ||
    peer.authority !== anchor.authority ||
    peer.login !== anchor.login
  )
    return;
  return peer;
}

async function readFrame(req: IncomingMessage, expected: Identity) {
  const headers = req.headersDistinct;
  function one(name: string) {
    const values = headers[name];
    return values?.length === 1 ? values[0] : undefined;
  }
  const length = Number(one('content-length'));
  if (
    req.method !== 'POST' ||
    (req.url !== '/challenge' && req.url !== '/operation' && req.url !== '/enroll') ||
    req.socket.remoteAddress !== '127.0.0.1' ||
    one('x-forwarded-host') !== expected.authority ||
    one('x-forwarded-proto') !== 'https' ||
    one('x-forwarded-for') !== expected.ip ||
    one('tailscale-user-login') !== expected.login ||
    headers['origin'] ||
    headers['tailscale-funnel-request'] ||
    headers['content-encoding'] ||
    headers['transfer-encoding'] ||
    one('content-type') !== 'application/json' ||
    !Number.isSafeInteger(length) ||
    length < 2 ||
    length > REQUEST_LIMIT
  )
    throw new Error();
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > length) throw new Error();
    chunks.push(chunk);
  }
  if (size !== length) throw new Error();
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  const frame: unknown = JSON.parse(text);
  // This private protocol emits compact JSON. Reject duplicate keys before dispatch.
  if (!frame || typeof frame !== 'object' || Array.isArray(frame) || JSON.stringify(frame) !== text)
    throw new Error();
  return frame as Record<string, unknown>;
}

function checkedHello(ticket: ViewerTicket, build: string, frame: Record<string, unknown>) {
  const { version, hostId, viewerId, publicKey } = frame;
  if (
    Object.keys(frame).length !== 4 ||
    typeof publicKey !== 'string' ||
    !/^[A-Za-z0-9_-]{59}$/.test(publicKey)
  )
    throw new Error();
  if (hostId !== ticket.hostId || viewerId !== ticket.viewerId || version !== build) return null;
  const key = createPublicKey({
    key: Buffer.from(publicKey, 'base64url'),
    format: 'der',
    type: 'spki',
  });
  if (
    key.asymmetricKeyType !== 'ed25519' ||
    key.export({ type: 'spki', format: 'der' }).toString('base64url') !== publicKey
  )
    throw new Error();
  return { target: { hostId, viewerId, version }, publicKey, key };
}

function challenge(session: Session, { target, publicKey, key }: Hello) {
  if (session.approved && session.approved.publicKey !== publicKey) return null;
  if (session.pinned && session.pinned.key !== publicKey) return null;
  session.pinned ??= {
    key: publicKey,
    grant: createRequestGrant(target, key),
  };
  return { challenge: session.pinned.grant.challenge() };
}

function sameRoute(a: Identity, b: Identity) {
  return (
    sameDevice(a.ticket, b.ticket) &&
    a.authority === b.authority &&
    a.ip === b.ip &&
    a.login === b.login
  );
}

export function createDataHost(ports: Ports) {
  const { version, automatic } = ports;
  if (typeof version !== 'string' || !version.trim()) throw Error();
  const access = accessStore(ports.store);
  let remembered: Grant | null = null;
  let generation = 0;
  let blocked = false;
  // Only failed reads are retryable. An uncertain revoke must never restore a grant.
  let canRetry = false;
  let approving = false;
  let restoring = false;
  let discovery: AbortController | undefined;
  let current: Session | undefined;
  let quarantine: Session | undefined;
  let closing: Promise<void> | undefined;
  let inFlight = 0;
  const readPeers = batchReads(() => ports.status());
  const active = (s: Session) => current === s && !!s.route && Date.now() < s.deadline;
  // Use a new batch after dispatch. A concurrent revoke, reassignment or
  // ambiguous status must suppress even an already completed service reply.
  function verifier(session: Session, expected: Identity, enrollment = false) {
    return batchReads(async (signal) => {
      const approved = session.approved;
      try {
        if (!active(session)) return 503;
        const status = await ports.status();
        if (signal.aborted || !active(session)) return 503;
        const fresh = identity(status, expected.ticket.viewerId);
        if (!fresh) return 503;
        if (!sameRoute(fresh, expected)) return 409;
        const whois = await ports.whois(expected.ip);
        if (signal.aborted || !active(session) || approved !== session.approved) return 503;
        if (enrollment) {
          if (
            fresh.dnsName !== expected.dnsName ||
            fresh.hostNode !== expected.hostNode ||
            fresh.viewerNode !== expected.viewerNode
          )
            return 403;
          if (approved) {
            if ((await automatic?.canRecover?.(signal)) !== true) return 403;
          } else if (
            !session.unclaimed ||
            ![await automatic?.eligible(signal)].flat().includes(fresh.ticket.viewerId)
          )
            return 403;
          if (signal.aborted || !active(session) || approved !== session.approved) return 503;
        }
        if (approved) {
          const saved = await access.read();
          if (
            !saved ||
            saved.publicKey !== approved.publicKey ||
            !sameDevice(saved.ticket, approved.ticket) ||
            !sameDevice(saved.ticket, expected.ticket)
          )
            return 403;
        }
        return verifyViewer(status, whois, expected.ticket, Date.now()) ? 200 : 403;
      } catch {
        return 503;
      }
    });
  }

  // Each viewer identity has its own batches. A candidate's Orca checks must
  // never gate the approved viewer's batch.
  function checksFor(session: Session, expected: Identity) {
    const id = expected.ticket.viewerId;
    let checks = session.checks.get(id);
    if (!checks || !isDeepStrictEqual(checks.expected, expected)) {
      checks = {
        expected,
        verify: verifier(session, expected),
        verifyCandidate: verifier(session, expected, true),
      };
      session.checks.set(id, checks);
    }
    return checks;
  }

  function issue(attempts: Map<string, Attempt>, viewer: Identity, hello: Hello) {
    const now = Date.now();
    for (const [id, entry] of attempts) if (entry.expires <= now) attempts.delete(id);
    if (!automatic || attempts.size >= 8) throw Error();
    const attempt = randomUUID();
    const nonce = randomUUID();
    const input = { ...hello.target, publicKey: hello.publicKey, attempt, nonce };
    automatic.publish(enrollmentLine(attempt, nonce));
    attempts.set(attempt, { viewer, hello, input, expires: now + ATTEMPT_MS });
    return { attempt };
  }

  // Both approval paths hold the single writer until the durable marker is
  // verified, or until a canceled or partial write has been withdrawn.
  async function commit(session: Session, grant: Grant, viewer: Identity, valid: () => boolean) {
    // Only the winning writer crosses generations. Cancel old dispatches and
    // competing proofs before the first storage await, even on rollback.
    if (!session.pending) session.requests.abort();
    session.attempts.clear();
    try {
      await access.approve(grant, valid);
      if (!valid()) throw Error();
    } catch {
      remembered = null;
      try {
        await access.revoke();
      } catch {
        blocked = true;
      }
      throw Error();
    }
    // Pending manual reads may wait for the owner's decision until it is durable.
    if (session.pending) session.requests.abort();
    session.requests = new AbortController();
    session.pinned?.grant.revoke();
    session.pinned = undefined;
    session.ready = false;
    remembered = session.approved = grant;
    session.expected = viewer;
    session.label = viewer.label;
    session.pending = undefined;
    session.unclaimed = false;
    session.deadline = Infinity;
    clearTimeout(session.timer);
  }

  async function serve(session: Session, req: IncomingMessage, res: ServerResponse) {
    const controller = new AbortController();
    const connection = AbortSignal.any([controller.signal, session.controller.signal]);
    const signal = AbortSignal.any([connection, session.requests.signal]);
    let ended = false;
    function timeout() {
      controller.abort();
      reply(503);
    }
    let timer = setTimeout(timeout, DEADLINE_MS).unref();
    function reply(code: number, data: unknown = {}) {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      res.statusCode = code;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Connection', 'close');
      res.end(JSON.stringify(data));
    }
    res.once('close', () => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      controller.abort();
    });
    if (!active(session) || inFlight >= 64) return reply(503);
    if (blocked || (approving && !session.pending)) return reply(403);
    inFlight++;
    try {
      let viewer = session.expected;
      if (!viewer) {
        const status = await readPeers(signal).catch(() => undefined);
        if (status === undefined || !active(session)) return reply(503);
        viewer = claimant(session.anchor!, req.headersDistinct['x-forwarded-for'], status);
        if (!viewer) return reply(403);
      }
      const { expected, verify, verifyCandidate } = checksFor(session, viewer);
      const frame = await readFrame(req, expected);
      if (signal.aborted || !active(session)) return reply(503);
      const { approved, attempts } = session;
      if (req.url === '/challenge') {
        const hello = checkedHello(expected.ticket, version, frame);
        if (!hello) return reply(409);
        const replacement = approved && approved.publicKey !== hello.publicKey;
        if (replacement && !automatic?.canRecover) return reply(409);
        const enroll = session.unclaimed || replacement;
        const before = await (enroll ? verifyCandidate : verify)(signal);
        if (signal.aborted || !active(session)) return reply(503);
        if (before !== 200) return reply(before);
        if (enroll) return reply(200, issue(attempts, expected, hello));
        const result = challenge(session, hello);
        return result ? reply(200, result) : reply(409);
      }
      if (req.url === '/enroll') {
        const { attempt } = frame;
        if (!automatic || Object.keys(frame).length !== 1 || !isUuid(attempt)) return reply(403);
        const entry = attempts.get(attempt);
        // Only the same unchanged device can use or consume its attempt.
        if (!entry || !isDeepStrictEqual(entry.viewer, expected)) return reply(403);
        if (!attempts.delete(attempt) || entry.expires <= Date.now()) return reply(403);
        const { hello, input, expires } = entry;
        clearTimeout(timer);
        timer = setTimeout(timeout, expires - Date.now()).unref();
        const valid = () =>
          active(session) &&
          !connection.aborted &&
          session.approved === approved &&
          !blocked &&
          Date.now() < expires;
        const currentAttempt = () => !signal.aborted && !approving && valid();
        if ((await verifyCandidate(signal)) !== 200 || !currentAttempt()) return reply(403);
        const probe = randomUUID();
        const signature = await automatic.confirm(
          expected.ip,
          expected.dnsName,
          attempt,
          probe,
          signal,
        );
        if (!currentAttempt() || !verifyEnrollment(input, probe, signature)) return reply(403);
        if ((await verifyCandidate(signal)) !== 200 || !currentAttempt()) return reply(403);
        approving = true;
        try {
          const grant = { ticket: expected.ticket, publicKey: hello.publicKey };
          session.saving = commit(session, grant, expected, valid);
          try {
            await session.saving;
          } catch {
            // Rollback has disabled automatic access. Retire this listener only
            // after the write settles, since shutdown also drains the writer.
            if (current === session) {
              interrupt();
              await stop();
            }
            throw Error();
          }
          if (connection.aborted || !active(session)) return reply(503);
          return reply(200, challenge(session, hello));
        } finally {
          approving = false;
        }
      }
      if (session.unclaimed) return reply(403);
      const before = await verify(signal);
      if (signal.aborted || !active(session)) return reply(503);
      if (before !== 200) return reply(before);
      const pinned = session.pinned;
      if (!pinned) return reply(403);
      const op = pinned.grant.consume(frame);
      // The two startup reads are bootstraps that may carry one more fixed read.
      const startup = startupKind(op);
      const bootstrap = !!startup || (op.method === 'GET' && op.url === '/api/bootstrap');
      if (!session.approved) {
        if (!bootstrap) return reply(403);
        session.pending ??= { ticket: expected.ticket, publicKey: pinned.key };
        return reply(202, { pending: true });
      }
      if (!session.ready && !bootstrap) return reply(403);
      // After a read, the request must still be live and the grant must still hold.
      const recheck = async () => {
        if (signal.aborted || !active(session)) return 503;
        const status = await verify(signal);
        return signal.aborted || !active(session) ? 503 : status;
      };
      let result = checkedReply(await ports.dispatch(startup ? startupOperation() : op, signal));
      const after = await recheck();
      if (after !== 200) return reply(after);
      if (op.url.split('?')[0] === '/api/bootstrap') {
        if (!validBootstrap(result, version)) {
          session.ready = false;
          return reply(409);
        }
        session.ready = true;
      }
      if (startup) {
        // The live roster is optional. Give it one poll interval so a slow
        // source cannot hold up the rest of an otherwise ready dashboard.
        const read = (next: Operation) => {
          if (startup === 'card') return ports.dispatch(next, signal);
          const stop = AbortSignal.any([signal, AbortSignal.timeout(2_000)]);
          return cancellable(ports.dispatch(next, stop), stop);
        };
        const bundled = await bundleStartup(startup, result, read, signal);
        if (bundled) {
          const last = await recheck();
          if (last !== 200) return reply(last);
          result = bundled;
        }
      }
      reply(200, result);
    } catch {
      reply(signal.aborted ? 503 : 403);
    } finally {
      inFlight--;
    }
  }

  async function shutdown(session: Session) {
    clearTimeout(session.timer);
    session.attempts.clear();
    session.pinned?.grant.revoke();
    session.pinned = undefined;
    session.controller.abort();
    await session.opening?.catch(() => {});
    // Stop authorizing immediately, then keep the ephemeral port reserved while
    // the foreground Serve process withdraws its route.
    await session.route?.close();
    const server = session.server;
    if (server) {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    }
  }
  function stop() {
    if (closing) return closing;
    const session = current ?? quarantine;
    if (!session) return Promise.resolve();
    current = undefined;
    quarantine = session;
    closing = shutdown(session)
      // Withdraw immediately, but drain any canceled enrollment before disposal.
      .finally(() => session.saving?.catch(() => {}))
      .then(() => {
        quarantine = undefined;
      })
      .finally(() => {
        closing = undefined;
      });
    return closing;
  }
  async function open(session: Session, ids: string[]) {
    const status = await ports.status();
    const { signal } = session.controller;
    signal.throwIfAborted();
    const anchor = identity(status, ids[0]!);
    if (
      !anchor ||
      // An unclaimed host must still see exactly the peers eligibility offered.
      (session.unclaimed &&
        (listViewers(status, Date.now()).length !== ids.length ||
          !ids.every((id) => identity(status, id)))) ||
      (session.approved && !sameDevice(anchor.ticket, session.approved.ticket))
    )
      throw new Error();
    session.anchor = anchor;
    if (!session.unclaimed) session.expected = anchor;
    // Never name one candidate of several.
    if (ids.length === 1) session.label = anchor.label;
    const exit = () => {
      if (current === session) void stop().catch(() => {});
    };
    const server = createServer(
      { requestTimeout: DEADLINE_MS, headersTimeout: DEADLINE_MS, maxHeaderSize: 8192 },
      (req, res) => {
        void serve(session, req, res);
      },
    );
    server.maxConnections = 64;
    session.server = server;
    server.on('error', exit);
    const ready = once(server, 'listening', { signal });
    server.listen({ host: '127.0.0.1', port: 0 });
    await ready;
    signal.throwIfAborted();
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error();
    session.route = await ports.openRoute(
      PORT,
      'http://127.0.0.1:' + address.port,
      anchor.authority,
      signal,
      exit,
      server,
      (route) => {
        session.route = route;
      },
    );
    signal.throwIfAborted();
    if (session.approved || session.unclaimed) {
      session.deadline = Infinity;
      return;
    }
    session.deadline = Date.now() + WINDOW_MS;
    session.timer = setTimeout(exit, WINDOW_MS).unref();
  }
  async function start(ids: string[], approved?: Grant, unclaimed = false) {
    if (current || closing || quarantine) throw new Error('Host already running.');
    const session: Session = {
      controller: new AbortController(),
      requests: new AbortController(),
      deadline: 0,
      approved,
      unclaimed,
      attempts: new Map(),
      checks: new Map(),
    };
    current = session;
    session.opening = open(session, ids);
    try {
      await session.opening;
      session.controller.signal.throwIfAborted();
    } catch {
      if (current === session) await stop();
      throw new Error('Host unavailable.');
    }
  }
  // A manual start, withdrawal or disposal retires automatic discovery for
  // this worker. An unexpected foreground route exit alone can be retried.
  function interrupt() {
    generation++;
    discovery?.abort();
  }
  function idle() {
    return !blocked && !current && !closing && !quarantine && !approving && !restoring;
  }
  async function autoStart() {
    if (!automatic || generation || remembered || discovery || approving) return;
    // A Mac may have been installed before it acquired an outgoing Orca
    // pairing. Release the verification port before it becomes the viewer.
    const waiting = current;
    if (waiting ? !waiting.unclaimed || !active(waiting) : !idle()) return;
    discovery = new AbortController();
    const { signal } = discovery;
    try {
      const offered = await automatic.eligible(signal);
      if (waiting) {
        if (current === waiting && waiting.unclaimed && !approving) {
          // Requests are checked alone, so peers coming or going keep the listener.
          if (!offered) await stop();
          else if (offered !== waiting.anchor?.ticket.viewerId) waiting.label = undefined;
        }
        return;
      }
      if (!offered || signal.aborted || remembered || !idle()) return;
      await start([offered].flat(), undefined, true);
    } catch {
      // No proof or unavailable route. Leave manual access available.
    } finally {
      discovery = undefined;
    }
  }
  async function restore() {
    if (!idle() || discovery) return;
    const turn = generation;
    restoring = true;
    let record: Grant | null;
    try {
      record = await access.read();
    } catch {
      if (turn === generation) {
        blocked = true;
        canRetry = true;
      }
      return;
    } finally {
      restoring = false;
    }
    if (turn !== generation || blocked || current || closing || quarantine || approving) return;
    remembered = record;
    if (record) await start([record.ticket.viewerId], record).catch(() => {});
  }
  async function revoke() {
    interrupt();
    // Turning off an unclaimed listener must survive a worker restart too.
    const clear = !!automatic || !!remembered || blocked || approving || restoring;
    remembered = null;
    canRetry = false;
    blocked = clear;
    const stopped = stop();
    const [a, b] = await Promise.allSettled([stopped, clear ? access.revoke() : Promise.resolve()]);
    blocked = b.status === 'rejected';
    if (blocked || a.status === 'rejected') throw Error('Could not confirm removal.');
  }
  return {
    autoStart,
    async start(id: string) {
      if (remembered || !idle()) throw Error();
      interrupt();
      await start([id]);
    },
    async approve(displayed: string) {
      const session = current;
      const pending = session?.pending;
      if (
        !session ||
        !pending ||
        !active(session) ||
        blocked ||
        approving ||
        fingerprint(pending.publicKey) !== displayed
      )
        throw Error();
      approving = true;
      try {
        const fresh = identity(await ports.status(), pending.ticket.viewerId);
        if (!fresh || !session.expected || !sameRoute(fresh, session.expected) || !active(session))
          throw Error();
        await commit(session, pending, session.expected, () => active(session));
      } finally {
        approving = false;
      }
    },
    restore,
    async retryRestore() {
      if (!blocked || !canRetry || current || closing || quarantine || approving || restoring)
        throw Error();
      canRetry = false;
      blocked = false;
      await restore();
    },
    revoke,
    stop: () => {
      interrupt();
      return stop();
    },
    state: () => ({
      active: !!current && active(current),
      automatic: !!current?.unclaimed,
      viewerLabel: current?.label ?? null,
      // Orca validates nested fields as JSON before delivering a panel reply.
      pending: current?.pending ? fingerprint(current.pending.publicKey) : null,
      remembered: !!remembered,
      blocked,
      canRetry,
      cleanupPending: !!quarantine,
    }),
  };
}
