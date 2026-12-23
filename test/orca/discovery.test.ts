import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import {
  discoverOrcaHosts,
  noOrcaPairings,
  readEnrollmentNonce,
} from '../../plugins/orca-agent-productivity/discovery.ts';

const mini = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  name: 'Mac mini',
  installationId: 'installation-one',
  pairedDeviceId: 'device-one',
  runtimeId: 'runtime-one',
  createdAt: 10,
  pairingRevision: 12,
  preferredEndpointId: 'ws-1',
  endpoints: [{ id: 'ws-1', kind: 'websocket', endpoint: 'ws://mini.example.ts.net:1234' }],
};
const other = { ...mini, id: '35b2ee83-0095-491b-9635-467b8c50ce42' };
const hq = {
  pluginKey: 'local.agent-productivity-hq',
  execution: 'trusted-worker',
  version: '1.8.0',
  isDev: false,
  hasWorker: true,
  needsReconsent: false,
  status: 'idle',
  source: { reference: '/private/folder' },
};
const local = (result: object) => ({
  ok: true,
  id: 'local',
  _meta: { runtimeId: 'local' },
  result,
});
const inventory = (plugins: unknown[]) => ({ ok: true, result: { plugins } });

function fixture(
  entries: (typeof mini)[] = [mini],
  plugins: (id: string) => unknown = () => inventory([hq]),
  after = entries,
) {
  let scanned = false;
  return vi.fn(async (args: string[]) => {
    if (args[0] === 'host') {
      return local({
        hosts: [
          { kind: 'local', id: 'local', name: 'this machine' },
          { kind: 'ssh', id: 'ssh-1', name: 'Mac mini' },
          ...entries.map(({ id, name }) => ({ kind: 'environment', id, name })),
        ],
      });
    }
    if (args[0] === 'environment') {
      const environments = scanned ? after : entries;
      scanned = true;
      return local({ environments });
    }
    return plugins(args[3]!);
  });
}

it('considers only confirmed empty local inventories for automatic hosting', async () => {
  const signal = new AbortController().signal;
  expect(await noOrcaPairings(signal, fixture([]))).toBe(true);
  expect(await noOrcaPairings(signal, fixture([mini]))).toBe(false);
  expect(
    await noOrcaPairings(signal, async () => ({ ok: true, result: { environments: [] } })),
  ).toBe(false);
});

it('keeps the isolated connection test distinct from an installed dashboard', async () => {
  const key = 'local.agent-hq-connection-test';
  const probe = (pluginKey: string) =>
    discoverOrcaHosts(
      '0.1.0',
      fixture([mini], () => inventory([{ ...hq, version: '0.1.0', pluginKey }])),
    );
  expect((await probe(hq.pluginKey)).hosts[0]?.status).toBe('installed');
  expect((await probe(key)).hosts[0]?.status).toBe('missing');
});

it('targets paired IDs only, even with duplicate names, and drops private metadata', async () => {
  const run = fixture([mini, other]);
  const { complete, hosts } = await discoverOrcaHosts('1.8.0', run);
  expect(complete).toBe(true);
  expect(hosts).toHaveLength(2);
  expect(hosts[0]).toEqual({
    id: mini.id,
    label: 'Mac mini',
    runtimeId: 'runtime-one',
    installationId: 'installation-one',
    pairedDeviceId: 'device-one',
    pairingRevision: 12,
    tailnetHost: 'mini.example.ts.net',
    status: 'installed',
  });
  expect(run.mock.calls.map(([args]) => args).filter(([cmd]) => cmd === 'plugin')).toEqual([
    ['plugin', 'list', '--environment', mini.id, '--json'],
    ['plugin', 'list', '--environment', other.id, '--json'],
  ]);
});

it('does not probe SSH targets or fall back to the local plugin', async () => {
  const run = fixture([]);
  expect(await discoverOrcaHosts('1.8.0', run)).toEqual({ complete: true, hosts: [] });
  expect(run.mock.calls.some(([args]) => args[0] === 'plugin')).toBe(false);
});

