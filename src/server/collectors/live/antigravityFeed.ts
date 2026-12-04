import { dirname, join } from 'node:path';
import { normalizeAntigravityConversationId } from '../../../shared/domain/antigravity-session.ts';
import { abortError } from '../../lib/abortable.ts';
import { liveTime } from '../../lib/liveTime.ts';
import type { Logger } from '../../lib/logger.ts';
import type { Sleep } from '../../lib/sleep.ts';
import { LineReader, parseJsonLine } from '../ingest/index.ts';
import { createAntigravityProjector, senderParentHint } from './antigravityActivity.ts';
import { statWithin, streamOf, type Guard, type OpenFiles } from './confined.ts';
import {
  createTranscriptFeed,
  type ParentLookupContext,
  type Tracker,
  type TranscriptFeed,
  type TranscriptParent,
} from './feed.ts';
import { LIVE_MAX_LINE_BYTES } from './heuristics.ts';
import { createSessionMachine } from './machine.ts';
import type { RecentFile } from './recent.ts';

// The Antigravity CLI transcript feed: `<home>/.gemini/antigravity-cli/brain/<uuid>/.system_generated/logs/transcript.jsonl`.
// Reads open transcripts passively in memory through `confined.ts` (no symlinks below the root, never starts `agy` or writes under
// `~/.gemini`). Native parentage comes exclusively from a parent conversation's completed `invoke_subagent` result naming the
// child's `conversationId`, reusing the positional claim rule of `collectors/antigravity/transcript.ts`.

export interface AntigravityFeedOptions {
  /** Home folders whose `.gemini/antigravity-cli/brain` root is checked. Asked at every full listing. */
  homes: () => readonly string[];
  now: () => number;
  logger: Logger;
  sleep?: Sleep;
  pollMs?: number;
}

/** Upper bound on a one-time claim scan of a transcript file (matches `collectors/antigravity/transcript.ts`). */
const MAX_CLAIM_SCAN_BYTES = 32 * 1024 * 1024;
/** Cap on child IDs retained per parent conversation in memory. */
const MAX_CLAIMED_CHILDREN = 64;

/** The conversation UUID when `rel` is `<uuid>/.system_generated/logs/transcript.jsonl`, else null. */
export function antigravitySessionIdFromRel(rel: string): string | null {
  const parts = rel.split('/');
  if (
    parts.length !== 4 ||
    parts[1] !== '.system_generated' ||
    parts[2] !== 'logs' ||
    parts[3] !== 'transcript.jsonl'
  ) {
    return null;
  }
  const id = parts[0]!;
  return normalizeAntigravityConversationId(id) === id ? id : null;
}

/** Only descend into `<uuid>/.system_generated/logs` so full listings never walk `scratch/` or artifacts. */
function descendAntigravityDir(relDir: string): boolean {
  const parts = relDir.split('/');
  if (parts.length === 1) return normalizeAntigravityConversationId(parts[0]!) === parts[0];
  if (parts.length === 2) {
    return (
      normalizeAntigravityConversationId(parts[0]!) === parts[0] && parts[1] === '.system_generated'
    );
  }
  if (parts.length === 3) {
    return (
      normalizeAntigravityConversationId(parts[0]!) === parts[0] &&
      parts[1] === '.system_generated' &&
      parts[2] === 'logs'
    );
  }
  return false;
}

interface TranscriptScan {
  startedAt: number | null;
  lastActivityAt: number | null;
  hintParentId: string | null;
  firstLineComplete: boolean;
  claims: string[];
}

interface FirstLineHint {
  hintParentId: string | null;
  complete: boolean;
}

/**
 * Reads physical line 0 from byte 0 (up to `LIVE_MAX_LINE_BYTES`). An empty line 0 (`\n...`) is complete with no hint
 * and never falls through to line 1. A non-empty file with no newline yet stays incomplete until valid JSON or a newline arrives.
 */
