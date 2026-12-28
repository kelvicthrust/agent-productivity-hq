import { viewerIdentity, fingerprint, type SecretStore } from './viewer-identity.ts';
import { randomUUID, type KeyObject } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { request } from 'node:https';
import { isDeepStrictEqual } from 'node:util';
import {
  DEADLINE_MS,
  REPLY_LIMIT,
  REQUEST_LIMIT,
  type Caller,
  type Operation,
} from '../../src/shared/orca-request.ts';
import { listViewers, resolveDataMac, viewerTicket } from './device.ts';
import { readEnrollmentNonce, samePairing, type OrcaInventory, type Pairing } from './discovery.ts';
import { isUuid, signEnrollment, type Enrollment } from './enrollment.ts';
import { batchReads, cancellable, checkedReply, createRemoteSession } from './remote-session.ts';
import { signOperation, validBootstrap } from './request-grant.ts';
import { openStartup, startupKind, startupOperation, type Startup } from './startup.ts';
import type { DailySummary } from './daily-summary.ts';
import { candidateOrcaHost, orcaBinding, targetOrcaHost, type OrcaBinding } from './selection.ts';

type Ports = {
  version: string;
  store: SecretStore;
  inventory(signal: AbortSignal): Promise<OrcaInventory>;
  status(): Promise<unknown>;
  read(): Promise<unknown>;
  save(binding: OrcaBinding): Promise<void>;
  // Connect to this listed pairing only. read and save must hold its own pin.
  target?: Pairing;
  inspect?(identity: string): Promise<'fresh' | 'existing' | 'conflict'>;
  readNonce?: typeof readEnrollmentNonce;
  enroll?: (
    input: Enrollment,
    answer: (probe: string) => Promise<string>,
    confirm: (signal: AbortSignal) => Promise<unknown>,
    signal: AbortSignal,
  ) => Promise<unknown>;
};
type Route = NonNullable<ReturnType<typeof resolveDataMac>>;
type Choice = {
  binding: OrcaBinding;
  route: Route;
  label: string;
  owner: number;
  pluginKey: string;
  sourceId: string;
  runtimeId: string | null;
  tailnetHost: string | null;
};
type Blocked = Exclude<ReturnType<typeof candidateOrcaHost>['state'], 'candidate'>;
type Picker = { hosts: { id: string; label: string }[] };
export type ViewerState = Picker &
  (
    | { state: 'pending'; id?: string; label: string; fingerprint: string }
    | { state: 'locked' }
    | { state: Blocked }
    | { state: 'ready'; id: string; label: string; bootstrap?: string; summary?: DailySummary }
  );

function record(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}

// Connect directly to the peer's validated IPv4 address. Use its MagicDNS
// name for SNI, certificate verification and Host. Never follow a redirect.
async function post(
  route: Route,
  path: '/challenge' | '/enroll' | '/operation',
  body: unknown,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const json = JSON.stringify(body);
  if (Buffer.byteLength(json) > REQUEST_LIMIT) throw Error();
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    request(
      {
        method: 'POST',
        path,
        hostname: route.ip,
        port: 44691,
        servername: route.dnsName,
        agent: false,
        rejectUnauthorized: true,
        signal,
        headers: {
          Host: route.dnsName + ':44691',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(json),
        },
      },
      resolve,
    )
      .once('error', reject)
      .end(json);
  });
  try {
    const pending = response.statusCode === 202 && path === '/operation';
    if (response.statusCode !== 200 && !pending) {
      return {
        state:
          response.statusCode === 403
            ? 'unverified'
            : response.statusCode === 409
              ? 'changed'
              : 'unavailable',
      } as const;
    }
    if (
      response.headers['content-encoding'] ||
      (response.headersDistinct && response.headersDistinct['content-type']?.length !== 1) ||
      !/^application\/json(?:\s*;|$)/i.test(response.headers['content-type'] ?? '')
    )
      throw new Error();
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of response) {
      if ((bytes += chunk.length) > REPLY_LIMIT) throw new Error();
      chunks.push(chunk);
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    const data: unknown = JSON.parse(text);
    if (!record(data) || JSON.stringify(data) !== text) throw new Error();
    if (pending) {
      if (Object.keys(data).length !== 1 || data.pending !== true) throw Error();
      return { state: 'pending' } as const;
    }
    return { state: 'ok', data } as const;
  } finally {
    response.destroy();
  }
}

