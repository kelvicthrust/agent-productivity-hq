import {
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkForkOrdering } from '../../scripts/antigravity-fork-check.ts';
import {
  readCounterKeys,
  readSnapshot,
} from '../../src/server/collectors/antigravity/transcript.ts';

function snapshot(...events: { step: number; time: string }[]): Buffer {
  return Buffer.from(
    events
      .map(({ step, time }) =>
        JSON.stringify({
          step_index: step,
          created_at: time,
          input_tokens: 100,
          output_tokens: 5,
          cache_read_tokens: 0,
        }),
      )
      .join('\n'),
  );
}

const original = { step: 1, time: '2026-12-02T15:00:00Z' };
const newTurn = { step: 3, time: '2026-12-02T15:01:00Z' };

describe('Antigravity fork evidence', () => {
  it('accepts stable snapshots with disjoint step and time ranges', () => {
    const parent = snapshot(original);
    const fork = snapshot(newTurn);
    expect(checkForkOrdering(parent, fork, [parent, fork])).toMatchObject({
      orderingCheckPassed: true,
      originalRecords: 1,
      forkRecords: 1,
    });
  });

  it('refuses overlapping step or timestamp ranges and reused indexes', () => {
    const parent = snapshot(original);
    for (const event of [
      original,
      { ...original, time: newTurn.time },
      { step: 2, time: original.time },
    ]) {
      const fork = snapshot(event, newTurn);
      expect(checkForkOrdering(parent, fork, [parent, fork]).orderingCheckPassed).toBe(false);
    }
    const duplicate = snapshot(newTurn, newTurn);
    expect(
      checkForkOrdering(parent, duplicate, [parent, duplicate]).uniqueStepsWithinEachFile,
    ).toBe(false);
  });

  it('refuses files that changed during repeat reads', () => {
    const parent = snapshot(original);
    const fork = snapshot(newTurn);
    expect(checkForkOrdering(parent, fork, [parent, snapshot()]).orderingCheckPassed).toBe(false);
  });

  it('drops transcript content and requires complete dated input and output evidence', () => {
    expect(readCounterKeys(Buffer.from('{"text":"private fixture"}\n'))).toEqual([]);
    expect(() => readCounterKeys(Buffer.from('{"input_tokens":3}\n'))).toThrow();
    expect(() => readCounterKeys(snapshot({ ...original, time: '2026-12-02' }))).toThrow();
  });

  it('rejects an incomplete write after a complete activity record', () => {
    const complete = snapshot(original);
    const incomplete = Buffer.concat([complete, Buffer.from('\nprivate-transcript-sentinel')]);
    expect(() => readCounterKeys(incomplete)).toThrow(
      /^Expected a valid Antigravity transcript object\.$/,
    );
  });

  it('bounds file reads and refuses final and intermediate symlinks', () => {
    const directory = realpathSync(mkdtempSync(join(tmpdir(), 'hq-fork-check-')));
    try {
      const file = join(directory, 'transcript.jsonl');
      const expected = snapshot(original);
      writeFileSync(file, expected);
      expect(readSnapshot(file)).toEqual(expected);
      const link = join(directory, 'file-link');
      symlinkSync(file, link);
      expect(() => readSnapshot(link)).toThrow('canonical');
      const directoryLink = join(directory, 'directory-link');
      symlinkSync(directory, directoryLink);
      expect(() => readSnapshot(join(directoryLink, 'transcript.jsonl'))).toThrow('canonical');
      truncateSync(file, 32 * 1024 * 1024 + 1);
      expect(() => readSnapshot(file)).toThrow('bounded');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
