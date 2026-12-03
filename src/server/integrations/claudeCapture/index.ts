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
import { editSettings, editSettingsFiles, type SeenFile } from '../claudeHooks/write.ts';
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
  /** The install plan. A capture an earlier version paused is shown as if its removal were done: Turn on asks to turn it off first. */
  const plan = (): CapturePlan => {
    const state = stateForChange();
    return installPlan(ctx, state?.v === 2 && state.phase === 'awaiting_removal' ? null : state);
  };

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
    await settingsChange(path, () =>
      editSettings(path, edit, { backup: `${path}${BACKUP_SUFFIX}`, forbidden: [paths.dataDir] }),
    );
  }

  /** Several settings files in one change: each is staged first, and either all are written or none is. */
  async function writeSettingsFiles(
    names: readonly string[],
    plan: (seen: readonly SeenFile[]) => (string | null)[],
  ) {
    await settingsChange(names[0]!, () =>
      editSettingsFiles(
        names.map((name) => ({ path: name, backup: `${name}${BACKUP_SUFFIX}` })),
        plan,
        { forbidden: [paths.dataDir] },
      ),
    );
  }

  /** Runs a settings change through the safe writer, reporting its refusals as capture errors about `path`. */
  async function settingsChange(path: string, change: () => Promise<unknown>) {
    try {
      await change();
    } catch (error) {
      if (error instanceof SettingsChangeError) throw error;
      if (error instanceof ClaudeHooksError) {
        if (error.failure === 'conflict' || error.failure === 'stale_preview') throw conflict(path);
        if (error.failure === 'rollback_failed') {
          // Part of the change was written and could not be put back: say which file, never that nothing changed.
          const file = error.files[0] ?? path;
          throw new CaptureError(
            'claude_settings_unreadable',
            `Claude Code’s settings changed part-way and ${file} couldn’t be put back. Its original is saved beside it as ${file}${BACKUP_SUFFIX}.`,
            file,
          );
        }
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

  async function turnOff(): Promise<void> {
    const state = stateForChange();
    if (state === null) return;
    beginRemove(ctx, state);
    const removing = stateForChange();
    if (removing === null) return;
    const installed = removing.v === 2 ? removing.expectedStatusLine : null;
    const source =
      (removing.v === 2 ? removing.previousStatusLineSource : undefined) ?? backupSource(removing);
    const reads = readRemovalPaths(removing).filter((read) => referencesHook(read, removing));
    // One change across every file that still runs HQ's line (the profile, and its earlier target when the link moved): staged
    // together, written together, or not at all. Each is named as the read named it (the profile path, or the recorded target), so
    // the one-time backup made beside the profile when turning on is the one reused.
    if (reads.length > 0)
      await writeSettingsFiles(
        reads.map((read) => read.path),
        (seen) =>
          seen.map((file, index) => {
            const read = reads[index]!;
            // The name must still lead to the file inspected above: a link moved meanwhile is refused, not followed.
            if (file.target !== read.realPath) throw conflict(read.path);
            // Only HQ's own line, exactly as HQ wrote it, is replaced. A status line the owner edited since that still runs HQ's
            // script refuses the whole change, so no file is written and the owner is asked to edit it.
            const line = parsedStatusLine(file.text);
            const ours =
              installed !== null
                ? isDeepStrictEqual(line, installed)
                : isDeepStrictEqual(line, {
                    ...(removing.previousStatusLine ?? { type: 'command' }),
                    command: removing.wrapper,
                  });
            if (!ours) throw conflict(read.path);
            return setTopLevelMember(
              file.text,
              'statusLine',
              removing.previousStatusLine ?? undefined,
              source ?? undefined,
            );
          }),
      );
    verifyRemove(ctx, stateForChange());
  }

  async function turnOn(digest: string): Promise<void> {
    const existing = stateForChange();
    // A capture an earlier version paused is finished by turning off first; turning on never edits two files in one change.
    if (existing?.v === 2 && existing.phase === 'awaiting_removal')
      throw conflict(
        existing.settingsPath,
        'Turn Claude plan limits off first to finish removing the earlier status line, then turn them on.',
      );
    const before = installPlan(ctx, existing);
    if (before.previewDigest !== digest) throw conflict(before.settingsPath);
    prepareInstall(ctx, stateForChange(), before.previewDigest);
    const prepared = stateForChange();
    if (prepared?.v !== 2 || prepared.expectedStatusLine === null) throw conflict(settingsPath);
    const expected = prepared.expectedStatusLine;
    // The profile path, not its resolved target: the writer resolves it again at its last check before the rename, so a link moved
    // meanwhile starts the attempt over and is refused below.
    await writeSettings(prepared.settingsPath, (text) => {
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