async function enroll(
  ports: Ports,
  choice: Choice,
  offer: Omit<Enrollment, 'nonce'>,
  check: (signal: AbortSignal) => Promise<{ privateKey: KeyObject }>,
  signal: AbortSignal,
) {
  const { attempt } = offer;
  const { id } = choice.binding;
  if (!ports.enroll || !isUuid(id)) throw Error();
  const lifetime = new AbortController();
  const stop = AbortSignal.any([signal, lifetime.signal, AbortSignal.timeout(60_000)]);
  try {
    await check(stop);
    const read = ports.readNonce ?? readEnrollmentNonce;
    const nonce = await cancellable(read(id, choice.pluginKey, attempt, stop), stop);
    if (!isUuid(nonce) || nonce === attempt) throw Error();
    await check(stop);
    const input = Object.freeze({ ...offer, nonce });
    // Claim each callback before its first await. A timeout or a late second
    // request must never sign another probe or repeat the enrollment write.
    let answering = false;
    let signed = false;
    let confirming = false;
    let confirmation: unknown;
    async function answer(probe: string) {
      if (answering || confirmation || !isUuid(probe) || probe === attempt || probe === nonce)
        throw Error();
      answering = true;
      const keys = await check(stop);
      stop.throwIfAborted();
      const signature = signEnrollment(input, probe, keys.privateKey);
      signed = true;
      return signature;
    }
    async function confirm(caller: AbortSignal) {
      if (confirming) throw Error();
      confirming = true;
      const requestSignal = AbortSignal.any([stop, caller]);
      await check(requestSignal);
      confirmation = await post(choice.route, '/enroll', { attempt }, requestSignal);
      requestSignal.throwIfAborted();
      return confirmation;
    }
    const result = await cancellable(ports.enroll(input, answer, confirm, stop), stop);
    stop.throwIfAborted();
    if (
      !signed ||
      result !== confirmation ||
      !record(result) ||
      result.state !== 'ok' ||
      !record(result.data) ||
      Object.keys(result.data).length !== 1 ||
      !isUuid(result.data.challenge) ||
      result.data.challenge === attempt ||
      result.data.challenge === nonce
    )
      throw Error();
    return result.data.challenge;
  } finally {
    lifetime.abort();
  }
}

function sameChoice(a: Choice, b: Choice) {
  return (
    a.owner === b.owner &&
    a.pluginKey === b.pluginKey &&
    a.sourceId === b.sourceId &&
    a.runtimeId === b.runtimeId &&
    a.tailnetHost === b.tailnetHost &&
    a.binding.id === b.binding.id &&
    a.binding.installationId === b.binding.installationId &&
    a.binding.pairedDeviceId === b.binding.pairedDeviceId &&
    a.binding.pairingRevision === b.binding.pairingRevision &&
    a.route.identity === b.route.identity &&
    a.route.ip === b.route.ip &&
    a.route.dnsName === b.route.dnsName &&
    a.route.viewerId === b.route.viewerId
  );
}

