import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { boot } from '../../../src/server/boot.ts';
import type { Keyring, NetFetch, NetInit } from '../../../src/server/collectors/github/ports.ts';
import { setMeta } from '../../../src/server/db/queries/meta.ts';
import { upsertPullRequests } from '../../../src/server/db/queries/prs.ts';
import * as authorization from '../../../src/server/integrations/workReviewAuth/index.ts';
import type { WorkReviewAuth } from '../../../src/server/integrations/workReviewAuth/index.ts';
import { listenForWorkReviewCallback } from '../../../src/server/integrations/workReviewAuth/callback.ts';
import {
  WORK_REVIEW_JWKS_URL,
  WORK_REVIEW_MODELS_URL,
  WORK_REVIEW_RESPONSES_URL,
  WORK_REVIEW_REVOKE_URL,
  WORK_REVIEW_TOKEN_URL,
} from '../../../src/server/lib/net.ts';
import { createWorkReviewWorker } from '../../../src/server/services/work-review/worker.ts';
import { createWorkReviewService } from '../../../src/server/services/work-review/service.ts';
import { WorkReviewState } from '../../../src/shared/contracts/work-review.ts';
import { gate } from '../../fixtures/scripted-adapters/scripted.ts';
import {
  call,
  HOST,
  memoryDb,
  memoryLogger,
  NOW,
  tempConfig,
  testApp,
  TZ,
  WRITE,
} from '../helpers.ts';
import { addRepo } from '../usage/helpers.ts';

const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = {
  ...keys.publicKey.export({ format: 'jwk' }),
  alg: 'RS256',
  use: 'sig',
  kid: 'fixture',
};
const signal = () => new AbortController().signal;
const accessToken = 'fixture-access';
const refreshToken = 'fixture-refresh';
const clientId = 'oaiapp_synthetic';
const plan = 'openid resource.invoke chatgpt.tokens.use.direct offline_access';
const services: WorkReviewAuth[] = [];

afterEach(async () => {
  await Promise.all(services.splice(0).map((service) => service.close()));
});

function fixture(realListener = false) {
  let storage: string | null = null;
  let clock = NOW;
  let nonce = '';
  let receive: Parameters<typeof listenForWorkReviewCallback>[0] | null = null;
  const keyring: Keyring = {
    get: () => storage,
    set: (_service, _account, value) => {
      storage = value;
    },
    delete: () => {
      const hadStorage = storage !== null;
      storage = null;
      return hadStorage;
    },
  };
  const calls: { url: string; params: URLSearchParams; init: NetInit | undefined }[] = [];
  const signed = (extra?: Record<string, unknown>) => {
    const head = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'fixture' })).toString(
      'base64url',
    );
    const claims = Buffer.from(
      JSON.stringify({
        iss: 'https://auth.openai.com',
        aud: clientId,
        sub: 'fixture-owner',
        nonce,
        iat: Math.floor(clock / 1000),
        exp: Math.floor(clock / 1000) + 3600,
        email: 'owner@example.test',
        email_verified: true,
        ...extra,
      }),
    ).toString('base64url');
    const data = `${head}.${claims}`;
    return `${data}.${sign('RSA-SHA256', Buffer.from(data), keys.privateKey).toString('base64url')}`;
  };
  const token = (overrides: object = {}) => ({
    access_token: accessToken,
    refresh_token: refreshToken,
    id_token: signed(),
    scope: plan,
    token_type: 'Bearer',
    expires_in: 3600,
    ...overrides,
  });
  const script = {
    code: async () => Response.json(token()),
    refresh: async () =>
      Response.json(token({ access_token: 'rotated-access', refresh_token: 'rotated-refresh' })),
    revoke: async () => new Response(null, { status: 200 }),
  };
  const listen: typeof listenForWorkReviewCallback = async (handler) => {
    receive = handler;
    return {
      uri: 'http://127.0.0.1:1455/auth/callback',
      close: async () => {
        if (receive === handler) receive = null;
      },
    };
  };
  const net: NetFetch = async (url, init) => {
    const params = new URLSearchParams(init?.body);
    calls.push({ url, params, init });
    if (url === WORK_REVIEW_TOKEN_URL) {
      if (params.get('grant_type') === 'authorization_code') return script.code();
      if (params.get('grant_type') === 'refresh_token') return script.refresh();
    }
    if (url === WORK_REVIEW_JWKS_URL) return Response.json({ keys: [jwk] });
    if (url === WORK_REVIEW_REVOKE_URL) return script.revoke();
    throw new Error('Unexpected endpoint');
  };
  const open = (onConnected?: () => void) => {
    const auth = authorization.createWorkReviewAuth({
      keyring,
      storageId: '/example/agent-productivity-data',
      now: () => clock,
      ...(onConnected ? { onConnected } : {}),
      ...(realListener ? {} : { listen }),
      net,
    });
    services.push(auth);
    return auth;
  };
  return {
    open,
    keyring,
    listen,
    net,
    signed,
    token,
    calls,
    script,
    get storage() {
      return storage;
    },
    advance: (milliseconds: number) => {
      clock += milliseconds;
    },
    async begin(auth: WorkReviewAuth, newProfile?: boolean, clear?: () => Promise<void>) {
      const result = await auth.connect(newProfile, clear);
      const url = new URL(result.url);
      return url;
    },
    async callback(authorize: URL, params: Record<string, string> = {}) {
      nonce = authorize.searchParams.get('nonce')!;
      const query = new URLSearchParams({
        state: authorize.searchParams.get('state')!,
        code: 'synthetic-code',
        client_id: clientId,
        ...params,
      });
      if (realListener) return fetch(`${authorize.searchParams.get('redirect_uri')}?${query}`);
      const result = await receive!(query);
      return new Response(result.message, { status: result.status });
    },
  };
}

