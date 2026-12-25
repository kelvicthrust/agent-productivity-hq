import { afterEach, describe, expect, it, vi } from 'vitest';
import activate, { deactivate } from '../../plugins/orca-agent-productivity/universal.ts';
import {
  orcaAgents,
  type OrcaAgentsHost,
} from '../../plugins/orca-agent-productivity/orca-agents.ts';
import { keyId } from '../../src/server/services/hq/roster.ts';
import { REPLY_LIMIT, type Caller } from '../../src/shared/orca-request.ts';

const { readLocal, readRemote, dataHost } = vi.hoisted(() => ({
  readLocal: vi.fn(),
  readRemote: vi.fn(),
  dataHost: vi.fn(),
}));
vi.mock('../../plugins/orca-agent-productivity/worker.ts', () => ({
  createWorkerHandler: (_version: string, _target: string, { remote }: { remote: boolean }) =>
    remote ? readRemote : readLocal,
}));
vi.mock('../../plugins/orca-agent-productivity/data-host.ts', () => ({ createDataHost: dataHost }));
vi.mock('../../plugins/orca-agent-productivity/private-route.ts', () => ({
  readStatus: async () => null,
  readWhois: vi.fn(),
  openRoute: vi.fn(),
}));
vi.mock('../../plugins/orca-agent-productivity/discovery.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../plugins/orca-agent-productivity/discovery.ts')>()),
  listPairings: async () => [],
  noOrcaPairings: async () => false,
}));

afterEach(async () => {
  await deactivate();
  vi.resetAllMocks();
});

type Call = OrcaAgentsHost['host']['call'];

const caller: Caller = {
  panel: { id: 'one', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};
const operation = { method: 'GET', url: '/api/hq' };
const roster = {
  generatedAt: '2026-12-25T00:00:00.000Z',
  feeds: [{ id: 'claude', status: 'live' }],
  agents: [] as { id: string; provider: string }[],
  truncated: false,
  exactPrompts: 'off',
};
const ok = (value: unknown) => ({ status: 200, body: JSON.stringify(value) });
const started = Date.parse('2026-12-25T01:02:03.000Z');

const space = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  // A name never repeats its id, which would withhold it.
  name: 'Name ' + id.replace('workspace-', ''),
  path: '/Users/private/' + id,
  hostId: 'local',
  ...extra,
});
const agent = (extra: Record<string, unknown> = {}) => ({
  terminalId: 'terminal-secret-id',
  title: 'Fix the build',
  agent: 'claude',
  state: 'working',
  stateStartedAt: started,
  ...extra,
});

function fake(workspaces: unknown[], agents: Record<string, unknown[]> = {}, truncated = false) {
  return vi.fn<Call>(async (name, input) => {
    if (name === 'workspace.list') return { workspaces, truncated };
    if (name === 'agents.list') return { agents: agents[input.workspaceId as string] ?? [] };
    throw Error('unexpected call');
  });
}

function setup(
  call: Call,
  {
    reply = ok(roster),
    api = { major: 1, minor: 10 },
  }: { reply?: { status: number; body: string }; api?: OrcaAgentsHost['api'] | null } = {},
) {
  const lifetime = new AbortController();
  const connect = vi.fn(async () => reply);
  const read = orcaAgents({ api: api ?? undefined, host: { call } }, lifetime.signal)(connect);
  return { read, lifetime, connect, reply };
}

async function live(call: Call, reply = ok(roster)) {
  const result = await setup(call, { reply }).read(operation, caller);
  return JSON.parse(result.body).orca as {
    partial: boolean;
    agents: Record<string, unknown>[];
  };
}

