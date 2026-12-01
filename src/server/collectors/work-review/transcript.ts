import { createHash } from 'node:crypto';
import { realpath, type FileHandle } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { createZstdDecompress } from 'node:zlib';
import type { Provider } from '../../../shared/contracts/common.ts';
import { abortError } from '../../lib/abortable.ts';
import { redactString, REDACTED } from '../../lib/logger.ts';
import { classifyTranscript, type Transcript } from '../claude/files.ts';
import { claudeConfigDirs, codexHomes, type DiscoveryInput } from '../discovery.ts';
import {
  HEAD_BYTES,
  LineReader,
  asRecord,
  parseJsonLine,
  parseTimestamp,
} from '../ingest/index.ts';
import { openWithin, statWithin } from '../live/confined.ts';

export interface ReviewTranscriptFile {
  path: string;
  /** Physical file size and fingerprint recorded in the last import. */
  size: number;
  head: string;
  /** End of the last imported line. A compressed rollout's offset is in decoded bytes. */
  offset: number;
  partial: boolean;
}

export interface ReviewTranscript {
  provider: Provider;
  providerSessionId: string;
  fromMs: number;
  toMs: number;
  files: (ReviewTranscriptFile | null)[];
}

export interface WorkReviewTurn {
  role: 'user' | 'assistant';
  text: string;
}

const MAX_FILES = 4;
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_LINE_BYTES = 128 * 1024;
const MAX_TURNS_PER_ROLE = 4;
const PROVIDER_CONTEXT =
  /<(?:environment_context|user_instructions|developer_instructions|system_instructions|project_instructions|agents_md|system-reminder|local-command-(?:stdout|stderr|caveat)|command-(?:name|message|args)|subagent_notification|user_action|turn_aborted)\b|(?:^|\n)\s*#\s+AGENTS\.md instructions for\b|\[Request interrupted by user/i;
const PRIVATE_KEY = /-----BEGIN [^-\n]*PRIVATE KEY-----/i;
const CREDENTIAL_MATERIAL =
  /\b[A-Z0-9_-]*(?:API[-_]?KEY|PASSWORD|PASSWD|TOKEN|SECRET|AUTHORIZATION|COOKIE|CREDENTIAL)[A-Z0-9_-]*["'\x60*]*\s*[:=]\s*\S|\b(?:BASIC|BEARER)\s+[A-Za-z0-9._~+/=-]{6,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\b(?:sk_(?:live|test)_|xox[baprs]-)[A-Za-z0-9-]{8,}|\b[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s/@]+@/i;

/** Project or command context is ineligible. Redact recognizable credentials before bounding the remaining text. */
export function cleanReviewText(value: unknown): string | null {
  if (typeof value !== 'string' || PROVIDER_CONTEXT.test(value) || PRIVATE_KEY.test(value))
    return null;
  const text = value
    .replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)/g, ' ')
    .split(/\r?\n/)
    .filter((line) => !CREDENTIAL_MATERIAL.test(line))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text === '' || CREDENTIAL_MATERIAL.test(text)) return null;
  const safe = redactString(text);
  return safe === REDACTED ? null : safe;
}

interface SourceLocation {
  root: string;
  claude: Transcript | null;
  compressed: boolean;
}

function sourceLocation(
  unit: ReviewTranscript,
  path: string,
  roots: readonly string[],
): SourceLocation | null {
  for (const root of roots) {
    const rel = relative(root, path);
    if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) continue;
    if (unit.provider === 'claude') {
      const claude = classifyTranscript(rel.split(sep).join('/'));
      if (claude?.sessionId === unit.providerSessionId) return { root, claude, compressed: false };
    } else if (/\.jsonl(?:\.zst)?$/.test(rel)) {
      return { root, claude: null, compressed: rel.endsWith('.zst') };
    }
  }
  return null;
}