async function readPhysicalFirstLineHint(
  handle: {
    read(
      buffer: Buffer,
      offset: number,
      length: number,
      position: number,
    ): Promise<{ bytesRead: number }>;
  },
  size: number,
  sessionId: string,
  signal: AbortSignal,
): Promise<FirstLineHint> {
  if (size <= 0) return { hintParentId: null, complete: false };
  const limit = Math.min(size, LIVE_MAX_LINE_BYTES);
  const chunks: Buffer[] = [];
  let total = 0;
  let sawNewline = false;
  while (total < limit) {
    if (signal.aborted) throw abortError();
    const want = Math.min(64 * 1024, limit - total);
    const chunk = Buffer.allocUnsafe(want);
    const { bytesRead } = await handle.read(chunk, 0, want, total);
    if (bytesRead === 0) break;
    const slice = chunk.subarray(0, bytesRead);
    const newline = slice.indexOf(0x0a);
    if (newline !== -1) {
      chunks.push(slice.subarray(0, newline));
      sawNewline = true;
      break;
    }
    chunks.push(slice);
    total += bytesRead;
  }
  if (!sawNewline && total >= LIVE_MAX_LINE_BYTES) {
    return { hintParentId: null, complete: true };
  }
  const text = Buffer.concat(chunks).toString('utf8').replace(/\r$/, '');
  if (sawNewline && text.length === 0) {
    return { hintParentId: null, complete: true };
  }
  const parsed = parseJsonLine(text);
  if (parsed === null) {
    return { hintParentId: null, complete: sawNewline };
  }
  const hint = senderParentHint(parsed);
  return {
    hintParentId: hint !== null && hint !== sessionId ? hint : null,
    complete: true,
  };
}

/**
 * Stream-scans a transcript file through a confined handle to collect its start time, latest conversation time,
 * physical line-0 `sender=<uuid>` lookup hint (untrusted), and verified `invoke_subagent` child claims. Holds no line text.
 */
async function scanTranscriptFile(
  file: { path: string; size: number; guard?: Guard | undefined },
  sessionId: string,
  now: number,
  signal: AbortSignal,
  files: OpenFiles,
): Promise<TranscriptScan> {
  const empty: TranscriptScan = {
    startedAt: null,
    lastActivityAt: null,
    hintParentId: null,
    firstLineComplete: false,
    claims: [],
  };
  if (file.size <= 0) return empty;
  const end = Math.min(file.size, MAX_CLAIM_SCAN_BYTES) - 1;
  const opened = await files.open(file);
  try {
    const firstLine = await readPhysicalFirstLineHint(opened.handle, file.size, sessionId, signal);
    const { stream, release } = streamOf(
      opened.handle,
      { start: 0, end, highWaterMark: 64 * 1024 },
      signal,
    );
    const reader = new LineReader(stream, { maxLineBytes: LIVE_MAX_LINE_BYTES });
    const projector = createAntigravityProjector();
    const claims = new Set<string>();
    let startedAt: number | null = null;
    let lastActivityAt: number | null = null;
    let overlong = 0;
    try {
      for await (const text of reader.lines()) {
        if (signal.aborted) throw abortError();
        if (overlong < reader.overlong) {
          overlong = reader.overlong;
          projector.resetCalls();
        }
        const parsed = parseJsonLine(text);
        const projected = projector.project(parsed);
        if (projected === null) continue;
        const at = liveTime(projected.at, now);
        if (startedAt === null && at !== null) startedAt = at;
        if (at !== null && projected.events.length > 0) {
          lastActivityAt = lastActivityAt === null ? at : Math.max(lastActivityAt, at);
        }
        if (
          projected.claimedChildId !== null &&
          projected.claimedChildId !== sessionId &&
          claims.size < MAX_CLAIMED_CHILDREN
        ) {
          claims.add(projected.claimedChildId);
        }
      }
    } finally {
      release();
      stream.destroy();
    }
    return {
      startedAt,
      lastActivityAt,
      hintParentId: firstLine.hintParentId,
      firstLineComplete: firstLine.complete,
      claims: [...claims],
    };
  } finally {
    await opened.close();
  }
}

