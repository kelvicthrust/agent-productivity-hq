import { expect, it, vi } from 'vitest';
import {
  createMachines,
  serializeEnrollment,
} from '../../plugins/orca-agent-productivity/machines.ts';
import type { Pairing } from '../../plugins/orca-agent-productivity/discovery.ts';
import type { Operation } from '../../src/shared/orca-request.ts';
import { dailySummary } from '../../plugins/orca-agent-productivity/daily-summary.ts';
import { createWorld } from '../e2e/helpers/world.ts';

const caller = {
  panel: { id: 'one', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};
const other = { ...caller, panel: { ...caller.panel, id: 'two' } };
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const pair: Pairing = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  label: 'Mini',
  installationId: 'mini',
  pairedDeviceId: 'book',
  pairingRevision: 1,
  runtimeId: null,
  tailnetHost: 'mini.example.ts.net',
};
const studio = {
  ...pair,
  id: '811d7917-2b77-4b9f-909a-9cf1bab71081',
  installationId: 'studio',
  tailnetHost: 'studio.example.ts.net',
};
const today = '2026-12-23',
  timezone = 'Pacific/Auckland';
const bootstrap = JSON.stringify({ today, timezone, setupComplete: true, issues: [] });
const overview = (n: number) => ({
  scope: { start: today, end: today, timezone, provider: 'all', author: 'mine', repos: [] },
  kpis: {
    rootSessions: { value: n },
    mergedPrs: { value: 0, delivery: 'ok' },
    localTokens: {
      codex: { coverage: 'ok', value: 0 },
      claude: { coverage: 'none', value: null },
      antigravity: { coverage: 'partial', value: 24 },
    },
  },
  coverage: {
    sources: [{ lastSuccessAt: '2026-12-22T23:50:00Z' }],
    lastRefreshAt: '2026-12-23T00:00:00Z',
    refreshFailed: true,
  },
  recentPrs: [{ title: 'private' }],
  accounts: [{ name: 'private' }],
});
function fixture() {
  const list = vi.fn(async () => [pair, studio]);
  const read = (n: number) =>
    vi.fn(async (op: Operation) => ({
      status: 200,
      body: op.url === '/api/bootstrap' ? bootstrap : JSON.stringify(overview(n)),
    }));
  const local = read(1),
    mini = read(2),
    desk = read(3);
  const scan = vi.fn(async () => ({
    state: 'ready' as const,
    id: 'never-return',
    label: 'Mini',
    hosts: [],
    bootstrap,
  }));
  const close = vi.fn();
  const create = vi.fn((target: Pairing) => ({
    scan,
    close,
    request: target.id === pair.id ? mini : desk,
  }));
  const fleet = createMachines({ list, label: 'Laptop', local, create });
  return { list, local, mini, desk, scan, close, create, fleet };
}
it('projects only measured daily values and the latest successful sync, with no preview writes', async () => {
  const { fleet, local, mini, create } = fixture();
  const rows = await fleet.list(caller);
  expect(create).not.toHaveBeenCalled();
  expect(rows.machines[0]).toMatchObject({ local: true, label: 'Laptop' });
  expect(new Set(rows.machines.map((m) => m.label)).size).toBe(3);
  expect(JSON.stringify(rows)).not.toMatch(/example|211d7917|installation/);
  const id = rows.machines[1]!.id;
  expect(await fleet.summary(id, caller)).toStrictEqual({
    state: 'ready',
    today,
    timezone,
    sessions: 2,
    mergedPrs: 0,
    tokens: { codex: 0, claude: null, antigravity: 24 },
    lastSync: '2026-12-22T23:50:00Z',
    partial: true,
    refreshFailed: true,
  });
  expect(mini.mock.calls.map(([op]) => op)).toEqual([
    { method: 'GET', url: '/api/overview?start=' + today + '&end=' + today },
  ]);
  expect(local).not.toHaveBeenCalled();
  await expect(fleet.summary(id, other)).rejects.toThrow();
  await expect(fleet.select(pair.id, caller)).rejects.toThrow();
  await fleet.list(caller);
  await expect(fleet.select(id, caller)).rejects.toThrow();
});
it('allows the other Mac and local data to load while one Mac hangs and discards late results after switching', async () => {
  const { fleet, mini, desk } = fixture();
  const { machines } = await fleet.list(caller);
  const late = deferred<{ status: number; body: string }>();
  mini.mockImplementationOnce(() => late.promise);
  const slow = fleet.summary(machines[1]!.id, caller);
  await vi.waitFor(() => expect(mini).toHaveBeenCalled());
  expect(await fleet.summary(machines[0]!.id, caller)).toMatchObject({ sessions: 1 });
  expect(await fleet.summary(machines[2]!.id, caller)).toMatchObject({ sessions: 3 });
  const chosen = await fleet.select(machines[2]!.id, caller);
  if (chosen.state !== 'ready') throw Error();
  expect(chosen.request).toBe(desk);
  late.resolve({ status: 200, body: JSON.stringify(overview(2)) });
  await expect(slow).rejects.toThrow();
  chosen.close();
});
it('takes a bundled card without another request and asks for the chosen dashboard', async () => {
  const { fleet, mini, desk, scan } = fixture();
  const { machines } = await fleet.list(caller);
  const bundled = {
    state: 'ready',
    id: 'never-return',
    label: 'Mini',
    hosts: [],
    summary: { state: 'ready', today, timezone, sessions: 7 },
  };
  scan.mockResolvedValueOnce(bundled as never);
  expect(await fleet.summary(machines[1]!.id, caller)).toStrictEqual(bundled.summary);
  expect(scan).toHaveBeenLastCalledWith(expect.any(AbortSignal), 'card');
  expect(mini).not.toHaveBeenCalled();

  // A card that arrives after navigation is never published.
  const late = deferred<never>();
  scan.mockImplementationOnce(() => late.promise);
  const slow = fleet.summary(machines[1]!.id, caller);
  await vi.waitFor(() => expect(scan).toHaveBeenCalledTimes(2));
  const chosen = await fleet.select(machines[2]!.id, caller);
  expect(scan).toHaveBeenLastCalledWith(expect.any(AbortSignal), 'dashboard');
  late.resolve(bundled as never);
  await expect(slow).rejects.toThrow();
  expect(desk).not.toHaveBeenCalled();
  if (chosen.state === 'ready') chosen.close();
});
it('keeps the local choice available after Orca inventory fails', async () => {
  const { fleet, list } = fixture();
  list.mockRejectedValueOnce(Error('private'));
  const result = await fleet.list(caller);
  expect(result).toMatchObject({ incomplete: true, machines: [{ local: true }] });
  expect(await fleet.summary(result.machines[0]!.id, caller)).toMatchObject({ sessions: 1 });
});
it('marks only the local card as updating while an older service closes', async () => {
  const { fleet, local, mini } = fixture();
  const { machines } = await fleet.list(caller);
  const upgrading = async (): Promise<never> => {
    throw Object.assign(Error('private'), { code: 'upgrade-pending' });
  };
  local.mockImplementationOnce(upgrading);
  expect(await fleet.summary(machines[0]!.id, caller)).toStrictEqual({ state: 'updating' });
  mini.mockImplementationOnce(upgrading);
  expect(await fleet.summary(machines[1]!.id, caller)).toStrictEqual({ state: 'error' });
  local.mockRejectedValueOnce(Object.assign(Error('private'), { code: 'already-running' }));
  expect(await fleet.summary(machines[0]!.id, caller)).toStrictEqual({ state: 'error' });
});
it('never reads an overview before setup or for an invalid supplied day', async () => {
  const { local } = fixture();
  expect(
    await dailySummary(local, caller, JSON.stringify({ today, timezone, setupComplete: false })),
  ).toEqual({ state: 'setup' });
  await expect(
    dailySummary(
      local,
      caller,
      JSON.stringify({ setupComplete: true, today: today + '&author=all', timezone }),
    ),
  ).rejects.toThrow();
  expect(local).not.toHaveBeenCalled();
  const bad = overview(0);
  bad.scope.end = '2026-12-24';
  local.mockResolvedValueOnce({ status: 200, body: JSON.stringify(bad) });
  await expect(dailySummary(local, caller, bootstrap)).rejects.toThrow();
});
it('matches the real seeded daily Overview without exposing the underlying response', async () => {
  const world = createWorld({ hq: 'office' });
  try {
    const read = async (op: Operation) => {
      const res = await world.app.request('http://127.0.0.1:4317' + op.url, {
        headers: { host: '127.0.0.1:4317' },
      });
      return { status: res.status, body: await res.text() };
    };
    const actual = await dailySummary(read, caller);
    if (actual.state !== 'ready') throw Error();
    const full = JSON.parse(
      (
        await read({
          method: 'GET',
          url: '/api/overview?start=' + actual.today + '&end=' + actual.today,
        })
      ).body,
    );
    expect(actual.sessions).toBe(full.kpis.rootSessions.value);
    expect(actual.mergedPrs).toBe(full.kpis.mergedPrs.value);
    expect(actual.tokens.codex).toBe(full.kpis.localTokens.codex.value);
    expect(actual).not.toHaveProperty('accounts');
  } finally {
    world.close();
  }
});
it('serializes use of the private callback and ignores a cancelled waiter', async () => {
  const gate = deferred<void>();
  const serve = vi.fn(async () => gate.promise);
  const enroll = serializeEnrollment(serve);
  const args = [{} as Parameters<typeof enroll>[0], async () => '', async () => null] as const;
  const a = enroll(...args, caller.signal);
  const c = new AbortController();
  const b = enroll(...args, c.signal);
  c.abort();
  const d = enroll(...args, caller.signal);
  await Promise.resolve();
  expect(serve).toHaveBeenCalledTimes(1);
  gate.resolve();
  expect((await Promise.allSettled([a, b, d])).map((v) => v.status)).toEqual([
    'fulfilled',
    'rejected',
    'fulfilled',
  ]);
  expect(serve).toHaveBeenCalledTimes(2);
});

it('keeps remote fan-out bounded while the local card remains available', async () => {
  const { fleet, list, scan } = fixture();
  list.mockResolvedValueOnce(
    Array.from({ length: 7 }, (_, i) => ({ ...pair, id: String(i), label: 'Mac ' + i })),
  );
  const { machines } = await fleet.list(caller);
  const gate = deferred<void>();
  const initial = scan.getMockImplementation()!;
  scan.mockImplementation(async () => {
    await gate.promise;
    return initial();
  });
  const pending = machines.slice(1).map((m) => fleet.summary(m.id, caller));
  try {
    await vi.waitFor(() => expect(scan.mock.calls.length).toBeGreaterThan(0));
    expect(scan).toHaveBeenCalledTimes(4);
    expect(await fleet.summary(machines[0]!.id, caller)).toMatchObject({ sessions: 1 });
  } finally {
    gate.resolve();
    await Promise.all(pending);
  }
  expect(scan).toHaveBeenCalledTimes(7);
});
