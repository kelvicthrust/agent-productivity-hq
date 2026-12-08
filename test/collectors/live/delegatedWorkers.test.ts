import { mkdir, mkdtemp, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  WORKER_MAX_BYTES,
  WORKER_MAX_FILES,
  WORKER_STALE_MS,
  createDelegatedWorkerSource,
  delegatedWorkersDir,
} from '../../../src/server/collectors/live/delegatedWorkers.ts';
import { FINISHED_VISIBLE_MS } from '../../../src/server/collectors/live/heuristics.ts';

// Reading delegated workers' status files: only well-formed v1 records named by their run id, regular files below the folder (a link is
// never followed), small, owned by this user and current are kept; anything else in the folder is ignored and nothing is ever written.

let dir: string;
let now: number;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'hq-workers-'));
  now = Date.now();
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const hex = (n: number) => n.toString(16).padStart(32, '0');

const record = (over: Record<string, unknown> = {}) => ({
  v: 1,
  runId: hex(1),
  role: 'verification',
  provider: 'codex',
  model: 'gpt-6.2-sol',
  thinking: 'high',
  parent: { session: { provider: 'claude', id: 'sess-1' }, paseoAgentId: 'pa-1' },
  cwd: '/work/invented/widgets',
  state: 'working',
  activity: 'command',
  startedAt: now - 60_000,
  since: now - 30_000,
  updatedAt: now - 5_000,
  ...over,
});

const put = (name: string, body: unknown) =>
  writeFile(join(dir, name), typeof body === 'string' ? body : JSON.stringify(body), {
    mode: 0o600,
  });

const read = (options: { uid?: number; dir?: string } = {}) =>
  createDelegatedWorkerSource({
    dir: () => options.dir ?? dir,
    now: () => now,
    uid: options.uid,
  }).read();

describe('the folder', () => {
  it('is $AGENT_HQ_WORKERS_DIR when absolute, else ~/.local/state/agent-hq/workers', () => {
    expect(delegatedWorkersDir({ env: {}, home: '/h' })).toBe('/h/.local/state/agent-hq/workers');
    expect(delegatedWorkersDir({ env: { AGENT_HQ_WORKERS_DIR: '/x/w' }, home: '/h' })).toBe('/x/w');
    expect(delegatedWorkersDir({ env: { AGENT_HQ_WORKERS_DIR: 'rel' }, home: '/h' })).toBe(
      '/h/.local/state/agent-hq/workers',
    );
  });

  it('gives nothing when it does not exist', async () => {
    expect(await read({ dir: join(dir, 'missing') })).toEqual([]);
  });
});

describe('a record', () => {
  it('is read field by field', async () => {
    await put(`${hex(1)}.json`, record());
    expect(await read()).toEqual([record()]);
  });

  it('accepts a record with no parent and a child session', async () => {
    await put(`${hex(1)}.json`, record({ parent: {}, child: { provider: 'codex', id: 'cx' } }));
    expect(await read()).toHaveLength(1);
  });

  it.each([
    ['an extra key', { prompt: 'SENTINEL_PROMPT' }],
    ['an extra parent key', { parent: { command: 'SENTINEL_COMMAND' } }],
    ['another version', { v: 2 }],
    ['a relative cwd', { cwd: 'work/x' }],
    ['a control character in cwd', { cwd: '/work/\u0007x' }],
    ['an id with a space', { parent: { paseoAgentId: 'a b' } }],
    ['an unknown state', { state: 'waiting' }],
    ['an unknown activity', { activity: 'compiling' }],
    ['a model with a slash', { model: 'a/b' }],
    ['a time that is not whole', { updatedAt: now + 0.5 }],
  ])('is refused with %s', async (_, over) => {
    await put(`${hex(1)}.json`, record(over));
    expect(await read()).toEqual([]);
  });

  it('is refused when its name is not its run id, or not a record name', async () => {
    await put(`${hex(2)}.json`, record());
    await put('notes.json', record());
    await put(`.${hex(1)}.x.tmp`, record());
    expect(await read()).toEqual([]);
  });

  it('is refused when it is not JSON, empty, or larger than the bound', async () => {
    await put(`${hex(1)}.json`, '{');
    await put(`${hex(2)}.json`, '');
    await put(`${hex(3)}.json`, {
      ...record({ runId: hex(3) }),
      pad: 'x'.repeat(WORKER_MAX_BYTES),
    });
    expect(await read()).toEqual([]);
  });

  it('is never read through a link, a file or a folder', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'hq-outside-'));
    try {
      await writeFile(join(outside, 'target.json'), JSON.stringify(record()));
      await symlink(join(outside, 'target.json'), join(dir, `${hex(1)}.json`));
      await mkdir(join(dir, 'sub'));
      await writeFile(
        join(dir, 'sub', `${hex(2)}.json`),
        JSON.stringify(record({ runId: hex(2) })),
      );
      expect(await read()).toEqual([]);
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('is ignored when another user owns it', async () => {
    await put(`${hex(1)}.json`, record());
    expect(await read({ uid: (process.getuid?.() ?? 0) + 1 })).toEqual([]);
  });
});

describe('what is current', () => {
  it('drops a running worker that stopped reporting', async () => {
    await put(`${hex(1)}.json`, record({ updatedAt: now - WORKER_STALE_MS }));
    expect(await read()).toEqual([]);
  });

  it('drops a file not written for the stale window, whatever it says', async () => {
    await put(`${hex(1)}.json`, record());
    const old = (now - WORKER_STALE_MS - 1_000) / 1000;
    await utimes(join(dir, `${hex(1)}.json`), old, old);
    expect(await read()).toEqual([]);
  });

  it('shows a finished or failed run for the finished window only', async () => {
    await put(`${hex(1)}.json`, record({ state: 'finished', since: now - 1_000 }));
    await put(
      `${hex(2)}.json`,
      record({ runId: hex(2), state: 'error', since: now - FINISHED_VISIBLE_MS }),
    );
    expect((await read()).map((worker) => worker.runId)).toEqual([hex(1)]);
  });

  it('drops a record with a time HQ does not accept', async () => {
    await put(`${hex(1)}.json`, record({ startedAt: 1 }));
    expect(await read()).toEqual([]);
  });

  it(`reads at most ${WORKER_MAX_FILES} records, the most recently written`, async () => {
    for (let index = 1; index <= WORKER_MAX_FILES + 3; index += 1) {
      const name = `${hex(index)}.json`;
      await put(name, record({ runId: hex(index) }));
      const at = (now - 60_000 + index * 100) / 1000;
      await utimes(join(dir, name), at, at);
    }
    const ids = (await read()).map((worker) => worker.runId);
    expect(ids).toHaveLength(WORKER_MAX_FILES);
    expect(ids).not.toContain(hex(1));
    expect(ids).toContain(hex(WORKER_MAX_FILES + 3));
  });
});
