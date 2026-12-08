import { lstat, opendir, readlink, realpath } from 'node:fs/promises';
import { dirname, join, isAbsolute, posix } from 'node:path';
import { z } from 'zod';
import { HOOK_CWD_MAX, HqActivity, isHookCwd } from '../../../shared/contracts/hq.ts';
import { liveTime } from '../../lib/liveTime.ts';
import type { DiscoveryInput } from '../discovery.ts';
import { createOpenFiles, type ConfinedFile, type OpenFiles } from './confined.ts';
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
/** At most this many current records are kept per look, the most recently written first. */
export const WORKER_MAX_FILES = 64;
/** The writer rewrites a running record at least every 30 s; one not written for this long belongs to a worker that stopped reporting. */
export const WORKER_STALE_MS = 120_000;
/**
 * How far ahead of HQ's clock a record's times or its file's modified time may be. The writer runs on this machine, so its clock is HQ's:
 * a time further ahead is a bad one, and the record is refused rather than kept on the roster longer than its window.
 */
export const WORKER_FUTURE_SKEW_MS = 5_000;
/**
 * A folder holding more entries than this, of any name, is not read at all (the writer prunes its own files, so a real folder holds a
 * handful). Entries are read a few at a time, so a larger folder is never held in memory; every entry up to it is looked at, so the
 * newest files are always among those considered.
 */
export const WORKER_MAX_ENTRIES = 1024;
/** Most symbolic links followed while resolving the folder's path. */
const MAX_LINK_HOPS = 32;
/** The words a model id may carry after its version (`-sol`, `-codex-max`, `-mini`, `-neon-high`), besides an 8-digit date. */
export const WORKER_MODEL_QUALIFIERS = [
  'sol',
  'astra',
  'codex',
  'max',
  'mini',
  'nano',
  'pro',
  'flash',
  'lite',
  'neon',
  'preview',
  'latest',
  'low',
  'medium',
  'high',
  'xhigh',
] as const;
/**
 * A model id of a family HQ knows, with a version of one or two numbers of one or two digits and at most two qualifiers from
 * `WORKER_MODEL_QUALIFIERS` or an 8-digit date: `gpt-6.2-sol`,
 * `gpt-5.1-codex-max`, `o4-mini`, `claude-sonnet-5-5`, `claude-opus-4-1-20250805`, `gemini-4-neon-high`. Any other text refuses the record.
 */
export const WORKER_MODEL = new RegExp(
  `^(?:gpt-\\d{1,2}(?:\\.\\d{1,2})?|o\\d{1,2}|claude-(?:opus|sonnet|haiku|fable)-\\d{1,2}(?:[.-]\\d{1,2})?|gemini-\\d{1,2}(?:\\.\\d{1,2})?)(?:-(?:${WORKER_MODEL_QUALIFIERS.join('|')}|\\d{8})){0,2}$`,
);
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

/** A record HQ will show: its times are ones HQ accepts, it is still current, and `writtenAt` is its file's modified time. */
export type DelegatedWorker = DelegatedWorkerRecord & { writtenAt: number };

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
  return { ...record, startedAt, since, updatedAt, writtenAt };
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
        // The folder, resolved by HQ itself so that every folder the path passes through is checked (Node has no `openat`, so later opens
        // are by path): only the owner can then change any of them between HQ's check of a file and its open.
        const root = await ownedFolder(options.dir(), uid);
        if (root === null || signal.aborted) return [];
        // The folder that was checked, by identity: if a different folder is at its path by the end of the read, nothing read is kept.
        const checked = await lstat(root);
        const same = async (): Promise<boolean> => {
          const now = await lstat(root).catch(() => null);
          return now !== null && now.dev === checked.dev && now.ino === checked.ino;
        };
        const candidates: ConfinedFile[] = [];
        let entries = 0;
        const folder = await opendir(root, { bufferSize: 32 });
        try {
          for (let entry = await folder.read(); entry !== null; entry = await folder.read()) {
            if (signal.aborted || (entries += 1) > WORKER_MAX_ENTRIES) return [];
            if (!entry.isFile() || !WORKER_FILE_NAME.test(entry.name)) continue;
            const path = join(root, entry.name);
            const info = await lstat(path).catch(() => null);
            if (info === null || !info.isFile() || (uid !== undefined && info.uid !== uid))
              continue;
            if (info.size <= 0 || info.size > WORKER_MAX_BYTES) continue;
            // Full precision: two writes within the same millisecond keep their order.
            if (now - info.mtimeMs >= WORKER_STALE_MS || info.mtimeMs > now + WORKER_FUTURE_SKEW_MS)
              continue;
            candidates.push({
              path,
              size: info.size,
              mtimeMs: info.mtimeMs,
              guard: { root, realRoot: root, dev: info.dev, ino: info.ino },
            });
          }
        } finally {
          await folder.close().catch(() => undefined);
        }
        candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
        // Records are checked before they count towards the limit, so newer files that are not valid records cannot hide a worker.
        for (const file of candidates) {
          if (signal.aborted || workers.length >= WORKER_MAX_FILES) break;
          const read = await readRecord(file, files, uid);
          if (read === null) continue;
          const shown = currentWorker(read.record, now, read.writtenAt);
          if (shown !== null) workers.push(shown);
        }
        return (await same()) ? workers : [];
      } catch {
        return [];
      } finally {
        await files.closeAll();
      }
    },
  };
}

