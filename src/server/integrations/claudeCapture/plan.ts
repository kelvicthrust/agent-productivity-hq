import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { topLevelSource } from '../claudeHooks/splice.ts';
import { isRecord } from './files.ts';
import { unsupported } from './errors.ts';
import type { CapturePaths } from './paths.ts';
import { statusLineOf, type Json, type SettingsRead } from './settings.ts';
import type { CaptureState } from './state.ts';
import { buildWrapper, isWrapper, previousCommandOf } from './wrapper.ts';

export type PreviewNote =
  | 'footer_hints_hidden'
  | 'project_status_lines_override'
  | 'previous_status_line_kept'
  | 'compact_usage_line_shown';

export const SAMPLE_STATUS_ROW = '5h 23% · 7d 41%';

export interface CapturePlan {
  action: 'install';
  settingsPath: string;
  resolvedSettingsPath: string;
  settingsFileExists: boolean;
  current: Json | null;
  next: Json;
  wrapperCommand: string;
  previousStatusLine: Json | null;
  previousCommand: string | null;
  notes: PreviewNote[];
  sampleStatusRow: string | null;
  previewDigest: string;
  /** A fingerprint of the whole settings file the plan was read from; the write refuses a file that no longer matches it. */
  settingsHash: string;
  /** The owner's status line exactly as written in that file, when the plan keeps it (so turning off can put back the same text). */
  previousStatusLineSource: string | null;
}

/** A fingerprint of a settings file's text (null: no file). */
export const settingsHashOf = (text: string | null): string =>
  createHash('sha256')
    .update(text === null ? 'absent' : `present:${text}`)
    .digest('hex');

/** A known wrapper is repaired from its saved original, or from the shell fallback if its record was lost. */
function previousOf(current: Json | null, state: CaptureState | null, path: string): Json | null {
  if (current === null) return null;
  const command = current['command'] as string;
  if (!isWrapper(command)) return current;
  if (state?.wrapper === command) return state.previousStatusLine;
  const inside = previousCommandOf(command);
  if (inside === undefined) throw unsupported(path);
  return inside === null ? null : { ...current, command: inside };
}

export function buildPlan({
  read,
  state,
  paths,
  node,
  keepPrepared = false,
}: {
  read: SettingsRead;
  state: CaptureState | null;
  paths: CapturePaths;
  node: string;
  keepPrepared?: boolean;
}): CapturePlan {
  const observed = read.value['statusLine'];
  // A prepared record is reused only while the file still holds the line it was prepared from (or the line it will write): a status
  // line the owner saved since is planned afresh, so the wrapper chains what the owner has now.
  const pending =
    keepPrepared &&
    state?.v === 2 &&
    state.phase === 'awaiting_edit' &&
    state.expectedStatusLine !== null &&
    (isDeepStrictEqual(observed ?? null, state.previousStatusLine) ||
      isDeepStrictEqual(observed, state.expectedStatusLine))
      ? state
      : null;
  const current = pending === null ? statusLineOf(read) : isRecord(observed) ? observed : null;
  const previous =
    pending === null ? previousOf(current, state, read.path) : pending.previousStatusLine;
  const rawCommand = previous === null ? null : (previous['command'] as string);
  const previousCommand = rawCommand !== null && rawCommand.trim() !== '' ? rawCommand : null;
  const wrapperCommand =
    pending?.wrapper ?? buildWrapper({ node, script: paths.script, previousCommand });
  const next: Json = pending?.expectedStatusLine ?? {
    ...(previous ?? { type: 'command' }),
    command: wrapperCommand,
  };
  const notes: PreviewNote[] = ['footer_hints_hidden', 'project_status_lines_override'];
  notes.push(previousCommand === null ? 'compact_usage_line_shown' : 'previous_status_line_kept');

  return {
    action: 'install',
    settingsPath: read.path,
    resolvedSettingsPath: read.realPath,
    settingsFileExists: read.exists,
    current,
    next,
    wrapperCommand,
    previousStatusLine: previous,
    previousCommand,
    notes,
    sampleStatusRow: previousCommand === null ? SAMPLE_STATUS_ROW : null,
    previewDigest: createHash('sha256')
      .update(JSON.stringify([read.path, read.realPath, settingsHashOf(read.text), observed, next]))
      .digest('hex'),
    settingsHash: settingsHashOf(read.text),
    previousStatusLineSource:
      current !== null && isDeepStrictEqual(previous, current)
        ? (topLevelSource(read.text, 'statusLine') ?? null)
        : null,
  };
}
