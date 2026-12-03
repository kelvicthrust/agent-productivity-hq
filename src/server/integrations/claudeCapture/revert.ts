import { rmSync } from 'node:fs';
import { retireSnapshotGeneration, upgradeLegacyHook, type InstallContext } from './apply.ts';
import { conflict } from './errors.ts';
import {
  assertSeparateSettings,
  readSettings,
  settingsTarget,
  type Json,
  type SettingsRead,
} from './settings.ts';
import { removeState, writeState, type CaptureState } from './state.ts';
import { shellQuote } from './wrapper.ts';

export function referencesHook(read: SettingsRead, state: CaptureState): boolean {
  const line = JSON.stringify(read.value['statusLine']) ?? '';
  const asJson = (value: string): string => JSON.stringify(value).slice(1, -1);
  const escaped = state.script.replace(/([^\w/.-])/g, '\\$1');
  return [state.wrapper, state.script, shellQuote(state.script), escaped].some((value) =>
    line.includes(asJson(value)),
  );
}

/** Always check the recorded profile and, if a symlink moved, the original resolved target as well. */
export function readRemovalPaths(state: CaptureState): SettingsRead[] {
  const profile = readSettings(state.settingsPath);
  if (
    state.v === 2 &&
    state.settingsRealPath !== null &&
    state.settingsRealPath !== profile.realPath
  ) {
    return [readSettings(state.settingsRealPath), profile];
  }
  return [profile];
}

export interface RemovalPreview {
  action: 'remove';
  settingsPath: string;
  files: {
    path: string;
    exists: boolean;
    current: unknown;
    next: Json | null;
    hookReferenced: boolean;
  }[];
  backupPath: string | null;
}

export function previewRemoval(state: CaptureState): RemovalPreview {
  return {
    action: 'remove',
    settingsPath: state.settingsPath,
    files: readRemovalPaths(state).map((read) => ({
      path: read.realPath,
      exists: read.exists,
      current: read.value['statusLine'] ?? null,
      next: state.previousStatusLine,
      hookReferenced: referencesHook(read, state),
    })),
    backupPath: state.backupPath,
  };
}

export function beginRemove(ctx: InstallContext, state: CaptureState | null): void {
  if (state === null || (state.v === 2 && state.phase === 'awaiting_removal')) return;
  let currentTarget: string | null = null;
  const snapshotId = state.v === 2 ? state.snapshotId : null;
  for (const path of new Set([state.settingsPath, ctx.settingsPath])) {
    let target: string;
    try {
      target = settingsTarget(path);
    } catch {
      // Pausing still works when the settings path cannot be resolved. Verification requires it.
      continue;
    }
    assertSeparateSettings(ctx.paths, path, target, snapshotId);
    if (path === state.settingsPath) currentTarget = target;
  }
  const realPath = state.v === 2 ? state.settingsRealPath : currentTarget;
  upgradeLegacyHook(ctx, state);
  writeState(ctx.paths, {
    ...state,
    v: 2,
    snapshotId,
    phase: 'awaiting_removal',
    settingsRealPath: realPath,
    // The status line HQ wrote (or was about to write), kept so removal replaces only that exact line and never one the owner
    // edited since.
    expectedStatusLine: state.v === 2 ? state.expectedStatusLine : null,
  });
}

export function verifyRemove(ctx: InstallContext, state: CaptureState | null): void {
  if (state === null) return;
  if (state.v !== 2 || state.phase !== 'awaiting_removal') {
    throw conflict(state.settingsPath, 'Begin removal before verifying the settings edit.');
  }
  const settings = readRemovalPaths(state);
  for (const read of settings)
    assertSeparateSettings(ctx.paths, read.path, read.realPath, state.snapshotId);
  if (ctx.settingsPath !== state.settingsPath) {
    assertSeparateSettings(
      ctx.paths,
      ctx.settingsPath,
      settingsTarget(ctx.settingsPath),
      state.snapshotId,
    );
  }
  const referenced = settings.find((read) => referencesHook(read, state));
  if (referenced) {
    throw conflict(
      referenced.realPath,
      'This Claude Code settings file still references the capture hook. Edit the recorded settings file and verify again.',
    );
  }
  for (const path of [ctx.paths.script, ctx.paths.config, ctx.paths.snapshot])
    rmSync(path, { force: true });
  retireSnapshotGeneration(ctx.paths, state.snapshotId);
  removeState(ctx.paths);
}
