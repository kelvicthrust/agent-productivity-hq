import {
  appendFileSync,
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  antigravitySessionIdFromRel,
  createAntigravityFeed,
} from '../../../src/server/collectors/live/antigravityFeed.ts';
import type { TranscriptAgent, TranscriptFeed } from '../../../src/server/collectors/live/feed.ts';
import {
  DROP_AFTER_MS,
  FULL_LISTING_EVERY_MS,
  RESYNC_BEHIND_BYTES,
  TAIL_WINDOW_BYTES,
} from '../../../src/server/collectors/live/heuristics.ts';
import { manualSleep, settle } from '../paseo/liveHelpers.ts';
import { memoryLogger } from '../../server/helpers.ts';
import { SENTINELS } from './lines.ts';

const P1 = '3db10800-5fb8-463e-9d6f-dd4f7f2893d6';
const C1 = 'fded7be4-d600-4423-b4b6-3c3205df1c71';
const C2 = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const CLOCK0 = Date.parse('2026-12-04T12:30:00Z');

let home: string;
let clock: number;
let sleep: ReturnType<typeof manualSleep>;
let log: ReturnType<typeof memoryLogger>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  home = mkdtempSync(join(tmpdir(), 'hq-agy-feed-'));
  clock = CLOCK0;
  sleep = manualSleep();
  log = memoryLogger('debug');
});

afterEach(() => {
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
  rmSync(home, { recursive: true, force: true });
});

const brainDir = () => join(home, '.gemini', 'antigravity-cli', 'brain');
const transcriptFile = (id: string) =>
  join(brainDir(), id, '.system_generated', 'logs', 'transcript.jsonl');

