import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DelegatedWorker } from '../../../src/server/collectors/live/delegatedWorkers.ts';
import type { TranscriptFeed } from '../../../src/server/collectors/live/feed.ts';
import { createHqService } from '../../../src/server/services/hq/service.ts';
import { keyId } from '../../../src/server/services/hq/roster.ts';
import { HqRoster } from '../../../src/shared/contracts/hq.ts';
import { manualSleep } from '../../collectors/paseo/liveHelpers.ts';
import { NOW, memoryLogger } from '../helpers.ts';

// The service reads the delegated workers' records at every build, alongside the feeds, and nests them under their launcher.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
});

const RUN = 'c'.repeat(32);
const record: DelegatedWorker = {
  v: 1,
  runId: RUN,
  role: 'verification',
  provider: 'codex',
  parent: { session: { provider: 'claude', id: 'boss' } },
  state: 'working',
  activity: 'command',
  startedAt: NOW - 60_000,
  since: NOW - 30_000,
  updatedAt: NOW - 5_000,
};

const claude = (sessions: string[]): TranscriptFeed => ({
  start: () => undefined,
  stop: () => Promise.resolve(),
  ready: () => Promise.resolve(),
  status: () => 'live',
  read: () => ({
    agents: sessions.map((sessionId) => ({
      provider: 'claude' as const,
      sessionId,
      parentSessionId: null,
      cwd: '/work/invented/project',
      startedAt: null,
      state: 'working' as const,
      activity: 'editing' as const,
      waitReason: null,
      since: NOW - 60_000,
      lastActivityAt: NOW - 1_000,
    })),
    files: sessions.length,
  }),
});

const service = (sessions: string[], read: () => Promise<DelegatedWorker[]>) =>
  createHqService({
    feeds: { claude: claude(sessions) },
    workers: { read },
    now: () => NOW,
    logger: memoryLogger().logger,
    waitsForSetup: () => false,
    sleep: manualSleep(),
  });

describe('the roster service and delegated workers', () => {
  it('nests a worker under the Claude Code session that launched it', async () => {
    const hq = service(['boss'], () => Promise.resolve([record]));
    const roster = HqRoster.parse(await hq.snapshot());
    const child = roster.agents.find((agent) => agent.seenBy.delegated);
    expect(child).toMatchObject({ parentId: keyId('claude:boss'), parentBasis: 'delegated' });
    await hq.close();
  });

  it('shows a worker when no feed has anyone', async () => {
    const hq = service([], () => Promise.resolve([{ ...record, parent: {} }]));
    expect((await hq.snapshot()).agents).toHaveLength(1);
    await hq.close();
  });

  it('keeps every other agent when reading the workers fails', async () => {
    const hq = service(['boss'], () => Promise.reject(new Error('SENTINEL_READ')));
    const body = await hq.snapshot();
    expect(body.feeds.find((feed) => feed.id === 'claude')?.status).toBe('live');
    expect(body.agents.map((agent) => agent.id)).toEqual([keyId('claude:boss')]);
    expect(JSON.stringify(body)).not.toContain('SENTINEL');
    await hq.close();
  });
});
