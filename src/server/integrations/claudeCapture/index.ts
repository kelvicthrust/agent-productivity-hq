import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { CaptureRequest } from '../../../shared/contracts/accounts.ts';
import { adoptLegacy, installPlan, prepareInstall, verifyInstall } from './apply.ts';
import { CaptureError, CAPTURE_ERROR_CODES, type CaptureErrorCode } from './errors.ts';
import { writePrivateFile } from './files.ts';
import {
  computeHealth,
  countProjectOverrides,
  hookRunnable,
  type CaptureHealth,
} from './health.ts';
import { capturePaths, claudeSettingsPath, type CapturePaths } from './paths.ts';
import type { CapturePlan } from './plan.ts';
import { createRemoval, type RemovalPreview } from './revert.ts';
import { commandOf, readSettings, type SettingsRead } from './settings.ts';
import { readSnapshot, snapshotStamp, type ClaudeSnapshot, type SnapshotRead } from './snapshot.ts';
import { activeSnapshotPath, readState, type CaptureState } from './state.ts';

export { CaptureError, CAPTURE_ERROR_CODES, type CaptureErrorCode };
export type { CaptureHealth, CapturePaths, CapturePlan };
export type { CaptureHealthState } from './health.ts';
export { readSnapshot, snapshotStamp, type ClaudeSnapshot, type SnapshotRead } from './snapshot.ts';
export { capturePaths, claudeSettingsPath } from './paths.ts';

export interface ClaudeCaptureOptions {
  dataDir: string;
  env?: NodeJS.ProcessEnv;
  home?: string;
  nodePath?: string;
  now?: () => number;
  /** Local project folders, for a presence-only count of known project status lines. */
  projectDirs?: () => readonly string[] | Promise<readonly string[]>;
}

type InstallPreview = Omit<CapturePlan, 'previousCommand' | 'previousStatusLine'> & {
  projectOverrides: number;
};
export type CapturePreview = InstallPreview | RemovalPreview;
type CapturePreviewAction = 'install' | 'remove';
type HistoricalCaptureRequest =
  { action: 'prepare_install'; confirm: string } | { action: 'verify_install' } | CaptureRequest;

export interface ClaudeCapture {
  readonly settingsPath: string;
  readonly paths: CapturePaths;
  initialize(): void;
  retire(retainSnapshot?: (snapshot: ClaudeSnapshot) => void): void;
  removalHealth(): Pick<
    CaptureHealth,
    'phase' | 'state' | 'recorded' | 'settingsPath' | 'backupPath'
  >;
  plan(): CapturePlan;
  preview(action: 'install'): Promise<InstallPreview>;
  preview(action: 'remove'): Promise<RemovalPreview>;
  preview(action: CapturePreviewAction): Promise<CapturePreview>;
  change(request: HistoricalCaptureRequest): void;
  canCollect(): boolean;
  activeSnapshotPath(): string | null;
  snapshot(): SnapshotRead;
  snapshotStamp(): string | null;
  health(): Promise<CaptureHealth>;
}

const ASSET = join(import.meta.dirname, 'assets', 'claude-statusline.mjs');

export function createClaudeCapture(options: ClaudeCaptureOptions): ClaudeCapture {
  const paths = capturePaths(options.dataDir);
  const settingsPath = claudeSettingsPath(options.env ?? process.env, options.home ?? homedir());
  const node = options.nodePath ?? process.execPath;
  const now = options.now ?? Date.now;
  const replaceHook = (): void => writePrivateFile(paths.script, readFileSync(ASSET));
  const ctx = { settingsPath, paths, node, now, assetPath: ASSET, replaceHook };
  const removal = createRemoval(ctx);
  const dirs = async (): Promise<readonly string[]> => (await options.projectDirs?.()) ?? [];

  const plan = (): CapturePlan => installPlan(ctx, removal.stateForChange());
  const snapshotPath = (): string | null => activeSnapshotPath(paths);
  const snapshot = (): SnapshotRead => {
    const path = snapshotPath();
    return path === null ? { kind: 'absent' } : readSnapshot(path);
  };

  async function preview(action: 'install'): Promise<InstallPreview>;
  async function preview(action: 'remove'): Promise<RemovalPreview>;
  async function preview(action: CapturePreviewAction): Promise<CapturePreview>;
  async function preview(action: CapturePreviewAction): Promise<CapturePreview> {
    if (action === 'remove') return removal.preview();
    const made = plan();
    return {
      action,
      settingsPath: made.settingsPath,
      resolvedSettingsPath: made.resolvedSettingsPath,
      settingsFileExists: made.settingsFileExists,
      current: made.current,
      next: made.next,
      wrapperCommand: made.wrapperCommand,
      notes: made.notes,
      sampleStatusRow: made.sampleStatusRow,
      previewDigest: made.previewDigest,
      projectOverrides: await countProjectOverrides(await dirs(), settingsPath),
    };
  }

  return {
    settingsPath,
    paths,
    initialize() {
      const state = readState(paths);
      if (state !== null) adoptLegacy(ctx, state);
    },
    retire: removal.retire,
    removalHealth: removal.health,
    plan,
    preview,
    change(request) {
      switch (request.action) {
        case 'prepare_install':
          prepareInstall(ctx, removal.stateForChange(), request.confirm);
          break;
        case 'verify_install':
          verifyInstall(ctx, removal.stateForChange());
          break;
        default:
          removal.change(request);
      }
    },
    canCollect() {
      try {
        const state = readState(paths);
        if (
          state?.v !== 2 ||
          state.phase !== 'active' ||
          state.snapshotId === null ||
          state.settingsPath !== settingsPath
        )
          return false;
        const read = readSettings(settingsPath);
        return (
          read.realPath === state.settingsRealPath &&
          commandOf(read) === state.wrapper &&
          hookRunnable(state)
        );
      } catch {
        return false;
      }
    },
    activeSnapshotPath: snapshotPath,
    snapshot,
    snapshotStamp() {
      const path = snapshotPath();
      return path === null ? null : snapshotStamp(path);
    },
    async health() {
      let state: CaptureState | null = null;
      let invalid = false;
      let settings: SettingsRead | null = null;
      try {
        state = readState(paths);
      } catch {
        invalid = true;
      }
      try {
        settings = readSettings(state?.settingsPath ?? settingsPath);
      } catch {
        // An unreadable profile is reported as such.
      }
      return computeHealth({
        state,
        invalid,
        settings,
        selectedPath: settingsPath,
        snapshot: snapshot(),
        hookRunnable: state === null || hookRunnable(state),
        now: now(),
        projectOverrides: await countProjectOverrides(
          await dirs(),
          state?.settingsPath ?? settingsPath,
        ),
      });
    },
  };
}
