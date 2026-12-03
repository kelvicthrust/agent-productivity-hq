import {
  chmodSync,
  existsSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { rig } from './helpers.ts';

const beforeSettingsWrite = vi.hoisted(() => vi.fn<() => void>());
const afterSettingsWrite = vi.hoisted(() => vi.fn<() => void>());
const beforeSettingsCommit = vi.hoisted(() => vi.fn<() => void>());

vi.mock(import('../../src/server/integrations/claudeHooks/write.ts'), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    editSettings: async (...[path, edit, options]: Parameters<typeof original.editSettings>) => {
      beforeSettingsWrite();
      const result = await original.editSettings(path, edit, {
        ...options,
        onStep(step, settingsPath) {
          options.onStep?.(step, settingsPath);
          if (step === 'before_commit') beforeSettingsCommit();
        },
      });
      afterSettingsWrite();
      return result;
    },
    editSettingsFiles: async (
      ...[files, plan, options]: Parameters<typeof original.editSettingsFiles>
    ) => {
      beforeSettingsWrite();
      const result = await original.editSettingsFiles(files, plan, {
        ...options,
        onStep(step, settingsPath) {
          options?.onStep?.(step, settingsPath);
          if (step === 'before_commit') beforeSettingsCommit();
        },
      });
      afterSettingsWrite();
      return result;
    },
  };
});

