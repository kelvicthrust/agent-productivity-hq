import { once } from 'node:events';
import { duplexPair } from 'node:stream';
import { Hono } from 'hono';
import { expect, it, vi } from 'vitest';
import { createOrcaChannel, orcaSignIns } from '../../src/server/orca-channel.ts';
import type { HttpEnv } from '../../src/server/http/errors.ts';

it.each(['github', 'chatgpt'])(
  'retains the %s login only until the matching flow is settled',
  (account) => {
    const state = orcaSignIns();
    const url = '/api/accounts/' + account + '/connect';
    const expires = Date.now() + 600_000;
    const reply = (value: unknown) => ({ status: 200, body: JSON.stringify(value) });
    state.observe(
      { method: 'POST', url },
      reply({ loginId: 'abc', mode: 'device', expiresAt: new Date(expires).toISOString() }),
    );
    expect(state.deadline()).toBe(expires);
    state.observe({ method: 'GET', url: url + '/old' }, reply({ state: 'expired' }));
    state.observe({ method: 'GET', url: url + '/abc' }, reply({ state: 'pending' }));
    expect(state.deadline()).toBe(expires);
    state.observe({ method: 'GET', url: url + '/abc' }, reply({ state: 'connected' }));
    expect(state.deadline()).toBe(0);
    state.observe({ method: 'POST', url }, reply({ mode: 'existing' }));
    expect(state.deadline()).toBe(0);
  },
);

function fixture() {
  const [socket, panel] = duplexPair();
  const app = new Hono<HttpEnv>();
  const visits: string[] = [];
  app.get('/api/health', (c) => c.json({ status: 'ok', version: '1.2.3', schemaVersion: 1 }));
  app.all('*', (c) => {
    visits.push(c.req.path);
    return c.json({
      host: c.req.header('host'),
      remote: c.env?.remoteOrca,
      guard: c.req.header('x-agent-productivity-request'),
    });
  });
  const trackManagedOperation = vi.fn();
  createOrcaChannel({ app, trackManagedOperation }, socket, 4321, '1.2.3');
  async function call(id: number, request: unknown, remote = false) {
    const reply = once(panel, 'data');
    panel.write(JSON.stringify({ id, version: '1.2.3', remote, request }) + '\n');
    const [result] = await reply;
    return JSON.parse(result.toString());
  }
  return { visits, call, panel, trackManagedOperation };
}

it.each([undefined, '1.0.0'])(
  'rejects a reset from an incompatible panel (%s) before any request',
  async (version) => {
    const { panel, visits, trackManagedOperation } = fixture();
    const ended = once(panel, 'end');
    panel.on('data', () => {});
    panel.write(
      JSON.stringify({
        id: 1,
        ...(version ? { version, remote: true } : {}),
        request: { method: 'POST', url: '/api/setup/reset', body: '{"confirmed":true}' },
      }) + '\n',
    );
    try {
      await new Promise((resolve) => setImmediate(resolve));
      expect(trackManagedOperation).not.toHaveBeenCalled();
      expect(visits).toEqual([]);
      await ended;
    } finally {
      panel.destroy();
    }
  },
);

it('runs authenticated Orca operations through the app with fixed host and guards', async () => {
  const { call, visits, panel, trackManagedOperation } = fixture();
  try {
    const first = await call(1, { method: 'GET', url: '/api/bootstrap' });
    expect(first.status).toBe(200);
    expect(JSON.parse(first.body)).toEqual({ host: '127.0.0.1:4321', remote: false });
    const second = await call(2, { method: 'POST', url: '/api/refresh', body: '{}' });
    expect(JSON.parse(second.body)).toMatchObject({ guard: '1' });
    const login = await call(
      3,
      { method: 'POST', url: '/api/accounts/chatgpt/connect', body: '{}' },
      true,
    );
    expect(JSON.parse(login.body)).toMatchObject({ remote: true, guard: '1' });
    expect(visits).toEqual(['/api/bootstrap', '/api/refresh', '/api/accounts/chatgpt/connect']);
    expect(trackManagedOperation).toHaveBeenCalledTimes(3);
  } finally {
    panel.destroy();
  }
});

it('refuses privileged messages, alternate hosts and repeat ids without forwarding them', async () => {
  const { call, visits, panel } = fixture();
  try {
    for (const [i, url] of [
      '/api/paseo-handoff',
      '/api/hq/hooks/claude',
      'https://bad.test/api/hq',
      '/api/paseo-quota',
    ].entries()) {
      expect(await call(i + 1, { method: 'GET', url })).toEqual({ id: i + 1, error: true });
    }
    const ended = once(panel, 'end');
    panel.write(
      JSON.stringify({
        id: 4,
        version: '1.2.3',
        remote: false,
        request: { method: 'POST', url: '/api/refresh' },
      }) + '\n',
    );
    await ended;
    expect(visits).toEqual([]);
  } finally {
    panel.destroy();
  }
});
