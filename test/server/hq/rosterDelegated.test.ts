import { describe, expect, it } from 'vitest';
import type { DelegatedWorker } from '../../../src/server/collectors/live/delegatedWorkers.ts';
import type { TranscriptAgent } from '../../../src/server/collectors/live/feed.ts';
import {
  buildRoster,
  createKeyMemo,
  keyId,
  type KeyMemo,
} from '../../../src/server/services/hq/roster.ts';
import { HqAgent } from '../../../src/shared/contracts/hq.ts';
import { NOW, liveAgent } from '../../collectors/paseo/liveHelpers.ts';

// Delegated workers on the roster: a CLI worker another agent launched (a Codex verification run, which keeps no transcript) is nested
// under the session or Paseo agent that launched it, across providers; a worker that does keep a transcript is the same row as that
// transcript, which says what it is doing; a provider's own parent record and Paseo's label keep their precedence; cycles are refused.

const MIN = 60_000;
const RUN = 'a'.repeat(32);
const RUN2 = 'b'.repeat(32);

const worker = (over: Partial<DelegatedWorker> = {}): DelegatedWorker => ({
  v: 1,
  runId: RUN,
  role: 'verification',
  provider: 'codex',
  model: 'gpt-6.2-sol',
  thinking: 'high',
  parent: {},
  cwd: '/work/invented/widgets',
  state: 'working',
  activity: 'thinking',
  startedAt: NOW - 5 * MIN,
  since: NOW - MIN,
  updatedAt: NOW - 10_000,
  writtenAt: NOW - 10_000,
  ...over,
});

const transcript = (over: Partial<TranscriptAgent> & { sessionId: string }): TranscriptAgent => ({
  provider: 'claude',
  parentSessionId: null,
  cwd: '/work/invented/project',
  startedAt: null,
  state: 'working',
  activity: 'editing',
  waitReason: null,
  since: NOW - 2 * MIN,
  lastActivityAt: NOW - 5_000,
  ...over,
});

const build = (input: {
  paseo?: Parameters<typeof liveAgent>[0][];
  transcripts?: TranscriptAgent[];
  claudeParents?: Parameters<typeof buildRoster>[0]['claudeParents'];
  workers?: DelegatedWorker[];
  memo?: KeyMemo;
}) =>
  buildRoster({
    agents: (input.paseo ?? []).map(liveAgent),
    transcripts: input.transcripts ?? [],
    claudeParents: input.claudeParents,
    workers: input.workers,
    now: NOW,
    memo: input.memo,
  });

const byProvider = (agents: HqAgent[], provider: HqAgent['provider']) =>
  agents.filter((agent) => agent.provider === provider);