function textParts(content: unknown, type: string): string | null {
  if (!Array.isArray(content)) return null;
  const parts: string[] = [];
  for (const raw of content) {
    const block = asRecord(raw);
    if (block?.['type'] === 'tool_result') return null;
    if (block?.['type'] === type && typeof block['text'] === 'string') parts.push(block['text']);
  }
  return parts.join('\n');
}

function claudeTurn(line: Record<string, unknown>, file: Transcript): WorkReviewTurn | null {
  const role = line['type'];
  if (role !== 'user' && role !== 'assistant') return null;
  if (
    line['isMeta'] === true ||
    line['isCompactSummary'] === true ||
    line['isVisibleInTranscriptOnly'] === true ||
    line['isApiErrorMessage'] === true ||
    line['interruptedMessageId'] !== undefined
  )
    return null;
  if (file.kind === 'main') {
    // Resumed transcripts may contain copied turns whose sessionId still names a different source.
    if (
      line['sessionId'] !== file.sessionId ||
      line['isSidechain'] === true ||
      line['agentId'] != null
    )
      return null;
  } else {
    const agent = file.sessionId.slice(file.parentId.length + 1);
    if (
      line['sessionId'] !== file.parentId ||
      line['isSidechain'] !== true ||
      (line['agentId'] != null && `agent-${String(line['agentId'])}` !== agent)
    )
      return null;
  }
  const message = asRecord(line['message']);
  if (message?.['role'] !== role) return null;
  const content = message['content'];
  const text = cleanReviewText(
    typeof content === 'string' && role === 'user' ? content : textParts(content, 'text'),
  );
  return text === null ? null : { role, text };
}

function codexTurn(
  line: Record<string, unknown>,
  payload: Record<string, unknown> | null,
): WorkReviewTurn | null {
  if (line['type'] !== 'response_item' || payload?.['type'] !== 'message') return null;
  const role = payload['role'];
  if (role !== 'user' && role !== 'assistant') return null;
  const phase = payload['phase'];
  if (role === 'assistant' && phase != null && phase !== 'final_answer') return null;
  const text = cleanReviewText(
    textParts(payload['content'], role === 'user' ? 'input_text' : 'output_text'),
  );
  return text === null ? null : { role, text };
}

async function importedFile(handle: FileHandle, file: ReviewTranscriptFile): Promise<boolean> {
  const info = await handle.stat();
  if (info.nlink !== 1 || info.size < file.size || file.size <= 0 || file.offset <= 0) return false;
  const head = Buffer.alloc(Math.min(HEAD_BYTES, file.size));
  const { bytesRead } = await handle.read(head, 0, head.length, 0);
  return bytesRead === head.length && createHash('sha256').update(head).digest('hex') === file.head;
}

/** Stream only a confined file through its verified handle and stop at the imported prefix or the read limit. */
async function* reviewChunks(
  handle: FileHandle,
  file: ReviewTranscriptFile,
  compressed: boolean,
  signal: AbortSignal,
  limit: number,
  countBytes: (bytes: number) => void,
): AsyncGenerator<Uint8Array> {
  const stored = compressed ? file.size : Math.min(file.size, file.offset);
  const source = handle.createReadStream({
    autoClose: false,
    highWaterMark: 64 * 1024,
    end: Math.min(stored, MAX_BYTES) - 1,
    signal,
  });
  const decode = compressed ? createZstdDecompress() : null;
  if (decode) {
    source.on('error', (error) => decode.destroy(error));
    source.pipe(decode);
  }
  let remaining = limit;
  try {
    for await (const chunk of decode ?? source) {
      if (signal.aborted) throw abortError();
      const buffer = (chunk as Buffer).subarray(0, remaining);
      remaining -= buffer.length;
      countBytes(buffer.length);
      yield buffer;
      if (remaining <= 0) return;
    }
  } finally {
    source.destroy();
    decode?.destroy();
  }
}

interface TimedTurn extends WorkReviewTurn {
  at: number;
}

