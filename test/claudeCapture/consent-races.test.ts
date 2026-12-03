import { readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { rig } from './helpers.ts';

const beforeSettingsWrite = vi.hoisted(() => vi.fn<() => void>());
const afterSettingsWrite = vi.hoisted(() => vi.fn<() => void>());

vi.mock(import('../../src/server/integrations/claudeHooks/write.ts'), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    editSettings: async (...args: Parameters<typeof original.editSettings>) => {
      beforeSettingsWrite();
      const result = await original.editSettings(...args);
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

  it('leaves both profiles untouched when the new profile changes during paused cleanup', async () => {
    const oldProfile = rig({ settings: 'command-with-padding.json' });
    const { capture } = oldProfile;
    const initial = await capture.preview('install');
    await capture.turnOn(initial.previewDigest);
    capture.change({ action: 'begin_remove' });

    const newProfile = rig({ rawSettings: '{"theme":"dark"}\n' });
    const moved = oldProfile.another({ env: { CLAUDE_CONFIG_DIR: newProfile.configDir } });
    const preview = await moved.preview('install');
    const pausedSettings = oldProfile.readSettingsText();
    const ownerEdit = '{"theme":"light","statusLine":{"type":"command","command":"echo new"}}\n';

    beforeSettingsWrite.mockImplementationOnce(() => newProfile.writeSettings(ownerEdit));
    const result = await moved.turnOn(preview.previewDigest).catch((error: unknown) => error);

    expect({
      result,
      old: oldProfile.readSettingsText(),
      current: newProfile.readSettingsText(),
    }).toEqual({
      result: expect.objectContaining({ code: 'claude_settings_conflict' }),
      old: pausedSettings,
      current: ownerEdit,
    });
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
});
