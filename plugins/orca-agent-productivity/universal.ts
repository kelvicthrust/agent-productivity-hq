import { createBrowserHandoff } from './browser-handoff.ts';
import { hostname } from 'node:os';
import { createWorkerHandler } from './worker.ts';
import { listViewers } from './device.ts';
import { discoverOrcaHosts, listPairings, noOrcaPairings } from './discovery.ts';
import { automaticViewer, sharingSlot } from './automatic-host.ts';
import { confirmViewer, createVerificationRoute } from './verification-route.ts';
import { createDataHost } from './data-host.ts';
import { createViewer } from './viewer.ts';
import { openRoute, readStatus, readWhois } from './private-route.ts';
import { panelHandler } from './panel-handler.ts';
import { createMachines, serializeEnrollment } from './machines.ts';
import { viewerPins } from './viewer-pins.ts';
import { orcaAgents, type OrcaAgentsHost } from './orca-agents.ts';

type Orca = OrcaAgentsHost & {
  log(message: string): void;
  secrets: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
  };
  storage: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> };
  panels: {
    handle(
      name: string,
      handler: (...args: Parameters<ReturnType<typeof panelHandler>>) => Promise<unknown>,
    ): void;
  };
};
const version = '__HQ_VERSION__';
let dispose: (() => Promise<void>) | undefined;
export async function deactivate() {
  const stop = dispose;
  dispose = undefined;
  await stop?.();
}
export default function activate(orca: Orca) {
  const store = {
    enabled: async () => (await orca.storage.get(sharingSlot)) === true,
    mark: async (value: boolean) => orca.storage.set(sharingSlot, value),
    protection: async () => {
      const value = await orca.host.call('secrets.protection', {});
      return (
        !!value && typeof value === 'object' && 'status' in value && value.status === 'os-keyring'
      );
    },
    get: (key: string) => orca.secrets.get(key),
    set: (key: string, value: string) => orca.secrets.set(key, value),
  };
  const lifetime = new AbortController();
  // Both serve this Mac's dashboard, here and to a paired Mac, with its Orca agents.
  const withAgents = orcaAgents(orca, lifetime.signal);
  const connector = (remote: boolean) =>
    withAgents(createWorkerHandler(version, '', { remote, signal: lifetime.signal }));
  const local = connector(false);
  const remote = connector(true);
  const devices = async () => listViewers(await readStatus(), Date.now());
  const transport = { status: readStatus, whois: readWhois, openRoute };
  const verification = createVerificationRoute(transport);
  const pins = viewerPins(orca.storage);
  const enroll = serializeEnrollment(verification.enroll);
  const machines = createMachines({
    list: listPairings,
    label:
      hostname()
        .replace(/\.local$/i, '')
        .slice(0, 80) || 'This Mac',
    local,
    create: (target) =>
      createViewer({
        store,
        version,
        target,
        enroll,
        inventory: (signal) => discoverOrcaHosts(version, undefined, signal, target),
        status: readStatus,
        ...pins.forTarget(target),
      }),
  });
  const eligibility = {
    get: store.get,
    protection: store.protection,
    read: (key: string) => orca.storage.get(key),
    noPairings: (signal: AbortSignal) => noOrcaPairings(version, signal),
    devices,
  };
  const host = createDataHost({
    version,
    store,
    ...transport,
    automatic: {
      eligible: (signal) =>
        automaticViewer(eligibility, AbortSignal.any([signal, lifetime.signal])),
      // A previously authorized data Mac can have its own dashboard open.
      // The host checks the protected grant instead of requiring pristine storage.
      canRecover: (signal) => noOrcaPairings(version, AbortSignal.any([signal, lifetime.signal])),
      publish: (line) => orca.log(line),
      confirm: confirmViewer,
    },
    dispatch: (op, signal) =>
      remote(op, { signal, panel: { surface: 'panel', contributionId: 'hq', id: 'paired' } }),
  });
  // The panel's route-removal action also covers a failed temporary callback.
  function state() {
    const status = host.state();
    return verification.cleanupPending() ? { ...status, cleanupPending: true } : status;
  }
  const managedHost = {
    ...host,
    state,
    stop: async () => {
      if (verification.cleanupPending()) await verification.close();
      if (host.state().cleanupPending || host.state().active) await host.stop();
    },
  };
  const handle = panelHandler(managedHost, machines, devices);
  const browser = createBrowserHandoff(import.meta.dirname);
  orca.panels.handle('hq.browser', async (input, caller) => {
    try {
      return await browser.issue(handle.browser(input, caller), caller.signal);
    } catch {
      throw Error('Could not open Agent HQ in the browser.');
    }
  });
  let shown: string | undefined;
  const update = () => {
    const { active, automatic, cleanupPending, blocked } = state();
    const text = blocked
      ? 'HQ access blocked'
      : cleanupPending
        ? 'HQ cleanup pending'
        : active
          ? automatic
            ? 'HQ ready'
            : 'HQ sharing'
          : '';
    if (shown === text) return;
    shown = text;
    void orca.host
      .call('statusBar.update', {
        id: 'sharing',
        visible: !!text,
        text: text || 'Agent HQ',
        tooltip: cleanupPending
          ? 'Open Agent HQ to verify private route removal.'
          : 'Open Agent HQ to manage sharing.',
      })
      .catch(() => {
        shown = undefined;
      });
  };
  // Restore explicit choices first. A fresh host can answer verification
  // requests without starting the dashboard or requiring an open panel.
  let reconciling: Promise<void> | undefined;
  function reconcile() {
    if (reconciling) return reconciling;
    const status = state();
    if (lifetime.signal.aborted || status.cleanupPending || (status.active && !status.automatic))
      return Promise.resolve();
    const work = status.remembered ? host.restore() : host.autoStart();
    return (reconciling = work.finally(() => {
      reconciling = undefined;
      update();
    }));
  }
  const initialized = host.restore().then(reconcile).then(update);
  const reconnect = setInterval(() => void reconcile(), 15000);
  reconnect.unref();
  const timer = setInterval(update, 3000);
  timer.unref();
  orca.panels.handle('hq.request', async (input, caller) => {
    try {
      return await handle.request(input, caller);
    } catch {
      throw Error('Data Mac unavailable.');
    }
  });
  orca.panels.handle('hq.connection', async (input, caller) => {
    try {
      await initialized;
      if (input && typeof input === 'object' && 'action' in input && input.action === 'status') {
        if (reconciling) await reconciling;
        else if (host.state().automatic) await reconcile();
      }
      return await handle(input, caller);
    } catch {
      throw new Error('Could not connect to Agent HQ. Check both Macs and try again.');
    } finally {
      update();
    }
  });
  dispose = () => {
    lifetime.abort();
    clearInterval(timer);
    clearInterval(reconnect);
    const drained = handle.dispose();
    return Promise.all([drained, browser.close(), host.stop(), verification.close()]).then(
      () => {},
    );
  };
}
