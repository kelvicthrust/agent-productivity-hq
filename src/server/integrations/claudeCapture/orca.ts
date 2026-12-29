// The Orca plugin's stand-in for index.ts. It retires and removes status-line records left by earlier versions and nothing
// else: it ships no hook script, builds no shell command, and never installs or upgrades one. The owner restores their own
// Claude Code settings. Keep its imports within the removal modules, because the package omits the others.
import { homedir } from 'node:os';
import type { CaptureRequest } from '../../../shared/contracts/accounts.ts';
import { capturePaths, claudeSettingsPath } from './paths.ts';
import { createRemoval, type RemovalHealth, type RemovalPreview } from './revert.ts';
import type { ClaudeSnapshot } from './snapshot.ts';

export interface ClaudeCaptureOptions {
  dataDir: string;
  env?: NodeJS.ProcessEnv;
  home?: string;
  /** Boot passes these to either build. Removal runs no Node and records no time. */
  nodePath?: string;
  now?: () => number;
}

export interface ClaudeCapture {
  retire(retainSnapshot?: (snapshot: ClaudeSnapshot) => void): void;
  removalHealth(): RemovalHealth;
  preview(action: 'remove'): Promise<RemovalPreview>;
  change(request: CaptureRequest): void;
}

export function createClaudeCapture(options: ClaudeCaptureOptions): ClaudeCapture {
  const removal = createRemoval({
    settingsPath: claudeSettingsPath(options.env ?? process.env, options.home ?? homedir()),
    paths: capturePaths(options.dataDir),
  });
  return {
    retire: removal.retire,
    removalHealth: removal.health,
    preview: async () => removal.preview(),
    change: removal.change,
  };
}
