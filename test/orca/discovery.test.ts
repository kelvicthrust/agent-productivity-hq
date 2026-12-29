import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import {
  discoverOrcaHosts,
  listPairings,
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
  repository: null,
  source: { kind: 'local-path', reference: '/private/folder', contentHash: 'a'.repeat(64) },
};
const repository = 'https://github.com/kelvicthrust/agent-productivity-hq';
// Published v1.9.0 to v1.9.2. No installation from it is trusted any more.
const separate = 'https://github.com/kelvicthrust/orca-agent-hq';
const direct = {
  ...hq,
  pluginKey: 'kelvicthrust.agent-productivity-hq',
  publisher: 'kelvicthrust',
  repository,
  source: {
    kind: 'git',
    url: repository,
    resolvedCommit: 'b'.repeat(40),
    contentHash: hq.source.contentHash,
  },
};
const community = {
  ...direct,
  source: {
    ...direct.source,
    kind: 'marketplace',
    url: 'https://github.com/stablyai/orca-community-mirror.git',
    authorRepository: repository,
    marketplace: {
      reference: 'https://github.com/stablyai/orca-community-plugins.git',
      ref: 'main',
      resolvedCommit: 'c'.repeat(40),
    },
  },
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
  installed: unknown[] = [hq],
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
    if (args[2] === '--json') return inventory(installed);
    return plugins(args[3]!);
  });
}

it('considers only confirmed empty local inventories for automatic hosting', async () => {
  const signal = new AbortController().signal;
  expect(await noOrcaPairings('1.8.0', signal, fixture([]))).toBe(true);
  expect(await noOrcaPairings('1.8.0', signal, fixture([mini]))).toBe(false);
  expect(
    await noOrcaPairings('1.8.0', signal, async () => ({ ok: true, result: { environments: [] } })),
  ).toBe(false);
});

it('accepts the same published release from the author or the community mirror', async () => {
  const disabled = { ...hq, status: 'disabled' };
  const git = { ...direct, source: { ...direct.source, url: repository + '.git' } };
  const authored = { ...direct, source: { ...direct.source, authorRepository: repository } };
  for (const plugin of [community, direct, git, authored]) {
    const installed = [disabled, plugin];
    const run = fixture([mini], () => inventory(installed), [mini], [direct]);
    const result = await discoverOrcaHosts('1.8.0', run);
    expect(result.complete).toBe(true);
    expect(result.hosts[0]).toMatchObject({ status: 'installed', pluginKey: direct.pluginKey });
    expect(JSON.stringify(result)).not.toContain('github.com');
    const alone = fixture([], undefined, [], installed);
    expect(await noOrcaPairings('1.8.0', new AbortController().signal, alone)).toBe(true);
  }
});

it('keeps a verified folder usable after disabling a published copy', async () => {
  const installed = [
    { ...direct, status: 'disabled' },
    { ...hq, repository },
  ];
  const result = await discoverOrcaHosts(
    '1.8.0',
    fixture([mini], () => inventory(installed), [mini], installed),
  );
  expect(result.hosts[0]).toMatchObject({ status: 'installed', pluginKey: hq.pluginKey });
});
it('rejects mixed identities or different bytes on the two Macs', async () => {
  for (const [here, there] of [
    [hq, direct],
    [community, hq],
    [hq, { ...hq, source: { ...hq.source, contentHash: 'd'.repeat(64) } }],
    [direct, { ...community, source: { ...community.source, contentHash: 'e'.repeat(64) } }],
  ]) {
    const run = fixture([mini], () => inventory([there]), [mini], [here]);
    expect((await discoverOrcaHosts('1.8.0', run)).hosts[0]?.status).toBe('unverified');
  }
});