describe('an ephemeral delegated worker', () => {
  it('nests under the Antigravity Paseo agent that launched it, shown from its record', () => {
    const roster = build({
      paseo: [
        {
          id: 'pa-ag',
          provider: 'antigravity',
          sessionId: '6c2f4f0e-0000-4000-8000-000000000001',
          status: 'running',
          hasActiveTurn: true,
          turnStartedAt: NOW - 6 * MIN,
          updatedAt: NOW - 5_000,
        },
      ],
      workers: [worker({ parent: { paseoAgentId: 'pa-ag' } })],
    });
    expect(roster.agents).toHaveLength(2);
    const [parent] = byProvider(roster.agents, 'antigravity');
    const [child] = byProvider(roster.agents, 'codex');
    expect(HqAgent.parse(child)).toEqual({
      id: keyId(`worker:${RUN}`),
      provider: 'codex',
      model: 'gpt-6.2-sol',
      thinking: 'high',
      kind: 'child',
      parentId: parent?.id,
      parentBasis: 'delegated',
      parentAway: false,
      title: 'Verification',
      repo: null,
      workspace: 'widgets',
      state: 'working',
      activity: 'thinking',
      waitReason: null,
      confidence: 'reported',
      since: new Date(NOW - MIN).toISOString(),
      lastActivityAt: new Date(NOW - 10_000).toISOString(),
      startedAt: new Date(NOW - 5 * MIN).toISOString(),
      seenBy: { paseo: false, transcript: false, delegated: true },
    });
  });

  it('nests under a Claude Code session named by its session id, before the Paseo agent id', () => {
    const roster = build({
      transcripts: [transcript({ sessionId: 'claude-1' })],
      paseo: [{ id: 'pa-other', provider: 'codex', status: 'running', hasActiveTurn: true }],
      workers: [
        worker({
          parent: { session: { provider: 'claude', id: 'claude-1' }, paseoAgentId: 'pa-other' },
        }),
      ],
    });
    const [child] = byProvider(roster.agents, 'codex').filter((agent) => agent.kind === 'child');
    expect(child?.parentId).toBe(keyId('claude:claude-1'));
    expect(child?.parentBasis).toBe('delegated');
  });

  it('falls back to the Paseo agent when the named session is not on the roster', () => {
    const roster = build({
      paseo: [{ id: 'pa-1', provider: 'claude', status: 'running', hasActiveTurn: true }],
      workers: [
        worker({ parent: { session: { provider: 'claude', id: 'gone' }, paseoAgentId: 'pa-1' } }),
      ],
    });
    const child = roster.agents.find((agent) => agent.seenBy.delegated);
    expect(child?.parentId).toBe(roster.agents.find((agent) => agent.seenBy.paseo)?.id);
  });

  it('says its parent is away when the launcher is not on the roster', () => {
    const roster = build({
      workers: [worker({ parent: { session: { provider: 'antigravity', id: 'not-here' } } })],
    });
    expect(roster.agents).toHaveLength(1);
    expect(roster.agents[0]).toMatchObject({
      kind: 'child',
      parentId: null,
      parentBasis: 'delegated',
      parentAway: true,
    });
  });

  it('is a root when it names no launcher', () => {
    const roster = build({ workers: [worker()] });
    expect(roster.agents[0]).toMatchObject({
      kind: 'root',
      parentId: null,
      parentBasis: null,
      parentAway: false,
    });
  });

  it('shows finished and error records with no activity, and an error as needing attention first', () => {
    const roster = build({
      workers: [
        worker({ state: 'finished', activity: 'command', since: NOW - 10_000 }),
        worker({ runId: RUN2, state: 'error', activity: 'thinking', since: NOW - 10_000 }),
      ],
    });
    expect(roster.agents.map((agent) => [agent.state, agent.activity])).toEqual([
      ['error', 'none'],
      ['finished', 'none'],
    ]);
  });

  it('shows one row per run', () => {
    const roster = build({ workers: [worker(), worker({ updatedAt: NOW - 20_000 })] });
    expect(roster.agents).toHaveLength(1);
  });

  it('never returns the run id, the parent ids or anything not in the contract', () => {
    const roster = build({
      workers: [
        worker({
          parent: {
            session: { provider: 'claude', id: 'SENTINEL_PARENT_SESSION' },
            paseoAgentId: 'SENTINEL_PARENT_AGENT',
          },
        }),
      ],
    });
    const text = JSON.stringify(roster.agents);
    expect(text).not.toContain(RUN);
    expect(text).not.toContain('SENTINEL');
    for (const agent of roster.agents) expect(HqAgent.strict().safeParse(agent).success).toBe(true);
  });
});

