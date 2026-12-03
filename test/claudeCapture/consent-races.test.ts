import { readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
    editSettingsFiles: async (...args: Parameters<typeof original.editSettingsFiles>) => {
      beforeSettingsWrite();
      const result = await original.editSettingsFiles(...args);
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
