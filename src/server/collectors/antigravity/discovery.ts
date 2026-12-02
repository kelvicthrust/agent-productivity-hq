import { access, constants, lstat, opendir } from 'node:fs/promises';
import { join } from 'node:path';
import type { AntigravityDiscovery } from '../../../shared/contracts/sources.ts';
import { findOnPath } from '../../lib/findOnPath.ts';
import type { DiscoveryInput } from '../discovery.ts';
import { classifyFsError } from '../ingest/errors.ts';

type Surface = AntigravityDiscovery['surfaces']['cli'];

export const MAX_DIRECTORY_ENTRIES = 2_048;

export function transcriptPath(directory: string): string {
  return join(directory, '.system_generated', 'logs', 'transcript.jsonl');
}

async function inspectTranscript(directory: string): Promise<Surface> {
  try {
    const system = join(directory, '.system_generated');
    const logs = join(system, 'logs');
    if (!(await lstat(system)).isDirectory() || !(await lstat(logs)).isDirectory()) {
      return { transcripts: 0, incomplete: false };
    }
    const transcript = transcriptPath(directory);
    if (!(await lstat(transcript)).isFile()) return { transcripts: 0, incomplete: false };
    await access(transcript, constants.R_OK);
    return { transcripts: 1, incomplete: false };
  } catch (error) {
    return { transcripts: 0, incomplete: classifyFsError(error).kind !== 'notfound' };
  }
}

async function inspectSurface(gemini: string, surface: string): Promise<Surface> {
  const result: Surface = { transcripts: 0, incomplete: false };
  try {
    const root = join(gemini, surface);
    const brain = join(root, 'brain');
    for (const directory of [gemini, root, brain]) {
      if (!(await lstat(directory)).isDirectory()) return { ...result, incomplete: true };
    }
    const conversations = await opendir(brain);
    const pending: Promise<Surface>[] = [];
    const collect = async () => {
      const checks = await Promise.all(pending.splice(0));
      for (const check of checks) {
        result.transcripts += check.transcripts;
        result.incomplete ||= check.incomplete;
      }
    };
    let inspected = 0;
    for await (const entry of conversations) {
      if (inspected >= MAX_DIRECTORY_ENTRIES) {
        result.incomplete = true;
        break;
      }
      inspected += 1;
      if (entry.isDirectory()) pending.push(inspectTranscript(join(brain, entry.name)));
      if (pending.length === 32) await collect();
    }
    await collect();
    return result;
  } catch (error) {
    result.incomplete = classifyFsError(error).kind !== 'notfound';
    return result;
  }
}

/** Check the documented default transcript paths and PATH using filesystem metadata only. */
export function createAntigravityDiscovery(
  { env, home }: DiscoveryInput,
  now = Date.now,
): (refresh?: boolean) => Promise<AntigravityDiscovery> {
  const gemini = join(home, '.gemini');
  const freshForMs = 30_000;
  let lastCheck: AntigravityDiscovery | undefined;
  let pending: Promise<AntigravityDiscovery> | undefined;

  async function inspect(): Promise<AntigravityDiscovery> {
    const [cliOnPath, cli, app, ide] = await Promise.all([
      findOnPath('agy', env),
      inspectSurface(gemini, 'antigravity-cli'),
      inspectSurface(gemini, 'antigravity'),
      inspectSurface(gemini, 'antigravity-ide'),
    ]);
    return { cliOnPath, checkedAt: new Date(now()).toISOString(), surfaces: { cli, app, ide } };
  }

  return (refresh = false) => {
    if (pending) return pending;
    if (!refresh && lastCheck && now() - Date.parse(lastCheck.checkedAt) < freshForMs) {
      return Promise.resolve(lastCheck);
    }
    pending = inspect()
      .then((check) => (lastCheck = check))
      .finally(() => {
        pending = undefined;
      });
    return pending;
  };
}
