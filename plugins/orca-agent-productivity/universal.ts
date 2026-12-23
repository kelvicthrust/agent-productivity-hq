import { createWorkerHandler } from './worker.ts';
import { listViewers } from './device.ts';
import { discoverOrcaHosts } from './discovery.ts';
import { createDataHost } from './data-host.ts';
import { createViewer } from './viewer.ts';
import { openRoute, readStatus, readWhois } from './private-route.ts';
import { panelHandler } from './panel-handler.ts';

type Orca = {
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
  host: { call(name: string, input: Record<string, unknown>): Promise<unknown> };
};
const version = '__HQ_VERSION__';
const pin = 'selected-mac-v1';
let dispose: (() => Promise<void>) | undefined;
export async function deactivate() {
  const stop = dispose;
  dispose = undefined;
  await stop?.();
}
export default function activate(orca: Orca) {
  const store = {
    enabled: async () => (await orca.storage.get('sharing-enabled-v1')) === true,
    mark: async (value: boolean) => orca.storage.set('sharing-enabled-v1', value),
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
  const local = createWorkerHandler(version, '', { remote: false, signal: lifetime.signal });
  const remote = createWorkerHandler(version, '', { remote: true, signal: lifetime.signal });
  const host = createDataHost({
    version,
    store,
    status: readStatus,
    whois: readWhois,
    openRoute,
    dispatch: (op, signal) =>
      remote(op, { signal, panel: { surface: 'panel', contributionId: 'hq', id: 'paired' } }),
  });
  const selected = async () => (await orca.storage.get(pin)) === 'local';
  const viewer = createViewer({
    store,
    version,
    inventory: (signal) => discoverOrcaHosts(version, undefined, signal),
    status: readStatus,
    read: async () => {
      const value = await orca.storage.get(pin);
      return value === 'local' ? null : value;
    },
    save: (binding) => orca.storage.set(pin, binding),
  });
  const handle = panelHandler(
    host,
    viewer,
    async () => listViewers(await readStatus(), Date.now()),
    { selected, select: () => orca.storage.set(pin, 'local'), request: local },
  );
  let shown: string | undefined;
  const update = () => {
    const { active, cleanupPending, blocked } = host.state();
    const text = blocked
      ? 'HQ access blocked'
      : cleanupPending
        ? 'HQ cleanup pending'
        : active
          ? 'HQ sharing'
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
  // Opening a viewer must never create a local server. Only a previously
  // confirmed host can restore a route without the panel being open.
  const initialized = host.restore().then(update);
  const reconnect = setInterval(() => {
    if (host.state().remembered && !host.state().active) void host.restore().then(update);
  }, 15000);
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
    viewer.close();
    return Promise.all([drained, host.stop()]).then(() => {});
  };
}
