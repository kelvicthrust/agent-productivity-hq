import { lstat } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { z } from 'zod';
import { HOOK_CWD_MAX, HqActivity, isHookCwd } from '../../../shared/contracts/hq.ts';
import { liveTime } from '../../lib/liveTime.ts';
import type { DiscoveryInput } from '../discovery.ts';
import { createOpenFiles, listWithin, type ConfinedFile, type OpenFiles } from './confined.ts';
import { FINISHED_VISIBLE_MS } from './heuristics.ts';

// Delegated workers (data-and-sources › Live roster (HQ) › Delegated workers): a CLI worker another agent launched (a delegated Codex
// verification run, which keeps no transcript) says what it is doing in a small status file it replaces as it goes. HQ reads the folder
// while someone is looking, keeps nothing between reads, and never writes, renames or deletes anything in it (the writer prunes its own
// files). A record names the session that launched the worker by the ids that session's harness put in the worker's environment; HQ
// never guesses a parent from processes, folders or times.

/** `$AGENT_HQ_WORKERS_DIR` when it is an absolute path, else `~/.local/state/agent-hq/workers`. */
export function delegatedWorkersDir({ env, home }: DiscoveryInput): string {
  const given = env['AGENT_HQ_WORKERS_DIR'];
  return typeof given === 'string' && isAbsolute(given)
    ? given
    : join(home, '.local', 'state', 'agent-hq', 'workers');
}

/** A record's file name: the run id the writer chose (32 lowercase hex) and `.json`. Anything else in the folder is ignored. */
export const WORKER_FILE_NAME = /^[0-9a-f]{32}\.json$/;
/** A record larger than this is not one (a real one is about 400 bytes). */
export const WORKER_MAX_BYTES = 8 * 1024;
/** At most this many records are read per look, the most recently written first. */
export const WORKER_MAX_FILES = 64;
/** The writer rewrites a running record at least every 30 s; one not written for this long belongs to a worker that stopped reporting. */
export const WORKER_STALE_MS = 120_000;
/**
 * How far ahead of HQ's clock a record's times or its file's modified time may be. The writer runs on this machine, so its clock is HQ's:
 * a time further ahead is a bad one, and the record is refused rather than kept on the roster longer than its window.
 */
export const WORKER_FUTURE_SKEW_MS = 5_000;
/** At most this many record names are looked at per read (the writer prunes its own files, so a real folder holds a handful). */
export const WORKER_MAX_NAMES = 256;
/** A model id as a provider names it (`gpt-6.2-sol`, `claude-sonnet-5-5`): lowercase letters, digits, `.` and `-`, starting with a letter. */
export const WORKER_MODEL = /^[a-z][a-z0-9.-]{0,63}$/;
/** The effort settings the providers offer. */
export const WORKER_EFFORTS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;

const Id = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/);
const Ms = z.number().int().positive();

/** Status file protocol v1. Every key is named; any other key refuses the record. */
export const DelegatedWorkerRecord = z
  .strictObject({
    v: z.literal(1),
    runId: z.string().regex(/^[0-9a-f]{32}$/),
    role: z.enum(['verification', 'worker']),
    provider: z.enum(['codex', 'claude']),
    model: z.string().regex(WORKER_MODEL).optional(),
    thinking: z.enum(WORKER_EFFORTS).optional(),
    parent: z.strictObject({
      session: z
        .strictObject({ provider: z.enum(['claude', 'codex', 'antigravity']), id: Id })
        .optional(),
      paseoAgentId: Id.optional(),
    }),
    child: z.strictObject({ provider: z.enum(['codex', 'claude']), id: Id }).optional(),
    cwd: z.string().min(1).max(HOOK_CWD_MAX).refine(isHookCwd).optional(),
    state: z.enum(['starting', 'working', 'finished', 'error']),
    activity: HqActivity,
    startedAt: Ms,
    since: Ms,
    updatedAt: Ms,
  })
  // A worker's own session is one of its own provider's.
  .refine((record) => record.child === undefined || record.child.provider === record.provider);
export type DelegatedWorkerRecord = z.infer<typeof DelegatedWorkerRecord>;

/** A record HQ will show: its times are ones HQ accepts, and it is still current. */
export type DelegatedWorker = DelegatedWorkerRecord;

/**
 * Whether a record still describes a worker on the roster at `now`, given when its file was last written (`writtenAt`, the file system's
 * time on this machine): a running one written within `WORKER_STALE_MS`, a finished or failed one for `FINISHED_VISIBLE_MS` after it
 * ended (its `since`, and its last write, whichever is earlier). A record whose own times or file time are more than
 * `WORKER_FUTURE_SKEW_MS` ahead, or are not times HQ accepts (`liveTime`), is not current.
 */
