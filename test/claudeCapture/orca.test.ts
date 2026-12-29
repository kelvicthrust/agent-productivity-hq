import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClaudeCapture } from '../../src/server/integrations/claudeCapture/orca.ts';

// The Orca build's adapter only retires and removes status-line records left by earlier versions. Every record here is
// written by hand in a throwaway folder; nothing reads or writes the real ~/.claude.

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const LEGACY_SCRIPT = '// synthetic legacy hook\n';
const PREVIOUS = { type: 'command', command: 'echo SENTINEL_PREVIOUS' };
const SNAPSHOT = {
  v: 1,
  captured_at: 1_750_000_000,
  five_hour: { used_percentage: 12, resets_at: 4_102_441_200 },
};
const GENERATION = '0123456789abcdef01234567';
const conflict = expect.objectContaining({ code: 'claude_settings_conflict' });

function world() {
  const root = mkdtempSync(join(tmpdir(), 'crew orca '));
  roots.push(root);
  const configDir = join(root, 'Claude Config');
  const dataDir = join(root, 'Application Support', 'agent-productivity');
  mkdirSync(configDir, { recursive: true });
  const settingsPath = join(configDir, 'settings.json');
  const script = join(dataDir, 'claude-statusline.mjs');
  const config = join(dataDir, 'claude-statusline.config.json');
  const snapshot = join(dataDir, 'claude-limits.json');
  const generation = join(dataDir, 'claude-capture', `snapshot.${GENERATION}`);
  const state = join(dataDir, 'claude-capture', 'state.json');
  const wrapper = `: kelvin-agent-crew-hook; node "${script}"`;
  const installed = { type: 'command', command: wrapper };
  const record = {
    v: 1,
    settingsPath,
    node: process.execPath,
    script,
    wrapper,
    previousStatusLine: PREVIOUS,
    backupPath: null,
    installedAt: 1_750_000_000_000,
  };
  const manual = (phase: 'awaiting_edit' | 'active') => ({
    ...record,
    v: 2,
    phase,
    snapshotId: GENERATION,
    settingsRealPath: null as string | null,
    expectedStatusLine: installed,
  });

  return {
    root,
    dataDir,
    settingsPath,
    script,
    config,
    snapshot,
    generation,
    state,
    installed,
    record,
    manual,
    capture: createClaudeCapture({ dataDir, env: { CLAUDE_CONFIG_DIR: configDir }, home: root }),
    /** Lays out what an earlier version left behind: its record, hook files, a private snapshot and the settings. */
    seed(saved: object = record, options: { script?: boolean } = {}) {
      mkdirSync(generation, { recursive: true });
      writeFileSync(state, JSON.stringify(saved));
      if (options.script !== false) writeFileSync(script, LEGACY_SCRIPT);
      writeFileSync(config, '{"previousCommand":"echo SENTINEL_PREVIOUS"}\n');
      const target = 'snapshotId' in saved ? join(generation, 'claude-limits.json') : snapshot;
      writeFileSync(target, JSON.stringify(SNAPSHOT), { mode: 0o600 });
      writeFileSync(settingsPath, JSON.stringify({ statusLine: installed }));
    },
    saved: () => JSON.parse(readFileSync(state, 'utf8')) as Record<string, unknown>,
  };
}