/** Whether a folder above the workers' folder is one no other user can change: owned by `uid` or root, and closed or root's sticky. */
function closedAbove(info: { uid: number; mode: number }, uid: number | undefined): boolean {
  const owner = uid === undefined || info.uid === uid || info.uid === 0;
  const closed = (info.mode & 0o022) === 0 || ((info.mode & 0o1000) !== 0 && info.uid === 0);
  return owner && closed;
}

/**
 * The workers' folder's real path, or null when it is not one HQ reads. HQ resolves the path itself, one component at a time, following
 * at most `MAX_LINK_HOPS` links and treating `..` physically, and checks every folder it passes through (the folders that hold a link
 * included): each must be owned by
 * `uid` or root and not writable by the group or others, unless it is root's and sticky (such as `/tmp`). The folder itself may not be
 * a link as configured (`link`, `link/` and `link/.` alike), and must be a real folder owned by `uid` that the group and others cannot
 * change. macOS and Linux only. Never throws.
 */
export async function ownedFolder(dir: string, uid: number | undefined): Promise<string | null> {
  if (process.platform === 'win32' || !isAbsolute(dir)) return null;
  try {
    // The path as written, resolved physically as the file system does (a `..` after a link goes up from where the link led), never by
    // text. The last named component is the folder as configured: it may not be a link.
    const parts = dir.split('/').filter((part) => part !== '' && part !== '.');
    const lastNamed = parts.at(-1) === '..' ? -1 : parts.length - 1;
    let pending = parts.map((name, index) => ({ name, configured: index === lastNamed }));
    let at = '/';
    if (!closedAbove(await lstat(at), uid)) return null;
    for (let hops = 0; pending.length > 0;) {
      const [part, ...rest] = pending;
      pending = rest;
      if (part === undefined || part.name === '.') continue;
      if (part.name === '..') {
        at = dirname(at);
        continue;
      }
      const next = posix.join(at, part.name);
      const info = await lstat(next);
      if (info.isSymbolicLink()) {
        // A link another user owns is never followed (as Linux's protected_symlinks), whatever folder it sits in.
        if (uid !== undefined && info.uid !== uid && info.uid !== 0) return null;
        if (part.configured || (hops += 1) > MAX_LINK_HOPS) return null;
        const target = await readlink(next);
        if (isAbsolute(target)) at = '/';
        pending = [
          ...target
            .split('/')
            .filter((name) => name !== '')
            .map((name) => ({ name, configured: false })),
          ...pending,
        ];
        continue;
      }
      if (!info.isDirectory() || !closedAbove(info, uid)) return null;
      at = next;
    }
    // Whatever the path ended with (a `..` included), the folder it names is checked as the folder.
    const folder = await lstat(at);
    if (at === '/' || !folder.isDirectory() || (folder.mode & 0o022) !== 0) return null;
    if (uid !== undefined && folder.uid !== uid) return null;
    // The file system's own spelling (a case-insensitive volume accepts another case), so the guard's later checks compare like with like.
    const real = await realpath(at);
    const same = await lstat(real);
    return same.dev === folder.dev && same.ino === folder.ino ? real : null;
  } catch {
    return null;
  }
}

/** One record file, opened through the listing's guard: null unless it is a regular file of at most 8 KiB owned by `uid` holding one valid record named by its run id. */
export async function readRecord(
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
      ? { record: parsed.data, writtenAt: info.mtimeMs }
      : null;
  } catch {
    return null;
  } finally {
    await opened.close();
  }
}