describe('Work Review ChatGPT authorization', () => {
  it('notifies automatic refresh only after plan-use authorization is saved and visible', async () => {
    const world = fixture();
    const connected = vi.fn(() => expect(auth.status().status).toBe('connected'));
    const auth = world.open(connected);
    world.script.code = async () => Response.json(world.token({ scope: 'openid offline_access' }));
    expect((await world.callback(await world.begin(auth))).status).toBe(200);
    expect(auth.status().status).toBe('needs_consent');
    expect(connected).not.toHaveBeenCalled();

    world.script.code = async () => Response.json(world.token());
    const authorize = await world.begin(auth);
    expect(connected).not.toHaveBeenCalled();
    expect((await world.callback(authorize)).status).toBe(200);
    expect(connected).toHaveBeenCalledOnce();
  });

  it('wakes the booted review worker on the OAuth callback without a scheduled tick', async () => {
    const world = fixture();
    const createAuth = authorization.createWorkReviewAuth;
    const useSyntheticCallback = vi
      .spyOn(authorization, 'createWorkReviewAuth')
      .mockImplementation((options) => createAuth({ ...options, listen: world.listen }));
    const modelNet = vi.fn<NetFetch>(async (url, init) => {
      if (url === WORK_REVIEW_MODELS_URL)
        return Response.json({ models: [{ slug: 'gpt-6-luna', visibility: 'list' }] });
      expect(url).toBe(WORK_REVIEW_RESPONSES_URL);
      expect(init?.body).toContain('Improve the import retry');
      const result = {
        type: 'response.completed',
        response: {
          model: 'gpt-6-luna',
          status: 'completed',
          output: [
            {
              type: 'message',
              role: 'assistant',
              content: [
                {
                  type: 'output_text',
                  text: JSON.stringify({
                    headline: 'I fixed an import retry.',
                    ids: ['0'],
                    bullets: [],
                  }),
                },
              ],
            },
          ],
        },
      };
      return new Response('data: ' + JSON.stringify(result) + '\n\n', {
        headers: { 'content-type': 'text/event-stream' },
      });
    });
    let server: Awaited<ReturnType<typeof boot>> | undefined;
    try {
      const instance = await boot(tempConfig(), {
        now: () => NOW,
        timezone: TZ,
        scheduler: false,
        logger: memoryLogger().logger,
        listen: async () => ({ close: (done) => done?.() }),
        workReview: { keyring: world.keyring, authNet: world.net, modelNet },
      });
      server = instance;
      const db = instance.db!;
      setMeta(db, 'setup_completed_at', '1');
      setMeta(db, 'github_login', 'me');
      addRepo(db, 'me/app');
      upsertPullRequests(db, [
        {
          nodeId: 'callback-pr',
          repoId: 'me/app',
          number: 1,
          title: 'Improve the import retry',
          url: 'https://github.com/me/app/pull/1',
          authorLogin: 'me',
          mergedByLogin: 'me',
          mergedAt: NOW,
          headRef: null,
          baseRef: null,
          mergeCommitSha: null,
          commits: [],
          commitsComplete: true,
        },
      ]);
      const post = (path: string, body: object) =>
        call(instance.app, path, { method: 'POST', headers: WRITE, body: JSON.stringify(body) });
      const optedIn = await post('/api/work-review/automation', { enabled: true });
      expect(optedIn.status).toBe(200);
      const connect = await post('/api/work-review/account/connect', {});
      expect(connect.status).toBe(200);
      expect(modelNet).not.toHaveBeenCalled();
      const { url } = (await connect.json()) as { url: string };
      expect((await world.callback(new URL(url))).status).toBe(200);

      const account = await call(instance.app, '/api/work-review/account', { headers: HOST });
      expect(await account.json()).toMatchObject({ status: 'connected' });
      const automation = await call(instance.app, '/api/work-review/automation', { headers: HOST });
      expect(await automation.json()).toEqual({
        enabled: true,
        provider: 'chatgpt',
        source: 'legacy',
        ready: true,
      });
      await vi.waitFor(async () => {
        const report = await call(instance.app, '/api/work-review', { headers: HOST });
        const state = WorkReviewState.parse(await report.json());
        expect(
          state.review,
          state.message ?? `After ${modelNet.mock.calls.length} model calls`,
        ).toMatchObject({
          version: 1,
          headline: 'I fixed an import retry.',
          headlineEvidence: [{ kind: 'pr', id: 'callback-pr' }],
        });
      });
      expect(modelNet).toHaveBeenCalledTimes(2);
    } finally {
      await server?.shutdown();
      useSyntheticCallback.mockRestore();
    }
  });

  it.each(['catalog', 'inference', 'stream'])(
    'allows sign-in again after the %s confirms a rejected grant',
    async (stage) => {
      const world = fixture();
      const auth = world.open();
      await world.callback(await world.begin(auth));
      const worker = createWorkReviewWorker({
        accessToken: auth.accessToken,
        invalidateAccessToken: (token: string) => auth.invalidateAccessToken(token),
        net: async (url) => {
          if (stage === 'catalog' || (stage === 'inference' && url === WORK_REVIEW_RESPONSES_URL)) {
            return Response.json({ detail: 'rejected' }, { status: 401 });
          }
          if (url === WORK_REVIEW_MODELS_URL) {
            return Response.json({ models: [{ slug: 'gpt-6-luna', visibility: 'list' }] });
          }
          const event = {
            type: 'response.failed',
            response: { error: { code: 'subscription_sharing_invalid_user' } },
          };
          return new Response(`data: ${JSON.stringify(event)}\n\n`, {
            headers: { 'content-type': 'text/event-stream' },
          });
        },
      });
      await expect(
        worker.extract(
          {
            date: '2026-11-24',
            title: 'Prototype report',
            turns: [],
          },
          signal(),
        ),
      ).rejects.toMatchObject({ code: 'sign_in_required' });
      expect(auth.status()).toMatchObject({
        status: 'disconnected',
        account: 'owner@example.test',
      });
      expect(world.storage).not.toContain(accessToken);
      expect(world.storage).not.toContain(refreshToken);
      expect(world.calls.some(({ url }) => url === WORK_REVIEW_REVOKE_URL)).toBe(false);
      const retry = await world.begin(auth);
      expect(retry.searchParams.get('client_id')).toBe(clientId);
      expect((await world.callback(retry)).status).toBe(200);
      expect(auth.status().status).toBe('connected');
    },
  );

  it('offers a new registration after the old account grant and refresh have both expired', async () => {
    const world = fixture();
    const auth = world.open();
    await world.callback(await world.begin(auth));
    await expect(world.begin(auth, true)).rejects.toThrow(/Disconnect/);
    world.advance(31 * 24 * 3600 * 1000);
    expect(auth.status().status).toBe('disconnected');
    const switchAccount = await world.begin(auth, true);
    expect(switchAccount.searchParams.get('client_id')).toBe('dynamic_agent_client');
    expect((await world.callback(switchAccount)).status).toBe(200);
    expect(auth.status().status).toBe('connected');
  });

  it('ignores a rejection for an older token while a fresh grant is being saved', async () => {
    const world = fixture();
    const auth = world.open();
    await world.callback(await world.begin(auth));
    world.advance(3600 * 1000 + 1);
    let finishRefresh!: (value: Response) => void;
    const response = new Promise<Response>((resolve) => {
      finishRefresh = resolve;
    });
    world.script.refresh = () => response;
    const renewal = auth.accessToken(signal());
    const rejection = auth.invalidateAccessToken(accessToken);
    finishRefresh(
      Response.json(
        world.token({ access_token: 'rotated-access', refresh_token: 'rotated-refresh' }),
      ),
    );
    expect(await renewal).toBe('rotated-access');
    await rejection;
    expect(auth.status().status).toBe('connected');
    expect(await auth.accessToken(signal())).toBe('rotated-access');
  });

  it('completes synthetic OAuth through the real loopback listener when the environment allows sockets', async (context) => {
    const probe = await listenForWorkReviewCallback(async () => ({
      status: 200,
      message: '',
    })).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EPERM' && error.code !== 'EACCES') throw error;
      context.skip('The sandbox refuses loopback sockets.');
      return null;
    });
    if (!probe) return;
    await probe.close();

    const world = fixture(true);
    const auth = world.open();
    const authorize = await world.begin(auth);
    const response = await world.callback(authorize);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(await response.text()).toContain('sign-in is complete');
    expect(auth.status().status).toBe('connected');
  });

  it('registers from the exact loopback callback and reuses the verified owner after restart', async () => {
    const world = fixture();
    const auth = world.open();
    expect(auth.status()).toMatchObject({ status: 'disconnected' });
    expect(world.storage).toBeNull();
    let cleared = 0;
    const clear = async () => {
      cleared++;
    };
    const authorize = await world.begin(auth, false, clear);
    expect(cleared).toBe(1);
    expect(auth.status()).toMatchObject({ status: 'pending' });
    expect(authorize.origin + authorize.pathname).toBe(
      'https://auth.openai.com/api/accounts/authorize',
    );
    expect(authorize.searchParams.get('client_id')).toBe('dynamic_agent_client');
    expect(authorize.searchParams.get('redirect_uri')).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/,
    );
    expect(authorize.searchParams.get('ext_agent_host_id')).toMatch(/^urn:uuid:/);
    expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authorize.searchParams.get('scope')?.split(' ')).toContain('chatgpt.tokens.use.direct');
    expect((await world.callback(authorize, { state: 'unrelated' })).status).toBe(400);
    expect(world.calls).toHaveLength(0);
    expect(auth.status()).toMatchObject({ status: 'pending' });
    const result = await world.callback(authorize);
    expect(result.status).toBe(200);
    expect(await result.text()).not.toContain(accessToken);
    expect(auth.status()).toEqual({
      status: 'connected',
      account: 'owner@example.test',
      message: null,
    });
    const grant = world.calls[0]!.params;
    expect(grant.get('resource')).toBe('https://api.openai.com/v1');
    expect(grant.get('client_id')).toBe(clientId);
    expect(grant.get('redirect_uri')).toBe(authorize.searchParams.get('redirect_uri'));
    expect(grant.get('client_secret')).toBe(null);
    expect(createHash('sha256').update(grant.get('code_verifier')!).digest('base64url')).toBe(
      authorize.searchParams.get('code_challenge'),
    );
    await auth.close();
    const restart = world.open();
    expect(await restart.accessToken(signal())).toBe(accessToken);
    const next = await world.begin(restart, false, clear);
    expect(cleared).toBe(1);
    expect(next.searchParams.get('client_id')).toBe(clientId);
    expect(next.searchParams.get('ext_agent_host_id')).toBe(
      authorize.searchParams.get('ext_agent_host_id'),
    );
    expect(next.searchParams.has('id_token_hint')).toBe(false);
    expect(next.searchParams.has('agent_name_hint')).toBe(false);
    expect(next.searchParams.get('state')).not.toBe(authorize.searchParams.get('state'));
  });

  it('keeps identity after plan consent is missing and consumes denial or expiration without an exchange', async () => {
    const world = fixture();
    world.script.code = async () => Response.json(world.token({ scope: 'openid offline_access' }));
    const auth = world.open();
    const attempt = await world.begin(auth);
    expect((await world.callback(attempt)).status).toBe(200);
    expect(auth.status().status).toBe('needs_consent');
    await expect(auth.accessToken(signal())).rejects.toThrow('Enable ChatGPT plan usage');

    const consent = await world.begin(auth);
    expect(consent.searchParams.get('prompt')).toBe('consent');
    const denial = await world.callback(consent, {
      error: 'access_denied',
      error_description: 'sensitive-message',
    });
    expect(denial.status).toBe(400);
    expect(await denial.text()).not.toContain('sensitive-message');
    expect(auth.status()).toMatchObject({
      status: 'needs_consent',
      message: 'ChatGPT did not grant access.',
    });
    const expired = await world.begin(auth);
    world.advance(5 * 60 * 1000);
    const result = await world.callback(expired);
    expect(result.status).toBe(400);
    expect(await result.text()).toContain('expired');
    expect(world.calls.map(({ url }) => url)).toEqual([
      WORK_REVIEW_TOKEN_URL,
      WORK_REVIEW_JWKS_URL,
    ]);
  });

  it.each(['nonce', 'aud', 'signature'])(
    'rejects an untrusted ID token (%s) without persisting the grant',
    async (failure) => {
      const world = fixture();
      world.script.code = async () => {
        const claims =
          failure === 'nonce'
            ? { nonce: 'unrelated' }
            : failure === 'aud'
              ? { aud: 'different-client' }
              : {};
        const signedToken = world.signed(claims);
        return Response.json(
          world.token({
            id_token:
              failure === 'signature'
                ? signedToken.replace(/[^.]+$/, 'bad-signature')
                : signedToken,
          }),
        );
      };
      const auth = world.open();
      const result = await world.callback(await world.begin(auth));
      expect(result.status).toBe(400);
      expect(auth.status().status).toBe('disconnected');
      expect(world.storage).not.toContain(refreshToken);
      expect(world.calls.at(-1)?.params.get('token')).toBe(refreshToken);
    },
  );

  it('returns the local sign-out warning even when the Sources account remains connected', async () => {
    const world = fixture();
    const auth = world.open();
    await world.callback(await world.begin(auth));
    world.script.revoke = async () => new Response(null, { status: 503 });
    const db = memoryDb();
    const workReview = createWorkReviewService({
      db,
      timezone: TZ,
      now: () => NOW,
      providers: [
        {
          provider: 'chatgpt',
          source: 'sources',
          read: async () => ({
            account: { status: 'connected', account: null, message: null },
            connectionId: 'fixture',
          }),
          worker: () => {
            throw new Error('Disconnect must not generate a review');
          },
        },
      ],
    });
    const { app } = testApp({ db, workReview, reviewAuth: auth });
    try {
      const response = await call(app, '/api/work-review/account/disconnect', {
        method: 'POST',
        headers: WRITE,
        body: '{}',
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        status: 'disconnected',
        message: expect.stringContaining('did not confirm revocation'),
      });
      const accounts = await call(app, '/api/work-review/account', { headers: HOST });
      expect(await accounts.json()).toMatchObject({ status: 'connected', legacyGrant: false });
    } finally {
      db.close();
    }
  });

  it('rejects a concurrent automation opt-in until explicit disconnect finishes revoking access', async () => {
    const world = fixture();
    const auth = world.open();
    await world.callback(await world.begin(auth));
    const db = memoryDb();
    const { app } = testApp({ db, reviewAuth: auth });
    setMeta(db, 'setup_completed_at', '1');
    const automationPath = '/api/work-review/automation';
    const disconnectPath = '/api/work-review/account/disconnect';
    const post = async (path: string, body: object) =>
      call(app, path, { method: 'POST', headers: WRITE, body: JSON.stringify(body) });
    const preference = async () => (await call(app, automationPath, { headers: HOST })).json();
    const revokeStarted = gate();
    const releaseRevoke = gate();
    world.script.revoke = async () => {
      revokeStarted.release();
      await releaseRevoke.promise;
      return new Response(null, { status: 200 });
    };

    let disconnect: Promise<Response> | undefined;
    try {
      expect((await post(automationPath, { enabled: true })).status).toBe(200);
      disconnect = post(disconnectPath, {});
      await revokeStarted.promise;
      expect(await preference()).toEqual({ enabled: false });
      expect((await post(disconnectPath, {})).status).toBe(502);
      const conflict = await post(automationPath, { enabled: true });
      expect(conflict.status).toBe(409);
      expect(await conflict.json()).toMatchObject({
        error: { code: 'refresh_running', retryable: true },
      });
      expect(await preference()).toEqual({ enabled: false });

      releaseRevoke.release();
      expect((await disconnect).status).toBe(200);
      expect(await preference()).toEqual({ enabled: false });
      expect((await post(automationPath, { enabled: true })).status).toBe(200);
      expect(await preference()).toEqual({ enabled: true });
    } finally {
      releaseRevoke.release();
      await disconnect;
      db.close();
    }
  });

  it('serializes refreshing and revokes the replacement after denying access during disconnect', async () => {
    const world = fixture();
    const auth = world.open();
    await world.callback(await world.begin(auth));
    world.advance(3600 * 1000 + 1);
    let resume!: (response: Response) => void;
    const gate = new Promise<Response>((resolve) => {
      resume = resolve;
    });
    world.script.refresh = () => gate;
    const first = auth.accessToken(signal()).catch((err: unknown) => err);
    const second = auth.accessToken(signal()).catch((err: unknown) => err);
    expect(
      world.calls.filter(({ params }) => params.get('grant_type') === 'refresh_token'),
    ).toHaveLength(1);

    let cancelled = false;
    const disconnect = auth.disconnect(async () => {
      expect(auth.status().status).toBe('disconnected');
      await expect(auth.accessToken(signal())).rejects.toThrow('Sign in with ChatGPT');
      cancelled = true;
    });
    resume(
      Response.json(
        world.token({ access_token: 'rotated-access', refresh_token: 'rotated-refresh' }),
      ),
    );
    expect(await first).toBeInstanceOf(Error);
    expect(await second).toBeInstanceOf(Error);
    expect(await disconnect).toMatchObject({ status: 'disconnected' });
    expect(cancelled).toBe(true);
    expect(world.calls.at(-1)?.url).toBe(WORK_REVIEW_REVOKE_URL);
    expect(world.calls.at(-1)?.params.get('token')).toBe('rotated-refresh');
    expect(world.storage).not.toContain('rotated-refresh');
    expect(world.storage).toContain(clientId);
    await auth.reset();
    expect(world.storage).toBeNull();
  });

  it('clears rejected refresh credentials but keeps the registration for sign-in', async () => {
    const world = fixture();
    const auth = world.open();
    await world.callback(await world.begin(auth));
    world.advance(3600 * 1000 + 1);
    world.script.refresh = async () =>
      Response.json({ error: 'invalid_grant', details: refreshToken }, { status: 400 });
    await expect(auth.accessToken(signal())).rejects.toThrow('expired');
    expect(auth.status()).toMatchObject({ status: 'disconnected' });
    expect(world.storage).not.toContain(refreshToken);
    const next = await world.begin(auth);
    expect(next.searchParams.get('client_id')).toBe(clientId);
  });
});