it.each([{ source: 'ephemeral-vm' }, { orcadDeployment: { kind: 'ssh' } }])(
  'skips non-user-paired deployments before contacting any host',
  async (metadata) => {
    const run = fixture([mini, { ...other, ...metadata }]);
    const result = await discoverOrcaHosts('1.8.0', run);
    expect(result.complete).toBe(true);
    expect(result.hosts.map((entry) => entry.id)).toEqual([mini.id]);
    expect(run.mock.calls.filter(([args]) => args[0] === 'plugin')).toHaveLength(1);
  },
);

it('does not probe stale host IDs, unknown authority or a failed CLI envelope', async () => {
  for (const first of [
    local({ hosts: [{ kind: 'environment', id: other.id }] }),
    { ...local({ hosts: [] }), _meta: { runtimeId: 'other' } },
    { ...local({ hosts: [] }), ok: false },
  ]) {
    const run = fixture().mockResolvedValueOnce(first);
    expect(await discoverOrcaHosts('1.8.0', run)).toEqual({ complete: false, hosts: [] });
    expect(run.mock.calls.some(([args]) => args[0] === 'plugin')).toBe(false);
  }
});

it('reports only the pairing metadata actually present on legacy devices', async () => {
  const run = fixture();
  const legacy = local({
    environments: [{ id: mini.id, name: mini.name, createdAt: mini.createdAt }],
  });
  const result = await discoverOrcaHosts('1.8.0', async (args) =>
    args[0] === 'environment' ? legacy : run(args),
  );
  expect(result.hosts[0]).toMatchObject({
    runtimeId: null,
    installationId: null,
    pairedDeviceId: null,
    pairingRevision: mini.createdAt,
    tailnetHost: null,
  });
});

it('a partial inventory cannot establish a unique candidate or leak process errors', async () => {
  const run = fixture([mini, other], (id) => {
    if (id === other.id) throw new Error('/private/folder');
    return inventory([hq]);
  });
  const result = await discoverOrcaHosts('1.8.0', run);
  expect(result.complete).toBe(false);
  expect(result.hosts.map((host) => host.status)).toEqual(['installed', 'unavailable']);
  expect(JSON.stringify(result)).not.toContain('/private');
});

it.each([
  { entries: [mini, mini] },
  { entries: [mini, { ...other, name: mini.id.toUpperCase() }] },
  { entries: [mini, { ...other, id: mini.id.toUpperCase() }] },
  { entries: [{ ...mini, id: 'local' }] },
  { entries: [{ ...mini, id: '--pairing-code' }] },
  { entries: [{ ...mini, id: 'fake;whoami' }] },
])('rejects ambiguous and unsafe selectors before probing', async ({ entries }) => {
  const run = fixture(entries);
  expect(await discoverOrcaHosts('1.8.0', run)).toEqual({ complete: false, hosts: [] });
  expect(run.mock.calls.some(([args]) => args[0] === 'plugin')).toBe(false);
});

it.each([[], [{ ...mini, pairingRevision: 13 }], [mini, other]].map((after) => ({ after })))(
  'discards probes if pairings changed during discovery',
  async ({ after }) => {
    expect(await discoverOrcaHosts('1.8.0', fixture([mini], undefined, after))).toEqual({
      complete: false,
      hosts: [],
    });
  },
);

it.each([
  { plugins: [], status: 'missing' },
  { plugins: [{ ...hq, pluginKey: 'other.agent-productivity-hq' }], status: 'missing' },
  { plugins: [{ ...hq, needsReconsent: true }], status: 'disabled' },
  { plugins: [{ ...hq, status: 'disabled' }], status: 'disabled' },
  { plugins: [{ ...hq, version: '1.7.9' }], status: 'incompatible' },
  { plugins: [{ ...hq, status: 'running' }], status: 'installed' },
  { plugins: [{ ...hq, isDev: true }], status: 'unverified' },
  { plugins: [hq, hq], status: 'unverified' },
  { plugins: [null], status: 'unverified' },
])(
  'classifies $status without trusting names or development plugins',
  async ({ plugins, status }) => {
    const result = await discoverOrcaHosts(
      '1.8.0',
      fixture([mini], () => inventory(plugins)),
    );
    expect(result.hosts[0]?.status).toBe(status);
    expect(result.complete).toBe(status !== 'unverified');
  },
);

