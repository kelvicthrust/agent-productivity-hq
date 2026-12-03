import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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
import { settingsHashOf, type CapturePlan } from './plan.ts';
import { ClaudeHooksError } from '../claudeHooks/errors.ts';
import { BACKUP_SUFFIX } from '../claudeHooks/paths.ts';
import { setTopLevelMember, topLevelSource } from '../claudeHooks/splice.ts';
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
import {
  commandOf,
  readSettings,
  settingsTarget,
  withoutBom,
  type SettingsRead,
} from './settings.ts';
import { readSnapshot, snapshotStamp, type SnapshotRead } from './snapshot.ts';
import { activeSnapshotPath, InvalidCaptureState, readState, type CaptureState } from './state.ts';

export { CaptureError, CAPTURE_ERROR_CODES, type CaptureErrorCode };
export type { CaptureHealth, CapturePaths, CapturePlan };
export type { CaptureHealthState } from './health.ts';
export { readSnapshot, snapshotStamp, type ClaudeSnapshot, type SnapshotRead } from './snapshot.ts';
export { capturePaths, claudeSettingsPath } from './paths.ts';

interface RemovalGuard {
  files: Map<string, string>;
  destinationUnchanged(): void;
}

export interface ClaudeCaptureOptions {
  dataDir: string;
  env?: NodeJS.ProcessEnv;
  home?: string;
  nodePath?: string;
  now?: () => number;
  /** Local project folders, for a presence-only count of known project status lines. */
  projectDirs?: () => readonly string[] | Promise<readonly string[]>;
}

type InstallPreview = Omit<
  CapturePlan,
  'previousCommand' | 'previousStatusLine' | 'settingsHash' | 'previousStatusLineSource'
> & {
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
  /**
   * The install plan for `state`. A capture an earlier version paused is planned as if its removal (which turning on does first) were
   * done, and the files that removal edits are part of what the preview's digest covers: `guard` holds each one's fingerprint.
   */
  function planFor(state: CaptureState | null): {
    plan: CapturePlan;
    guard: Map<string, string> | null;
  } {
    if (state?.v !== 2 || state.phase !== 'awaiting_removal')
      return { plan: installPlan(ctx, state), guard: null };
    const base = installPlan(ctx, null);
    const guard = new Map(
      readRemovalPaths(state).map((read) => [read.realPath, settingsHashOf(read.text)] as const),
    );
    const previewDigest = createHash('sha256')
      .update(JSON.stringify([base.previewDigest, [...guard]]))
      .digest('hex');
    return { plan: { ...base, previewDigest }, guard };
  }
  const plan = (): CapturePlan => planFor(stateForChange()).plan;

  /** One switch change at a time: a turn on and a turn off never interleave their settings writes and state updates. */
  let queue: Promise<unknown> = Promise.resolve();
  function serial<T>(change: () => Promise<T>): Promise<T> {
    const result = queue.then(change);
    queue = result.catch(() => undefined);
    return result;
  }

  /** The owner's status line exactly as written, from the one-time backup of an older install that did not record it. */
  function backupSource(state: CaptureState): string | undefined {
    if (state.backupPath === null || state.previousStatusLine === null) return undefined;
    try {
      return topLevelSource(readFileSync(state.backupPath, 'utf8'), 'statusLine');
    } catch {
      return undefined;
    }
  }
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
    const value = JSON.parse(withoutBom(text)) as Record<string, unknown>;
    return value['statusLine'];
  };

  /**
   * `guard` (a paused capture removed by turning on): the fingerprint each file the removal edits must still have, and the settings
   * file turning on will then edit, which must still be as previewed before anything is written.
   */
  async function turnOff(guard: RemovalGuard | null = null): Promise<void> {
    const state = stateForChange();
    if (state === null) return;
    beginRemove(ctx, state);
    const removing = stateForChange();
    if (removing === null) return;
    const installed = removing.v === 2 ? removing.expectedStatusLine : null;
    const source =
      (removing.v === 2 ? removing.previousStatusLineSource : undefined) ?? backupSource(removing);
    for (const read of readRemovalPaths(removing)) {
      if (!referencesHook(read, removing)) continue;
      await writeSettings(read.realPath, (text) => {
        if (guard !== null) {
          if (settingsHashOf(text) !== guard.files.get(read.realPath))
            throw conflict(read.realPath);
          guard.destinationUnchanged();
        }
        // Only HQ's own line, exactly as HQ wrote it, is replaced: a status line the owner edited since (even one that still runs
        // HQ's script) is left as it is, and removal then asks the owner to edit it.
        const line = parsedStatusLine(text);
        const ours =
          installed !== null
            ? isDeepStrictEqual(line, installed)
            : commandOf({ ...read, value: { statusLine: line } }) === removing.wrapper;
        if (!ours) return null;
        return setTopLevelMember(
          text,
          'statusLine',
          removing.previousStatusLine ?? undefined,
          source ?? undefined,
        );
      });
    }
    verifyRemove(ctx, stateForChange());
  }

  async function turnOn(digest: string): Promise<void> {
    const existing = stateForChange();
    const paused = existing?.v === 2 && existing.phase === 'awaiting_removal';
    // The digest is checked against what the preview showed before anything changes, including the files a paused capture's
    // removal edits (the preview showed it as already removed); that removal then refuses a file changed since.
    const { plan: previewed, guard } = planFor(existing);
    if (previewed.previewDigest !== digest) throw conflict(previewed.settingsPath);
    /** The settings file turning on edits must still be the previewed file, at the previewed target. */
    const destinationUnchanged = (): void => {
      const read = readSettings(settingsPath);
      if (read.realPath !== previewed.resolvedSettingsPath) throw conflict(settingsPath);
      if (!guard?.has(read.realPath) && settingsHashOf(read.text) !== previewed.settingsHash)
        throw conflict(settingsPath);
    };
    if (paused && guard !== null) await turnOff({ files: guard, destinationUnchanged });
    // After that removal, HQ's own edit is the only change since the preview: the fresh plan must be the change the owner saw.
    const before = paused ? installPlan(ctx, stateForChange()) : previewed;
    if (
      paused &&
      (!isDeepStrictEqual(before.next, previewed.next) ||
        !isDeepStrictEqual(before.previousStatusLine, previewed.previousStatusLine) ||
        before.resolvedSettingsPath !== previewed.resolvedSettingsPath)
    )
      throw conflict(settingsPath);
    prepareInstall(ctx, stateForChange(), before.previewDigest);
    const prepared = stateForChange();
    if (prepared?.v !== 2 || prepared.expectedStatusLine === null) throw conflict(settingsPath);
    const expected = prepared.expectedStatusLine;
    await writeSettings(prepared.settingsRealPath ?? prepared.settingsPath, (text) => {
      // The profile must still point where the preview read it, and the file must be the one the preview was made from, byte for byte.
      if (settingsTarget(settingsPath) !== before.resolvedSettingsPath)
        throw conflict(prepared.settingsPath);
      if (settingsHashOf(text) !== before.settingsHash) throw conflict(prepared.settingsPath);
      const line = parsedStatusLine(text) ?? null;
      if (isDeepStrictEqual(line, expected)) return null;
      return setTopLevelMember(text, 'statusLine', expected);
    });
    verifyInstall(ctx, stateForChange());
  }

  return {
    settingsPath,
    paths,
    turnOn: (digest) => serial(() => turnOn(digest)),
    turnOff: () => serial(() => turnOff()),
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