function preflight(
  inventory: OrcaInventory,
  status: unknown,
  preference: unknown,
  target?: Pairing,
) {
  const candidate = target
    ? targetOrcaHost(inventory, preference, target)
    : candidateOrcaHost(inventory, preference);
  if (candidate.state !== 'candidate') return candidate;
  const { host, saved } = candidate;
  const route = resolveDataMac(host, status, Date.now());
  // Offline is a retry hint only. It can never supply a route or grant.
  if (
    !route &&
    record(status) &&
    record(status.Peer) &&
    Object.values(status.Peer).some((peer) => {
      if (!record(peer) || peer.Online !== false) return false;
      if (saved) return peer.ID === saved.identity;
      // Reinstalling clears the pin. Only use the Orca endpoint to schedule
      // rediscovery. An offline peer cannot be contacted or saved.
      return (
        !!host.tailnetHost &&
        ((typeof peer.DNSName === 'string' &&
          peer.DNSName.toLowerCase() === host.tailnetHost + '.') ||
          (Array.isArray(peer.TailscaleIPs) && peer.TailscaleIPs.includes(host.tailnetHost)))
      );
    })
  )
    return { state: 'unavailable' } as const;
  const { label, pluginKey, sourceId, runtimeId, tailnetHost } = host;
  if (!route || !pluginKey || !sourceId) return { state: 'unverified' } as const;
  if (saved && saved.identity !== route.identity) return { state: 'changed' } as const;
  const ticket = viewerTicket(status, route.identity, Date.now());
  if (
    !ticket ||
    inventory.hosts.some(
      (other) =>
        other !== host && (other.tailnetHost === route.ip || other.tailnetHost === route.dnsName),
    )
  )
    return { state: 'unverified' } as const;
  const binding = orcaBinding(host, route.identity);
  if (!binding) return { state: 'unverified' } as const;
  const choice = {
    binding,
    route,
    label,
    owner: ticket.userId,
    pluginKey,
    sourceId,
    runtimeId,
    tailnetHost,
  };
  return { state: 'candidate', host, choice } as const;
}