it.each([
  ['ws://100.64.1.9:3000', '100.64.1.9'],
  ['ws://100.63.1.9:3000', null],
  ['ws://100.64.9:3000', null],
  ['ws://0x64.0x40.1.9:3000', null],
  ['ws://127.0.0.1:3000', null],
  ['ws://user:secret@mini.example.ts.net', null],
  ['wss://mini.example.ts.net/path?secret=123', null],
  ['wss://mini.example.ts.net.invalid', null],
  ['ws://mini', null],
])('only returns the preferred direct tailnet hint for %s', async (endpoint, expected) => {
  const run = fixture([
    {
      ...mini,
      name: 'orca://pair?secret=123',
      endpoints: [{ ...mini.endpoints[0]!, endpoint: endpoint! }],
    },
  ]);
  const result = await discoverOrcaHosts('1.8.0', run);
  expect(result.hosts[0]?.tailnetHost).toBe(expected);
  expect(JSON.stringify(result)).not.toContain('secret');
});

it('honors cancellation before discovery', async () => {
  const run = fixture();
  const signal = AbortSignal.abort();
  await expect(discoverOrcaHosts('1.8.0', run, signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(run).not.toHaveBeenCalled();
});

it('ignores a late successful probe after cancellation', async () => {
  const controller = new AbortController();
  const run = fixture([mini], () => {
    controller.abort();
    return inventory([hq]);
  });
  await expect(discoverOrcaHosts('1.8.0', run, controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(run.mock.calls).toHaveLength(3);
});

it('reads one exact HQ log challenge without sending the attempt to the CLI', async () => {
  const attempt = randomUUID();
  const nonce = randomUUID();
  const signal = new AbortController().signal;
  const lines = [
    { ts: 1, level: 'info', line: `hq-enroll-v1 ${randomUUID()} ${randomUUID()}` },
    { ts: 2, level: 'info', line: `hq-enroll-v1 ${attempt} ${nonce}` },
  ];
  const run = vi.fn<NonNullable<Parameters<typeof readEnrollmentNonce>[3]>>();
  run.mockResolvedValue({
    ok: true,
    result: { pluginKey: hq.pluginKey, lines, cursor: 'next' },
  });
  expect(await readEnrollmentNonce(mini.id, attempt, signal, run)).toBe(nonce);
  expect(run).toHaveBeenCalledExactlyOnceWith(
    ['plugin', 'logs', hq.pluginKey, '--environment', mini.id, '--json'],
    signal,
  );
});

it('rejects unsafe selectors, malformed or duplicate logs and leaked diagnostics', async () => {
  const attempt = randomUUID();
  const nonce = randomUUID();
  const signal = new AbortController().signal;
  const entry = { ts: 1, level: 'info', line: `hq-enroll-v1 ${attempt} ${nonce}` };
  const logs = { pluginKey: hq.pluginKey, lines: [entry], cursor: '' };
  const run = vi.fn<() => Promise<unknown>>();
  await expect(readEnrollmentNonce('--local', attempt, signal, run)).rejects.toThrow();
  await expect(readEnrollmentNonce(mini.id, 'bad', signal, run)).rejects.toThrow();
  await expect(readEnrollmentNonce(mini.id, attempt, AbortSignal.abort(), run)).rejects.toThrow();
  expect(run).not.toHaveBeenCalled();
  for (const change of [
    { pluginKey: 'other' },
    { cursor: null },
    { lines: [] },
    { lines: [entry, entry] },
    { lines: [entry, { ...entry, ts: '1' }] },
    { lines: [entry, { ...entry, level: null }] },
    { lines: [entry, ...Array(200).fill({ ...entry, line: 'other' })] },
    { lines: [{ ...entry, line: 'prefix ' + entry.line }] },
    { lines: [{ ...entry, line: entry.line + '\n' }] },
    { lines: [{ ...entry, line: `hq-enroll-v1 ${attempt} invalid` }] },
  ]) {
    run.mockResolvedValueOnce({ ok: true, result: { ...logs, ...change } });
    await expect(readEnrollmentNonce(mini.id, attempt, signal, run)).rejects.toThrow();
  }
  run.mockRejectedValueOnce(Error('private CLI output'));
  await expect(readEnrollmentNonce(mini.id, attempt, signal, run)).rejects.not.toThrow('private');
});