describe('a worker that keeps its own transcript', () => {
  it('is the transcript row: the transcript says what it is doing, the record adds the parent', () => {
    const roster = build({
      transcripts: [
        transcript({ sessionId: 'boss' }),
        transcript({ provider: 'codex', sessionId: 'cx-1', activity: 'editing' }),
      ],
      workers: [
        worker({
          child: { provider: 'codex', id: 'cx-1' },
          parent: { session: { provider: 'claude', id: 'boss' } },
          activity: 'thinking',
        }),
      ],
    });
    expect(roster.agents).toHaveLength(2);
    const [codex] = byProvider(roster.agents, 'codex');
    expect(codex).toMatchObject({
      id: keyId('codex:cx-1'),
      parentId: keyId('claude:boss'),
      parentBasis: 'delegated',
      activity: 'editing',
      confidence: 'inferred',
      model: 'gpt-6.2-sol',
      seenBy: { paseo: false, transcript: true, delegated: true },
    });
  });

  it('keeps the provider’s own parent record before the delegated one', () => {
    const roster = build({
      transcripts: [
        transcript({ provider: 'codex', sessionId: 'spawner' }),
        transcript({ sessionId: 'boss' }),
        transcript({ provider: 'codex', sessionId: 'cx-1', parentSessionId: 'spawner' }),
      ],
      workers: [
        worker({
          child: { provider: 'codex', id: 'cx-1' },
          parent: { session: { provider: 'claude', id: 'boss' } },
        }),
      ],
    });
    const child = roster.agents.find((agent) => agent.id === keyId('codex:cx-1'));
    expect(child).toMatchObject({ parentId: keyId('codex:spawner'), parentBasis: 'native' });
  });

  it('keeps Paseo’s parent label before the delegated one', () => {
    const roster = build({
      paseo: [
        { id: 'pa-boss', provider: 'claude', status: 'running', hasActiveTurn: true },
        {
          id: 'pa-child',
          provider: 'codex',
          sessionId: 'cx-1',
          parentAgentId: 'pa-boss',
          status: 'running',
          hasActiveTurn: true,
        },
      ],
      transcripts: [transcript({ sessionId: 'other' })],
      workers: [
        worker({
          child: { provider: 'codex', id: 'cx-1' },
          parent: { session: { provider: 'claude', id: 'other' } },
        }),
      ],
    });
    expect(roster.agents).toHaveLength(3);
    const child = roster.agents.find((agent) => agent.id === keyId('codex:cx-1'));
    expect(child).toMatchObject({ parentBasis: 'paseo', seenBy: { delegated: true } });
  });

  it('keeps its id when its transcript is found after its record', () => {
    const memo = createKeyMemo();
    const record = worker({
      child: { provider: 'codex', id: 'cx-1' },
      parent: { session: { provider: 'claude', id: 'boss' } },
    });
    const boss = transcript({ sessionId: 'boss' });
    const before = build({ memo, transcripts: [boss], workers: [record] });
    const after = build({
      memo,
      transcripts: [boss, transcript({ provider: 'codex', sessionId: 'cx-1' })],
      workers: [record],
    });
    const id = (roster: typeof before) => byProvider(roster.agents, 'codex')[0]?.id;
    expect(id(before)).toBe(keyId('codex:cx-1'));
    expect(id(after)).toBe(id(before));
    expect(after.agents).toHaveLength(2);
  });

  it('keeps its id when the same run first names its session at the poll that sees its transcript', () => {
    const memo = createKeyMemo();
    const record = worker();
    const before = build({ memo, workers: [record] });
    const after = build({
      memo,
      transcripts: [transcript({ provider: 'codex', sessionId: 'cx-1' })],
      workers: [{ ...record, child: { provider: 'codex', id: 'cx-1' } }],
    });

    expect(before.agents).toHaveLength(1);
    expect(after.agents).toHaveLength(1);
    expect(after.agents[0]).toMatchObject({
      id: before.agents[0]?.id,
      seenBy: { transcript: true, delegated: true },
    });
  });

  it.each(['Paseo', 'transcript'] as const)(
    'preserves missing display metadata when a worker merges into a %s session',
    (source) => {
      const launcher = transcript({ sessionId: 'boss' });
      const record = worker({
        child: { provider: 'codex', id: 'cx-1' },
        parent: { session: { provider: 'claude', id: 'boss' } },
      });
      const roster = build({
        ...(source === 'Paseo'
          ? {
              paseo: [{ id: 'paseo-worker', sessionId: 'cx-1', cwd: null, createdAt: null }],
              transcripts: [launcher],
            }
          : {
              transcripts: [
                launcher,
                transcript({ provider: 'codex', sessionId: 'cx-1', cwd: null }),
              ],
            }),
        workers: [record],
      });
      const merged = roster.agents.find((agent) => agent.seenBy.delegated);

      expect(merged).toMatchObject({
        title: null,
        workspace: null,
        startedAt: null,
        activity: source === 'Paseo' ? 'none' : 'editing',
        model: 'gpt-6.2-sol',
        thinking: 'high',
        parentId: keyId('claude:boss'),
      });
    },
  );

  it.each(['Paseo', 'transcript'] as const)(
    'keeps one session and a stable id when the worker overlaps an aged-out %s parent',
    (source) => {
      const memo = createKeyMemo();
      const context =
        source === 'Paseo'
          ? {
              paseo: [
                {
                  id: 'old-paseo-agent',
                  provider: 'claude',
                  sessionId: 'verification-session',
                  updatedAt: NOW - 35 * MIN,
                },
              ],
            }
          : {
              claudeParents: [
                {
                  sessionId: 'verification-session',
                  cwd: '/work/invented/project',
                  lastActivityAt: NOW - 35 * MIN,
                },
              ],
            };
      const launcher = transcript({ provider: 'codex', sessionId: 'launcher' });
      const descendant = transcript({
        sessionId: 'subagent',
        parentSessionId: 'verification-session',
      });
      const record = worker({
        provider: 'claude',
        child: { provider: 'claude', id: 'verification-session' },
        parent: { session: { provider: 'codex', id: 'launcher' } },
      });
      const input = { ...context, memo, workers: [record] };
      const before = build({ ...input, transcripts: [launcher, descendant] });
      const after = build({
        ...input,
        transcripts: [launcher, descendant, transcript({ sessionId: 'verification-session' })],
      });

      const beforeWorker = before.agents.find((agent) => agent.seenBy.delegated);
      const afterWorker = after.agents.find((agent) => agent.seenBy.delegated);
      expect.soft(before.agents).toHaveLength(3);
      expect(after.agents).toHaveLength(3);
      expect(beforeWorker).toMatchObject({
        parentId: keyId('codex:launcher'),
        parentBasis: 'delegated',
      });
      expect.soft(afterWorker?.id).toBe(beforeWorker?.id);
      for (const roster of [before, after]) {
        expect(roster.agents.find((agent) => agent.id === keyId('claude:subagent'))).toMatchObject({
          parentId: beforeWorker?.id,
          parentBasis: 'native',
        });
      }
    },
  );

  it.each(['Paseo', 'transcript'] as const)(
    'keeps the worker id when its newly named session was shown only as %s context',
    (source) => {
      const context: Parameters<typeof build>[0] =
        source === 'Paseo'
          ? {
              paseo: [
                {
                  id: 'paseo-parent',
                  provider: 'claude',
                  sessionId: 'worker-session',
                  updatedAt: NOW - 35 * MIN,
                },
                {
                  id: 'paseo-child',
                  parentAgentId: 'paseo-parent',
                  status: 'running',
                  hasActiveTurn: true,
                },
              ],
            }
          : {
              claudeParents: [
                { sessionId: 'worker-session', cwd: null, lastActivityAt: NOW - 35 * MIN },
              ],
            };
      const memo = createKeyMemo();
      const launcher = transcript({ provider: 'codex', sessionId: 'launcher' });
      const descendant = transcript({ sessionId: 'helper', parentSessionId: 'worker-session' });
      const record = worker({
        provider: 'claude',
        parent: { session: { provider: 'codex', id: 'launcher' } },
      });
      const before = build({
        ...context,
        memo,
        transcripts: [launcher, descendant],
        workers: [record],
      });
      const previousWorker = before.agents.find((agent) => agent.seenBy.delegated);
      const previousDescendant = before.agents.find((agent) => agent.parentBasis === 'native');
      expect(previousWorker).toMatchObject({ title: 'Verification' });
      expect(previousDescendant?.parentId).toBeTruthy();
      expect(previousDescendant?.parentId).not.toBe(previousWorker?.id);

      const after = build({
        ...context,
        memo,
        transcripts: [launcher, descendant, transcript({ sessionId: 'worker-session' })],
        workers: [{ ...record, child: { provider: 'claude', id: 'worker-session' } }],
      });
      expect(after.agents).toHaveLength(source === 'Paseo' ? 5 : 3);
      expect.soft(after.agents.find((agent) => agent.seenBy.delegated)).toMatchObject({
        id: previousWorker?.id,
        parentId: keyId('codex:launcher'),
        seenBy: { transcript: true, delegated: true },
      });
      expect.soft(after.agents.find((agent) => agent.id === previousDescendant?.id)).toMatchObject({
        parentId: previousWorker?.id,
        parentBasis: 'native',
      });
      if (source === 'Paseo') {
        const paseoChild = before.agents.find((agent) => agent.parentBasis === 'paseo');
        expect(after.agents.find((agent) => agent.id === paseoChild?.id)).toMatchObject({
          parentId: paseoChild?.parentId,
          parentBasis: 'paseo',
        });
      }
    },
  );
});

describe('cycles', () => {
  it('refuses a worker that names itself', () => {
    const roster = build({
      workers: [
        worker({
          child: { provider: 'codex', id: 'cx-1' },
          parent: { session: { provider: 'codex', id: 'cx-1' } },
        }),
      ],
    });
    expect(roster.agents[0]).toMatchObject({ kind: 'root', parentId: null, parentBasis: null });
  });

  it('refuses a loop of native and delegated edges', () => {
    const roster = build({
      transcripts: [
        transcript({ provider: 'codex', sessionId: 'a', parentSessionId: 'b' }),
        transcript({ provider: 'codex', sessionId: 'b' }),
      ],
      workers: [
        worker({
          child: { provider: 'codex', id: 'b' },
          parent: { session: { provider: 'codex', id: 'a' } },
        }),
      ],
    });
    expect(roster.agents).toHaveLength(2);
    for (const agent of roster.agents) expect(agent.parentId).toBeNull();
  });
});
