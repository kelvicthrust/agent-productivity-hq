import { randomUUID } from 'node:crypto';
import { operation, type Caller } from '../../src/shared/orca-request.ts';
import type { createDataHost } from './data-host.ts';
import type { createViewer } from './viewer.ts';
import type { BrowserBinding } from './browser-handoff.ts';
import type { createMachines } from './machines.ts';

type Host = Pick<
  ReturnType<typeof createDataHost>,
  'start' | 'stop' | 'state' | 'approve' | 'revoke' | 'retryRestore'
>;
type Selection = { label: string; request: Viewer['request']; close(): void };
type Viewer = Pick<ReturnType<typeof createViewer>, 'list' | 'scan' | 'choose' | 'request'>;

// Keep actions scoped to the panel that saw the choice. Neither an Orca workspace
// nor the panel can supply network settings, credentials, operations or a command.
export function panelHandler(
  host: Host,
  source: Viewer | ReturnType<typeof createMachines>,
  devices: () => Promise<{ id: string; label: string }[]>,
  local?: { selected(): Promise<boolean>; select(): Promise<void>; request: Viewer['request'] },
) {
  const machines = 'summary' in source ? source : undefined;
  const viewer = 'scan' in source ? source : undefined;
  let offer: { panel: string; ids: Map<string, string> } | undefined;
  let viewing: string | undefined;
  let active:
    | {
        panel: string;
        session: string;
        local: boolean;
        controller: AbortController;
        target?: Selection;
      }
    | undefined;
  function invalidate() {
    active?.controller.abort();
    active?.target?.close();
    active = undefined;
  }
  function bind(panel: string, isLocal: boolean, target?: Selection) {
    const session = randomUUID();
    active = { panel, session, local: isLocal, controller: new AbortController(), target };
    return { session, local: isLocal };
  }
  let busy: { panel: string; cancel?: AbortController } | undefined;
  let generation = 0;
  let disposed = false;
  const running = new Set<Promise<unknown>>();
  async function dispatch(input: unknown, { panel, signal }: Caller) {
    if (disposed) throw Error();
    if (
      panel?.surface !== 'panel' ||
      panel.contributionId !== 'hq' ||
      !panel.id ||
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input)
    )
      throw new Error();
    signal.throwIfAborted();
    const { action, id } = input as Record<string, unknown>;
    const needsId =
      action === 'allow' ||
      action === 'choose' ||
      action === 'approve' ||
      action === 'select' ||
      action === 'summary';
    if (
      !Object.hasOwn(input, 'action') ||
      Object.keys(input).length !== (needsId ? 2 : 1) ||
      (needsId && (!Object.hasOwn(input, 'id') || typeof id !== 'string'))
    )
      throw new Error();
    if (action === 'status')
      return {
        ...host.state(),
        local: local ? await local.selected() : false,
        ...(machines ? { fleet: true } : {}),
      };
    if (machines && action === 'summary' && typeof id === 'string') {
      if (active || busy) throw Error();
      return machines.summary(id, { panel, signal });
    }
    if (action === 'cleanup') {
      if (host.state().cleanupPending) await host.stop();
      return host.state();
    }
    if (action === 'stop') {
      generation++;
      offer = undefined;
      await host.revoke();
      return host.state();
    }
    if (busy) {
      // An explicit navigation supersedes discovery, never an approval or write.
      if (
        !busy.cancel ||
        busy.panel !== panel.id ||
        !['manage', 'local', 'devices', 'open', 'choose', 'select', 'machines'].includes(
          String(action),
        )
      )
        throw Error();
      busy.cancel.abort();
    }
    const cancel =
      action === 'open' ||
      action === 'choose' ||
      action === 'scan' ||
      action === 'machines' ||
      action === 'select'
        ? new AbortController()
        : undefined;
    if (cancel) signal = AbortSignal.any([signal, cancel.signal]);
    const task = (busy = { panel: panel.id, cancel });
    const current = generation;
    try {
      if (machines && action === 'machines') {
        invalidate();
        return await machines.list({ panel, signal });
      }
      if (machines && action === 'select' && typeof id === 'string') {
        invalidate();
        const selected = await machines.select(id, { panel, signal });
        if (selected.state !== 'ready') return selected;
        const { request, close, ...reply } = selected;
        if (signal.aborted || disposed || current !== generation) {
          close();
          throw Error();
        }
        return { ...reply, ...bind(panel.id, reply.local, { request, close, label: reply.label }) };
      }
      // The fleet's per-device pins cannot be bypassed through the old picker.
      if (machines && (action === 'choose' || action === 'open' || action === 'local'))
        throw Error();
      if (machines && action === 'scan') return { state: 'choose' as const, hosts: [] };
      if (action === 'manage' || action === 'local' || action === 'devices') machines?.cancel();
      if (action === 'retry-storage') {
        await host.retryRestore();
        return host.state();
      }
      if (action === 'approve' && typeof id === 'string') {
        await host.approve(id);
        return host.state();
      }
      if (action === 'devices') {
        offer = undefined;
        const rows = await devices();
        signal.throwIfAborted();
        if (current !== generation || host.state().active) throw new Error();
        const ids = new Map<string, string>();
        const choices = rows.map((row) => {
          const key = randomUUID();
          ids.set(key, row.id);
          return {
            id: key,
            label:
              rows.filter((v) => v.label === row.label).length === 1
                ? row.label
                : row.label + ' · ' + row.id.slice(-6),
          };
        });
        offer = { panel: panel.id, ids };
        return { devices: choices };
      }
      if (action === 'allow' && typeof id === 'string') {
        const device = offer?.ids.get(id);
        if (!offer || offer.panel !== panel.id || !device || host.state().active) throw new Error();
        offer = undefined;
        // The second install can take time. Check the exact offered device again
        // on click instead of trusting stale eligibility or silently substituting a peer.
        if (!(await devices()).some((row) => row.id === device) || current !== generation)
          throw new Error();
        signal.throwIfAborted();
        await host.start(device);
        if (signal.aborted || generation !== current) {
          await host.stop();
          throw new Error();
        }
        return host.state();
      }
      if (
        !['open', 'scan', 'choose', 'local', 'manage'].includes(String(action)) ||
        typeof action !== 'string'
      )
        throw Error();
      if (action === 'choose' && viewing !== panel.id) throw Error();
      invalidate();
      // A reconnect leaves the previous picker visible until discovery completes.
      if (action !== 'open' || viewing !== panel.id) viewing = undefined;
      if (action === 'manage') return host.state();
      if (!viewer || !local) throw Error();
      if (action === 'local') await local.select();
      if ((action === 'open' || action === 'local') && (await local.selected())) {
        signal.throwIfAborted();
        if (disposed) throw Error();
        viewing = undefined;
        return { state: 'ready' as const, label: 'This Mac', hosts: [], ...bind(panel.id, true) };
      }
      signal.throwIfAborted();
      if (action === 'local') throw Error();
      const result =
        action === 'choose'
          ? await viewer.choose(id as string, signal)
          : action === 'scan'
            ? await viewer.list(signal)
            : await viewer.scan(signal);
      signal.throwIfAborted();
      if (disposed) throw Error();
      viewing = panel.id;
      return result.state === 'ready' ? { ...result, ...bind(panel.id, false) } : result;
    } finally {
      if (busy === task) busy = undefined;
    }
  }
  function request(input: unknown, caller: Caller) {
    const work = dispatch(input, caller);
    running.add(work);
    const release = () => {
      running.delete(work);
    };
    void work.then(release, release);
    return work;
  }
  async function dashboard(input: unknown, caller: Caller) {
    const current = active;
    if (
      disposed ||
      !current ||
      !caller.panel?.id ||
      caller.panel.id !== current.panel ||
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.keys(input).length !== 2 ||
      !('session' in input) ||
      input.session !== current.session ||
      !('operation' in input)
    )
      throw Error();
    const signal = AbortSignal.any([current.controller.signal, caller.signal]);
    // A user can enter before the local card finishes its first check.
    const source = { signal, panel: { ...caller.panel }, waitForUpgrade: current.local };
    const op = operation(input.operation, source);
    const target = current.target ?? (current.local ? local : viewer);
    if (!target || (!current.target && (!local || current.local !== (await local.selected()))))
      throw Error();
    signal.throwIfAborted();
    const reply = await target.request(op, source);
    signal.throwIfAborted();
    return reply;
  }
  return Object.assign(request, {
    request: dashboard,
    browser(input: unknown, caller: Caller): BrowserBinding {
      const current = active;
      if (
        disposed ||
        !current?.target ||
        caller.panel?.surface !== 'panel' ||
        caller.panel.contributionId !== 'hq' ||
        caller.panel.id !== current.panel ||
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).length !== 2 ||
        !('session' in input) ||
        input.session !== current.session ||
        !('path' in input) ||
        typeof input.path !== 'string'
      )
        throw Error();
      caller.signal.throwIfAborted();
      const panel = { ...caller.panel };
      // The click ends after launch. The selection governs subsequent requests.
      return {
        label: current.target.label,
        local: current.local,
        path: input.path,
        signal: current.controller.signal,
        request: (operation, signal) =>
          dashboard({ session: current.session, operation }, { signal, panel }),
      };
    },
    dispose() {
      disposed = true;
      busy?.cancel?.abort();
      machines?.reset();
      invalidate();
      generation++;
      offer = undefined;
      return Promise.allSettled([...running]);
    },
  });
}
