import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readCounterKeys, readSnapshot } from '../src/server/collectors/antigravity/transcript.ts';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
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