/** Keep the opening and recent turns for each role. Deduplicate repeated messages within the bounded selection. */
function keepTurn(turns: TimedTurn[], turn: TimedTurn): void {
  if (turns.some((prior) => prior.role === turn.role && prior.text === turn.text)) return;
  turns.push(turn);
  const role = turns.filter((prior) => prior.role === turn.role);
  if (role.length <= MAX_TURNS_PER_ROLE) return;
  const middle = role.sort((a, b) => a.at - b.at)[MAX_TURNS_PER_ROLE / 2]!;
  turns.splice(turns.indexOf(middle), 1);
}

interface FileReview {
  turns: TimedTurn[];
  partial: boolean;
  limited: boolean;
}

const UNAVAILABLE: FileReview = { turns: [], partial: true, limited: false };
const LIMITED: FileReview = { turns: [], partial: false, limited: true };

interface TranscriptReadBudget {
  files: number;
  decodedBytes: number;
  bytesPerFile: number;
  deadline: number;
}

async function readFileTurns(
  units: readonly ReviewTranscript[],
  file: ReviewTranscriptFile,
  roots: readonly string[],
  signal: AbortSignal,
  budget?: TranscriptReadBudget,
): Promise<FileReview[]> {
  const unit = units[0]!;
  const location = sourceLocation(unit, file.path, roots);
  const unavailable = () => units.map(() => UNAVAILABLE);
  if (!location) return unavailable();
  const limited = () => units.map(() => LIMITED);
  if (
    budget &&
    (budget.files <= 0 || budget.decodedBytes <= 0 || performance.now() >= budget.deadline)
  )
    return limited();
  if (budget) budget.files--;
  const maxBytes = Math.min(
    file.offset,
    MAX_BYTES,
    budget?.decodedBytes ?? MAX_BYTES,
    budget?.bytesPerFile ?? MAX_BYTES,
  );
  const expired = () => budget !== undefined && performance.now() >= budget.deadline;
  let readSignal = signal;
  if (budget) {
    readSignal = AbortSignal.any([
      signal,
      AbortSignal.timeout(Math.max(0, Math.ceil(budget.deadline - performance.now()))),
    ]);
  }
  try {
    const guard = await statWithin(
      { root: location.root, realRoot: await realpath(location.root) },
      file.path,
    );
    if (guard === null) return unavailable();
    if (signal.aborted) throw abortError();
    if (expired()) return limited();
    const handle = await openWithin({ path: file.path, guard: guard.guard });
    try {
      if (expired()) return limited();
      if (!(await importedFile(handle, file))) return unavailable();
      if (expired()) return limited();
      const chunks = reviewChunks(
        handle,
        file,
        location.compressed,
        readSignal,
        maxBytes,
        (bytes) => {
          if (budget) budget.decodedBytes -= bytes;
        },
      );
      const reader = new LineReader(chunks, {
        maxLineBytes: MAX_LINE_BYTES,
      });
      const turns: TimedTurn[][] = units.map(() => []);
      let identified = location.claude !== null;
      let partial = file.partial;
      try {
        for await (const raw of reader.lines()) {
          if (signal.aborted) throw abortError();
          if (expired()) break;
          const line = parseJsonLine(raw);
          if (!line) {
            partial = true;
            continue;
          }
          const payload = asRecord(line['payload']);
          // The importer pins ownership from the first metadata record. A fork can replay
          // an ancestor's metadata later in the file. Each report-day keeps its own bounds.
          if (!identified && line['type'] === 'session_meta') {
            if (payload?.['id'] !== unit.providerSessionId) return unavailable();
            identified = true;
          }
          if (!identified) continue;
          const at = parseTimestamp(line['timestamp']);
          if (at === null) continue;
          const indexes = units.flatMap(({ fromMs, toMs }, index) =>
            at >= fromMs && at < toMs ? [index] : [],
          );
          if (!indexes.length) continue;
          const turn = location.claude
            ? claudeTurn(line, location.claude)
            : codexTurn(line, payload);
          if (turn) for (const index of indexes) keepTurn(turns[index]!, { ...turn, at });
        }
      } catch (error) {
        if (signal.aborted || !readSignal.aborted) throw error;
      }
      const hitBudget =
        budget !== undefined &&
        (maxBytes < Math.min(file.offset, MAX_BYTES) ||
          readSignal.aborted ||
          (expired() && reader.endOffset < file.offset));
      if (!identified) return hitBudget ? limited() : unavailable();
      partial ||=
        reader.overlong > 0 ||
        (!hitBudget && reader.endOffset < file.offset) ||
        (location.compressed && file.size > MAX_BYTES);
      return turns.map((items) => ({ turns: items, partial, limited: hitBudget }));
    } finally {
      await handle.close();
    }
  } catch {
    if (signal.aborted) throw abortError();
    return unavailable();
  }
}

