import { describe, expect, it, vi } from 'vitest';
import { ConnectResponse } from '../../../src/shared/contracts/accounts.ts';
import { HOST, NOW, WRITE, testApp } from '../../server/helpers.ts';
import { SENTINEL, accounts, everything } from './helpers.ts';
import { loadScenario, withMethods } from './scripted.ts';

const path = '/api/accounts/chatgpt/connect';
const offer = {
  type: 'chatgptDeviceCode',
  loginId: 'SENTINEL_login',
  verificationUrl: 'https://auth.openai.com/codex/device',
  userCode: 'ABCD-1234',
  accessToken: 'SENTINEL_secret',
};
const device = (changes: Record<string, unknown> = {}) =>
  withMethods(loadScenario('login-ok'), {
    'account/login/start': { result: { ...offer, ...changes } },
  });

function setup(scenario = device(), hold = true) {
  const a = accounts(scenario, { hold });
  const { app, entries } = testApp({ db: a.world.db, chatgpt: a.service });
  const connect = () => app.request(path, { method: 'POST', headers: WRITE }, { remoteOrca: true });
  return { ...a, app, entries, connect };
}

describe('Remote Orca ChatGPT Connect', () => {
  it('reuses an existing sign-in without a challenge', async () => {
    const a = setup(loadScenario('signed-in'));
    expect(await (await a.connect()).json()).toEqual({ mode: 'existing', loginId: null });
    expect(a.world.scripted.children[0]?.methods()).not.toContain('account/login/start');
  });

  it('accepts only trusted dispatch context and still enforces the write guard', async () => {
    const a = setup(loadScenario('login-ok'));
    expect(
      (await a.app.request(path, { method: 'POST', headers: HOST }, { remoteOrca: true })).status,
    ).toBe(403);
    expect(a.world.scripted.launches()).toBe(0);
    const response = await a.app.request(path + '?remoteOrca=true', {
      method: 'POST',
      headers: { ...WRITE, 'x-remote-orca': 'true' },
      body: '{"remoteOrca":true}',
    });
    expect(await response.json()).toMatchObject({ mode: 'browser' });
    expect(a.world.scripted.children[0]?.received.at(-1)?.params).toEqual({ type: 'chatgpt' });
  });

  it.each([true, false])(
    'only returns the code once and waits for matching completion (success %s)',
    async (success) => {
      const a = setup();
      const response = await a.connect();
      expect(response.headers.get('cache-control')).toBe('no-store');
      const body: unknown = await response.json();
      expect(body).toEqual({
        mode: 'device',
        loginId: expect.stringMatching(/^[0-9a-f-]{36}$/),
        userCode: offer.userCode,
        verificationUri: offer.verificationUrl,
        expiresAt: new Date(NOW + 600_000).toISOString(),
      });
      const id = ConnectResponse.parse(body).loginId!;
      const child = a.world.scripted.children[0]!;
      expect(child.received.at(-1)?.params).toEqual({ type: 'chatgptDeviceCode' });
      const method = 'account/login/completed';
      child.emit({ method, params: { loginId: null, success: !success } });
      child.emit({ method, params: { loginId: 'other', success: !success } });
      expect(a.service.poll(id)).toEqual({ state: 'pending' });
      child.emit({ method, params: { loginId: offer.loginId, success, error: 'SENTINEL_detail' } });
      await vi.waitFor(() =>
        expect(a.service.poll(id).state).toBe(success ? 'connected' : 'failed'),
      );
      expect(child.killed).toBe(true);
      expect(a.connected()).toBe(success ? 1 : 0);
      const retained = everything(a.world.db) + JSON.stringify([a.entries, a.service.poll(id)]);
      expect(retained).not.toMatch(SENTINEL);
      expect(retained).not.toContain(offer.userCode);
    },
  );

  it.each([
    { userCode: '' },
    { userCode: 'ABC\n123' },
    { userCode: 'X'.repeat(33) },
    { loginId: null },
    { type: 'chatgpt' },
    { verificationUrl: offer.verificationUrl + '?next=elsewhere' },
    { verificationUrl: 'https://auth.openai.com.example.test/codex/device' },
    { type: 'chatgpt', authUrl: 'https://example.test/callback' },
  ])('rejects unsafe or unsupported offers without a browser fallback (%j)', async (changes) => {
    const a = setup(device(changes));
    const response = await a.connect();
    expect(response.status).toBe(502);
    const text = await response.text();
    expect(text).toMatch(/device sign-in/i);
    expect(text).not.toMatch(SENTINEL);
    expect(text).not.toContain(offer.userCode);
    const child = a.world.scripted.children[0]!;
    expect(
      child.received.filter((r) => r.method === 'account/login/start').map((r) => r.params),
    ).toEqual([{ type: 'chatgptDeviceCode' }]);
    expect(child.killed).toBe(true);
  });

  it('expires an unfinished device login and stops Codex', async () => {
    const a = setup(device(), false);
    const id = ConnectResponse.parse(await (await a.connect()).json()).loginId!;
    await vi.waitFor(() => expect(a.service.poll(id).state).toBe('expired'));
    expect(a.world.scripted.children[0]?.killed).toBe(true);
  });

  it.each(['account/read', 'account/login/start'])(
    'fails closed when Codex rejects %s',
    async (method) => {
      const a = setup(
        withMethods(device(), {
          [method]: { error: { code: -32602, message: 'SENTINEL_private' } },
        }),
      );
      const response = await a.connect();
      expect(response.status).toBe(502);
      const text = await response.text();
      expect(text).toMatch(/data Mac/);
      expect(text).not.toMatch(SENTINEL);
      const child = a.world.scripted.children[0]!;
      expect(child.methods().at(-1)).toBe(method);
      expect(child.killed).toBe(true);
    },
  );

  it('serializes starts with distinct HQ IDs and retires the prior child', async () => {
    const a = setup();
    const [first, second] = await Promise.all([a.connect(), a.connect()]);
    const id = ConnectResponse.parse(await first.json()).loginId!;
    const next = ConnectResponse.parse(await second.json()).loginId!;
    expect(a.service.poll(id).state).toBe('cancelled');
    expect(a.service.poll(next).state).toBe('pending');
    expect(a.world.scripted.children.map((child) => child.killed)).toEqual([true, false]);
    a.service.close();
  });

  it('does not publish a queued login after disconnect', async () => {
    const a = setup();
    const queued = a.service.connect('device');
    a.service.disconnect();
    await expect(queued).rejects.toThrow(/cancelled/);
    expect(a.world.scripted.launches()).toBe(0);
  });

  it('discards an offer arriving after reset and closes its own child', async () => {
    const a = setup(withMethods(device(), { 'account/login/start': 'silent' }));
    const result = a.connect();
    await vi.waitFor(() =>
      expect(a.world.scripted.children[0]?.methods().at(-1)).toBe('account/login/start'),
    );
    const child = a.world.scripted.children[0]!;
    a.service.clearFlows!();
    child.emit({ id: child.received.at(-1)?.id, result: offer });
    const response = await result;
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain(offer.userCode);
    expect(child.killed).toBe(true);
    expect(a.service.status().status).toBe('notconnected');
  });
});
