import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { UsageCaptureInstallPreview } from '../../src/shared/contracts/accounts.ts';
import { boot, type ListenFn } from '../../src/server/boot.ts';
import { createClaudeCapture } from '../../src/server/integrations/claudeCapture/index.ts';
import { makeHome } from '../integration/import/helpers.ts';
import { runHookScript } from '../claudeCapture/helpers.ts';
import { HOST, NOW, TZ, WRITE, call, memoryLogger, tempConfig, tempDir } from './helpers.ts';

// Claude plan limits through boot: the owner's switch edits only Claude Code's `statusLine`, Claude Code's own status-line input
// (run here through HQ's real script) is the only source of the figures, and nothing reads a credential or makes a request.

const listen: ListenFn = async () => ({ close: (callback) => callback?.() });
const CAPTURE = '/api/accounts/claude/usage-capture';
const WEEK = '/api/overview?start=2026-11-02&end=2026-11-08';
// The hook keeps a window only while its reset is ahead of the real clock (it runs as Claude Code's child, not on the test clock).
const RESET = Math.floor(Date.now() / 1000) + 3 * 86_400;

function world() {
  const root = tempDir();
  const profile = join(root, 'claude config');
  mkdirSync(profile, { recursive: true });
  const config = tempConfig();
  const settingsPath = join(profile, 'settings.json');
  const start = () =>
    boot(config, {
      logger: memoryLogger('debug').logger,
      listen,
      now: () => NOW,
      timezone: TZ,
      scheduler: false,
      local: { env: {}, home: makeHome() },
      claude: { env: { CLAUDE_CONFIG_DIR: profile }, home: root },
    });
  return { config, profile, settingsPath, start };
}

type Server = Awaited<ReturnType<ReturnType<typeof world>['start']>>;

const get = async (server: Server, path: string) =>
  (await call(server.app, path, { headers: HOST })).json() as Promise<Record<string, unknown>>;
const put = (server: Server, json: unknown) =>
  call(server.app, CAPTURE, { method: 'PUT', headers: WRITE, body: JSON.stringify(json) });

async function claudeOf(server: Server) {
  const sources = await get(server, '/api/sources');
  return (sources['accounts'] as Record<string, unknown>[]).find((a) => a['id'] === 'claude')!;
}

