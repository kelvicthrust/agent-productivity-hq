import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createHookStore } from '../../src/server/services/hq/hookStore.ts';
import { ASSET, readJson, rig } from '../claudeHooks/helpers.ts';
import { NOW, PORT, WRITE, call, testApp } from './helpers.ts';

const TOKEN = 'c'.repeat(43);
const ADDRESS = { port: PORT, token: TOKEN };
const fixture = (name: string) => join(import.meta.dirname, '../fixtures/claude-hooks', name);

// Background work is part of the wait hooks: there is no separate switch, so whenever the hooks are on a Stop event's task snapshot is
// kept, and turning the hooks off drops everything they reported.

async function setup() {
  const store = createHookStore({ now: () => NOW });
  let delivering = false;
  const r = rig({
    settings: '{"theme":"dark"}',
    extra: {
      onDeliveryChange: (enabled) => {
        delivering = enabled;
        if (!enabled) store.clear();
      },
    },
  });
  const { app } = testApp({
    claudeHooks: r.hooks,
    hookIngest: { token: TOKEN, store, acceptsEvents: () => delivering },
  });
  await r.hooks.listening(ADDRESS);
  const postStop = () =>
    call(app, '/api/hq/hooks/claude', {
      method: 'POST',
      headers: { ...WRITE, authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify({
        hook_event_name: 'Stop',
        session_id: 'test-session',
        background_work: {
          observed_at: NOW,
          tasks: [{ id: 'test-task', type: 'shell', status: 'running' }],
        },
      }),
    });
  return { r, store, postStop, app };
}

describe('Claude Code background work reporting', () => {
  it('has no route of its own and follows the wait hooks', async () => {
    const { r, app, store, postStop } = await setup();
    for (const method of ['GET', 'PUT']) {
      const res = await call(app, '/api/hq/claude-hooks/background-work', {
        method,
        headers: WRITE,
        ...(method === 'PUT' ? { body: '{"enabled":true}' } : {}),
      });
      expect(res.status).toBe(404);
    }

    expect((await postStop()).status).toBe(204);
    expect(store.read().size).toBe(0);

    await r.hooks.set(true);
    expect(readJson(r.hooks.paths.registry)).not.toHaveProperty('backgroundWork');
    expect((await postStop()).status).toBe(204);
    expect(store.read().get('test-session')?.kind).toBe('stop');
    expect(store.readBackground().get('test-session')?.tasks).toEqual([
      { id: 'test-task', type: 'shell', status: 'running' },
    ]);

    await r.hooks.set(false);
    expect(store.readBackground().size).toBe(0);
    expect(store.read().size).toBe(0);
    expect((await postStop()).status).toBe(204);
    expect(store.readBackground().size).toBe(0);
  });

  it('still recognises and removes a registry that an earlier release marked for background work', async () => {
    const { r } = await setup();
    await r.hooks.set(true);
    const registry = readJson(r.hooks.paths.registry) as Record<string, unknown>;
    writeFileSync(
      r.hooks.paths.registry,
      `${JSON.stringify({ ...registry, backgroundWork: true })}\n`,
      { mode: 0o600 },
    );
    expect(await r.hooks.state()).toBe('on');
    await r.hooks.set(false);
    expect(existsSync(r.hooks.paths.registry)).toBe(false);
    expect(await r.hooks.state()).toBe('off');
  });

  it.each(['v1.2.0-hook.txt', 'v1.2.2-hook.txt'])(
    'upgrades the %s script on startup, so reporting starts without repair',
    async (name) => {
      const r = rig({ settings: '{"theme":"dark"}', extra: { assetPath: fixture(name) } });
      await r.hooks.listening(ADDRESS);
      await r.hooks.set(true);
      await r.hooks.close();
      const { script, registry } = r.hooks.paths;
      expect(readFileSync(script)).toEqual(readFileSync(fixture(name)));
      const settings = readFileSync(r.settings);

      const upgraded = r.another({ assetPath: ASSET });
      await upgraded.listening(ADDRESS);
      expect(readFileSync(r.settings)).toEqual(settings);
      expect(readFileSync(script)).toEqual(readFileSync(ASSET));
      expect(readJson(registry)).not.toHaveProperty('backgroundWork');
      expect(await upgraded.state()).toBe('on');
    },
  );

  it('leaves an edited release script for the owner to repair', async () => {
    const r = rig({
      settings: '{"theme":"dark"}',
      extra: { assetPath: fixture('v1.2.2-hook.txt') },
    });
    await r.hooks.listening(ADDRESS);
    await r.hooks.set(true);
    await r.hooks.close();
    const { script, registry } = r.hooks.paths;
    appendFileSync(script, '\n// owner edit\n');
    const edited = readFileSync(script);

    const upgraded = r.another({ assetPath: ASSET });
    await upgraded.listening(ADDRESS);
    expect(readFileSync(script)).toEqual(edited);
    expect(existsSync(registry)).toBe(false);
    expect(await upgraded.state()).toBe('needs_repair');

    const plan = (await upgraded.status()).plans.repair;
    await upgraded.set(true, { preview: plan?.preview ?? '' });
    expect(readFileSync(script)).toEqual(readFileSync(ASSET));
    expect(await upgraded.state()).toBe('on');
  });
});