function createAntigravityTracker(
  sessionId: string,
  initial: TranscriptScan,
  now: () => number,
): Tracker {
  const machine = createSessionMachine();
  const projector = createAntigravityProjector();
  const claimed = new Set<string>(initial.claims);
  let startedAt = initial.startedAt;
  let lastConversationAt = initial.lastActivityAt;
  let hintParentId = initial.hintParentId;
  let firstLineComplete = initial.firstLineComplete;
  let needsClaimRescan = false;

  return {
    sessionId,
    line(text, observedAt) {
      const projected = projector.project(parseJsonLine(text));
      if (projected === null) return;
      if (
        projected.claimedChildId !== null &&
        projected.claimedChildId !== sessionId &&
        claimed.size < MAX_CLAIMED_CHILDREN
      ) {
        claimed.add(projected.claimedChildId);
      }
      const at = liveTime(projected.at, observedAt);
      if (startedAt === null && at !== null) startedAt = at;
      if (at === null && projected.events.length === 0) return;
      const effectiveAt = at ?? observedAt;
      if (projected.events.length > 0) {
        lastConversationAt =
          lastConversationAt === null ? effectiveAt : Math.max(lastConversationAt, effectiveAt);
      }
      machine.apply(projected.events, effectiveAt);
    },
    overlong(observedAt) {
      projector.resetCalls();
      machine.overlong(observedAt);
    },
    skipped(observedAt) {
      needsClaimRescan = true;
      projector.resetCalls();
      machine.overlong(observedAt);
    },
    async refreshMetadata(file, signal, files) {
      if (!file || !signal || !files) return;
      if (needsClaimRescan) {
        needsClaimRescan = false;
        const scan = await scanTranscriptFile(file, sessionId, now(), signal, files);
        if (signal.aborted) return;
        for (const childId of scan.claims) {
          if (childId !== sessionId && claimed.size < MAX_CLAIMED_CHILDREN) claimed.add(childId);
        }
        if (startedAt === null && scan.startedAt !== null) startedAt = scan.startedAt;
        if (scan.lastActivityAt !== null) {
          lastConversationAt =
            lastConversationAt === null
              ? scan.lastActivityAt
              : Math.max(lastConversationAt, scan.lastActivityAt);
        }
        if (!firstLineComplete && scan.firstLineComplete) {
          firstLineComplete = true;
          hintParentId = scan.hintParentId;
        }
        return;
      }
      if (!firstLineComplete && file.size > 0) {
        const opened = await files.open(file);
        try {
          const firstLine = await readPhysicalFirstLineHint(
            opened.handle,
            file.size,
            sessionId,
            signal,
          );
          if (!signal.aborted && firstLine.complete) {
            firstLineComplete = true;
            hintParentId = firstLine.hintParentId;
          }
        } finally {
          await opened.close();
        }
      }
    },
    claimedChildren: () => [...claimed],
    hintParentId: () => hintParentId,
    lastActivityAt: () => lastConversationAt,
    agent(atNow) {
      const seen = machine.evaluate(atNow);
      if (seen === null) return null;
      return {
        provider: 'antigravity',
        sessionId,
        parentSessionId: null,
        cwd: null,
        startedAt: liveTime(startedAt, atNow),
        ...seen,
      };
    },
  };
}

/**
 * The folders where a new Antigravity transcript would appear between full listings: each followed transcript's
 * own folder, plus `<root>/<claimed-child-uuid>/.system_generated/logs` for every child a live parent just claimed.
 */
function hotDirs(
  followed: readonly RecentFile[],
  _now: number,
  roots: readonly string[],
  claimed?: ReadonlySet<string>,
): string[] {
  const dirs = followed.map((file) => dirname(file.path));
  if (claimed && claimed.size > 0) {
    let added = 0;
    for (const childId of claimed) {
      if (++added > MAX_CLAIMED_CHILDREN) break;
      for (const root of roots) {
        dirs.push(join(root, childId, '.system_generated', 'logs'));
      }
    }
  }
  return dirs;
}

type ParentFile = NonNullable<Awaited<ReturnType<typeof statWithin>>>;

