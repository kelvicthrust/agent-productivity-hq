import type { Scope } from '../../../shared/contracts/common.ts';
import type { WorkReviewEvidence as Citation } from '../../../shared/contracts/work-review.ts';
import type { DiscoveryInput } from '../../collectors/discovery.ts';
import {
  cleanReviewText,
  readWorkReviewTranscriptBatch,
  type WorkReviewTurn,
} from '../../collectors/work-review/transcript.ts';
import type { Db } from '../../db/open.ts';
import {
  readWorkNotes,
  readWorkNoteStates,
  type CachedNote,
} from '../../db/queries/work-review.ts';
import { abortError } from '../../lib/abortable.ts';
import {
  preparedWorkNoteKey,
  type WorkReviewEvidence,
  type WorkReviewSessionDay,
} from './evidence.ts';
import {
  canSendWorkReviewText,
  MAX_WORK_REVIEW_PREPARED_BYTES,
  MAX_WORK_REVIEW_PREPARED_ITEMS,
  MAX_WORK_REVIEW_PREPARED_SESSIONS,
  type WorkReviewPreparedInput,
  type WorkReviewPreparedItem,
} from './worker.ts';

const MAX_TRANSCRIPT_FILES = 16;
const MAX_TRANSCRIPT_BYTES = 16 * 1024 * 1024;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const PREPARATION_READ_MS = 1_450;
const MAX_TITLE_BYTES = 512;
const MAX_TURN_BYTES = 384;
// The writer remaps these to variable-width opaque IDs of up to five characters.
const ID_PLACEHOLDER = { id: 'e0000', group: 'g0000' };

interface FreshDay {
  unit: WorkReviewSessionDay;
  partial: boolean;
  cacheKey: string;
  cacheable: boolean;
  cacheEmpty: boolean;
}

interface Rank {
  date: string;
  repo: string | null;
  group: string;
  kind: string;
  key: string;
  priority: number;
}

interface Candidate extends Rank {
  item: WorkReviewPreparedItem;
  citation: Citation;
  unit?: WorkReviewSessionDay;
  fresh?: FreshDay;
  duplicate: string;
  bytes: number;
}

function dateRanks(candidates: readonly Rank[]): Map<string, number> {
  const dates = [...new Set(candidates.map(({ date }) => date))].sort();
  if (dates.length <= 1) return new Map(dates.map((date) => [date, 0]));
  const order = [dates[0]!, dates.at(-1)!];
  const intervals: [number, number][] = [[0, dates.length - 1]];
  for (const [first, last] of intervals) {
    if (last - first <= 1) continue;
    const middle = Math.floor((first + last) / 2);
    order.push(dates[middle]!);
    intervals.push([first, middle], [middle, last]);
  }
  return new Map(order.map((date, index) => [date, index]));
}

/** Cover dates, repositories and categories before picking another item from the same group. */
function representative<T extends Rank>(
  candidates: T[],
  limit: number,
  fits: (candidate: T) => boolean = () => true,
  take: (candidate: T) => void = () => {},
): T[] {
  const dates = dateRanks(candidates);
  const perDate = new Map<string, number>();
  const perRepo = new Map<string | null, number>();
  const perKind = new Map<string, number>();
  const perGroup = new Map<string, number>();
  const counts = [
    (c: T) => perDate.get(c.date) ?? 0,
    (c: T) => perRepo.get(c.repo) ?? 0,
    (c: T) => perKind.get(c.kind) ?? 0,
    (c: T) => perGroup.get(c.group) ?? 0,
    (c: T) => c.priority,
    (c: T) => dates.get(c.date)!,
  ];
  function before(a: T, b: T): boolean {
    for (const score of counts) {
      const difference = score(a) - score(b);
      if (difference !== 0) return difference < 0;
    }
    return a.key < b.key;
  }
  const selected: T[] = [];
  while (selected.length < limit && candidates.length > 0) {
    let best = -1;
    for (const [index, candidate] of candidates.entries()) {
      if (fits(candidate) && (best < 0 || before(candidate, candidates[best]!))) best = index;
    }
    if (best < 0) break;
    const candidate = candidates.splice(best, 1)[0]!;
    take(candidate);
    const { date, repo, kind, group } = candidate;
    perDate.set(date, (perDate.get(date) ?? 0) + 1);
    perRepo.set(repo, (perRepo.get(repo) ?? 0) + 1);
    perKind.set(kind, (perKind.get(kind) ?? 0) + 1);
    perGroup.set(group, (perGroup.get(group) ?? 0) + 1);
    selected.push(candidate);
  }
  return selected;
}

