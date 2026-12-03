import { chmod, mkdir, mkdtemp, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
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

  it('does not offer a cold start from a partial copy it could not remove', async () => {
    const { root, destination } = await workspace();
    const warm = createWarmState({ root });
    const signal = new AbortController().signal;
    const directory = 'a-read-only';
    const seed = async ({ state }: { state: string }) => {
      const readOnly = join(state, directory);
      await mkdir(readOnly);
      await writeFile(join(readOnly, 'state.sqlite'), 'migrated');
      await chmod(readOnly, 0o500);
      const unreadable = join(state, 'z-unreadable.sqlite');
      await writeFile(unreadable, 'unreadable');
      await chmod(unreadable, 0o000);
    };

    try {
      const restored = await warm.restore('key', destination, signal, seed).catch(() => 'failed');
      expect(restored).not.toBe(true);
      if (restored === false) {
        expect(await readdir(destination)).toEqual([]);
        expect((await stat(destination)).mode & 0o777).toBe(0o700);
      }
    } finally {
      await Promise.all(
        [destination, join(root, 'seed-key')].map(async (folder) => {
          await chmod(join(folder, directory), 0o700).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error;
          });
        }),
      );
    }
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

  it('does not publish seeded state containing a symbolic link', async () => {
    const { root, destination } = await workspace();
    const warm = createWarmState({ root });
    const signal = new AbortController().signal;
    const restored = await warm.restore('key', destination, signal, async ({ state }) => {
      await writeFile(join(state, 'data.sqlite'), 'migrated');
      await symlink('data.sqlite', join(state, 'state.sqlite'));
    });

    expect(restored).toBe(false);
    expect(await readdir(root)).toEqual([]);
    expect(await readdir(destination)).toEqual([]);
  });

  it('starts with empty state when an existing template has acquired a symbolic link', async () => {
    const { root, destination } = await workspace();
    const warm = createWarmState({ root });
    const signal = new AbortController().signal;
    const seed = async ({ state }: { state: string }) => {
      await writeFile(join(state, 'data.sqlite'), 'migrated');
    };
    expect(await warm.restore('key', destination, signal, seed)).toBe(true);
    await symlink('data.sqlite', join(root, 'seed-key', 'state.sqlite'));
    const nextDestination = join(destination, '..', 'next-state');
    await mkdir(nextDestination, { mode: 0o700 });

    expect(await warm.restore('key', nextDestination, signal, seed)).toBe(false);
    expect(await readdir(nextDestination)).toEqual([]);
    expect((await stat(nextDestination)).mode & 0o777).toBe(0o700);
  });

  it('keeps a build in progress when another runtime’s template is built meanwhile', async () => {
    const { root, destination } = await workspace();
    const other = join(destination, '..', 'other-state');
    await mkdir(other, { mode: 0o700 });
    const warm = createWarmState({ root });
    const signal = new AbortController().signal;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let entered!: () => void;
    const started = new Promise<void>((resolve) => (entered = resolve));
    const slow = async ({ state }: { state: string }) => {
      await writeFile(join(state, 'old.sqlite'), 'migrated');
      entered();
      await held;
    };
    const fast = async ({ state }: { state: string }) => {
      await writeFile(join(state, 'new.sqlite'), 'migrated');
    };

    const first = warm.restore('first', destination, signal, slow);
    await started;
    expect(await warm.restore('second', other, signal, fast)).toBe(true);
    release();
    expect(await first).toBe(true);
    expect(await readdir(destination)).toEqual(['old.sqlite']);
  });
});
