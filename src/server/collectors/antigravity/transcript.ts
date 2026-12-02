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
const datedCounter = z.object({
  step_index: z.int().nonnegative(),
  created_at: z.iso.datetime({ offset: true }),
  input_tokens: z.int().nonnegative(),
  output_tokens: z.int().nonnegative(),
  cache_read_tokens: z.int().nonnegative().optional(),
});

export interface DatedCliActivity {
  step: number;
  at: number;
}

/** Validates saved counter records as evidence of activity and projects only their step and time. */
export function readCounterKeys(bytes: Uint8Array): DatedCliActivity[] {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const events: DatedCliActivity[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const row = parseJsonLine(line);
    if (row === null) throw new Error('Expected a valid Antigravity transcript object.');
    if (!counterFields.some((field) => field in row)) continue;
    const counter = datedCounter.safeParse(row);
    if (!counter.success) throw new Error('Invalid dated Antigravity activity record.');
    events.push({ step: counter.data.step_index, at: Date.parse(counter.data.created_at) });
  }
  return events;
}

/** Read a bounded, stable snapshot from an already selected canonical CLI transcript path. */
export function readSnapshot(path: string): Buffer {
  if (realpathSync(path) !== path) throw new Error('Expected the canonical transcript path.');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = fstatSync(fd, { bigint: true });
    if (!before.isFile() || before.nlink !== 1n || before.size > MAX_TRANSCRIPT_BYTES) {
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