function createAntigravityParentLookup() {
  type CachedParent = { file: ParentFile; parent: TranscriptParent | null };
  let cache = new Map<string, CachedParent>();
  let knownParentByChild = new Map<string, string>();

  return async (
    _children: readonly RecentFile[],
    now: number,
    signal: AbortSignal,
    files: OpenFiles,
    checkDeadline: () => void,
    context?: ParentLookupContext,
  ): Promise<TranscriptParent[]> => {
    const followed = context?.followed ?? [];
    if (followed.length === 0) {
      knownParentByChild = new Map();
      cache = new Map();
      return [];
    }

    const liveActiveIds = new Set<string>();
    const liveActiveClaimed = new Set<string>();
    const inactiveFollowedByChild = new Map<string, (typeof followed)[number]>();
    const nextKnown = new Map<string, string>();
    for (const entry of followed) {
      if (entry.active) liveActiveIds.add(entry.sessionId);
      for (const childId of entry.claimedChildren) {
        if (childId !== entry.sessionId) {
          if (entry.active) liveActiveClaimed.add(childId);
          else if (!inactiveFollowedByChild.has(childId)) {
            inactiveFollowedByChild.set(childId, entry);
          }
          nextKnown.set(childId, entry.sessionId);
        }
      }
    }
    // Retain previously observed child -> parent associations only for children still followed.
    for (const entry of followed) {
      if (!nextKnown.has(entry.sessionId)) {
        const previous = knownParentByChild.get(entry.sessionId);
        if (previous !== undefined) nextKnown.set(entry.sessionId, previous);
      }
    }
    knownParentByChild = nextKnown;

    const parents: TranscriptParent[] = [];
    const emittedParentIds = new Set<string>();
    const candidates = new Map<
      string,
      { scope: RecentFile['guard']; sessionId: string; wantedChildren: Set<string> }
    >();
    for (const entry of followed) {
      if (!entry.active || liveActiveClaimed.has(entry.sessionId)) continue;
      const inactiveParent = inactiveFollowedByChild.get(entry.sessionId);
      if (inactiveParent !== undefined) {
        if (
          inactiveParent.lastActivityAt !== null &&
          !emittedParentIds.has(inactiveParent.sessionId)
        ) {
          emittedParentIds.add(inactiveParent.sessionId);
          parents.push({
            sessionId: inactiveParent.sessionId,
            cwd: null,
            lastActivityAt: inactiveParent.lastActivityAt,
            claims: [...inactiveParent.claimedChildren],
          });
        }
        continue;
      }
      const parentId = knownParentByChild.get(entry.sessionId) ?? entry.hintParentId;
      if (parentId === null || parentId === entry.sessionId || liveActiveIds.has(parentId)) {
        continue;
      }
      const path = join(entry.file.root, parentId, '.system_generated', 'logs', 'transcript.jsonl');
      const existing = candidates.get(path);
      if (existing) existing.wantedChildren.add(entry.sessionId);
      else {
        candidates.set(path, {
          scope: entry.file.guard,
          sessionId: parentId,
          wantedChildren: new Set([entry.sessionId]),
        });
      }
    }

    const nextCache = new Map<string, CachedParent>();
    for (const [path, { scope, sessionId, wantedChildren }] of candidates) {
      if (signal.aborted) return [];
      try {
        const file = await statWithin(scope, path);
        if (signal.aborted) return [];
        checkDeadline();
        if (file === null) continue;
        const held = cache.get(path);
        const unchanged =
          held !== undefined &&
          held.file.guard.realRoot === file.guard.realRoot &&
          held.file.guard.dev === file.guard.dev &&
          held.file.guard.ino === file.guard.ino &&
          held.file.size === file.size &&
          held.file.mtimeMs === file.mtimeMs;
        let parent: TranscriptParent | null;
        if (unchanged) {
          parent = held.parent;
        } else {
          const scan = await scanTranscriptFile(
            { path, size: file.size, guard: file.guard },
            sessionId,
            now,
            signal,
            files,
          );
          parent =
            scan.lastActivityAt !== null && scan.claims.length > 0
              ? {
                  sessionId,
                  cwd: null,
                  lastActivityAt: scan.lastActivityAt,
                  claims: scan.claims,
                }
              : null;
        }
        nextCache.set(path, { file, parent });
        if (parent !== null && parent.claims?.some((childId) => wantedChildren.has(childId))) {
          parents.push(parent);
        }
      } catch {
        // Parent may disappear or be refused between stat and read. The child remains valid.
      } finally {
        checkDeadline();
      }
    }
    if (signal.aborted) return [];
    cache = nextCache;
    return parents;
  };
}

export function createAntigravityFeed(options: AntigravityFeedOptions): TranscriptFeed {
  return createTranscriptFeed({
    now: options.now,
    logger: options.logger,
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(options.pollMs === undefined ? {} : { pollMs: options.pollMs }),
    source: {
      provider: 'antigravity',
      roots: () =>
        [...new Set(options.homes())].map((home) =>
          join(home, '.gemini', 'antigravity-cli', 'brain'),
        ),
      accept: (rel) => antigravitySessionIdFromRel(rel) !== null,
      descend: descendAntigravityDir,
      hotDirs,
      parentLookup: createAntigravityParentLookup,
      async start(file, signal, files) {
        const sessionId = antigravitySessionIdFromRel(file.rel);
        if (sessionId === null) return null;
        const initial = await scanTranscriptFile(file, sessionId, options.now(), signal, files);
        return createAntigravityTracker(sessionId, initial, options.now);
      },
    },
  });
}