function boundedText(text: string, limit: number): string {
  if (Buffer.byteLength(text) <= limit) return text;
  let bytes = 0;
  let length = 0;
  for (const character of text) {
    bytes += Buffer.byteLength(character);
    if (bytes > limit) break;
    length += character.length;
  }
  return text.slice(0, length).trimEnd();
}

/** Keep the request immediately before the latest result, the opening request and newer open work. */
function selectedTurns(turns: WorkReviewTurn[]): { turns: WorkReviewTurn[]; clipped: boolean } {
  const lastResult = turns.findLastIndex(({ role }) => role === 'assistant');
  const matchedRequest = turns.findLastIndex(
    ({ role }, index) => role === 'user' && index < lastResult,
  );
  const selected = new Set([
    turns.findIndex(({ role }) => role === 'user'),
    matchedRequest,
    lastResult,
    turns.findLastIndex(({ role }) => role === 'user'),
  ]);
  let clipped = false;
  const excerpts = turns.flatMap((turn, index) => {
    if (!selected.has(index)) return [];
    const text = boundedText(turn.text, MAX_TURN_BYTES);
    clipped ||= text !== turn.text;
    return [{ role: turn.role, text }];
  });
  return { turns: excerpts, clipped };
}

function dedupeText(text: string): string {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.join(' ') ?? text
  );
}

function sessionDays(count: number): string {
  return `${count} session-day${count === 1 ? '' : 's'}`;
}

function itemCandidate(
  rank: Rank,
  item: WorkReviewPreparedItem,
  citation: Citation,
  duplicate: string,
): Candidate {
  return { ...rank, item, citation, duplicate, bytes: Buffer.byteLength(JSON.stringify(item)) };
}