it('checks both inventories and automatic hosting against the same origin rules', async () => {
  const { source } = community;
  const { marketplace } = source;
  for (const invalid of [
    [],
    [hq, hq],
    [direct, community],
    [hq, direct],
    [direct, { ...direct, pluginKey: 'other.agent-productivity-hq' }],
    [hq, { ...hq, pluginKey: 'other.agent-productivity-hq' }],
    [community, { ...hq, status: 'pending' }],
    [{ ...hq, source: direct.source }],
    [{ ...hq, repository: separate }],
    [{ ...direct, repository: separate, source: { ...direct.source, url: separate } }],
    [{ ...direct, source: { ...direct.source, url: separate } }],
    [{ ...direct, source: { ...direct.source, url: separate + '.git' } }],
    [{ ...direct, source: { ...direct.source, authorRepository: separate } }],
    [{ ...community, repository: separate, source: { ...source, authorRepository: separate } }],
    [{ ...community, source: { ...source, authorRepository: separate } }],
    [{ ...hq, repository: repository + '-fork' }],
    [{ ...hq, publisher: 'other' }],
    [{ ...hq, source: { ...hq.source, marketplace } }],
    [{ ...hq, source: { ...hq.source, authorRepository: repository } }],
    [{ ...hq, source: { kind: 'local-path' } }],
    [{ ...direct, pluginKey: 'other.agent-productivity-hq' }],
    [{ ...direct, publisher: 'other' }],
    [{ ...direct, repository: repository + '-fork' }],
    [{ ...direct, source: { ...direct.source, url: repository + '/extra' } }],
    [{ ...direct, source: { ...direct.source, url: repository.replace('https:', 'http:') } }],
    [{ ...direct, source: { ...direct.source, kind: 'local-path' } }],
    [{ ...direct, version: '1.7.9' }],
    [{ ...community, isDev: true }],
    [{ ...community, needsReconsent: true }],
    [{ ...community, status: 'pending' }],
    [{ ...community, source: { ...source, contentHash: 'x'.repeat(64) } }],
    [{ ...community, source: { ...source, resolvedCommit: 'f'.repeat(39) } }],
    [{ ...community, source: { ...source, authorRepository: repository + '.evil' } }],
    [{ ...community, source: { ...source, url: repository } }],
    [{ ...community, source: { ...source, marketplace: null } }],
    ...[{ ref: 'other' }, { reference: repository }, { resolvedCommit: 'bad' }].map((change) => [
      { ...community, source: { ...source, marketplace: { ...marketplace, ...change } } },
    ]),
  ]) {
    const run = fixture([mini], () => inventory([direct]), [mini], invalid);
    expect((await discoverOrcaHosts('1.8.0', run)).complete).toBe(false);
    expect(run.mock.calls.some(([args]) => args.includes('--environment'))).toBe(false);
    const remote = fixture([mini], () => inventory(invalid), [mini], [direct]);
    expect((await discoverOrcaHosts('1.8.0', remote)).hosts[0]?.status).not.toBe('installed');
    const alone = fixture([], undefined, [], invalid);
    expect(await noOrcaPairings('1.8.0', new AbortController().signal, alone)).toBe(false);
  }
});

it('detects changed provenance even when both hashes still match', async () => {
  const scan = async (here: unknown, there: unknown) => {
    const run = fixture([mini], () => inventory([there]), [mini], [here]);
    return (await discoverOrcaHosts('1.8.0', run)).hosts[0]?.sourceId;
  };
  const initial = await scan(direct, community);
  expect(initial).toEqual(expect.any(String));
  expect(await scan(community, community)).not.toBe(initial);
  expect(await scan(direct, direct)).not.toBe(initial);
});

it('keeps the isolated connection test distinct from an installed dashboard', async () => {
  const key = 'local.agent-hq-connection-test';
  const plugin = { ...hq, version: '0.1.0' };
  const probe = (pluginKey: string) =>
    discoverOrcaHosts(
      plugin.version,
      fixture([mini], () => inventory([{ ...plugin, pluginKey }]), [mini], [plugin]),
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
    pluginKey: hq.pluginKey,
    sourceId: expect.any(String),
  });
  expect(run.mock.calls.map(([args]) => args).filter(([cmd]) => cmd === 'plugin')).toEqual([
    ['plugin', 'list', '--json'],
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
    expect(run.mock.calls.filter(([args]) => args[2] === '--environment')).toHaveLength(1);
  },
);

function gate() {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release };
}

it('starts both local lists together and probes only after both return', async () => {
  const base = fixture();
  const { held, release } = gate();
  const run = vi.fn(async (args: string[]) => {
    if (args[0] === 'host') await held;
    return base(args);
  });
  const result = discoverOrcaHosts('1.8.0', run);
  expect(run.mock.calls.map(([args]) => args[0])).toEqual(['host', 'environment']);
  await new Promise((resolve) => setImmediate(resolve));
  expect(run).toHaveBeenCalledTimes(2);
  release();
  expect((await result).complete).toBe(true);
});

it.each([
  { failed: 'host', sync: true },
  { failed: 'host', sync: false },
  { failed: 'environment', sync: true },
  { failed: 'environment', sync: false },
])(
  'waits for both local lists when the $failed list fails (synchronously: $sync)',
  async ({ failed, sync }) => {
    const base = fixture();
    const { held, release } = gate();
    const run = vi.fn((args: string[]): Promise<unknown> => {
      if (args[0] !== failed) return held.then(() => base(args));
      if (sync) throw new Error('/private/folder');
      return Promise.reject(new Error('/private/folder'));
    });
    let settled = false;
    const result = discoverOrcaHosts('1.8.0', run).finally(() => {
      settled = true;
    });
    await new Promise((resolve) => setImmediate(resolve));
    expect(settled).toBe(false);
    release();
    expect(await result).toEqual({ complete: false, hosts: [] });
    expect(run.mock.calls.map(([args]) => args[0])).toEqual(['host', 'environment']);
  },
);

