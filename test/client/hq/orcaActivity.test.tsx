// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrcaHqResponse, type HqAgent, type HqFeed } from '../../../src/shared/contracts/hq';
import { HqRoute } from '../../../src/client/features/hq/route';
import type * as HqQueries from '../../../src/client/lib/hq';
import type * as OrcaConnection from '../../../src/client/lib/orcaConnection';
import { createQueryClient } from '../../../src/client/lib/queryClient';
import { HQ_HOOKS_PROMPT_KEY, markShown } from '../../../src/client/lib/shownOnce';
import { agent, emptyRoster, liveFeeds } from '../../fixtures/hq/scripted';

// Orca's live agent and workspace reads on HQ (universal Orca only): matched rows, unmatched activity and partial reads.

const stub = vi.hoisted(() => ({ universal: true, response: undefined as unknown }));
vi.mock('../../../src/client/lib/orcaConnection', async (importOriginal) => ({
  ...(await importOriginal<typeof OrcaConnection>()),
  isUniversal: () => stub.universal,
}));
vi.mock('../../../src/client/lib/hq', async (importOriginal) => ({
  ...(await importOriginal<typeof HqQueries>()),
  useHq: () => ({ data: stub.response, isError: false, refetch: vi.fn() }),
}));

const NOW = Date.parse('2026-11-04T17:42:00Z');
const SINCE = new Date(NOW - 12 * 60_000).toISOString();
const QUIET = 'A quiet one. No agents are running right now.';
const NONE = 'No agents to show right now.';
const UNAVAILABLE = 'Live agents aren’t available in this session.';
const PARTIAL = 'Some Orca activity may be missing.';

beforeEach(() => {
  stub.universal = true;
  markShown(HQ_HOOKS_PROMPT_KEY);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.useRealTimers();
});

const item = (over: Record<string, unknown> = {}) => ({
  agentId: null,
  provider: 'claude',
  title: 'Orca task',
  workspace: 'orca-space',
  state: 'working',
  since: SINCE,
  ...over,
});

const row = (over: Partial<HqAgent> = {}) =>
  agent(NOW, {
    id: 'a',
    provider: 'claude',
    title: 'Recorded title',
    repo: 'owner/name',
    workspace: null,
    state: 'idle',
    activity: 'none',
    waitReason: null,
    confidence: 'inferred',
    ...over,
  });

const payload = (agents: HqAgent[], orca?: unknown, feeds: HqFeed[] = liveFeeds()) => ({
  ...emptyRoster(NOW),
  exactPrompts: 'off',
  feeds,
  agents,
  ...(orca === undefined ? {} : { orca }),
});

