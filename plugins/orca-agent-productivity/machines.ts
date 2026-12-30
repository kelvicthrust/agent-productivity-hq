import { randomUUID } from 'node:crypto';
import { DEADLINE_MS, type Caller } from '../../src/shared/orca-request.ts';
import type { Pairing } from './discovery.ts';
import type { createViewer } from './viewer.ts';
import type { createVerificationRoute } from './verification-route.ts';
import { dailySummary } from './daily-summary.ts';
import { cancellable } from './remote-session.ts';

type Viewer = Pick<ReturnType<typeof createViewer>, 'scan' | 'close' | 'request'>;
type Enroll = ReturnType<typeof createVerificationRoute>['enroll'];
type Ports = {
  list(signal: AbortSignal): Promise<Pairing[]>;
  label: string;
  local: Viewer['request'];
  create(pairing: Pairing): Viewer;
};

// Each challenge has its own deadline. Never open two callback listeners or
// let a cancelled waiter take the port before the current listener drains.
export function serializeEnrollment(enroll: Enroll): Enroll {
  let tail = Promise.resolve();
  return (...args) => {
    const work = tail.then(() => {
      args[3].throwIfAborted();
      return enroll(...args);
    });
    tail = work.then(
      () => {},
      () => {},
    );
    return work;
  };
}

type Machine = { id: string; label: string; local: boolean };
type Entry = { machine: Machine; pairing?: Pairing };

// A roster is an offer to this panel only. The target is rechecked by the
// viewer for each operation. No inventory record authorizes a dashboard.
export function createMachines(ports: Ports) {
  let panelId: string | undefined;
  const entries = new Map<string, Entry>();
  let previews = new AbortController();
  let selecting = false;
  const reading = new Set<string>();
  const remoteReads = new Set<Promise<void>>();

  function cancel() {
    previews.abort();
    previews = new AbortController();
    reading.clear();
  }
  function reset() {
    cancel();
    panelId = undefined;
    entries.clear();
  }
  function offer(id: string, caller: Caller) {
    caller.signal.throwIfAborted();
    const entry = entries.get(id);
    if (!entry || !panelId || panelId !== caller.panel.id) throw Error();
    return entry;
  }
  function machines() {
    return [...entries.values()].map((e) => ({ ...e.machine }));
  }
  async function list(caller: Caller) {
    reset();
    selecting = false;
    const signal = AbortSignal.any([caller.signal, previews.signal, AbortSignal.timeout(15_000)]);
    let incomplete = false;
    const rows = await ports.list(signal).catch(() => {
      incomplete = true;
      return [];
    });
    signal.throwIfAborted();
    panelId = caller.panel.id;
    function add(label: string, pairing?: Pairing) {
      const id = randomUUID();
      entries.set(id, { machine: { id, label, local: !pairing }, pairing });
    }
    add(ports.label);
    const names = new Set([ports.label.toLowerCase()]);
    for (const row of rows) {
      let label = row.label;
      for (let suffix = 2; names.has(label.toLowerCase()); suffix++)
        label = row.label + ' · ' + suffix;
      names.add(label.toLowerCase());
      add(label, row);
    }
    return { machines: machines(), incomplete };
  }
  async function summary(id: string, caller: Caller) {
    const { pairing } = offer(id, caller);
    if (selecting || reading.has(id)) throw Error();
    const turn = previews;
    const signal = AbortSignal.any([caller.signal, turn.signal, AbortSignal.timeout(DEADLINE_MS)]);
    let viewer: Viewer | undefined;
    let release: (() => void) | undefined;
    reading.add(id);
    try {
      if (pairing) {
        // The local card and explicit navigation never wait behind remote reads.
        while (remoteReads.size >= 4) await cancellable(Promise.race(remoteReads), signal);
        signal.throwIfAborted();
        const occupied = new Promise<void>((done) => {
          release = () => {
            remoteReads.delete(occupied);
            done();
          };
        });
        remoteReads.add(occupied);
        viewer = ports.create(pairing);
      }
      const start = await viewer?.scan(signal, 'card');
      signal.throwIfAborted();
      if (start && start.state !== 'ready')
        return { state: start.state === 'choose' ? 'unavailable' : start.state };
      // Without a usable bundled card, make the ordinary reads.
      const result =
        start?.summary ??
        (await dailySummary(
          viewer?.request ?? ports.local,
          { ...caller, signal },
          start?.bootstrap,
        ));
      signal.throwIfAborted();
      return result;
    } catch (error) {
      turn.signal.throwIfAborted();
      caller.signal.throwIfAborted();
      if (!pairing && (error as { code?: unknown } | null)?.code === 'upgrade-pending')
        return { state: 'updating' as const };
      return { state: 'error' as const };
    } finally {
      if (turn === previews) reading.delete(id);
      release?.();
      viewer?.close();
    }
  }
  async function select(id: string, caller: Caller) {
    const { machine, pairing } = offer(id, caller);
    cancel();
    selecting = true;
    const result = { ...machine, machines: machines(), hosts: [] };
    if (!pairing)
      return { ...result, state: 'ready' as const, request: ports.local, close: () => {} };
    const viewer = ports.create(pairing);
    const signal = AbortSignal.any([caller.signal, previews.signal]);
    let bound = false;
    try {
      const start = await viewer.scan(signal, 'dashboard');
      signal.throwIfAborted();
      if (start.state !== 'ready') return { ...start, ...result };
      bound = true;
      return { ...start, ...result, request: viewer.request, close: viewer.close };
    } finally {
      if (!bound) viewer.close();
    }
  }
  return { list, summary, select, reset, cancel };
}
