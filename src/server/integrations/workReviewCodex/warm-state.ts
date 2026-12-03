import { randomBytes } from 'node:crypto';
import { chmod, cp, lstat, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const MARKER = '.hq-seeded';
const SEEDING_PREFIX = '.seeding-';
const TEMPLATE_PREFIX = 'seed-';
// After a build fails, later operations run from fresh folders instead of paying for another attempt each time.
const RETRY_AFTER_FAILURE_MS = 10 * 60_000;

export interface SeedFolders {
  /** Becomes the template: Codex's TMPDIR and CODEX_SQLITE_HOME. */
  state: string;
  /** An empty folder for Codex's own home, so seeding can never see a credential or a session. */
  home: string;
  work: string;
  logs: string;
}

export interface WarmStateOptions {
  /** HQ's private folder for the template, created with mode 0700. */
  root: string;
  onTiming?: (phase: string, elapsedMs: number) => void;
}

/** Launches Codex once, with `home` empty, so it creates and migrates its database files in `state`. */
export type Seed = (folders: SeedFolders, signal: AbortSignal) => Promise<void>;

export interface WarmState {
  /**
   * Copies the template for `key` into the existing, empty `destination`. Returns false when no usable
   * template exists, in which case the caller keeps a fresh folder and pays Codex's cold start.
   */
  restore(key: string, destination: string, signal: AbortSignal, seed: Seed): Promise<boolean>;
  /** Removes the template for `key` after a run suggests it is damaged. */
  discard(key: string): Promise<void>;
}

async function refuseLinks(source: string): Promise<boolean> {
  if ((await lstat(source)).isSymbolicLink())
    throw new Error('The Codex state template contains a link.');
  return true;
}

async function assertNoLinks(path: string): Promise<void> {
  const entry = await lstat(path);
  if (entry.isSymbolicLink()) throw new Error('The Codex state template contains a link.');
  if (!entry.isDirectory()) return;
  for (const name of await readdir(path)) await assertNoLinks(join(path, name));
}

/** Removes `path`, first making any folder in it that a copy left read-only writable again. */
async function removeAll(path: string): Promise<void> {
  try {
    await rm(path, { recursive: true, force: true });
  } catch {
    await writable(path);
    await rm(path, { recursive: true, force: true });
  }
}

async function writable(path: string): Promise<void> {
  const entry = await lstat(path).catch(() => null);
  if (entry === null || !entry.isDirectory()) return;
  await chmod(path, 0o700);
  for (const name of await readdir(path)) await writable(join(path, name));
}

/**
 * A reusable, content-free Codex state folder. Cold start spends seconds migrating Codex's databases and
 * importing thread metadata from the native sessions. The template is built only by a launch whose Codex home is
 * empty, so it never holds a thread, a transcript excerpt, a prompt or a model response. Every real run works on
 * its own copy, which the caller deletes with the rest of its scratch folder. Nothing is ever written to the
 * template after it is published.
 */
export function createWarmState(options: WarmStateOptions): WarmState {
  const { root, onTiming } = options;
  const building = new Map<string, Promise<boolean>>();
  const failedUntil = new Map<string, number>();
  /** Staging folders of builds running now in this process; every other staging folder is debris. */
  const staging = new Set<string>();
  const templatePath = (key: string) => join(root, `${TEMPLATE_PREFIX}${key}`);

  async function prepareRoot() {
    await mkdir(root, { recursive: true, mode: 0o700 });
    await chmod(root, 0o700);
  }

  async function ready(key: string): Promise<boolean> {
    try {
      const names = await readdir(templatePath(key));
      return names.includes(MARKER);
    } catch {
      return false;
    }
  }

  async function build(key: string, signal: AbortSignal, seed: Seed): Promise<boolean> {
    const started = performance.now();
    const name = `${SEEDING_PREFIX}${randomBytes(6).toString('hex')}`;
    const folder = join(root, name);
    staging.add(name);
    try {
      // One HQ owns the data folder, so a staging folder no build here is using is debris from an interrupted one. Another
      // runtime's template that is being built now is left alone; it is replaced once that build is over.
      for (const entry of await readdir(root)) {
        if (entry.startsWith(SEEDING_PREFIX) && !staging.has(entry))
          await rm(join(root, entry), { recursive: true, force: true });
        else if (
          entry.startsWith(TEMPLATE_PREFIX) &&
          entry !== `${TEMPLATE_PREFIX}${key}` &&
          !building.has(entry.slice(TEMPLATE_PREFIX.length))
        ) {
          await rm(join(root, entry), { recursive: true, force: true });
        }
      }
      const folders: SeedFolders = {
        state: join(folder, 'state'),
        home: join(folder, 'home'),
        work: join(folder, 'work'),
        logs: join(folder, 'logs'),
      };
      await mkdir(folder, { mode: 0o700 });
      await Promise.all(Object.values(folders).map((folder) => mkdir(folder, { mode: 0o700 })));
      await seed(folders, signal);
      // Only the state folder is kept. The others existed to keep the launch contained. A state folder with a link in it is not
      // published: every run copies the template, and a copied link would lead back into it.
      await assertNoLinks(folders.state);
      await writeFile(join(folders.state, MARKER), 'ok\n', { mode: 0o600 });
      await rm(templatePath(key), { recursive: true, force: true });
      await rename(folders.state, templatePath(key));
      onTiming?.('warm_seed', Math.round(performance.now() - started));
      return true;
    } catch {
      // A cancelled or failed build leaves the caller on a fresh folder. The caller checks its own signal.
      if (!signal.aborted) failedUntil.set(key, performance.now() + RETRY_AFTER_FAILURE_MS);
      return false;
    } finally {
      await rm(folder, { recursive: true, force: true }).catch(() => undefined);
      staging.delete(name);
    }
  }

  return {
    async restore(key, destination, signal, seed) {
      try {
        await prepareRoot();
        if (!(await ready(key))) {
          if ((failedUntil.get(key) ?? 0) > performance.now()) return false;
          let pending = building.get(key);
          if (!pending) {
            pending = build(key, signal, seed).finally(() => building.delete(key));
            building.set(key, pending);
          }
          if (!(await pending) || !(await ready(key))) return false;
        }
        const started = performance.now();
        // Only plain files and folders are copied: a link would let a run write back into the shared template.
        await cp(templatePath(key), destination, { recursive: true, filter: refuseLinks });
        await rm(join(destination, MARKER), { force: true });
        onTiming?.('warm_restore', Math.round(performance.now() - started));
        return true;
      } catch {
        await removeAll(templatePath(key)).catch(() => undefined);
        // A partial copy must never reach Codex: the fresh path starts only from an empty private folder. If that cannot be made,
        // the operation fails instead of starting Codex on what is left.
        await removeAll(destination);
        await mkdir(destination, { mode: 0o700 });
        return false;
      }
    },
    async discard(key) {
      await rm(templatePath(key), { recursive: true, force: true }).catch(() => undefined);
    },
  };
}
