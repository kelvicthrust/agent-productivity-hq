import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  stat,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  WORKER_MAX_BYTES,
  WORKER_MAX_ENTRIES,
  WORKER_MAX_FILES,
  WORKER_STALE_MS,
  createDelegatedWorkerSource,
  delegatedWorkersDir,
  ownedFolder,
  readRecord,
} from '../../../src/server/collectors/live/delegatedWorkers.ts';
import { createOpenFiles, listWithin } from '../../../src/server/collectors/live/confined.ts';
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

  it('gives nothing when the group or others can change it', async () => {
    await put(`${hex(1)}.json`, record());
    await chmod(dir, 0o770);
    expect(await read()).toEqual([]);
    await chmod(dir, 0o700);
    expect(await read()).toHaveLength(1);
  });

  it('gives nothing when it is a link', async () => {
    await mkdir(join(dir, 'real'), { mode: 0o700 });
    await writeFile(join(dir, 'real', `${hex(1)}.json`), JSON.stringify(record()));
    const link = join(dir, 'link');
    await symlink(join(dir, 'real'), link);
    const records = await Promise.all([link, `${link}/`, `${link}/.`].map((dir) => read({ dir })));
    expect(records.map((entries) => entries.length)).toEqual([0, 0, 0]);
    expect(await read({ dir: join(dir, 'real') })).toHaveLength(1);
  });

  it('gives nothing when a link on the way sits in a folder others can change', async () => {
    const open = join(dir, 'open');
    await mkdir(join(dir, 'real', 'workers'), { recursive: true, mode: 0o700 });
    await writeFile(join(dir, 'real', 'workers', `${hex(1)}.json`), JSON.stringify(record()));
    await mkdir(open);
    await symlink(join(dir, 'real'), join(open, 'via'));
    await chmod(open, 0o777);
    expect(await read({ dir: join(open, 'via', 'workers') })).toEqual([]);
    await chmod(open, 0o755);
    expect(await read({ dir: join(open, 'via', 'workers') })).toHaveLength(1);
  });

  it('checks the permissions of folders visited while resolving an intermediate link', async () => {
    const target = join(dir, 'target');
    const shared = join(dir, 'shared');
    await mkdir(join(target, 'workers'), { recursive: true, mode: 0o700 });
    await writeFile(join(target, 'workers', `${hex(1)}.json`), JSON.stringify(record()));
    await mkdir(shared);
    await symlink(target, join(shared, 'link'));
    await symlink(join(shared, 'link'), join(dir, 'alias'));

    const configured = join(dir, 'alias', 'workers');
    await chmod(shared, 0o755);
    expect(await read({ dir: configured })).toHaveLength(1);
    await chmod(shared, 0o777);
    expect(await read({ dir: configured })).toEqual([]);
  });

  it('resolves a parent component after following a link and checks the physical ancestors', async () => {
    const physical = join(dir, 'physical');
    const workers = join(physical, 'workers');
    const next = join(physical, 'next');
    await mkdir(workers, { recursive: true, mode: 0o700 });
    await mkdir(next);
    await symlink(next, join(dir, 'alias'));
    await writeFile(join(workers, `${hex(1)}.json`), JSON.stringify(record()));

    const otherWorkers = join(dir, 'workers');
    await mkdir(otherWorkers, { mode: 0o700 });
    await writeFile(
      join(otherWorkers, `${hex(2)}.json`),
      JSON.stringify(record({ runId: hex(2) })),
    );

    const configured = `${dir}/alias/../workers`;
    expect.soft((await read({ dir: configured })).map((worker) => worker.runId)).toEqual([hex(1)]);
    await chmod(physical, 0o777);
    expect(await read({ dir: configured })).toEqual([]);
  });

  it('counts non-record names towards the directory entry bound', async () => {
    await put(`${hex(1)}.json`, record());
    for (let entry = 1; entry < WORKER_MAX_ENTRIES; entry += 1) {
      await put(`ignored-${entry}`, '');
    }
    // Give the record a fresh mtime independently of fixture creation time.
    await utimes(join(dir, `${hex(1)}.json`), now / 1000, now / 1000);
    expect((await read()).map((worker) => worker.runId)).toEqual([hex(1)]);
    await put('one-entry-too-many', '');
    expect(await read()).toEqual([]);
  });

  it(`keeps a valid record behind ${WORKER_MAX_FILES} newer files that are not records`, async () => {
    for (let index = 1; index <= WORKER_MAX_FILES; index += 1) {
      const name = `${hex(index + 100)}.json`;
      await put(name, '{"not":"a record"}');
      const at = (now - 1_000 + index) / 1000;
      await utimes(join(dir, name), at, at);
    }
    await put(`${hex(1)}.json`, record());
    const older = (now - 30_000) / 1000;
    await utimes(join(dir, `${hex(1)}.json`), older, older);
    expect((await read()).map((worker) => worker.runId)).toEqual([hex(1)]);
  });

  it('reads a folder named in another case on a volume that ignores case', async () => {
    await mkdir(join(dir, 'CaseDir'), { mode: 0o700 });
    await writeFile(join(dir, 'CaseDir', `${hex(1)}.json`), JSON.stringify(record()));
    const caseInsensitive = await stat(join(dir, 'casedir')).then(
      () => true,
      () => false,
    );
    expect(await read({ dir: join(dir, caseInsensitive ? 'casedir' : 'CaseDir') })).toHaveLength(1);
  });

  it('reads nothing more once aborted', async () => {
    await put(`${hex(1)}.json`, record());
    const stop = new AbortController();
    stop.abort();
    const source = createDelegatedWorkerSource({ dir: () => dir, now: () => now });
    expect(await source.read(stop.signal)).toEqual([]);
  });

  it('gives nothing when it does not exist', async () => {
    expect(await read({ dir: join(dir, 'missing') })).toEqual([]);
  });
});