function allowedRoots(provider: Provider, discovery: DiscoveryInput): string[] {
  const roots =
    provider === 'codex'
      ? codexHomes(discovery).flatMap((home) => [
          join(home, 'sessions'),
          join(home, 'archived_sessions'),
        ])
      : claudeConfigDirs(discovery).map((dir) => join(dir, 'projects'));
  return roots.map((root) => resolve(root));
}

export interface WorkReviewTranscriptResult {
  turns: WorkReviewTurn[];
  partial: boolean;
  limited: boolean;
}

/** Group identical imported sources so several report dates can share a confined read. */
export async function readWorkReviewTranscriptBatch(
  units: readonly { transcript: ReviewTranscript }[],
  discovery: DiscoveryInput,
  signal: AbortSignal,
  budget?: TranscriptReadBudget,
): Promise<WorkReviewTranscriptResult[]> {
  if (signal.aborted) throw abortError();
  const files = new Map<string, { file: ReviewTranscriptFile; indexes: Set<number> }>();
  const results: FileReview[] = units.map(({ transcript }, index) => {
    let partial = transcript.files.length === 0 || transcript.files.length > MAX_FILES;
    for (const file of transcript.files.slice(0, MAX_FILES)) {
      if (!file) {
        partial = true;
        continue;
      }
      const key = JSON.stringify([
        transcript.provider,
        transcript.providerSessionId,
        file.path,
        file.size,
        file.head,
        file.offset,
        file.partial,
      ]);
      const group = files.get(key) ?? { file, indexes: new Set<number>() };
      group.indexes.add(index);
      files.set(key, group);
    }
    return { turns: [], partial, limited: false };
  });
  const roots = {
    codex: allowedRoots('codex', discovery),
    claude: allowedRoots('claude', discovery),
  };
  for (const { file, indexes } of files.values()) {
    if (signal.aborted) throw abortError();
    const slots = [...indexes];
    const transcripts = slots.map((index) => units[index]!.transcript);
    const reviews = await readFileTurns(
      transcripts,
      file,
      roots[transcripts[0]!.provider],
      signal,
      budget,
    );
    for (const [index, review] of reviews.entries()) {
      const result = results[slots[index]!]!;
      result.partial ||= review.partial;
      result.limited ||= review.limited;
      for (const turn of review.turns) keepTurn(result.turns, turn);
    }
  }
  return results.map(({ turns, partial, limited }) => ({
    turns: turns.sort((a, b) => a.at - b.at).map(({ role, text }) => ({ role, text })),
    partial: partial || (!limited && turns.length === 0),
    limited,
  }));
}

/** Read bounded same-day conversation text in memory, only for the opted-in generation call. */
export async function readWorkReviewTurns(
  unit: { transcript: ReviewTranscript },
  discovery: DiscoveryInput,
  signal: AbortSignal,
): Promise<{ turns: WorkReviewTurn[]; partial: boolean }> {
  const [result] = await readWorkReviewTranscriptBatch([unit], discovery, signal);
  return { turns: result!.turns, partial: result!.partial };
}