describe('Orca legacy status-line removal', () => {
  it('reaches only the removal modules, with no installer, wrapper or script asset', () => {
    const directory = resolve(import.meta.dirname, '../../src/server/integrations/claudeCapture');
    const reached = new Set<string>();
    const visit = (file: string): void => {
      if (reached.has(file)) return;
      reached.add(file);
      const source = readFileSync(file, 'utf8');
      expect(source).not.toContain('node:child_process');
      for (const [, specifier] of source.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)) {
        const next = resolve(dirname(file), specifier!);
        if (dirname(next) === directory) visit(next);
        else expect(next).not.toContain('claudeCapture');
      }
    };
    visit(join(directory, 'orca.ts'));

    expect([...reached].map((file) => basename(file)).sort()).toEqual([
      'errors.ts',
      'files.ts',
      'orca.ts',
      'paths.ts',
      'quote.ts',
      'revert.ts',
      'settings.ts',
      'snapshot.ts',
      'state.ts',
    ]);
  });

  it('writes nothing when there is no legacy record', async () => {
    const orca = world();
    const retain = vi.fn();
    orca.capture.retire(retain);
    orca.capture.change({ action: 'begin_remove' });
    orca.capture.change({ action: 'verify_remove' });

    await expect(orca.capture.preview('remove')).resolves.toEqual({
      action: 'remove',
      settingsPath: orca.settingsPath,
      files: [],
      backupPath: null,
    });
    expect(orca.capture.removalHealth()).toMatchObject({ state: 'off', recorded: false });
    expect(retain).not.toHaveBeenCalled();
    expect(existsSync(orca.dataDir)).toBe(false);
    expect(existsSync(orca.settingsPath)).toBe(false);
  });

  it('retires a v1 record once, keeping its snapshot, script and settings as they were', () => {
    const orca = world();
    orca.seed();
    const settings = readFileSync(orca.settingsPath, 'utf8');
    const retain = vi.fn();

    orca.capture.retire(retain);
    orca.capture.retire(retain);

    expect(retain).toHaveBeenCalledTimes(1);
    expect(retain).toHaveBeenCalledWith(expect.objectContaining(SNAPSHOT));
    expect(orca.saved()).toMatchObject({ v: 2, phase: 'awaiting_removal', retired: true });
    expect(readFileSync(orca.script, 'utf8')).toBe(LEGACY_SCRIPT);
    expect(readFileSync(orca.settingsPath, 'utf8')).toBe(settings);
    expect(orca.capture.removalHealth()).toEqual({
      phase: 'awaiting_removal',
      state: 'awaiting_removal',
      recorded: true,
      settingsPath: orca.settingsPath,
      backupPath: null,
    });
  });

  it('never installs a script that is missing', () => {
    const orca = world();
    orca.seed(orca.record, { script: false });
    orca.capture.retire();
    expect(orca.saved()).toMatchObject({ retired: true });
    expect(existsSync(orca.script)).toBe(false);
  });

  it('removes its files only after the owner has restored their settings', async () => {
    const orca = world();
    orca.seed();
    await expect(orca.capture.preview('remove')).resolves.toMatchObject({
      files: [{ current: orca.installed, next: PREVIOUS, hookReferenced: true }],
    });
    expect(() => orca.capture.change({ action: 'verify_remove' })).toThrow(conflict);

    orca.capture.change({ action: 'begin_remove' });
    expect(readFileSync(orca.script, 'utf8')).toBe(LEGACY_SCRIPT);
    expect(() => orca.capture.change({ action: 'verify_remove' })).toThrow(conflict);
    expect(existsSync(orca.script)).toBe(true);

    const edited = JSON.stringify({ statusLine: PREVIOUS });
    writeFileSync(orca.settingsPath, edited);
    orca.capture.change({ action: 'verify_remove' });
    orca.capture.change({ action: 'verify_remove' });

    expect(readFileSync(orca.settingsPath, 'utf8')).toBe(edited);
    for (const file of [orca.state, orca.script, orca.config, orca.snapshot]) {
      expect(existsSync(file)).toBe(false);
    }
    expect(orca.capture.removalHealth()).toMatchObject({ state: 'off', recorded: false });
  });

  it('retains a generation snapshot before removal deletes the generation', () => {
    const orca = world();
    orca.seed(orca.manual('active'));
    const retain = vi.fn();
    orca.capture.retire(retain);
    expect(retain).toHaveBeenCalledWith(expect.objectContaining(SNAPSHOT));

    writeFileSync(orca.settingsPath, '{}');
    orca.capture.change({ action: 'verify_remove' });
    expect(existsSync(orca.generation)).toBe(false);
  });

  it('keeps no history for a record that was never verified', () => {
    const orca = world();
    orca.seed(orca.manual('awaiting_edit'));
    const retain = vi.fn();
    orca.capture.retire(retain);
    expect(retain).not.toHaveBeenCalled();
    expect(orca.saved()).toMatchObject({ retired: true });
  });

  it('checks the original settings file after its link is retargeted', async () => {
    const orca = world();
    const first = join(orca.root, 'first.json');
    const second = join(orca.root, 'second.json');
    orca.seed({ ...orca.manual('active'), settingsRealPath: first });
    writeFileSync(first, JSON.stringify({ statusLine: orca.installed }));
    writeFileSync(second, '{}');
    rmSync(orca.settingsPath);
    symlinkSync(second, orca.settingsPath);

    orca.capture.change({ action: 'begin_remove' });
    const preview = await orca.capture.preview('remove');
    expect(preview.files.map((file) => file.hookReferenced)).toEqual([true, false]);
    expect(() => orca.capture.change({ action: 'verify_remove' })).toThrow(conflict);
    expect(existsSync(orca.script)).toBe(true);
  });

  it('refuses settings that link to one of its own capture files', () => {
    const orca = world();
    orca.seed();
    rmSync(orca.settingsPath);
    symlinkSync(orca.config, orca.settingsPath);
    expect(() => orca.capture.change({ action: 'begin_remove' })).toThrow(conflict);
    expect(orca.saved()).toMatchObject({ v: 1 });
  });

  it('leaves everything in place when the record cannot be read', async () => {
    const orca = world();
    orca.seed();
    writeFileSync(orca.state, '{');

    expect(orca.capture.removalHealth()).toMatchObject({
      phase: 'needs_attention',
      state: 'state_unreadable',
    });
    await expect(orca.capture.preview('remove')).rejects.toEqual(conflict);
    expect(() => orca.capture.retire()).toThrow(conflict);
    expect(() => orca.capture.change({ action: 'verify_remove' })).toThrow(conflict);
    expect(readFileSync(orca.state, 'utf8')).toBe('{');
    expect(readFileSync(orca.script, 'utf8')).toBe(LEGACY_SCRIPT);
  });
});