export function currentWorker(
  record: DelegatedWorkerRecord,
  now: number,
  writtenAt: number,
): DelegatedWorker | null {
  const ahead = (ms: number): boolean => ms > now + WORKER_FUTURE_SKEW_MS;
  const startedAt = liveTime(record.startedAt, now);
  const since = liveTime(record.since, now);
  const updatedAt = liveTime(record.updatedAt, now);
  if (startedAt === null || since === null || updatedAt === null) return null;
  if ([startedAt, since, updatedAt, writtenAt].some(ahead)) return null;
  if (now - writtenAt >= WORKER_STALE_MS || now - updatedAt >= WORKER_STALE_MS) return null;
  if (
    (record.state === 'finished' || record.state === 'error') &&
    now - Math.min(since, writtenAt) >= FINISHED_VISIBLE_MS
  )
    return null;
  return { ...record, startedAt, since, updatedAt };
}

export interface DelegatedWorkerSource {
  /**
   * The current records. Never rejects: a folder that is missing, cannot be read or is not the owner's own, and a record that is not
   * valid, give none. Stops at the next file once `signal` aborts, with what it has read.
   */
  read(signal?: AbortSignal): Promise<DelegatedWorker[]>;
}

export interface DelegatedWorkerSourceOptions {
  /** The folder, worked out again at every read. */
  dir: () => string;
  now: () => number;
  /** The process's user id; a record owned by another user is ignored. Defaults to `process.getuid()` where there is one. */
  uid?: number | undefined;
}

export function createDelegatedWorkerSource(
  options: DelegatedWorkerSourceOptions,
): DelegatedWorkerSource {
  const uid = options.uid ?? process.getuid?.();
  return {
    async read(signal = new AbortController().signal) {
      const files = createOpenFiles();
      const workers: DelegatedWorker[] = [];
      try {
        const now = options.now();
        const dir = options.dir();
        // The folder itself must be a real folder (not a link) that only this user can change: no other user can then place, swap or
        // rename an entry between HQ's check of a file and its open.
        const folder = await lstat(dir);
        if (!folder.isDirectory() || (folder.mode & 0o022) !== 0) return [];
        if (uid !== undefined && folder.uid !== uid) return [];
        let names = 0;
        const listing = await listWithin(
          dir,
          (name) => WORKER_FILE_NAME.test(name) && (names += 1) <= WORKER_MAX_NAMES,
          signal,
          files,
          undefined,
          () => false,
        );
        if (listing.state !== 'ok' || signal.aborted) return [];
        const recent = listing.files
          .filter(
            (file) =>
              file.size > 0 &&
              file.size <= WORKER_MAX_BYTES &&
              now - file.mtimeMs < WORKER_STALE_MS &&
              file.mtimeMs <= now + WORKER_FUTURE_SKEW_MS,
          )
          .sort((a, b) => b.mtimeMs - a.mtimeMs)
          .slice(0, WORKER_MAX_FILES);
        for (const file of recent) {
          if (signal.aborted) break;
          const read = await readRecord(file, files, uid);
          if (read === null) continue;
          const shown = currentWorker(read.record, now, read.writtenAt);
          if (shown !== null) workers.push(shown);
        }
        return workers;
      } catch {
        return workers;
      } finally {
        await files.closeAll();
      }
    },
  };
}

async function readRecord(
  file: ConfinedFile,
  files: OpenFiles,
  uid: number | undefined,
): Promise<{ record: DelegatedWorkerRecord; writtenAt: number } | null> {
  let opened;
  try {
    opened = await files.open(file);
  } catch {
    return null;
  }
  try {
    const info = await opened.handle.stat();
    if (uid !== undefined && info.uid !== uid) return null;
    if (info.size <= 0 || info.size > WORKER_MAX_BYTES) return null;
    const buffer = Buffer.alloc(WORKER_MAX_BYTES + 1);
    const { bytesRead } = await opened.handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > WORKER_MAX_BYTES) return null;
    const parsed = DelegatedWorkerRecord.safeParse(
      JSON.parse(buffer.subarray(0, bytesRead).toString('utf8')),
    );
    if (!parsed.success) return null;
    const name = file.path.split(/[\\/]/).at(-1);
    return name === `${parsed.data.runId}.json`
      ? { record: parsed.data, writtenAt: Math.trunc(info.mtimeMs) }
      : null;
  } catch {
    return null;
  } finally {
    await opened.close();
  }
}
