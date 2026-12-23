import {
  type Caller,
  type Operation,
  operation,
  DEADLINE_MS,
  REPLY_LIMIT,
} from '../../src/shared/orca-request.ts';
import type { OrcaHost, OrcaInventory } from './discovery.ts';
import { selectOrcaHost, type OrcaBinding, type OrcaVerification } from './selection.ts';

type Verify = (signal: AbortSignal) => Promise<{
  inventory: OrcaInventory;
  proofs: ReadonlyMap<OrcaHost, OrcaVerification>;
}>;
type Dispatch = (
  host: OrcaHost,
  request: Operation,
  caller: Caller,
  binding: Readonly<OrcaBinding>,
) => Promise<{ status: number; body: string }>;

// Share concurrent reads, never completed results. A check requested after an
// action must start after that action, even if an older scan is still running.
// At most one CLI batch runs and one waits, independently of panel fan-out.
export function batchReads<T>(read: (signal: AbortSignal) => Promise<T>) {
  let tail = Promise.resolve();
  let next: { work: Promise<T>; readers: number; controller: AbortController } | undefined;
  return async (signal: AbortSignal) => {
    signal.throwIfAborted();
    if (!next) {
      const controller = new AbortController();
      const work = tail.then(() => {
        const waiting = next;
        next = undefined;
        if (!waiting?.readers) throw Error();
        return read(controller.signal);
      });
      tail = work.then(
        () => {},
        () => {},
      );
      next = { work, readers: 0, controller };
    }
    const batch = next;
    batch.readers++;
    try {
      return await cancellable(batch.work, signal);
    } finally {
      if (--batch.readers === 0 && batch !== next && signal.aborted) batch.controller.abort();
    }
  };
}

// A caller can abandon a shared scan without cancelling other callers.
export function cancellable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('Request canceled', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    work.then(
      (value) => {
        signal.removeEventListener('abort', abort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
    );
  });
}

export function checkedReply(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).length !== 2
  )
    throw Error();
  const { status, body } = value as Record<string, unknown>;
  if (
    typeof status !== 'number' ||
    !Number.isInteger(status) ||
    status < 200 ||
    status >= 600 ||
    (status >= 300 && status < 400) ||
    typeof body !== 'string' ||
    Buffer.byteLength(body) > REPLY_LIMIT ||
    Buffer.byteLength(JSON.stringify({ status, body })) > REPLY_LIMIT - 4096
  )
    throw Error();
  return { status, body };
}

// A worker owns one session per selected data Mac. Neither a panel nor a workspace
// supplies an endpoint. The transport authenticates the pinned grant again at the host.
export function createRemoteSession(selected: OrcaBinding, verify: Verify, dispatch: Dispatch) {
  const binding = Object.freeze({ ...selected });
  const lifetime = new AbortController();
  const close = () => lifetime.abort();
  let active = 0;

  async function check(signal: AbortSignal) {
    signal.throwIfAborted();
    const { inventory, proofs } = await verify(signal);
    signal.throwIfAborted();
    const choice = selectOrcaHost(inventory, binding, proofs);
    if (choice.state !== 'ready') throw Error();
    return choice.host;
  }

  return {
    close,
    async request(input: unknown, caller: Caller) {
      active++;
      try {
        if (active > 64 || !caller.panel.id) throw Error();
        const signal = AbortSignal.any([
          lifetime.signal,
          caller.signal,
          AbortSignal.timeout(DEADLINE_MS),
        ]);
        const source = { signal, panel: { ...caller.panel } };
        const request = operation(input, source);
        try {
          const host = await cancellable(check(signal), signal);
          signal.throwIfAborted();
          const reply = await cancellable(dispatch(host, request, source, binding), signal);
          await cancellable(check(signal), signal);
          signal.throwIfAborted();
          return checkedReply(reply);
        } catch {
          if (!signal.aborted) close();
          throw Error();
        }
      } catch {
        // Never retry a potentially accepted action or pass on a transport diagnostic.
        throw new Error('Agent Productivity HQ is unavailable.');
      } finally {
        active--;
      }
    },
  };
}