describe('Claude plan limits through boot', () => {
  it('turns on after its preview, reads Claude Code’s status-line input and turns off restoring the owner’s line', async () => {
    const w = world();
    const owner = { type: 'command', command: 'printf owner-line', padding: 1 };
    const original = `{
  "theme": "dark",
  "statusLine": { "type":"command", "command":"printf owner\\u002dline", "padding":1 }
}
`;
    writeFileSync(w.settingsPath, original);
    const server = await w.start();
    const fetches: unknown[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (...args: unknown[]) => {
      fetches.push(args[0]);
      return realFetch(...(args as Parameters<typeof fetch>));
    }) as typeof fetch;
    try {
      expect(await claudeOf(server)).toMatchObject({ status: 'notconnected', via: null });

      const preview = UsageCaptureInstallPreview.parse(
        await get(server, `${CAPTURE}/preview?action=install`),
      );
      expect(preview.current).toEqual(owner);
      expect(readFileSync(w.settingsPath, 'utf8')).toBe(original);

      // A fingerprint that is not the preview's is refused and changes nothing.
      expect((await put(server, { action: 'turn_on', confirm: 'f'.repeat(64) })).status).toBe(409);
      expect(readFileSync(w.settingsPath, 'utf8')).toBe(original);

      expect(
        (await put(server, { action: 'turn_on', confirm: preview.previewDigest })).status,
      ).toBe(200);
      const on = JSON.parse(readFileSync(w.settingsPath, 'utf8')) as Record<string, unknown>;
      expect(on['theme']).toBe('dark');
      expect(on['statusLine']).toEqual(preview.next);
      expect(await claudeOf(server)).toMatchObject({
        status: 'connected',
        via: 'statusline',
        captureEnabled: true,
        planLimits: { state: 'unchecked', report: null },
      });

      // What Claude Code pipes to its status line after a reply: the owner's line still prints.
      const hook = await runHookScript(
        w.config.dataDir,
        JSON.stringify({
          rate_limits: {
            five_hour: { used_percentage: 23, resets_at: RESET },
            seven_day: { used_percentage: 62, resets_at: RESET },
          },
        }),
      );
      expect(hook.stdout.toString()).toBe('owner-line');
      expect(await claudeOf(server)).toMatchObject({
        planLimits: {
          state: 'ok',
          report: {
            provenance: 'claude_statusline',
            rateLimits: [
              { limitId: 'five_hour', usedPercent: 23 },
              { limitId: 'seven_day', usedPercent: 62 },
            ],
          },
        },
      });
      const overview = await get(server, WEEK);
      expect(overview['accounts']).toEqual(
        expect.arrayContaining([expect.objectContaining({ account: 'claude' })]),
      );

      expect((await put(server, { action: 'turn_off' })).status).toBe(200);
      expect(readFileSync(w.settingsPath, 'utf8')).toBe(original);
      expect(await claudeOf(server)).toMatchObject({ status: 'notconnected', via: null });
      expect(fetches).toEqual([]);
    } finally {
      globalThis.fetch = realFetch;
      await server.shutdown();
    }
  });

  it('rejects a preview after the settings file changes and preserves the owner’s edit', async () => {
    const w = world();
    writeFileSync(w.settingsPath, '{"theme":"dark"}\n');
    const server = await w.start();
    try {
      const preview = UsageCaptureInstallPreview.parse(
        await get(server, `${CAPTURE}/preview?action=install`),
      );
      const edited = '{"theme":"light"}\n';
      writeFileSync(w.settingsPath, edited);

      const response = await put(server, { action: 'turn_on', confirm: preview.previewDigest });
      expect({ status: response.status, settings: readFileSync(w.settingsPath, 'utf8') }).toEqual({
        status: 409,
        settings: edited,
      });
    } finally {
      await server.shutdown();
    }
  });

  it('requires the preview digest before changing a paused legacy capture', async () => {
    const w = world();
    const capture = createClaudeCapture({
      dataDir: w.config.dataDir,
      env: { CLAUDE_CONFIG_DIR: w.profile },
    });
    writeFileSync(w.settingsPath, '{"theme":"dark"}\n');
    const plan = capture.plan();
    capture.change({ action: 'prepare_install', confirm: plan.previewDigest });
    const pausedSettings = JSON.stringify({ theme: 'dark', statusLine: plan.next });
    writeFileSync(w.settingsPath, pausedSettings);
    capture.change({ action: 'verify_install' });
    capture.change({ action: 'begin_remove' });

    const server = await w.start();
    try {
      expect(await claudeOf(server)).toMatchObject({
        captureHealth: { phase: 'awaiting_removal' },
      });
      const response = await put(server, { action: 'turn_on', confirm: 'f'.repeat(64) });
      expect({ status: response.status, settings: readFileSync(w.settingsPath, 'utf8') }).toEqual({
        status: 409,
        settings: pausedSettings,
      });
      expect(await claudeOf(server)).toMatchObject({
        captureHealth: { phase: 'awaiting_removal' },
      });
    } finally {
      await server.shutdown();
    }
  });

  it('round-trips a Claude Code settings file with a UTF-8 byte-order mark', async () => {
    const w = world();
    const original = '\uFEFF{\r\n  "theme": "dark"\r\n}\r\n';
    writeFileSync(w.settingsPath, original);
    const server = await w.start();
    try {
      const response = await call(server.app, `${CAPTURE}/preview?action=install`, {
        headers: HOST,
      });
      expect(response.status).toBe(200);
      const preview = UsageCaptureInstallPreview.parse(await response.json());
      expect(
        (await put(server, { action: 'turn_on', confirm: preview.previewDigest })).status,
      ).toBe(200);
      expect(readFileSync(w.settingsPath, 'utf8').startsWith('\uFEFF')).toBe(true);
      expect((await put(server, { action: 'turn_off' })).status).toBe(200);
      expect(readFileSync(w.settingsPath, 'utf8')).toBe(original);
    } finally {
      await server.shutdown();
    }
  });

  it('turning off leaves a status line the owner edited, even one that still runs HQ’s script', async () => {
    const w = world();
    writeFileSync(w.settingsPath, '{}\n');
    const server = await w.start();
    try {
      const preview = UsageCaptureInstallPreview.parse(
        await get(server, `${CAPTURE}/preview?action=install`),
      );
      await put(server, { action: 'turn_on', confirm: preview.previewDigest });
      const edited = JSON.stringify({
        statusLine: { type: 'command', command: `${preview.wrapperCommand} | tr a-z A-Z` },
      });
      writeFileSync(w.settingsPath, edited);
      expect((await put(server, { action: 'turn_off' })).status).toBe(409);
      expect(readFileSync(w.settingsPath, 'utf8')).toBe(edited);
    } finally {
      await server.shutdown();
    }
  });

  it('turning off when there was no status line of the owner’s removes the key HQ added', async () => {
    const w = world();
    writeFileSync(w.settingsPath, '{\n  "theme": "dark"\n}\n');
    const server = await w.start();
    try {
      const preview = UsageCaptureInstallPreview.parse(
        await get(server, `${CAPTURE}/preview?action=install`),
      );
      expect(preview.current).toBeNull();
      await put(server, { action: 'turn_on', confirm: preview.previewDigest });
      expect((await put(server, { action: 'turn_off' })).status).toBe(200);
      expect(readFileSync(w.settingsPath, 'utf8')).toBe('{\n  "theme": "dark"\n}\n');
    } finally {
      await server.shutdown();
    }
  });

  it('keeps the switch on across a restart and never edits the settings on start-up', async () => {
    const w = world();
    writeFileSync(w.settingsPath, '{}\n');
    const first = await w.start();
    const preview = UsageCaptureInstallPreview.parse(
      await get(first, `${CAPTURE}/preview?action=install`),
    );
    await put(first, { action: 'turn_on', confirm: preview.previewDigest });
    await first.shutdown();
    const wired = readFileSync(w.settingsPath, 'utf8');
    const second = await w.start();
    try {
      expect(readFileSync(w.settingsPath, 'utf8')).toBe(wired);
      expect(await claudeOf(second)).toMatchObject({ via: 'statusline', captureEnabled: true });
    } finally {
      await second.shutdown();
    }
  });

  it('has no plan-check route any more', async () => {
    const w = world();
    const server = await w.start();
    try {
      const response = await call(server.app, '/api/accounts/claude/plan-limits/check', {
        method: 'POST',
        headers: WRITE,
      });
      expect(response.status).toBe(404);
    } finally {
      await server.shutdown();
    }
  });
});