describe('a record', () => {
  it('is read field by field', async () => {
    await put(`${hex(1)}.json`, record());
    expect(await read()).toEqual([{ ...record(), writtenAt: expect.any(Number) }]);
  });

  it.each([
    'gpt-6.2-sol',
    'gpt-5.1-codex-max',
    'o4-mini',
    'claude-sonnet-5-5',
    'claude-opus-4-1-20250805',
    'gemini-4-neon-high',
  ])('accepts the model id %s', async (model) => {
    await put(`${hex(1)}.json`, record({ model }));
    expect((await read())[0]?.model).toBe(model);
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
    ['a child session from another provider', { child: { provider: 'claude', id: 'cc' } }],
    ['an unknown state', { state: 'waiting' }],
    ['an unknown activity', { activity: 'compiling' }],
    ['a model with a slash', { model: 'a/b' }],
    ['a model that is not a model id', { model: 'SENTINEL_TEXT' }],
    ['a model of no known family', { model: 'ignore-previous-instructions' }],
    ['a model with too many qualifiers', { model: 'gpt-6-say-hello-world' }],
    ['an effort that is not one', { thinking: 'sentinel' }],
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

  it('is ignored when another user owns the file, even in a folder this user owns', async () => {
    await put(`${hex(1)}.json`, record());
    const files = createOpenFiles();
    try {
      const listing = await listWithin(dir, () => true, new AbortController().signal, files);
      const [file] = listing.files;
      const own = process.getuid?.() ?? 0;
      expect((await readRecord(file!, files, own))?.record.runId).toBe(hex(1));
      expect(await readRecord(file!, files, own + 1)).toBeNull();
    } finally {
      await files.closeAll();
    }
  });

  it('is ignored when a folder above it can be changed by others', async () => {
    const shared = join(dir, 'shared');
    await mkdir(join(shared, 'workers'), { recursive: true, mode: 0o700 });
    await writeFile(join(shared, 'workers', `${hex(1)}.json`), JSON.stringify(record()));
    await chmod(shared, 0o777);
    expect(await ownedFolder(join(shared, 'workers'), process.getuid?.())).toBeNull();
    expect(await read({ dir: join(shared, 'workers') })).toEqual([]);
    await chmod(shared, 0o755);
    expect(await read({ dir: join(shared, 'workers') })).toHaveLength(1);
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

  it('does not extend the finished window when the writer clock was ahead of the file time', async () => {
    const name = `${hex(1)}.json`;
    const written = now - 1_000;
    await put(name, record({ state: 'finished', since: now + 60_000, updatedAt: now + 60_000 }));
    await utimes(join(dir, name), new Date(written), new Date(written));

    now = written + FINISHED_VISIBLE_MS;
    expect(await read()).toEqual([]);
  });

  it('ignores a file dated ahead of the permitted timestamp range', async () => {
    const name = `${hex(1)}.json`;
    await put(name, record());
    const future = new Date(now + 2 * 24 * 60 * 60_000);
    await utimes(join(dir, name), future, future);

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

  it('compares file modification times at full precision when selecting the newest records', async () => {
    const cutoff = now - 60_000;
    for (let index = 1; index <= WORKER_MAX_FILES + 1; index += 1) {
      const runId = hex(index);
      const name = `${runId}.json`;
      const at = (cutoff + (index === 1 ? 0.125 : index === 2 ? 0.875 : 100)) / 1000;
      await put(name, record({ runId }));
      await utimes(join(dir, name), at, at);
    }
    const older = await stat(join(dir, `${hex(1)}.json`));
    const newer = await stat(join(dir, `${hex(2)}.json`));
    expect(newer.mtimeMs).toBeGreaterThan(older.mtimeMs);
    const ids = (await read()).map((worker) => worker.runId);
    expect(ids).toHaveLength(WORKER_MAX_FILES);
    expect(ids).not.toContain(hex(1));
    expect(ids).toContain(hex(2));
  });

  it('finds a fresh worker even when it follows many stale files in directory order', async () => {
    const stale = new Date(now - WORKER_STALE_MS - 1_000);
    for (let index = 1; index <= 300; index += 1) {
      const runId = hex(index);
      const name = `${runId}.json`;
      await put(name, record({ runId }));
      await utimes(join(dir, name), stale, stale);
    }
    const latest = (await readdir(dir, { withFileTypes: true })).at(-1)!.name;
    await utimes(join(dir, latest), new Date(now), new Date(now));

    expect((await read()).map((worker) => worker.runId)).toEqual([latest.slice(0, -5)]);
  });
});