function mount(body: unknown) {
  stub.response = OrcaHqResponse.parse(body);
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <HqRoute />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sessions = () => screen.getByRole('list', { name: 'Sessions' });
const activity = () => screen.getByRole('list', { name: 'Orca activity' });

describe('the orca extension of GET /api/hq', () => {
  it('is optional', () => {
    expect(OrcaHqResponse.parse(payload([])).orca).toBeUndefined();
  });

  it('keeps the roster and reads a malformed section as partial, never as quiet', () => {
    for (const bad of [
      null,
      'nope',
      { partial: false },
      { partial: false, agents: [item({ workspace: '' })] },
      { partial: false, agents: [item({ title: 'x'.repeat(121) })] },
      { partial: false, agents: [item({ workspace: 'x'.repeat(81) })] },
      { partial: false, agents: [item({ since: 'yesterday' })] },
      { partial: false, agents: Array.from({ length: 61 }, () => item()) },
    ]) {
      const parsed = OrcaHqResponse.parse(payload([row()], bad));
      expect(parsed.agents).toHaveLength(1);
      expect(parsed.orca).toEqual({ partial: true, agents: [] });
    }
  });

  it('drops fields that are not part of the contract', () => {
    const parsed = OrcaHqResponse.parse(
      payload([], { partial: false, agents: [item({ terminalId: 't', prompt: 'p' })] }),
    );
    expect(parsed.orca?.agents[0]).not.toHaveProperty('terminalId');
    expect(parsed.orca?.agents[0]).not.toHaveProperty('prompt');
  });
});

describe('a matched agent', () => {
  it('takes the Orca title and workspace beside its repository, without a second row', () => {
    mount(payload([row()], { partial: false, agents: [item({ agentId: 'a' })] }));
    expect(within(sessions()).getByText('Orca task')).toBeTruthy();
    expect(within(sessions()).getByText('Claude Code · owner/name · orca-space')).toBeTruthy();
    expect(screen.queryByText('Recorded title')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Orca activity' })).toBeNull();
  });

  it('keeps a different provider separate even if a roster id is repeated', () => {
    mount(
      payload([row({ state: 'working' })], {
        partial: false,
        agents: [item({ agentId: 'a', provider: 'codex' })],
      }),
    );
    expect(within(sessions()).getByText('Recorded title')).toBeTruthy();
    expect(within(activity()).getByText('Orca task')).toBeTruthy();
  });

  it('keeps the recorded title when Orca has none', () => {
    mount(payload([row()], { partial: false, agents: [item({ agentId: 'a', title: null })] }));
    expect(within(sessions()).getByText('Recorded title')).toBeTruthy();
  });

  it.each([
    ['idle', 'working', 'Working'],
    ['waiting', 'working', 'Working'],
    ['working', 'waiting', 'Needs you'],
    ['idle', 'blocked', 'Needs you'],
    ['waiting', 'waiting', 'Needs you'],
  ] as const)('corrects an inferred %s agent that Orca reports %s', (from, to, words) => {
    mount(
      payload([row({ state: from })], {
        partial: false,
        agents: [item({ agentId: 'a', state: to })],
      }),
    );
    expect(within(sessions()).getByText(words)).toBeTruthy();
  });

  it.each([
    [{ confidence: 'reported', state: 'working', activity: 'editing' }, 'waiting', 'Editing'],
    [
      { confidence: 'reported', state: 'waiting', waitReason: 'permission' },
      'working',
      'Needs you: permission',
    ],
    [{ confidence: 'inferred', state: 'error' }, 'working', 'Something went wrong'],
    [{ confidence: 'inferred', state: 'working', activity: 'reading' }, 'done', 'Reading'],
    [{ confidence: 'inferred', state: 'working', activity: 'reading' }, 'working', 'Reading'],
  ] as const)('does not overwrite a stronger state: %j with Orca %s', (over, state, words) => {
    mount(payload([row(over)], { partial: false, agents: [item({ agentId: 'a', state })] }));
    expect(within(sessions()).getByText(words)).toBeTruthy();
  });

  it.each(['waiting', 'blocked'])(
    'does not confirm a guessed permission when Orca says %s',
    (state) => {
      mount(
        payload([row({ state: 'waiting', waitReason: 'permission' })], {
          partial: false,
          agents: [item({ agentId: 'a', state })],
        }),
      );
      expect(within(sessions()).getByText('Needs you')).toBeTruthy();
    },
  );

  it('shows once when Orca lists it twice, taking the entry that needs attention', () => {
    mount(
      payload([row()], {
        partial: false,
        agents: [item({ agentId: 'a' }), item({ agentId: 'a', state: 'blocked' })],
      }),
    );
    expect(within(sessions()).getByText('Needs you')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Orca activity' })).toBeNull();
  });
});

describe('unmatched Orca activity', () => {
  it('lists it with provider, workspace and status, outside sessions and totals', () => {
    mount(
      payload([], {
        partial: false,
        agents: [
          item({ provider: 'codex', state: 'done', title: null }),
          item({ agentId: 'not-on-the-roster', provider: 'claude', state: 'blocked' }),
          item({ provider: 'antigravity', state: 'waiting' }),
          item({ provider: 'other' }),
        ],
      }),
    );
    const scene = screen.getByTestId('hq-scene');
    expect(scene.getAttribute('aria-hidden')).toBe('true');
    expect(scene.textContent).toContain('Orca');
    expect(scene.textContent).toContain('Blocked');
    const rows = within(activity()).getAllByRole('listitem');
    expect(rows.map((entry) => entry.textContent)).toEqual([
      'Orca taskClaude Code · orca-spaceBlocked',
      'Orca taskAntigravity · orca-spaceNeeds you',
      'Orca taskOther agent · orca-spaceWorking',
      'No name recordedCodex · orca-spaceDone 12 min ago',
    ]);
    expect(screen.queryByRole('list', { name: 'Sessions' })).toBeNull();
    expect(screen.queryByText(/\d+ working/)).toBeNull();
    expect(screen.queryByText(QUIET)).toBeNull();
    expect(screen.queryByText(NONE)).toBeNull();
    expect(screen.queryByTestId('hq-afk')).toBeNull();
  });

  it('does not say live agents are unavailable beside Orca activity', () => {
    const feeds = liveFeeds().map((feed) => ({ ...feed, status: 'unavailable' as const }));
    mount(payload([], { partial: false, agents: [item()] }, feeds));
    expect(activity()).toBeTruthy();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
  });

  it('keeps completed activity in the list and the quiet illustration when feeds are healthy', () => {
    mount(payload([], { partial: false, agents: [item({ state: 'done' })] }));
    expect(activity()).toBeTruthy();
    expect(screen.getByTestId('hq-afk')).toBeTruthy();
    expect(screen.queryByTestId('hq-scene')).toBeNull();
  });

  it('wraps long labels', () => {
    const title = 't'.repeat(120);
    const workspace = 'w'.repeat(80);
    mount(payload([], { partial: false, agents: [item({ provider: 'codex', title, workspace })] }));
    expect(within(activity()).getByText(title).className).toContain('[overflow-wrap:anywhere]');
    expect(within(activity()).getByText(`Codex · ${workspace}`).className).toContain(
      '[overflow-wrap:anywhere]',
    );
  });
});

describe('partial and absent reads', () => {
  it('says a partial read may be missing activity, and claims nothing quiet', () => {
    mount(payload([], { partial: true, agents: [] }));
    expect(screen.getByText(PARTIAL)).toBeTruthy();
    expect(screen.queryByText(QUIET)).toBeNull();
    expect(screen.queryByText(NONE)).toBeNull();
  });

  it('stays quiet after a complete, empty read', () => {
    mount(payload([], { partial: false, agents: [] }));
    expect(screen.getByText(QUIET)).toBeTruthy();
    expect(screen.queryByText(PARTIAL)).toBeNull();
  });

  it('ignores the section outside universal Orca', () => {
    stub.universal = false;
    mount(payload([row()], { partial: true, agents: [item({ agentId: 'a' }), item()] }));
    expect(screen.queryByText('Orca task')).toBeNull();
    expect(screen.queryByText(PARTIAL)).toBeNull();
    expect(screen.queryByRole('list', { name: 'Orca activity' })).toBeNull();
  });
});