export function createViewer(ports: Ports) {
  const { version } = ports;
  if (typeof version !== 'string' || !version.trim()) throw Error();
  const listed = ports.target && { ...ports.target };
  let offered = new Map<string, Choice>();
  let current: ReturnType<typeof createRemoteSession> | undefined;
  let active: AbortController | undefined;
  let closed = false;
  let pendingChoice: string | undefined;
  let saving = Promise.resolve();

  const snapshot = batchReads(async (signal) => {
    // A selection change can cancel presentation but cannot undo an in-flight
    // native save. Observe its final state before selecting again.
    await saving;
    signal.throwIfAborted();
    const reads = [ports.inventory(signal), ports.status(), ports.read()] as const;
    // Keep the batch occupied until its CLI calls settle, including on a
    // fast storage failure. A failed pin read must never become a null pin.
    const [inventory, status, saved] = await Promise.all(reads).catch(async () => {
      await Promise.allSettled(reads);
      throw Error();
    });
    signal.throwIfAborted();
    return { inventory, status, saved };
  });
  // Only initial pairing may create an identity. A removed or rotated key
  // during an operation must not silently enroll a replacement.
  const loadKey = batchReads(() =>
    viewerIdentity({
      protection: () => ports.store.protection(),
      get: (key) => ports.store.get(key),
      set: async () => {
        throw Error();
      },
    }),
  );

  async function run(
    action: 'scan' | 'choose' | 'list',
    caller: AbortSignal,
    id?: string,
    startup?: Startup,
  ): Promise<ViewerState> {
    caller.throwIfAborted();
    if (closed) throw new DOMException('Viewer closed', 'AbortError');
    // A targeted viewer connects by scanning. A manual choice could replace its pin.
    if (listed && action !== 'scan') return { state: 'unverified', hosts: [] };
    active?.abort();
    current?.close();
    current = undefined;
    const task = (active = new AbortController());
    const signal = AbortSignal.any([caller, task.signal, AbortSignal.timeout(DEADLINE_MS)]);
    const resuming = action === 'choose' && !!id && id === pendingChoice;
    pendingChoice = undefined;
    const expected = action === 'choose' ? offered.get(id ?? '') : undefined;
    // Keep the visible picker valid while automatic reconnect is in flight.
    // A click still has to match fresh inventory and the exact original binding.
    const nextOffers = new Map<string, Choice>();
    if (action !== 'scan') offered.clear();
    const hosts: Picker['hosts'] = [];
    let failure: Blocked = 'unavailable';
    function deny(state: Blocked): never {
      failure = state;
      throw Error();
    }
    try {
      if (action === 'choose' && !expected) return { state: 'unverified', hosts };
      const { inventory, status, saved } = await snapshot(signal);
      signal.throwIfAborted();
      for (const host of inventory.hosts) {
        // A targeted viewer never offers or names another row.
        if (listed && !samePairing(host, listed)) continue;
        const one = preflight({ complete: true, hosts: [host] }, status, null);
        if (one.state !== 'candidate') continue;
        const key = randomUUID();
        nextOffers.set(key, one.choice);
        const duplicate = inventory.hosts.some((h) => h !== host && h.label === host.label);
        hosts.push({
          id: key,
          label: duplicate ? host.label + ' · ' + host.id.slice(-6) : host.label,
        });
      }
      if (action === 'list') return { state: 'choose', hosts };
      const selected = preflight(inventory, status, expected?.binding ?? saved, listed);
      if (selected.state !== 'candidate') return { state: selected.state, hosts };
      const { choice } = selected;
      if (expected && !sameChoice(expected, choice)) return { state: 'changed', hosts };
      const key = [...nextOffers].find(([, candidate]) => sameChoice(candidate, choice))?.[0];
      if (!key) return { state: 'changed', hosts };
      const { route, binding, label } = choice;
      const target = { version, hostId: route.identity, viewerId: route.viewerId };
      async function inspectNew(stop: AbortSignal) {
        if (!listed || !ports.inspect || saved !== null) return;
        const state = await cancellable(ports.inspect(route.identity), stop);
        stop.throwIfAborted();
        if (state === 'conflict') deny('changed');
        return state;
      }
      const identity = await inspectNew(signal);
      signal.throwIfAborted();
      const publicKey = await cancellable(
        // A lost pinned key needs an explicit choice and manual approval.
        // Background reconnects must never silently generate a replacement.
        ((saved === null && identity !== 'existing') || (action === 'choose' && !resuming)
          ? viewerIdentity(ports.store)
          : loadKey(signal)
        ).then(
          (keys) => keys.publicKey,
          () => null,
        ),
        signal,
      );
      signal.throwIfAborted();
      if (!publicKey) return { state: 'locked', hosts };
      const helloBody = { ...target, publicKey };
      let preference = saved;
      let enrolling = false;

      function uniquePairing(devices: OrcaInventory, network: unknown) {
        // Every check already holds a target to its own row and Mac.
        if (listed) return true;
        const only = candidateOrcaHost(devices, null);
        return (
          only.state === 'candidate' &&
          only.host.id === binding.id &&
          listViewers(network, Date.now()).length === 1
        );
      }

      async function check(stop: AbortSignal) {
        stop.throwIfAborted();
        if (preference === null) await inspectNew(stop);
        const [fresh, keys] = await Promise.all([snapshot(stop), loadKey(stop)]);
        stop.throwIfAborted();
        if (keys.publicKey !== publicKey || !isDeepStrictEqual(fresh.saved, preference))
          deny('changed');
        const now = preflight(fresh.inventory, fresh.status, binding, listed);
        if (now.state !== 'candidate') deny(now.state);
        if (!sameChoice(now.choice, choice)) deny('changed');
        if (enrolling && !uniquePairing(fresh.inventory, fresh.status)) deny('unverified');
        return {
          inventory: fresh.inventory,
          proofs: new Map([[now.host, { state: 'verified' as const, identity: route.identity }]]),
          privateKey: keys.privateKey,
        };
      }

      async function exchange(
        op: Operation,
        stop: AbortSignal,
        mode: 'initial' | 'resume' | 'operation' = 'operation',
      ): Promise<{ status: number; body: string } | null> {
        // Consent may change while verifying the peer or consuming its challenge.
        // Share one fresh attempt across both stages for a pending read only.
        const bootstrap = !!startupKind(op) || (op.method === 'GET' && op.url === '/api/bootstrap');
        const retry = mode === 'resume' && bootstrap;
        const hello = await post(route, '/challenge', helloBody, stop);
        if (retry && hello.state === 'unavailable') {
          await check(stop);
          return exchange(op, stop);
        }
        if (hello.state !== 'ok') deny(hello.state === 'pending' ? 'unverified' : hello.state);
        if (Object.keys(hello.data).length !== 1) deny('unverified');
        let { challenge } = hello.data;
        if (Object.hasOwn(hello.data, 'attempt')) {
          const { attempt } = hello.data;
          if (
            mode !== 'initial' ||
            !bootstrap ||
            saved !== null ||
            !isUuid(attempt) ||
            !uniquePairing(inventory, status)
          )
            deny('unverified');
          enrolling = true;
          failure = 'unverified';
          challenge = await enroll(ports, choice, { ...helloBody, attempt }, check, stop);
          failure = 'unavailable';
        }
        if (typeof challenge !== 'string') deny('unverified');
        // Discovery and the protected grant may change while awaiting a challenge.
        const keys = await check(stop);
        stop.throwIfAborted();
        const frame = signOperation(target, challenge, op, keys.privateKey);
        const response = await post(route, '/operation', frame, stop);
        stop.throwIfAborted();
        if (response.state === 'pending') {
          if (enrolling) deny('unverified');
          return null;
        }
        if (retry && (response.state === 'unverified' || response.state === 'unavailable')) {
          await check(stop);
          return exchange(op, stop);
        }
        if (response.state !== 'ok') deny(response.state);
        const result = checkedReply(response.data);
        if (op.url.split('?')[0] === '/api/bootstrap' && !validBootstrap(result, version))
          deny('unverified');
        return result;
      }

      // Protected storage may have stalled since the picker snapshot.
      await check(signal);
      const result = await cancellable(
        exchange(startupOperation(startup), signal, resuming ? 'resume' : 'initial'),
        signal,
      );
      await check(signal);
      signal.throwIfAborted();
      if (!result) {
        pendingChoice = key;
        return { state: 'pending', id: key, hosts, label, fingerprint: fingerprint(publicKey) };
      }
      if (action === 'choose' || saved === null) {
        const write = ports.save({ ...binding });
        saving = write.catch(() => {});
        await cancellable(write, signal);
        preference = binding;
        await check(signal);
      }
      signal.throwIfAborted();
      enrolling = false;
      current = createRemoteSession(binding, check, async (_, op, source) => {
        // Only a scan asks for bundled reads. A panel's copy of that query is dropped.
        const reply = await exchange(startupKind(op) ? startupOperation() : op, source.signal);
        if (!reply) throw Error();
        return reply;
      });
      // Every check and any save has passed. Hand on the first read, keeping no copy.
      return { state: 'ready', hosts, id: key, label, ...openStartup(startup, result.body) };
    } catch {
      if (task.signal.aborted || caller.aborted)
        throw new DOMException('Request canceled', 'AbortError');
      return { state: failure, hosts };
    } finally {
      if (active === task) {
        if (!closed && !caller.aborted) offered = nextOffers;
        active = undefined;
      }
    }
  }
  return {
    list: (signal: AbortSignal) => run('list', signal),
    // Naming what is about to load bundles its first read with the connection.
    scan: (signal: AbortSignal, startup?: Startup) => run('scan', signal, undefined, startup),
    choose: (id: string, signal: AbortSignal) => run('choose', signal, id),
    async request(input: unknown, caller: Caller) {
      if (!current) throw new Error('Agent Productivity HQ is unavailable.');
      return current.request(input, caller);
    },
    close() {
      closed = true;
      active?.abort();
      offered.clear();
      current?.close();
      current = undefined;
    },
  };
}