function writeTranscript(id: string, rows: unknown[], mtimeMs = clock): string {
  const file = transcriptFile(id);
  mkdirSync(join(brainDir(), id, '.system_generated', 'logs'), { recursive: true });
  writeFileSync(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  utimesSync(file, new Date(mtimeMs), new Date(mtimeMs));
  return file;
}

function appendTranscript(id: string, rows: unknown[], mtimeMs = clock): void {
  const file = transcriptFile(id);
  appendFileSync(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  utimesSync(file, new Date(mtimeMs), new Date(mtimeMs));
}

const feedOf = () =>
  createAntigravityFeed({
    homes: () => [home],
    now: () => clock,
    logger: log.logger,
    sleep,
  });

async function tick(): Promise<void> {
  const before = sleep.asked.length;
  sleep.release();
  for (let turn = 0; turn < 2_000 && sleep.asked.length === before; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  await settle();
}

async function started(feed: TranscriptFeed): Promise<TranscriptFeed> {
  feed.start();
  await feed.ready();
  await settle();
  return feed;
}

const byId = (feed: TranscriptFeed, id: string): TranscriptAgent | undefined =>
  feed.read().agents.find((agent) => agent.sessionId === id);

describe('the Antigravity CLI transcript feed', () => {
  it('validates canonical transcript paths and rejects non-UUID or misplaced files', () => {
    expect(antigravitySessionIdFromRel(`${P1}/.system_generated/logs/transcript.jsonl`)).toBe(P1);
    expect(
      antigravitySessionIdFromRel(`${P1.toUpperCase()}/.system_generated/logs/transcript.jsonl`),
    ).toBeNull();
    expect(antigravitySessionIdFromRel(`${P1}/scratch/transcript.jsonl`)).toBeNull();
    expect(
      antigravitySessionIdFromRel('not-a-uuid/.system_generated/logs/transcript.jsonl'),
    ).toBeNull();
  });

  it('reports notfound when brain root is absent and denied when unreadable', async () => {
    const missing = await started(feedOf());
    expect(missing.status()).toBe('notfound');
    expect(missing.read()).toEqual({ agents: [], files: 0 });
    await missing.stop();

    if (process.getuid?.() === 0) return;
    mkdirSync(brainDir(), { recursive: true });
    chmodSync(brainDir(), 0o000);
    try {
      const denied = await started(feedOf());
      expect(denied.status()).toBe('denied');
      expect(denied.read()).toEqual({ agents: [], files: 0 });
      await denied.stop();
    } finally {
      chmodSync(brainDir(), 0o700);
    }
  });

  it.each([
    { mode: 'an ordinary tail read', resync: false },
    { mode: 'a tail jump after falling behind', resync: true },
  ])('finds earlier and newly appended invoke_subagent claims with $mode', async ({ resync }) => {
    // Build a parent transcript > TAIL_WINDOW_BYTES with the invoke_subagent claim near byte 0.
    const filler = 'x'.repeat(20_000);
    const parentRows: unknown[] = [
      {
        step_index: 0,
        type: 'USER_INPUT',
        source: 'USER_EXPLICIT',
        status: 'DONE',
        created_at: new Date(clock - 120_000).toISOString(),
        content: SENTINELS[0],
      },
      {
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        source: 'MODEL',
        status: 'DONE',
        created_at: new Date(clock - 115_000).toISOString(),
        tool_calls: [{ name: 'invoke_subagent', args: { Prompt: SENTINELS[1] } }],
      },
      {
        step_index: 2,
        type: 'GENERIC',
        source: 'MODEL',
        status: 'DONE',
        created_at: new Date(clock - 114_000).toISOString(),
        content: `Created the following subagent:\n{"conversationId":"${C1}"}`,
      },
    ];
    let step = 3;
    const fillerPairs = Math.ceil((TAIL_WINDOW_BYTES + 64 * 1024) / filler.length);
    for (let i = 0; i < fillerPairs; i++) {
      const atMs = clock - 90_000 + i * 1_000;
      parentRows.push(
        {
          step_index: step++,
          type: 'PLANNER_RESPONSE',
          source: 'MODEL',
          status: 'DONE',
          created_at: new Date(atMs).toISOString(),
          tool_calls: [{ name: 'read_file' }],
        },
        {
          step_index: step++,
          type: 'GENERIC',
          source: 'MODEL',
          status: 'DONE',
          created_at: new Date(atMs + 500).toISOString(),
          content: filler,
        },
      );
    }
    parentRows.push({
      step_index: step++,
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      status: 'DONE',
      created_at: new Date(clock - 5_000).toISOString(),
      content: SENTINELS[2],
    });
    writeTranscript(P1, parentRows, clock);
    writeTranscript(
      C1,
      [
        {
          step_index: 0,
          type: 'SYSTEM_MESSAGE',
          source: 'SYSTEM',
          status: 'DONE',
          created_at: new Date(clock - 113_000).toISOString(),
          content: `sender=${P1} ${SENTINELS[3]}`,
        },
        {
          step_index: 1,
          type: 'PLANNER_RESPONSE',
          source: 'MODEL',
          status: 'DONE',
          created_at: new Date(clock - 3_000).toISOString(),
          tool_calls: [{ name: 'edit_file' }],
        },
      ],
      clock,
    );

    const feed = await started(feedOf());
    try {
      expect(feed.status()).toBe('live');
      expect(byId(feed, P1)).toMatchObject({
        provider: 'antigravity',
        parentSessionId: null,
        state: 'finished',
        startedAt: clock - 120_000,
      });
      expect(byId(feed, C1)).toMatchObject({
        provider: 'antigravity',
        parentSessionId: P1,
        state: 'working',
        activity: 'editing',
      });

      // Now the parent spawns a SECOND subagent C2 between full listings (only 2 s later).
      clock += 2_000;
      appendTranscript(
        P1,
        [
          {
            step_index: step++,
            type: 'PLANNER_RESPONSE',
            source: 'MODEL',
            status: 'DONE',
            created_at: new Date(clock - 1_000).toISOString(),
            tool_calls: [{ name: 'invoke_subagent' }],
          },
          {
            step_index: step++,
            type: 'GENERIC',
            source: 'MODEL',
            status: 'DONE',
            created_at: new Date(clock).toISOString(),
            content: `Created the following subagent:\n{"conversationId":"${C2}"}`,
          },
        ],
        clock,
      );
      if (resync) {
        const payload = 'x'.repeat(240_000);
        appendTranscript(
          P1,
          Array.from({ length: Math.ceil(RESYNC_BEHIND_BYTES / payload.length) }, () => ({
            step_index: step++,
            type: 'PLANNER_RESPONSE',
            status: 'DONE',
            created_at: new Date(clock).toISOString(),
            content: payload,
          })),
        );
      }
      await tick(); // In the ordinary case, the parent already learns the new claim.

      clock += resync ? FULL_LISTING_EVERY_MS : 2_000;
      writeTranscript(
        C2,
        [
          {
            step_index: 0,
            type: 'SYSTEM_MESSAGE',
            source: 'SYSTEM',
            status: 'DONE',
            created_at: new Date(clock).toISOString(),
            content: `sender=${P1}`,
          },
          {
            step_index: 1,
            type: 'PLANNER_RESPONSE',
            source: 'MODEL',
            status: 'DONE',
            created_at: new Date(clock).toISOString(),
            tool_calls: [{ name: 'run_command' }],
          },
        ],
        clock,
      );
      await tick(); // The normal case discovers C2 through hotDirs without waiting for a full listing.

      expect(byId(feed, C2)).toMatchObject({
        provider: 'antigravity',
        parentSessionId: P1,
        state: 'working',
        activity: 'command',
      });

      const out = JSON.stringify({ read: feed.read(), logs: log.entries });
      for (const sentinel of SENTINELS.slice(0, 4)) expect(out).not.toContain(sentinel);
    } finally {
      await feed.stop();
    }
  });

  it.each([
    { description: 'an old parent file', parentFileIsRecent: false, hint: 'line 0' },
    { description: 'a recently touched parent file', parentFileIsRecent: true, hint: 'line 0' },
    { description: 'a sender hint on line 1', parentFileIsRecent: false, hint: 'line 1' },
    { description: 'a first line still being written', parentFileIsRecent: false, hint: 'partial' },
  ])('checks aged-out parent claims with $description', async ({ parentFileIsRecent, hint }) => {
    const oldAt = clock - DROP_AFTER_MS - 60_000;
    writeTranscript(
      P1,
      [
        {
          step_index: 0,
          type: 'USER_INPUT',
          status: 'DONE',
          created_at: new Date(oldAt - 10_000).toISOString(),
          content: 'start',
        },
        {
          step_index: 1,
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: new Date(oldAt - 5_000).toISOString(),
          tool_calls: [{ name: 'invoke_subagent' }],
        },
        {
          step_index: 2,
          type: 'GENERIC',
          status: 'DONE',
          created_at: new Date(oldAt - 4_000).toISOString(),
          content: `Created the following subagent:\n{"conversationId":"${C1}"}`,
        },
        {
          step_index: 3,
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: new Date(oldAt).toISOString(),
          content: 'waiting for subagent',
        },
      ],
      parentFileIsRecent ? clock : oldAt,
    );
    // C1 is genuinely claimed by P1.
    const childPath = writeTranscript(
      C1,
      [
        {
          step_index: 0,
          type: 'SYSTEM_MESSAGE',
          status: 'DONE',
          created_at: new Date(clock - 10_000).toISOString(),
          content: `[Message] sender=${P1}`,
        },
        {
          step_index: 1,
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: new Date(clock - 2_000).toISOString(),
          tool_calls: [{ name: 'read_file' }],
        },
      ],
      clock,
    );
    const childTranscript = readFileSync(childPath, 'utf8');
    const partialFirstLine = '{"step_index":0';
    if (hint !== 'line 0') {
      writeFileSync(childPath, hint === 'line 1' ? '\n' + childTranscript : partialFirstLine);
      utimesSync(childPath, new Date(clock), new Date(clock));
    }
    // C2 has a sender=P1 message, but P1 NEVER claimed C2 -> must NOT get parentSessionId.
    writeTranscript(
      C2,
      [
        {
          step_index: 0,
          type: 'SYSTEM_MESSAGE',
          status: 'DONE',
          created_at: new Date(clock - 10_000).toISOString(),
          content: `[Message] sender=${P1}`,
        },
        {
          step_index: 1,
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: new Date(clock - 2_000).toISOString(),
          tool_calls: [{ name: 'read_file' }],
        },
      ],
      clock,
    );

    const feed = await started(feedOf());
    try {
      if (hint === 'partial') {
        expect(byId(feed, C1)).toBeUndefined();
        clock += 2_000;
        appendFileSync(childPath, childTranscript.slice(partialFirstLine.length));
        utimesSync(childPath, new Date(clock), new Date(clock));
        await tick();
      }
      const snap = feed.read();
      expect(snap.agents.find((agent) => agent.sessionId === P1)).toBeUndefined();
      expect(snap.agents.find((agent) => agent.sessionId === C1)?.parentSessionId).toBe(
        hint === 'line 1' ? null : P1,
      );
      expect(snap.agents.find((agent) => agent.sessionId === C2)?.parentSessionId).toBeNull();
      expect(snap.parents).toEqual(
        hint === 'line 1'
          ? undefined
          : [{ sessionId: P1, cwd: null, lastActivityAt: oldAt, claims: [C1] }],
      );
    } finally {
      await feed.stop();
    }
  });

  it('refuses symlinked transcripts and ignores self-claims', async () => {
    const outside = join(home, 'outside.jsonl');
    writeFileSync(
      outside,
      JSON.stringify({
        step_index: 0,
        type: 'USER_INPUT',
        status: 'DONE',
        created_at: new Date(clock).toISOString(),
        content: SENTINELS[0],
      }) + '\n',
    );
    mkdirSync(join(brainDir(), C1, '.system_generated', 'logs'), { recursive: true });
    symlinkSync(outside, transcriptFile(C1));

    // P1 claims itself (must be ignored).
    writeTranscript(
      P1,
      [
        {
          step_index: 0,
          type: 'PLANNER_RESPONSE',
          status: 'DONE',
          created_at: new Date(clock - 2_000).toISOString(),
          tool_calls: [{ name: 'invoke_subagent' }],
        },
        {
          step_index: 1,
          type: 'GENERIC',
          status: 'DONE',
          created_at: new Date(clock - 1_000).toISOString(),
          content: `Created the following subagent:\n{"conversationId":"${P1}"}`,
        },
      ],
      clock,
    );

    const feed = await started(feedOf());
    expect(feed.read().agents.map((agent) => agent.sessionId)).toEqual([P1]);
    expect(byId(feed, P1)?.parentSessionId).toBeNull();
    await feed.stop();
  });
});