it('cancels both local lists and never probes after a late reply', async () => {
  const controller = new AbortController();
  const base = fixture();
  const { held, release } = gate();
  const run = vi.fn<(args: string[], stop: AbortSignal) => Promise<unknown>>(async (args) => {
    await held;
    return base(args);
  });
  const result = discoverOrcaHosts('1.8.0', run, controller.signal);
  controller.abort();
  release();
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(run).toHaveBeenCalledTimes(2);
  expect(run.mock.calls.every(([, stop]) => stop.aborted)).toBe(true);
});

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
  expect(run.mock.calls).toHaveLength(4);
});

it.each([hq.pluginKey, direct.pluginKey])('reads only the %s challenge', async (key) => {
  const attempt = randomUUID();
  const nonce = randomUUID();
  const signal = new AbortController().signal;
  const lines = [
    { ts: 1, level: 'info', line: `hq-enroll-v1 ${randomUUID()} ${randomUUID()}` },
    { ts: 2, level: 'info', line: `hq-enroll-v1 ${attempt} ${nonce}` },
  ];
  const run = vi.fn<NonNullable<Parameters<typeof readEnrollmentNonce>[4]>>();
  run.mockResolvedValue({
    ok: true,
    result: { pluginKey: key, lines, cursor: 'next' },
  });
  expect(await readEnrollmentNonce(mini.id, key, attempt, signal, run)).toBe(nonce);
  expect(run).toHaveBeenCalledExactlyOnceWith(
    ['plugin', 'logs', key, '--environment', mini.id, '--json'],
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
  const read = (id = mini.id, key = hq.pluginKey, token: string = attempt, stop = signal) =>
    readEnrollmentNonce(id, key, token, stop, run);
  await expect(read(mini.id, 'other.agent-productivity-hq')).rejects.toThrow();
  await expect(read('--local')).rejects.toThrow();
  await expect(read(mini.id, hq.pluginKey, 'bad')).rejects.toThrow();
  await expect(read(mini.id, hq.pluginKey, attempt, AbortSignal.abort())).rejects.toThrow();
  expect(run).not.toHaveBeenCalled();
  for (const change of [
    { pluginKey: direct.pluginKey },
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
    await expect(read()).rejects.toThrow();
  }
  run.mockRejectedValueOnce(Error('private CLI output'));
  await expect(read()).rejects.not.toThrow('private');
});

it('lists pairings from the local store alone and tells no Macs from a failed read', async () => {
  const { signal } = new AbortController();
  const run = fixture([mini, other]);
  expect((await listPairings(signal, run)).map(({ id }) => id)).toEqual([mini.id, other.id]);
  expect(run.mock.calls.map(([args]) => args[0])).toEqual(['host', 'environment']);
  expect(await listPairings(signal, fixture([]))).toEqual([]);
  const failed = async () => {
    throw Error('/private/folder');
  };
  await expect(listPairings(signal, failed)).rejects.not.toThrow('private');
  await expect(listPairings(signal, fixture([mini, mini]))).rejects.toThrow();
  await expect(listPairings(AbortSignal.abort(), run)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(run).toHaveBeenCalledTimes(2);
});

it('probes only the listed target and never waits for a sibling', async () => {
  const run = fixture([mini, other], (id) =>
    id === other.id ? new Promise(() => {}) : inventory([hq]),
  );
  const [target] = await listPairings(new AbortController().signal, fixture([mini, other]));
  const result = await discoverOrcaHosts('1.8.0', run, undefined, target);
  expect(result.complete).toBe(true);
  expect(result.hosts.map(({ id, status }) => [id, status])).toEqual([
    [mini.id, 'installed'],
    [other.id, 'unavailable'],
  ]);
  const probes = run.mock.calls.filter(([args]) => args[2] === '--environment');
  expect(probes.map(([args]) => args[3])).toEqual([mini.id]);
});

it('names different files at the same version only for a targeted check', async () => {
  const changed = { ...hq, source: { ...hq.source, contentHash: 'd'.repeat(64) } };
  const run = () => fixture([mini], () => inventory([changed]));
  const [target] = await listPairings(new AbortController().signal, run());
  const targeted = await discoverOrcaHosts('1.8.0', run(), undefined, target);
  expect(targeted.hosts[0]?.status).toBe('incompatible');
  expect((await discoverOrcaHosts('1.8.0', run())).hosts[0]?.status).toBe('unverified');
});

it.each([
  { pairingRevision: 13 },
  { pairedDeviceId: 'device-two' },
  { installationId: 'installation-two' },
  { runtimeId: 'runtime-two' },
  { preferredEndpointId: 'none' },
])('does not probe a pairing that changed after it was listed (%o)', async (change) => {
  const [target] = await listPairings(new AbortController().signal, fixture());
  const run = fixture([{ ...mini, ...change }]);
  const result = await discoverOrcaHosts('1.8.0', run, undefined, target);
  expect(result.hosts.map(({ status }) => status)).toEqual(['unavailable']);
  expect(run.mock.calls.some(([args]) => args[2] === '--environment')).toBe(false);
});
