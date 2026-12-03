import { chmod, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createWarmState } from '../../src/server/integrations/workReviewCodex/warm-state.ts';

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map(async (root) => {
      await rm(root, { recursive: true, force: true });
    }),
  );
});

async function workspace() {
  const base = await mkdtemp(join(tmpdir(), 'hq-warm-state-test-'));
  roots.push(base);
  const root = join(base, 'templates');
  const destination = join(base, 'state');
  await mkdir(destination, { mode: 0o700 });
  return { root, destination };
}

describe('warm Codex state template', () => {
  it('leaves an empty private folder when the copy fails partway', async () => {
    const { root, destination } = await workspace();
    const warm = createWarmState({ root });
    const signal = new AbortController().signal;
    const seed = async ({ state }: { state: string }) => {
      await writeFile(join(state, 'a.sqlite'), 'migrated');
      await writeFile(join(state, 'z.sqlite'), 'unreadable');
      // The copy reads this file last, after it has already written the others.
      await chmod(join(state, 'z.sqlite'), 0o000);
    };

    expect(await warm.restore('key', destination, signal, seed)).toBe(false);
    expect(await readdir(destination)).toEqual([]);
    expect((await stat(destination)).mode & 0o777).toBe(0o700);
    // The damaged template is gone, so the next run rebuilds it.
    expect((await readdir(root)).filter((name) => name.startsWith('seed-'))).toEqual([]);
  });

  it('copies a usable template without its marker', async () => {
    const { root, destination } = await workspace();
    const warm = createWarmState({ root });
    const signal = new AbortController().signal;
    const seed = async ({ state }: { state: string }) => {
      await writeFile(join(state, 'a.sqlite'), 'migrated');
    };

    expect(await warm.restore('key', destination, signal, seed)).toBe(true);
    expect(await readdir(destination)).toEqual(['a.sqlite']);
  });
});