describe('status-line consent at the settings write', () => {
  it('leaves both files untouched if the profile link moves after digest validation', async () => {
    const { capture, root, settingsPath } = rig();
    const originalTarget = join(root, 'original.json');
    const newTarget = join(root, 'new.json');
    const settings = '{"theme":"dark"}\n';
    writeFileSync(originalTarget, settings);
    writeFileSync(newTarget, settings);
    symlinkSync(originalTarget, settingsPath);
    const preview = await capture.preview('install');

    beforeSettingsWrite.mockImplementationOnce(() => {
      rmSync(settingsPath);
      symlinkSync(newTarget, settingsPath);
    });
    const result = await capture.turnOn(preview.previewDigest).catch((error: unknown) => error);

    expect({
      result,
      original: readFileSync(originalTarget, 'utf8'),
      current: readFileSync(newTarget, 'utf8'),
    }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      original: settings,
      current: settings,
    });
  });

  it('uses the same one-time backup when turning on and off through a settings symlink', async () => {
    const { capture, root, settingsPath } = rig();
    const target = join(root, 'dotfiles-settings.json');
    const original = '{"statusLine":{"type":"command","command":"printf owner"}}\n';
    writeFileSync(target, original);
    symlinkSync(target, settingsPath);

    await capture.turnOn((await capture.preview('install')).previewDigest);
    await capture.turnOff();

    expect(readFileSync(settingsPath, 'utf8')).toBe(original);
    expect(readFileSync(`${settingsPath}.agent-productivity-backup`, 'utf8')).toBe(original);
    expect(existsSync(`${target}.agent-productivity-backup`)).toBe(false);
  });

  it('leaves both files untouched if the profile link moves while removal is staged', async () => {
    const { capture, root, settingsPath } = rig();
    const originalTarget = join(root, 'original.json');
    const newTarget = join(root, 'new.json');
    writeFileSync(originalTarget, '{"theme":"dark"}\n');
    symlinkSync(originalTarget, settingsPath);
    await capture.turnOn((await capture.preview('install')).previewDigest);
    const installed = readFileSync(originalTarget, 'utf8');
    writeFileSync(newTarget, installed);

    beforeSettingsCommit.mockImplementationOnce(() => {
      rmSync(settingsPath);
      symlinkSync(newTarget, settingsPath);
    });
    const result = await capture.turnOff().catch((error: unknown) => error);

    expect({
      result,
      original: readFileSync(originalTarget, 'utf8'),
      current: readFileSync(newTarget, 'utf8'),
    }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      original: installed,
      current: installed,
    });
  });

  it('preserves both targets when a moved profile blocks removal from its new target', async () => {
    const { capture, root, settingsPath } = rig();
    const originalTarget = join(root, 'original.json');
    const newTarget = join(root, 'new.json');
    writeFileSync(originalTarget, '{"theme":"dark"}\n');
    symlinkSync(originalTarget, settingsPath);
    await capture.turnOn((await capture.preview('install')).previewDigest);
    const installed = readFileSync(originalTarget, 'utf8');

    writeFileSync(newTarget, installed);
    chmodSync(newTarget, 0o400);
    rmSync(settingsPath);
    symlinkSync(newTarget, settingsPath);

    await expect(capture.turnOff()).rejects.toMatchObject({ code: 'claude_settings_unreadable' });
    expect(readFileSync(newTarget, 'utf8')).toBe(installed);
    expect(readFileSync(originalTarget, 'utf8')).toBe(installed);
  });

  it('preserves both targets when the new profile still runs HQ’s wrapper with an owner edit', async () => {
    const { capture, root, settingsPath } = rig();
    const originalTarget = join(root, 'original.json');
    const newTarget = join(root, 'new.json');
    writeFileSync(originalTarget, '{"theme":"dark"}\n');
    symlinkSync(originalTarget, settingsPath);
    const preview = await capture.preview('install');
    await capture.turnOn(preview.previewDigest);
    const installed = readFileSync(originalTarget, 'utf8');

    const ownerEdit = JSON.stringify({
      theme: 'dark',
      statusLine: { ...preview.next, padding: 4 },
    });
    writeFileSync(newTarget, ownerEdit);
    rmSync(settingsPath);
    symlinkSync(newTarget, settingsPath);

    await expect(capture.turnOff()).rejects.toMatchObject({ code: 'claude_settings_conflict' });
    expect(readFileSync(newTarget, 'utf8')).toBe(ownerEdit);
    expect(readFileSync(originalTarget, 'utf8')).toBe(installed);
  });

  it('reports a settings file that cannot be restored after a later target refuses removal', async () => {
    const { capture, root, settingsPath } = rig();
    const originalTarget = join(root, 'original.json');
    const newTarget = join(root, 'new.json');
    const original = '{"theme":"dark"}\n';
    writeFileSync(originalTarget, original);
    symlinkSync(originalTarget, settingsPath);
    await capture.turnOn((await capture.preview('install')).previewDigest);
    const installed = readFileSync(originalTarget, 'utf8');

    writeFileSync(newTarget, installed);
    rmSync(settingsPath);
    symlinkSync(newTarget, settingsPath);
    beforeSettingsCommit
      .mockImplementationOnce(() => undefined)
      .mockImplementationOnce(() => {
        // A dotfiles edit makes both targets read-only after the first replacement.
        chmodSync(originalTarget, 0o400);
        chmodSync(newTarget, 0o400);
      });

    const error = await capture.turnOff().catch((failure: unknown) => failure);
    expect(readFileSync(originalTarget, 'utf8')).toBe(original);
    expect(readFileSync(newTarget, 'utf8')).toBe(installed);
    // HQ names the file as it recorded it: resolved (on macOS the temporary folder is under /private).
    expect(error).toMatchObject({ details: { settingsPath: realpathSync(originalTarget) } });
    expect(error).not.toMatchObject({ message: expect.stringMatching(/nothing was changed/i) });
  });

  it('refuses to turn on while a capture in another profile is paused, writing nothing', async () => {
    const oldProfile = rig({ settings: 'command-with-padding.json' });
    const { capture } = oldProfile;
    const initial = await capture.preview('install');
    await capture.turnOn(initial.previewDigest);
    capture.change({ action: 'begin_remove' });

    const newProfile = rig({ rawSettings: '{"theme":"dark"}\n' });
    const moved = oldProfile.another({ env: { CLAUDE_CONFIG_DIR: newProfile.configDir } });
    const preview = await moved.preview('install');
    const pausedSettings = oldProfile.readSettingsText();
    const current = newProfile.readSettingsText();

    // Turning on while an earlier capture is paused is refused before anything is written: the owner turns it off first.
    beforeSettingsWrite.mockClear();
    const result = await moved.turnOn(preview.previewDigest).catch((error: unknown) => error);

    expect({
      result,
      old: oldProfile.readSettingsText(),
      current: newProfile.readSettingsText(),
      writes: beforeSettingsWrite.mock.calls.length,
    }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      old: pausedSettings,
      current,
      writes: 0,
    });
  });

  it('leaves both files untouched if the profile link moves while the install is staged', async () => {
    const { capture, root, settingsPath } = rig();
    const originalTarget = join(root, 'original.json');
    const newTarget = join(root, 'new.json');
    const settings = '{"theme":"dark"}\n';
    writeFileSync(originalTarget, settings);
    writeFileSync(newTarget, settings);
    symlinkSync(originalTarget, settingsPath);
    const preview = await capture.preview('install');

    beforeSettingsCommit.mockImplementationOnce(() => {
      rmSync(settingsPath);
      symlinkSync(newTarget, settingsPath);
    });
    const result = await capture.turnOn(preview.previewDigest).catch((error: unknown) => error);

    expect({
      result,
      original: readFileSync(originalTarget, 'utf8'),
      current: readFileSync(newTarget, 'utf8'),
    }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      original: settings,
      current: settings,
    });
  });

  it.each([
    { edit: 'changes the command', command: 'printf updated' },
    { edit: 'only reformats the command', command: 'printf original' },
  ])(
    'restores the latest status line after retrying Turn on when an owner save $edit',
    async ({ command }) => {
      const world = rig({
        rawSettings: '{"statusLine":{"type":"command","command":"printf original"}}\n',
      });
      const { capture } = world;
      const preview = await capture.preview('install');
      const ownerEdit = `{"statusLine": { "type": "command", "command": "${command}" }}\n`;
      beforeSettingsCommit.mockImplementationOnce(() => world.writeSettings(ownerEdit));

      await expect(capture.turnOn(preview.previewDigest)).rejects.toMatchObject({
        code: 'claude_settings_conflict',
      });
      expect(world.readSettingsText()).toBe(ownerEdit);

      const retry = await capture.preview('install');
      expect(retry.current).toMatchObject({ command });
      await capture.turnOn(retry.previewDigest);
      await capture.turnOff();

      expect(world.readSettingsText()).toBe(ownerEdit);
    },
  );

  it('refuses to turn on into a new profile while the old one is paused, committing nothing', async () => {
    const oldProfile = rig({ settings: 'command-with-padding.json' });
    const { capture } = oldProfile;
    await capture.turnOn((await capture.preview('install')).previewDigest);
    capture.change({ action: 'begin_remove' });
    const pausedSettings = oldProfile.readSettingsText();

    const newProfile = rig({ rawSettings: '{"theme":"dark"}\n' });
    const moved = oldProfile.another({ env: { CLAUDE_CONFIG_DIR: newProfile.configDir } });
    const preview = await moved.preview('install');
    const current = newProfile.readSettingsText();

    beforeSettingsCommit.mockClear();
    const result = await moved.turnOn(preview.previewDigest).catch((error: unknown) => error);

    expect({
      result,
      old: oldProfile.readSettingsText(),
      current: newProfile.readSettingsText(),
      commits: beforeSettingsCommit.mock.calls.length,
    }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      old: pausedSettings,
      current,
      commits: 0,
    });
  });

  it('asks to turn off a paused capture first, and turning off restores an original command of true', async () => {
    const original = '{"statusLine": {"type":"command", "command":"true", "padding":2}}\n';
    const world = rig({ rawSettings: original });
    const { capture } = world;
    await capture.turnOn((await capture.preview('install')).previewDigest);
    capture.change({ action: 'begin_remove' });

    const preview = await capture.preview('install');
    await expect(capture.turnOn(preview.previewDigest)).rejects.toMatchObject({
      code: 'claude_settings_conflict',
    });
    await capture.turnOff();
    expect(world.readSettingsText()).toBe(original);
  });

  it.each(['paused', 'active'])(
    'preserves owner edits to a legacy status line with a %s capture record',
    async (phase) => {
      const world = rig({
        rawSettings: '{"statusLine": {"type":"command", "command":"printf owner", "padding":1}}\n',
      });
      const { capture } = world;
      const preview = await capture.preview('install');
      await capture.turnOn(preview.previewDigest);

      // Older records either had only the original and the wrapper or dropped the installed object when pausing.
      const state = JSON.parse(readFileSync(capture.paths.state, 'utf8')) as Record<
        string,
        unknown
      >;
      delete state['previousStatusLineSource'];
      writeFileSync(
        capture.paths.state,
        JSON.stringify(
          phase === 'active'
            ? { ...state, v: 1 }
            : { ...state, phase: 'awaiting_removal', expectedStatusLine: null, retired: true },
        ),
      );
      world.writeSettings({ statusLine: { ...preview.next, padding: 4 } });
      const ownerEdit = world.readSettingsText();

      const restarted = world.another();
      restarted.initialize();
      const result = await restarted.turnOff().catch((error: unknown) => error);

      expect({ result, settings: world.readSettingsText() }).toEqual({
        result: expect.objectContaining({ code: 'claude_settings_conflict' }),
        settings: ownerEdit,
      });
    },
  );

  it('restores the original bytes after an interruption immediately after the settings write', async () => {
    const original = '{"statusLine": {"type":"command", "command":"echo \\u0061"}}\n';
    const world = rig({ rawSettings: original });
    const preview = await world.capture.preview('install');
    let interrupted = false;
    afterSettingsWrite.mockImplementationOnce(() => {
      interrupted = true;
      throw new Error('interrupted after committing settings');
    });
    await expect(world.capture.turnOn(preview.previewDigest)).rejects.toThrow();
    expect(interrupted).toBe(true);

    const restarted = world.another();
    restarted.initialize();
    await restarted.turnOff();

    expect(world.readSettingsText()).toBe(original);
  });

  it('preserves owner edits to the wrapper when turning off after an interrupted install', async () => {
    const world = rig({ settings: 'command-with-padding.json' });
    const preview = await world.capture.preview('install');
    afterSettingsWrite.mockImplementationOnce(() => {
      throw new Error('interrupted after committing settings');
    });
    await expect(world.capture.turnOn(preview.previewDigest)).rejects.toThrow();

    world.writeSettings({
      ...world.readSettingsJson(),
      statusLine: { ...preview.next, padding: 4 },
    });
    const ownerEdit = world.readSettingsText();
    const restarted = world.another();
    restarted.initialize();

    const result = await restarted.turnOff().catch((error: unknown) => error);
    expect({ result, settings: world.readSettingsText() }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      settings: ownerEdit,
    });
  });
});
