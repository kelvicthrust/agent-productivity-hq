import { closeSync, constants, fstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_BYTES = 32n * 1024n * 1024n;
const counterFields = ['input_tokens', 'output_tokens', 'cache_read_tokens'] as const;
const datedCounter = z.object({
  step_index: z.int().nonnegative(),
  created_at: z.iso.datetime({ offset: true }),
  input_tokens: z.int().nonnegative(),
  output_tokens: z.int().nonnegative(),
  cache_read_tokens: z.int().nonnegative().optional(),
});

export function readCounterKeys(bytes: Uint8Array) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const events = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const row: unknown = JSON.parse(line);
    if (typeof row !== 'object' || row === null || Array.isArray(row)) {
      throw new Error('Expected a transcript object.');
    }
    if (!counterFields.some((field) => field in row)) continue;
    const counter = datedCounter.parse(row);
    events.push({ step: counter.step_index, at: Date.parse(counter.created_at) });
  }
  return events;
}

export function checkForkOrdering(original: Buffer, fork: Buffer, reread: [Buffer, Buffer]) {
  const parentEvents = readCounterKeys(original);
  const forkEvents = readCounterKeys(fork);
  const parentSteps = new Set(parentEvents.map(({ step }) => step));
  const forkSteps = new Set(forkEvents.map(({ step }) => step));
  const lastStep = parentEvents.reduce((max, { step }) => Math.max(max, step), -1);
  const lastTime = parentEvents.reduce((max, { at }) => Math.max(max, at), -Infinity);
  const unchanged = original.equals(reread[0]) && fork.equals(reread[1]);
  const ownSteps = parentSteps.size === parentEvents.length && forkSteps.size === forkEvents.length;
  const forkFollowsOriginal = forkEvents.every(({ step, at }) => step > lastStep && at > lastTime);
  return {
    orderingCheckPassed:
      parentEvents.length > 0 &&
      forkEvents.length > 0 &&
      unchanged &&
      ownSteps &&
      forkFollowsOriginal,
    originalRecords: parentEvents.length,
    forkRecords: forkEvents.length,
    unchanged,
    uniqueStepsWithinEachFile: ownSteps,
    forkFollowsOriginal,
  };
}

export function readSnapshot(path: string): Buffer {
  if (realpathSync(path) !== path) throw new Error('Expected the canonical transcript path.');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = fstatSync(fd, { bigint: true });
    if (!before.isFile() || before.nlink !== 1n || before.size > MAX_BYTES) {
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
    if (
      offset !== buffer.length ||
      before.size !== after.size ||
      before.mtimeNs !== after.mtimeNs ||
      before.ctimeNs !== after.ctimeNs
    ) {
      throw new Error('Snapshot changed during the read.');
    }
    return buffer;
  } finally {
    closeSync(fd);
  }
}

if (import.meta.main) {
  const [parent, fork, ...extra] = process.argv.slice(2);
  if (
    !parent ||
    !fork ||
    extra.length ||
    !UUID.test(parent) ||
    !UUID.test(fork) ||
    parent.toLowerCase() === fork.toLowerCase()
  ) {
    console.error(
      'Usage: node scripts/antigravity-fork-check.ts <verified-original-uuid> <verified-fork-uuid>',
    );
    process.exitCode = 2;
  } else {
    try {
      const root = join(realpathSync(homedir()), '.gemini', 'antigravity-cli', 'brain');
      const read = (id: string) => {
        const path = join(root, id.toLowerCase(), '.system_generated', 'logs', 'transcript.jsonl');
        return readSnapshot(path);
      };
      const originalBytes = read(parent);
      const forkBytes = read(fork);
      const forkAgain = read(fork);
      const result = checkForkOrdering(originalBytes, forkBytes, [read(parent), forkAgain]);
      console.log(JSON.stringify(result));
      if (!result.orderingCheckPassed) process.exitCode = 1;
    } catch {
      console.error(
        'Could not verify the CLI transcripts. Check both IDs and retry after the sessions settle.',
      );
      process.exitCode = 1;
    }
  }
}