describe('native Orca agents on the HQ read', () => {
  it('sends only the wire fields, for local workspaces only', async () => {
    const session = 'session-secret-id';
    const call = fake(
      [
        space('workspace-local'),
        space('workspace-remote', { hostId: 'ssh:studio' }),
        space('workspace-unknown', { hostId: null }),
        space('workspace-absent', { hostId: undefined }),
      ],
      {
        'workspace-local': [
          agent({ sessionId: session, task: 'private task', prompt: 'private prompt' }),
        ],
      },
    );
    const source = {
      ...roster,
      agents: [{ id: keyId('claude:' + session), provider: 'claude' }],
    };
    const result = await setup(call, { reply: ok(source) }).read(operation, caller);
    const body = JSON.parse(result.body);
    expect(body).toStrictEqual({
      ...source,
      orca: {
        partial: false,
        agents: [
          {
            agentId: keyId('claude:' + session),
            provider: 'claude',
            title: 'Fix the build',
            workspace: 'Name local',
            state: 'working',
            since: '2026-12-25T01:02:03.000Z',
          },
        ],
      },
    });
    expect(result.body).not.toMatch(/secret|\/Users|private/);
    expect(call.mock.calls.map(([name, input]) => [name, input])).toEqual([
      ['workspace.list', {}],
      ['agents.list', { workspaceId: 'workspace-local' }],
    ]);
    for (const [, , options] of call.mock.calls) expect(options?.signal).toBeDefined();
  });

  it('matches and deduplicates exact provider sessions, never unknown ones', async () => {
    const call = fake([space('workspace-a'), space('workspace-b')], {
      'workspace-a': [
        agent({ sessionId: 'same', title: 'older', stateStartedAt: started - 1000 }),
        agent({ sessionId: null, title: 'no session 1' }),
        agent({ agent: null, sessionId: 'unknown', title: 'unknown 1' }),
        agent({ agent: 'mystery', sessionId: 'unknown', title: 'unknown 2' }),
      ],
      'workspace-b': [
        agent({ sessionId: 'same', title: 'newer' }),
        agent({ sessionId: null, title: 'no session 2' }),
        agent({ agent: 'codex', sessionId: 'same', title: 'codex twin' }),
        agent({ agent: 'antigravity', sessionId: 'gravity', title: 'gravity row' }),
      ],
    });
    const orca = await live(
      call,
      ok({
        ...roster,
        agents: [
          { id: keyId('claude:same'), provider: 'claude' },
          // The same session key, on a roster entry of another provider: not a match.
          { id: keyId('codex:same'), provider: 'claude' },
          { id: keyId('other:unknown'), provider: 'other' },
        ],
      }),
    );
    const byTitle = Object.fromEntries(orca.agents.map((row) => [row.title, row]));
    expect(Object.keys(byTitle).sort()).toEqual([
      'codex twin',
      'gravity row',
      'newer',
      'no session 1',
      'no session 2',
      'unknown 1',
      'unknown 2',
    ]);
    expect(byTitle.newer).toMatchObject({ agentId: keyId('claude:same') });
    expect(byTitle['codex twin']).toMatchObject({ provider: 'codex', agentId: null });
    expect(byTitle['unknown 2']).toMatchObject({ provider: 'other', agentId: null });
    expect(byTitle['gravity row']).toMatchObject({ provider: 'antigravity', agentId: null });
  });

  it('bounds text and withholds titles that carry an identifier or a path', async () => {
    const titles = [
      'x'.repeat(300),
      'y'.repeat(119) + '\u{1f600}',
      '  two\n\tlines\u0007 ',
      '   ',
      null,
      'resume session-secret-id',
      'terminal-secret-id',
      'in workspace-local now',
      'vim /Users/private/notes.txt',
      '~/code/app',
      'C:\\code\\app',
      'fix feature/login and /clear',
    ];
    const call = fake([space('workspace-local', { name: 'n'.repeat(200) })], {
      'workspace-local': titles.map((title, index) =>
        agent({ title, sessionId: 'session-secret-id', agent: null, stateStartedAt: index }),
      ),
    });
    const orca = await live(call);
    expect(orca.agents.map((row) => row.title).reverse()).toEqual([
      'x'.repeat(120),
      'y'.repeat(119),
      'two lines',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      'fix feature/login and /clear',
    ]);
    expect(orca.agents[0]!.workspace).toBe('n'.repeat(80));
  });

  it('marks the list partial for invalid rows and unusable workspaces', async () => {
    const call = fake(
      [
        null,
        space('workspace-good'),
        space('workspace-blank', { name: '  ' }),
        space('workspace-path', { name: '/Users/private/project' }),
        space(''),
      ],
      {
        'workspace-good': [
          null,
          agent({ state: 'idle' }),
          agent({ stateStartedAt: '1' }),
          agent({ stateStartedAt: Number.NaN }),
          agent({ stateStartedAt: -1 }),
          agent({ stateStartedAt: 1e18 }),
          agent({ title: 7 }),
        ],
      },
    );
    const orca = await live(call);
    expect(orca.partial).toBe(true);
    expect(orca.agents).toEqual([expect.objectContaining({ title: null })]);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('keeps the 60 agents that most need attention', async () => {
    const rows = Array.from({ length: 70 }, (_, index) =>
      agent({ state: index < 65 ? 'done' : 'blocked', stateStartedAt: started + index }),
    );
    const orca = await live(fake([space('workspace-a')], { 'workspace-a': rows }));
    expect(orca.partial).toBe(true);
    expect(orca.agents).toHaveLength(60);
    expect(orca.agents.slice(0, 5).every((row) => row.state === 'blocked')).toBe(true);
    expect(orca.agents[5]).toMatchObject({ state: 'done', since: '2026-12-25T01:02:03.064Z' });
  });

  it('bounds the workspaces read and the calls in flight', async () => {
    let active = 0;
    let most = 0;
    const spaces = Array.from({ length: 70 }, (_, index) => space('workspace-' + index));
    const call = vi.fn<Call>(async (name) => {
      if (name === 'workspace.list') return { workspaces: spaces, truncated: false };
      most = Math.max(most, ++active);
      await new Promise((done) => setTimeout(done, 0));
      active--;
      return { agents: [] };
    });
    expect((await live(call)).partial).toBe(true);
    expect(call.mock.calls.length).toBeLessThanOrEqual(65);
    expect(most).toBe(4);
  });

  it('passes on that Orca cut its own workspace list', async () => {
    expect(await live(fake([], {}, true))).toStrictEqual({ partial: true, agents: [] });
  });

  it('reads again every time', async () => {
    const agents: Record<string, unknown[]> = { 'workspace-a': [agent()] };
    const { read } = setup(fake([space('workspace-a')], agents));
    const count = async () => JSON.parse((await read(operation, caller)).body).orca.agents.length;
    expect(await count()).toBe(1);
    agents['workspace-a'] = [];
    expect(await count()).toBe(0);
  });

  it.each([
    ['no api version', null],
    ['an older minor', { major: 1, minor: 9 }],
    ['another major', { major: 2, minor: 10 }],
  ])('leaves the connector alone with %s', async (_name, api) => {
    const call = fake([]);
    const { read, reply } = setup(call, { api });
    expect(await read(operation, caller)).toBe(reply);
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    ['another read', { method: 'GET', url: '/api/overview' }, ok(roster)],
    ['another method', { method: 'POST', url: '/api/hq' }, ok(roster)],
    ['a failed reply', operation, { status: 503, body: JSON.stringify(roster) }],
    ['a body that is not JSON', operation, { status: 200, body: 'no' }],
    ['a body that is not a roster', operation, ok({ agents: [] })],
    ['a malformed roster agent', operation, ok({ ...roster, agents: [null] })],
    [
      'setup that is not complete',
      operation,
      ok({ ...roster, feeds: [{ id: 'claude', status: 'setup_incomplete' }] }),
    ],
  ])('does not read Orca for %s', async (_name, input, source) => {
    const call = fake([]);
    const { read, reply } = setup(call, { reply: source });
    expect(await read(input, caller)).toBe(reply);
    expect(call).not.toHaveBeenCalled();
  });

  it('passes on a connector failure without reading Orca', async () => {
    const call = fake([]);
    const { read, connect } = setup(call);
    connect.mockRejectedValue(new Error('gone'));
    await expect(read(operation, caller)).rejects.toThrow('gone');
    expect(call).not.toHaveBeenCalled();
  });

  it('reports partial, not failure, when Orca reads fail', async () => {
    const none = vi.fn<Call>(() => {
      throw Error('private diagnostic');
    });
    expect(await live(none)).toStrictEqual({ partial: true, agents: [] });
    expect(await live(vi.fn<Call>(async () => ({ workspaces: 'no' })))).toStrictEqual({
      partial: true,
      agents: [],
    });
    const some = vi.fn<Call>(async (name, input) => {
      if (name === 'workspace.list')
        return { workspaces: [space('a'), space('b'), space('c')], truncated: false };
      if (input.workspaceId === 'a') throw Error('private diagnostic');
      return input.workspaceId === 'b' ? { agents: 'no' } : { agents: [agent()] };
    });
    const orca = await live(some);
    expect(orca.partial).toBe(true);
    expect(orca.agents).toHaveLength(1);
  });

  it('stops waiting within its time budget and keeps what it has', async () => {
    const call = vi.fn<Call>(async (name, input) => {
      if (name === 'workspace.list')
        return { workspaces: [space('fast'), space('hung')], truncated: false };
      if (input.workspaceId === 'hung') return new Promise(() => {});
      return { agents: [agent()] };
    });
    const before = Date.now();
    const orca = await live(call);
    expect(Date.now() - before).toBeLessThan(1500);
    expect(orca.partial).toBe(true);
    expect(orca.agents).toHaveLength(1);
    expect(call.mock.calls.at(-1)![2]!.signal.aborted).toBe(true);
  });

  it('stops starting calls while the host has not settled earlier ones', async () => {
    const spaces = Array.from({ length: 4 }, (_, index) => space('workspace-' + index));
    const call = vi.fn<Call>(async (name) => {
      if (name === 'workspace.list') return { workspaces: spaces, truncated: false };
      return new Promise(() => {});
    });
    const { read } = setup(call);
    await Promise.all(Array.from({ length: 6 }, () => read(operation, caller)));
    await read(operation, caller);
    const hung = call.mock.calls.filter(([name]) => name === 'agents.list');
    expect(hung.length).toBeLessThanOrEqual(16);
    expect(JSON.parse((await read(operation, caller)).body).orca.partial).toBe(true);
  });

  it.each(['the caller', 'the worker'])('cancels when %s stops', async (who) => {
    const call = vi.fn<Call>(() => new Promise(() => {}));
    const { read, lifetime } = setup(call);
    const controller = new AbortController();
    const pending = read(operation, { ...caller, signal: controller.signal });
    const rejected = expect(pending).rejects.toThrow('Agent Productivity HQ is unavailable.');
    await vi.waitFor(() => expect(call).toHaveBeenCalled());
    (who === 'the caller' ? controller : lifetime).abort();
    await rejected;
    expect(call.mock.calls[0]![2]!.signal.aborted).toBe(true);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('keeps the reply as it was when the addition would pass the reply limit', async () => {
    const source = ok({ ...roster, padding: 'x'.repeat(REPLY_LIMIT - 4096 - 600) });
    const rows = Array.from({ length: 10 }, () => agent());
    const call = fake([space('workspace-a')], { 'workspace-a': rows });
    const { read, reply } = setup(call, { reply: source });
    expect(await read(operation, caller)).toBe(reply);
  });

  it('covers both the local and the paired connector of the universal worker', async () => {
    let dispatch!: (op: unknown, signal: AbortSignal) => Promise<{ body: string }>;
    dataHost.mockImplementation((ports: { dispatch: typeof dispatch }) => {
      dispatch = ports.dispatch;
      return {
        restore: async () => {},
        autoStart: async () => {},
        stop: async () => {},
        state: () => ({
          active: false,
          automatic: false,
          viewerLabel: null,
          pending: null,
          remembered: false,
          blocked: false,
          canRetry: false,
          cleanupPending: false,
        }),
      };
    });
    readLocal.mockResolvedValue(ok(roster));
    readRemote.mockResolvedValue(ok(roster));
    const call = fake([space('workspace-a')], { 'workspace-a': [agent()] });
    const methods = new Map<string, (input: unknown, caller: Caller) => Promise<unknown>>();
    activate({
      api: { major: 1, minor: 10 },
      log: vi.fn(),
      storage: { get: async () => null, set: vi.fn() },
      host: { call },
      secrets: { get: async () => null, set: vi.fn() },
      panels: { handle: (name, fn) => methods.set(name, fn) },
    });
    const connect = methods.get('hq.connection')!;
    const { machines } = (await connect({ action: 'machines' }, caller)) as {
      machines: { id: string }[];
    };
    const { session } = (await connect({ action: 'select', id: machines[0]!.id }, caller)) as {
      session: string;
    };
    const local = (await methods.get('hq.request')!({ operation, session }, caller)) as {
      body: string;
    };
    expect(JSON.parse(local.body).orca.agents).toHaveLength(1);
    const paired = await dispatch(operation, caller.signal);
    expect(JSON.parse(paired.body).orca.agents).toHaveLength(1);
  });
});
