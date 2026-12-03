import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  realpathSync,
} from 'node:fs';
import { z } from 'zod';
import { parseJsonLine } from '../ingest/lines.ts';

const MAX_TRANSCRIPT_BYTES = 32n * 1024n * 1024n;
const counterFields = ['input_tokens', 'output_tokens', 'cache_read_tokens'] as const;
const datedStep = z.object({
  step_index: z.int().nonnegative(),
  created_at: z.iso.datetime({ offset: true }),
});
const datedCounter = datedStep.extend({
  input_tokens: z.int().nonnegative(),
  output_tokens: z.int().nonnegative(),
  cache_read_tokens: z.int().nonnegative().optional(),
  // The recorded model label. Compaction rows carry none, and an unusable label is the same as an absent one.
  model: z.string().min(1).max(128).optional().catch(undefined),
});
const otherStep = datedStep.extend({
  type: z.enum(['USER_INPUT', 'SYSTEM_MESSAGE', 'GENERIC', 'ERROR_MESSAGE']),
  source: z.string(),
  status: z.string(),
});

export interface DatedCliActivity {
  step: number;
  at: number;
}

/** One saved step's own counters. Every value is a per-call figure, and a missing cache count stays null. */
export interface CliCounterRecord extends DatedCliActivity {
  input: number;
  output: number;
  cacheRead: number | null;
  model: string | null;
}

/** Validates saved counter records as evidence of activity and projects only their step and time. */
export function readCounterKeys(
  bytes: Uint8Array,
  options?: { requireRecognizedEmpty?: boolean },
): DatedCliActivity[] {
  return readCounters(bytes, options).map(({ step, at }) => ({ step, at }));
}

/** Validates saved counter records and projects each step's identity, time, model and token counters, never any text. */
export function readCounters(
  bytes: Uint8Array,
  options?: { requireRecognizedEmpty?: boolean },
): CliCounterRecord[] {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const events: CliCounterRecord[] = [];
  let recognizedRows = 0;
  let unfamiliarRows = 0;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const row = parseJsonLine(line);
    if (row === null) throw new Error('Expected a valid Antigravity transcript object.');
    if (!counterFields.some((field) => field in row)) {
      if (options?.requireRecognizedEmpty && otherStep.safeParse(row).success) recognizedRows++;
      else unfamiliarRows++;
      continue;
    }
    const counter = datedCounter.safeParse(row);
    if (!counter.success) throw new Error('Invalid dated Antigravity activity record.');
    const {
      step_index: step,
      created_at: date,
      input_tokens: input,
      output_tokens: output,
    } = counter.data;
    const at = Date.parse(date);
    if (!Number.isSafeInteger(at) || !Number.isSafeInteger(input + output)) {
      throw new Error('Ambiguous Antigravity activity record.');
    }
    events.push({
      step,
      at,
      input,
      output,
      cacheRead: counter.data.cache_read_tokens ?? null,
      model: counter.data.model ?? null,
    });
  }
  if (
    options?.requireRecognizedEmpty &&
    events.length === 0 &&
    (recognizedRows === 0 || unfamiliarRows > 0)
  ) {
    throw new Error('No recognizable Antigravity transcript records.');
  }
  return events;
}

/** Read a bounded, stable snapshot from an already selected canonical CLI transcript path. */
export function readSnapshot(path: string): Buffer {
  const checked = lstatSync(path, { bigint: true });
  if (realpathSync(path) !== path) throw new Error('Expected the canonical transcript path.');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = fstatSync(fd, { bigint: true });
    if (
      !checked.isFile() ||
      !before.isFile() ||
      before.dev !== checked.dev ||
      before.ino !== checked.ino ||
      before.nlink !== 1n ||
      before.size > MAX_TRANSCRIPT_BYTES ||
      realpathSync(path) !== path
    ) {
      throw new Error('Expected a bounded regular transcript file.');
    }
    const buffer = Buffer.alloc(Number(before.size));
    let offset = 0;
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (count === 0) break;
      offset += count;
    }
    const after = fstatSync(fd, { bigint: true });
    const named = lstatSync(path, { bigint: true });
    if (
      offset !== buffer.length ||
      before.size !== after.size ||
      before.mtimeNs !== after.mtimeNs ||
      before.ctimeNs !== after.ctimeNs ||
      !named.isFile() ||
      named.dev !== after.dev ||
      named.ino !== after.ino ||
      named.ctimeNs !== after.ctimeNs ||
      realpathSync(path) !== path
    ) {
      throw new Error('Snapshot changed during the read.');
    }
    return buffer;
  } finally {
    closeSync(fd);
  }
}