function validNotes(notes: CachedNote[]): CachedNote[] | null {
  if (!Array.isArray(notes) || notes.length > 6) return null;
  const cleaned: CachedNote[] = [];
  for (const note of notes) {
    if ((note?.kind !== 'progress' && note?.kind !== 'open') || typeof note.text !== 'string')
      return null;
    const text = cleanReviewText(note.text);
    if (
      text === null ||
      text.length > 220 ||
      !/^I(?: |['’])/u.test(text) ||
      !canSendWorkReviewText(text)
    )
      return null;
    cleaned.push({ kind: note.kind, text });
  }
  return cleaned;
}

function readValidNotes(db: Db, key: string, day: WorkReviewSessionDay) {
  try {
    const saved = readWorkNotes(db, key, day.fingerprint, day.sourceHash);
    if (saved) {
      const notes = validNotes(saved.notes);
      if (notes && (!saved.partial || notes.length > 0)) return { notes, partial: saved.partial };
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return null;
}

/**
 * Prepare a representative slice of the resolved local scope before the combined provider request.
 * All transcript text remains in this run and only opaque citation IDs cross the provider boundary.
 */
export async function prepareWorkReview(
  db: Db,
  scope: Scope,
  evidence: WorkReviewEvidence,
  local: DiscoveryInput | undefined,
  signal: AbortSignal,
): Promise<{
  input: WorkReviewPreparedInput;
  sources: Map<string, Citation[]>;
  fresh: Map<string, FreshDay>;
  coverage: string[];
  omitted: boolean;
  unavailable: boolean;
}> {
  if (signal.aborted) throw abortError();
  const deadline = performance.now() + PREPARATION_READ_MS;
  const input: WorkReviewPreparedInput = {
    startDate: scope.start,
    endDate: evidence.endDate,
    items: [],
  };
  const candidates: Candidate[] = [];
  const uncached: (Rank & {
    unit: WorkReviewSessionDay;
    citation: Citation;
    title: string | null;
  })[] = [];
  const missing = new Set<string>();
  const limited = new Set<string>();
  const eligibleDays = new Set<string>();
  let unattributedPrs = 0;
  const noteStates = readWorkNoteStates(
    db,
    evidence.sessionDays.flatMap(({ cacheKey }) => [preparedWorkNoteKey(cacheKey), cacheKey]),
  );
  for (const pr of evidence.prs) {
    if (!pr.mine && (!evidence.githubOwnerKnown || !pr.author)) {
      unattributedPrs += 1;
      continue;
    }
    const kind = pr.mine ? 'shipped' : 'team';
    const group = `pr:${pr.id}`;
    const title = canSendWorkReviewText(pr.title) ? pr.title : `Pull request #${pr.number}`;
    const citation: Citation = {
      kind: 'pr',
      id: pr.id,
      label: `${pr.repo}#${pr.number} · ${title}`,
      repo: pr.repo,
      date: pr.date,
    };
    candidates.push(
      itemCandidate(
        { date: pr.date, repo: pr.repo, group, kind, key: group, priority: 0 },
        {
          kind,
          date: pr.date,
          ...ID_PLACEHOLDER,
          text: boundedText(title, MAX_TITLE_BYTES),
        },
        citation,
        group,
      ),
    );
  }
  for (const unit of evidence.sessionDays) {
    if (signal.aborted) throw abortError();
    const group = `session:${unit.group}`;
    const rank = { date: unit.date, repo: unit.repo, group, key: unit.id };
    const title = unit.title && canSendWorkReviewText(unit.title) ? unit.title : null;
    const citation: Citation = {
      kind: 'session',
      id: String(unit.sessionId),
      label: title ?? `${unit.provider === 'codex' ? 'Codex' : 'Claude Code'} session`,
      date: unit.date,
      repo: unit.repo,
    };
    const preparedKey = preparedWorkNoteKey(unit.cacheKey);
    const availableKeys = [preparedKey, unit.cacheKey].filter((key) => {
      const saved = noteStates.get(key);
      return saved?.hash === unit.fingerprint && saved.sourceHash === unit.sourceHash;
    });
    availableKeys.sort(
      (a, b) => Number(noteStates.get(a)?.partial) - Number(noteStates.get(b)?.partial),
    );
    let cached = false;
    for (const key of availableKeys) {
      const saved = readValidNotes(db, key, unit);
      if (!saved) continue;
      const { notes } = saved;
      cached = true;
      if (saved.partial) missing.add(unit.id);
      if (notes.length) eligibleDays.add(unit.id);
      for (const [index, { kind, text }] of notes.entries()) {
        const candidate = itemCandidate(
          { ...rank, kind, key: `${unit.id}:${index}`, priority: 0 },
          { kind, date: unit.date, ...ID_PLACEHOLDER, text },
          { ...citation, notes: [text] },
          JSON.stringify([group, kind, dedupeText(text)]),
        );
        candidates.push({ ...candidate, unit });
      }
      break;
    }
    if (cached) continue;
    const hasFiles = local !== undefined && unit.transcript.files.some((file) => file !== null);
    if (!hasFiles) missing.add(unit.id);
    if (hasFiles || title) {
      eligibleDays.add(unit.id);
      uncached.push({
        ...rank,
        kind: unit.provider,
        priority: hasFiles ? 0 : 1,
        unit,
        citation,
        title,
      });
    }
  }

  const shortlist = representative(uncached, MAX_WORK_REVIEW_PREPARED_SESSIONS);
  const reads = local
    ? await readWorkReviewTranscriptBatch(
        shortlist.map(({ unit }) => unit),
        local,
        signal,
        {
          files: MAX_TRANSCRIPT_FILES,
          decodedBytes: MAX_TRANSCRIPT_BYTES,
          bytesPerFile: MAX_FILE_BYTES,
          deadline,
        },
      )
    : [];
  if (signal.aborted) throw abortError();
  for (const [index, candidate] of shortlist.entries()) {
    const { unit, citation } = candidate;
    const read = reads[index];
    const usableTurns = (read?.turns ?? []).filter(({ text }) => canSendWorkReviewText(text));
    const filtered = read !== undefined && usableTurns.length !== read.turns.length;
    if (!read || read.partial || filtered) missing.add(unit.id);
    if (read?.limited) limited.add(unit.id);
    const excerpts = selectedTurns(usableTurns);
    if (excerpts.clipped) limited.add(unit.id);
    const title =
      excerpts.turns.length || !candidate.title
        ? null
        : boundedText(candidate.title, MAX_TITLE_BYTES);
    if (!title && excerpts.turns.length === 0) {
      if (!read?.limited) eligibleDays.delete(unit.id);
      continue;
    }
    const partial = !read || read.partial || read.limited || excerpts.clipped || filtered;
    const firstRequest = excerpts.turns.findIndex(({ role }) => role === 'user');
    const lastResult = excerpts.turns.findLastIndex(({ role }) => role === 'assistant');
    const paired = firstRequest >= 0 && firstRequest < lastResult;
    const item: WorkReviewPreparedItem = {
      kind: 'session',
      date: unit.date,
      ...ID_PLACEHOLDER,
      title,
      turns: excerpts.turns,
    };
    const ranked = itemCandidate(
      { ...candidate, kind: 'session', priority: title ? 2 : 1 },
      item,
      citation,
      JSON.stringify([
        candidate.group,
        item.turns.map(({ role, text }) => [role, dedupeText(text)]),
        title && dedupeText(title),
      ]),
    );
    candidates.push({
      ...ranked,
      unit,
      fresh: {
        unit,
        partial,
        cacheKey: preparedWorkNoteKey(unit.cacheKey),
        // The cache key outlives the report scope, which may allow a fuller read later.
        cacheable: !read?.limited,
        cacheEmpty: paired && !partial,
      },
    });
  }

  const seen = new Set<string>();
  let bytes = Buffer.byteLength(JSON.stringify(input));
  const addedBytes = (candidate: Candidate) => candidate.bytes + (seen.size === 0 ? 0 : 1);
  const selected = representative(
    candidates,
    MAX_WORK_REVIEW_PREPARED_ITEMS,
    (candidate) =>
      !seen.has(candidate.duplicate) &&
      bytes + addedBytes(candidate) <= MAX_WORK_REVIEW_PREPARED_BYTES,
    (candidate) => {
      bytes += addedBytes(candidate);
      seen.add(candidate.duplicate);
    },
  );
  const sources = new Map<string, Citation[]>();
  const fresh = new Map<string, FreshDay>();
  const groups = new Map<string, string>();
  const usedDays = new Set<string>();
  const includedPrs = new Map(
    selected
      .filter(({ citation }) => citation.kind === 'pr')
      .map(({ citation }) => [citation.id, citation]),
  );
  const opaque = (prefix: string, index: number) =>
    `${prefix}${String(index + 1).padStart(4, '0')}`;
  const items = selected.map(({ item, group, citation, unit, fresh: day }, index) => {
    const id = opaque('e', index);
    const groupId = groups.get(group) ?? opaque('g', groups.size);
    groups.set(group, groupId);
    if (unit) usedDays.add(unit.id);
    if (day) fresh.set(id, day);
    sources.set(id, [
      citation,
      ...(unit?.linkedPrIds.flatMap((pr) => includedPrs.get(pr) ?? []) ?? []),
    ]);
    return { ...item, id, group: groupId };
  });

  const coverage = [
    ...evidence.coverage,
    `Used ${includedPrs.size} of ${evidence.prs.length} scoped merged pull requests and ${usedDays.size} of ${evidence.sessionDays.length} scoped session-days.`,
  ];
  if (unattributedPrs)
    coverage.push(
      `Author attribution was unavailable for ${unattributedPrs} merged pull request${unattributedPrs === 1 ? '' : 's'}.`,
    );
  const omittedPrs = evidence.prs.length - includedPrs.size - unattributedPrs;
  const omittedDays = eligibleDays.size - usedDays.size;
  if (omittedPrs || omittedDays)
    coverage.push(
      `Evidence limits or repeated evidence excluded ${omittedPrs} merged pull requests and ${sessionDays(omittedDays)}.`,
    );
  if (limited.size)
    coverage.push(`Transcript excerpts hit evidence limits for ${sessionDays(limited.size)}.`);
  if (missing.size)
    coverage.push(`Excerpts were missing or incomplete for ${sessionDays(missing.size)}.`);
  return {
    input: { ...input, items },
    sources,
    fresh,
    coverage,
    omitted: Boolean(omittedPrs || omittedDays || limited.size),
    unavailable: Boolean(unattributedPrs || missing.size),
  };
}
