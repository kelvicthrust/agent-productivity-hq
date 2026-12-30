import { afterEach, it, expect, vi } from 'vitest';
import activate, { deactivate } from '../../plugins/orca-agent-productivity/universal.ts';
import { selectionSlot } from '../../plugins/orca-agent-productivity/automatic-host.ts';
import type { Caller } from '../../src/shared/orca-request.ts';

const { inventory, readLocal, readRemote, openRoute } = vi.hoisted(() => ({
  inventory: vi.fn(),
  readLocal: vi.fn(),
  readRemote: vi.fn(),
  openRoute: vi.fn(),
}));
vi.mock('../../plugins/orca-agent-productivity/worker.ts', () => ({
  createWorkerHandler: (_version: string, _target: string, { remote }: { remote: boolean }) =>
    remote ? readRemote : readLocal,
}));
vi.mock('../../plugins/orca-agent-productivity/private-route.ts', () => ({
  readStatus: async () => null,
  readWhois: vi.fn(),
  openRoute,
}));
vi.mock('../../plugins/orca-agent-productivity/discovery.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../plugins/orca-agent-productivity/discovery.ts')>()),
  listPairings: async () => [pair],
  discoverOrcaHosts: inventory,
  noOrcaPairings: async () => false,
}));

const pair = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  label: 'Studio',
  installationId: 'install',
  pairedDeviceId: 'book',
  pairingRevision: 1,
  runtimeId: 'runtime',
  tailnetHost: 'studio.example.ts.net',
};
const saved = {
  id: pair.id,
  installationId: pair.installationId,
  pairedDeviceId: pair.pairedDeviceId,
  pairingRevision: 1,
  identity: 'node-studio',
};
const caller = {
  panel: { id: 'one', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};

function worker() {
  const methods = new Map<string, (input: unknown, caller: Caller) => Promise<unknown>>();
  const storage = {
    get: vi.fn(async (k: string) => (k === selectionSlot ? saved : null)),
    set: vi.fn(),
  };
  activate({
    log: vi.fn(),
    storage,
    host: { call: async () => ({ status: 'os-keyring' }) },
    secrets: { get: async () => null, set: vi.fn() },
    panels: { handle: (name, fn) => methods.set(name, fn) },
  });
  const connect = (action: string, id?: string) =>
    methods.get('hq.connection')!(id ? { action, id } : { action }, caller);
  return {
    storage,
    connect,
    browser: methods.get('hq.browser')!,
    request: methods.get('hq.request')!,
  };
}
afterEach(async () => {
  await deactivate();
  vi.resetAllMocks();
});

it('lists even an incompatible install and keeps local setup and writes independent of the old selection', async () => {
  const { connect, request, storage } = worker();
  const status = await connect('status');
  expect(status).toMatchObject({ fleet: true });
  const { machines } = (await connect('machines')) as {
    machines: { id: string; local: boolean; label: string }[];
  };
  expect(machines).toMatchObject([{ local: true }, { local: false, label: pair.label }]);
  expect(inventory).not.toHaveBeenCalled();
  inventory.mockResolvedValue({ complete: true, hosts: [{ ...pair, status: 'incompatible' }] });
  expect(await connect('summary', machines[1]!.id)).toMatchObject({ state: 'incompatible' });
  expect(inventory.mock.calls[0]![3]).toMatchObject(pair);
  expect(readLocal).not.toHaveBeenCalled();
  readLocal.mockResolvedValue({
    status: 200,
    body: JSON.stringify({ setupComplete: false, today: '2026-12-22', timezone: 'UTC' }),
  });
  expect(await connect('summary', machines[0]!.id)).toEqual({ state: 'setup' });
  const selected = (await connect('select', machines[0]!.id)) as {
    session: string;
    local: boolean;
  };
  expect(selected.local).toBe(true);
  const operation = { method: 'POST', url: '/api/refresh' };
  await request({ operation, session: selected.session }, caller);
  expect(readLocal).toHaveBeenLastCalledWith(operation, expect.anything());
  expect(storage.set).not.toHaveBeenCalled();
  expect(readRemote).not.toHaveBeenCalled();
  expect(openRoute).not.toHaveBeenCalled();
  await connect('manage');
  await expect(request({ operation, session: selected.session }, caller)).rejects.toThrow();
  await expect(connect('open')).rejects.toThrow();
  await expect(connect('choose', machines[1]!.id)).rejects.toThrow();
});

it('gives only the selected panel a browser binding and cancels it on navigation', async () => {
  const { connect, browser } = worker();
  const { machines } = (await connect('machines')) as { machines: { id: string }[] };
  const { session } = (await connect('select', machines[0]!.id)) as { session: string };
  const input = { session, path: '/usage' };
  for (const invalid of [{ session: 'other' }, { path: 1 }, { id: 'other' }]) {
    await expect(browser({ ...input, ...invalid }, caller)).rejects.toThrow();
  }
  for (const invalid of [{ id: 'other' }, { surface: 'web' }, { contributionId: 'other' }]) {
    await expect(
      browser(input, { ...caller, panel: { ...caller.panel, ...invalid } }),
    ).rejects.toThrow();
  }
  const click = new AbortController();
  const { url } = (await browser(input, { ...caller, signal: click.signal })) as { url: string };
  click.abort();
  const address = new URL(url);
  const response = await fetch(address.origin + '/_hq/open', {
    method: 'POST',
    headers: { origin: address.origin, 'content-type': 'application/json' },
    body: JSON.stringify({ ticket: address.hash.slice(4) }),
  });
  expect(await response.json()).toMatchObject({ local: true, path: input.path });
  await connect('machines');
  await expect(browser(input, caller)).rejects.toThrow();
  expect(openRoute).not.toHaveBeenCalled();
});
