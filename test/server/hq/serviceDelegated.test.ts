import { readFile, readdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDelegatedWorkerSource,
  type DelegatedWorker,
  type DelegatedWorkerRecord,
} from '../../../src/server/collectors/live/delegatedWorkers.ts';
import type { TranscriptFeed } from '../../../src/server/collectors/live/feed.ts';
import { hqRoutes } from '../../../src/server/http/routes/hq.ts';
import { createHqService } from '../../../src/server/services/hq/service.ts';
import { keyId } from '../../../src/server/services/hq/roster.ts';
import { HqResponse, HqRoster } from '../../../src/shared/contracts/hq.ts';
import { manualSleep } from '../../collectors/paseo/liveHelpers.ts';
import { NOW, memoryLogger, tempDir } from '../helpers.ts';

// The service reads the delegated workers' records at every build, alongside the feeds, and nests them under their launcher.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
});

const RUN = 'c'.repeat(32);
/** A status record as written to disk. */
const fileRecord: DelegatedWorkerRecord = {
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
/** The same record as the reader returns it, with its file's modified time. */
const record: DelegatedWorker = { ...fileRecord, writtenAt: NOW - 5_000 };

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

  it('keeps every other agent when the worker source throws at once', async () => {
    const hq = service(['boss'], () => {
      throw new Error('SENTINEL_SYNC');
    });
    expect((await hq.snapshot()).agents.map((agent) => agent.id)).toEqual([keyId('claude:boss')]);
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

  it('returns the other feeds when the worker folder does not answer within a poll', async () => {
    let finishRead!: () => void;
    const read = new Promise<DelegatedWorker[]>((resolve) => {
      finishRead = () => resolve([]);
    });
    const hq = createHqService({
      feeds: { claude: claude(['boss']) },
      workers: { read: () => read },
      now: () => NOW,
      logger: memoryLogger().logger,
      waitsForSetup: () => false,
    });
    let body: HqRoster | undefined;
    const snapshot = hq.snapshot().then((result) => {
      body = result;
    });
    try {
      // A slow optional source should not prevent the page's next scheduled poll.
      await vi.advanceTimersByTimeAsync(2_000);
      expect(body?.agents.map((agent) => agent.id)).toEqual([keyId('claude:boss')]);
    } finally {
      finishRead();
      await snapshot;
      await hq.close();
    }
  });

  it('uses the latest file write when two worker records name the same child session', async () => {
    const dir = tempDir();
    const session = { provider: 'claude', id: 'worker-session' } as const;
    for (const entry of [
      { runId: RUN, at: NOW - 500, updatedAt: NOW - 2_500, parentId: 'latest-write' },
      { runId: 'd'.repeat(32), at: NOW - 2_000, updatedAt: NOW - 2_100, parentId: 'latest-record' },
    ]) {
      const path = join(dir, `${entry.runId}.json`);
      await writeFile(
        path,
        JSON.stringify({
          ...fileRecord,
          runId: entry.runId,
          provider: session.provider,
          updatedAt: entry.updatedAt,
          child: session,
          parent: { session: { provider: 'claude', id: entry.parentId } },
        }),
        { mode: 0o600 },
      );
      await utimes(path, new Date(entry.at), new Date(entry.at));
    }
    const source = createDelegatedWorkerSource({ dir: () => dir, now: () => NOW });
    const hq = service(['latest-write', 'latest-record', session.id], source.read);
    try {
      const { agents } = await hq.snapshot();
      expect(agents).toHaveLength(3);
      expect(agents.filter((agent) => agent.seenBy.delegated)).toMatchObject([
        {
          parentId: keyId('claude:latest-write'),
          parentBasis: 'delegated',
          activity: 'editing',
          seenBy: { transcript: true },
        },
      ]);
    } finally {
      await hq.close();
    }
  });

  it('projects status files into API fields and leaves the source files alone', async () => {
    const dir = tempDir();
    const launcher = 'SENTINEL_PARENT_SESSION';
    const validName = `${RUN}.json`;
    const validBody = JSON.stringify({
      ...fileRecord,
      parent: {
        session: { provider: 'claude', id: launcher },
        paseoAgentId: 'SENTINEL_PARENT_PASEO',
      },
      cwd: '/SENTINEL_CWD_PREFIX/widgets',
    });
    const invalidId = 'd'.repeat(32);
    const invalidName = `${invalidId}.json`;
    const invalidBody = JSON.stringify({
      ...fileRecord,
      runId: invalidId,
      prompt: 'SENTINEL_PROMPT',
      command: 'SENTINEL_COMMAND',
      tool: 'SENTINEL_TOOL',
      error: 'SENTINEL_ERROR',
    });
    const mtime = new Date(record.updatedAt);
    for (const [name, body] of [
      [validName, validBody],
      [invalidName, invalidBody],
    ] as const) {
      const path = join(dir, name);
      await writeFile(path, body, { mode: 0o600 });
      await utimes(path, mtime, mtime);
    }

    const source = createDelegatedWorkerSource({ dir: () => dir, now: () => NOW });
    const hq = service([launcher], source.read);
    try {
      const response = await hqRoutes({ now: () => NOW, hq }).request('/api/hq');
      expect(response.status).toBe(200);
      const json = await response.text();
      const { agents } = HqResponse.parse(JSON.parse(json));
      expect(agents).toHaveLength(2);
      expect(agents.find((agent) => agent.seenBy.delegated)).toMatchObject({
        parentId: keyId(`claude:${launcher}`),
        parentBasis: 'delegated',
        workspace: 'widgets',
        activity: 'command',
      });
      for (const value of ['SENTINEL', RUN, invalidId, dir]) expect(json).not.toContain(value);
      expect((await readdir(dir)).sort()).toEqual([validName, invalidName]);
      expect(await readFile(join(dir, validName), 'utf8')).toBe(validBody);
      expect(await readFile(join(dir, invalidName), 'utf8')).toBe(invalidBody);
    } finally {
      await hq.close();
    }
  });
});
