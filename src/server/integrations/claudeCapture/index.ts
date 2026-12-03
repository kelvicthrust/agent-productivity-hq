import { homedir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { adoptLegacy, installPlan, prepareInstall, verifyInstall } from './apply.ts';
import { CaptureError, CAPTURE_ERROR_CODES, conflict, type CaptureErrorCode } from './errors.ts';
import {
  computeHealth,
  countProjectOverrides,
  hookRunnable,
  type CaptureHealth,
} from './health.ts';
import { capturePaths, claudeSettingsPath, type CapturePaths } from './paths.ts';
import type { CapturePlan } from './plan.ts';
import { ClaudeHooksError } from '../claudeHooks/errors.ts';
import { BACKUP_SUFFIX } from '../claudeHooks/paths.ts';
import { setTopLevelMember } from '../claudeHooks/splice.ts';
import { editSettings } from '../claudeHooks/write.ts';
import { CaptureError as SettingsChangeError } from './errors.ts';
import {
  beginRemove,
  previewRemoval,
  readRemovalPaths,
  referencesHook,
  verifyRemove,
  type RemovalPreview,
} from './revert.ts';
import { commandOf, readSettings, type SettingsRead } from './settings.ts';
import { readSnapshot, snapshotStamp, type SnapshotRead } from './snapshot.ts';
import { activeSnapshotPath, InvalidCaptureState, readState, type CaptureState } from './state.ts';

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
/** The individual steps the switch is built from (used by `turnOn`/`turnOff` and by tests). */
type CaptureStep =
  | { action: 'prepare_install'; confirm: string }
  | { action: 'verify_install' }
  | { action: 'begin_remove' }
  | { action: 'verify_remove' };

export interface ClaudeCapture {
  readonly settingsPath: string;
  readonly paths: CapturePaths;
  initialize(): void;
  removalHealth(): Pick<
    CaptureHealth,
    'phase' | 'state' | 'recorded' | 'settingsPath' | 'backupPath'
  >;
  plan(): CapturePlan;
  preview(action: 'install'): Promise<InstallPreview>;
  preview(action: 'remove'): Promise<RemovalPreview>;
  preview(action: CapturePreviewAction): Promise<CapturePreview>;
  change(request: CaptureStep): void;
  /**
   * The owner's switch, on: prepares HQ's status-line script, writes the previewed `statusLine` into Claude Code's settings (keeping
   * the owner's own status line running inside it) and verifies it. `digest` is the install preview's: a file that changed since the
   * preview is refused. A capture an earlier version paused is removed first.
   */
  turnOn(digest: string): Promise<void>;
  /** The owner's switch, off: restores the status line HQ found (or removes the key it added) and removes HQ's capture files. */
  turnOff(): Promise<void>;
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
  const ctx = { settingsPath, paths, node, now, assetPath: ASSET };
  const dirs = async (): Promise<readonly string[]> => (await options.projectDirs?.()) ?? [];

  function stateForChange(): CaptureState | null {
    try {
      return readState(paths);
    } catch (error) {
      if (!(error instanceof InvalidCaptureState)) throw error;
      throw conflict(settingsPath, error.message);
    }
  }

  /** The install plan. A capture an earlier version paused is planned as if its removal (which turning on does first) were done. */
  const plan = (): CapturePlan => {
    const state = stateForChange();
    return installPlan(ctx, state?.v === 2 && state.phase === 'awaiting_removal' ? null : state);
  };
  const snapshotPath = (): string | null => activeSnapshotPath(paths);
  const snapshot = (): SnapshotRead => {
    const path = snapshotPath();
    return path === null ? { kind: 'absent' } : readSnapshot(path);
  };

  async function preview(action: 'install'): Promise<InstallPreview>;
  async function preview(action: 'remove'): Promise<RemovalPreview>;
  async function preview(action: CapturePreviewAction): Promise<CapturePreview>;
  async function preview(action: CapturePreviewAction): Promise<CapturePreview> {
    if (action === 'remove') {
      const state = stateForChange();
      if (state === null) return { action, settingsPath, files: [], backupPath: null };
      return previewRemoval(state);
    }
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

  /** Changes one settings file through the same safe writer as the Claude Code hooks (one-time backup, atomic, rolled back on failure). */
  async function writeSettings(path: string, edit: (text: string | null) => string | null) {
    try {
      await editSettings(path, edit, {
        backup: `${path}${BACKUP_SUFFIX}`,
        forbidden: [paths.dataDir],
      });
    } catch (error) {
      if (error instanceof SettingsChangeError) throw error;
      if (error instanceof ClaudeHooksError) {
        if (error.failure === 'conflict' || error.failure === 'stale_preview') throw conflict(path);
        if (error.failure === 'unsupported_layout') {
          throw new CaptureError(
            'claude_settings_unreadable',
            'Claude Code’s settings file is laid out in a way the dashboard can’t edit safely, so nothing was changed.',
            path,
          );
        }
      }
      throw new CaptureError(
        'claude_settings_unreadable',
        'Claude Code’s settings file couldn’t be changed, so nothing was changed.',
        path,
      );
    }
  }

  const parsedStatusLine = (text: string | null): unknown => {
    if (text === null) return undefined;
    const value = JSON.parse(text.startsWith('\ufeff') ? text.slice(1) : text) as Record<
      string,
      unknown
    >;
    return value['statusLine'];
  };

  async function turnOff(): Promise<void> {
    const state = stateForChange();
    if (state === null) return;
    beginRemove(ctx, state);
    const removing = stateForChange();
    if (removing === null) return;
    for (const read of readRemovalPaths(removing)) {
      if (!referencesHook(read, removing)) continue;
      await writeSettings(read.realPath, (text) => {
        const line = parsedStatusLine(text);
        // Only HQ's own wrapper is replaced: anything else the owner saved meanwhile stays.
        if (!referencesHook({ ...read, value: { statusLine: line } }, removing)) return null;
        return setTopLevelMember(text, 'statusLine', removing.previousStatusLine ?? undefined);
      });
    }
    verifyRemove(ctx, stateForChange());
  }

  return {
    settingsPath,
    paths,
    async turnOn(digest) {
      const existing = stateForChange();
      if (existing?.v === 2 && existing.phase === 'awaiting_removal') await turnOff();
      const paused = existing?.v === 2 && existing.phase === 'awaiting_removal';
      const before = installPlan(ctx, stateForChange());
      // A paused capture was previewed as already removed; after that removal the plan is the same change, freshly read.
      if (before.previewDigest !== digest && !paused) {
        throw conflict(before.settingsPath);
      }
      prepareInstall(ctx, stateForChange(), before.previewDigest);
      const prepared = stateForChange();
      if (prepared?.v !== 2 || prepared.expectedStatusLine === null) throw conflict(settingsPath);
      const expected = prepared.expectedStatusLine;
      await writeSettings(prepared.settingsRealPath ?? prepared.settingsPath, (text) => {
        const line = parsedStatusLine(text) ?? null;
        if (isDeepStrictEqual(line, expected)) return null;
        // The file must still hold what the preview showed: the owner's status line (or none).
        if (!isDeepStrictEqual(line, before.current)) throw conflict(prepared.settingsPath);
        return setTopLevelMember(text, 'statusLine', expected);
      });
      verifyInstall(ctx, stateForChange());
    },
    turnOff,
    initialize() {
      const state = readState(paths);
      if (state !== null) adoptLegacy(ctx, state);
    },
    removalHealth() {
      try {
        const state = readState(paths);
        return {
          phase: state === null ? 'off' : 'awaiting_removal',
          state: state === null ? 'off' : 'awaiting_removal',
          recorded: state !== null,
          settingsPath: state?.settingsPath ?? null,
          backupPath: state?.backupPath ?? null,
        };
      } catch {
        return {
          phase: 'needs_attention',
          state: 'state_unreadable',
          recorded: false,
          settingsPath: null,
          backupPath: null,
        };
      }
    },
    plan,
    preview,
    change(request) {
      const state = stateForChange();
      switch (request.action) {
        case 'prepare_install':
          prepareInstall(ctx, state, request.confirm);
          break;
        case 'verify_install':
          verifyInstall(ctx, state);
          break;
        case 'begin_remove':
          beginRemove(ctx, state);
          break;
        case 'verify_remove':
          verifyRemove(ctx, state);
          break;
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
