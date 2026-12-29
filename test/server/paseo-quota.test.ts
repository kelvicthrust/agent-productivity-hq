import { describe, expect, it, vi } from 'vitest';
import { paseoBootDeps } from '../../src/server/paseo-native.ts';
import type { ClaudeAccounts } from '../../src/server/services/claude-account.ts';
import { createPaseoQuotaService } from '../../src/server/services/paseo-quota.ts';
import type { AccountReport } from '../../src/shared/contracts/accounts.ts';
import { HOST, WRITE, call, testApp } from './helpers.ts';

const FETCHED = '2026-11-20T20:00:00.000Z';
const RESET = '2026-11-23T20:00:00.000Z';
const NOW = Date.parse(FETCHED);

const window = (id: string, label: string, usedPct: number) => ({
  id,
  label,
  usedPct,
  resetsAt: RESET,
});

const provider = (providerId: 'codex' | 'claude' | 'antigravity', windows: unknown[]) => ({
  providerId,
  status: 'available',
  fetchedAt: FETCHED,
  windows,
});

const report = (providers: unknown[]) => ({ fetchedAt: FETCHED, providers });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const directClaude: AccountReport = {
  account: 'claude',
  provenance: 'claude_code_oauth',
  unit: 'percent',
  scopeLabel: 'Claude subscription plan limits',
  refreshedAt: FETCHED,
  rateLimits: [
    { limitId: 'five_hour', usedPercent: 15, windowMinutes: 300 },
    { limitId: 'seven_day', usedPercent: 23.4, windowMinutes: 10080, resetsAt: RESET },
    { limitId: 'seven_day_opus', label: 'Weekly Opus', usedPercent: 66, windowMinutes: 10080 },
  ],
};

function setup(host: unknown = report([])) {
  let now = NOW;
  const listUsage = vi.fn<() => Promise<unknown>>().mockResolvedValue(host);
  const checkCodex = vi.fn<() => Promise<AccountReport | null>>().mockResolvedValue(null);
  const checkClaude = vi.fn<() => Promise<AccountReport | null>>().mockResolvedValue(directClaude);
  return {
    listUsage,
    checkCodex,
    checkClaude,
    clock: (value: number) => {
      now = value;
    },
    quota: createPaseoQuotaService({ listUsage, checkCodex, checkClaude, now: () => now }),
  };
}

describe('Paseo weekly quotas', () => {
  it('reads the managed quota through Paseo and keeps explicit checks scoped to one provider', async () => {
    const readPaseo = vi.fn(async () => ({ fetchedAt: FETCHED, providers: [] }));
    const { paseoUsage } = paseoBootDeps(readPaseo);
    const checkCodex = vi.fn(async (): Promise<AccountReport> => ({
      account: 'chatgpt',
      unit: 'percent',
      scopeLabel: 'ChatGPT subscription plan limits',
      refreshedAt: FETCHED,
      rateLimits: [{ limitId: 'weekly', windowMinutes: 10_080, usedPercent: 42, resetsAt: RESET }],
    }));
    const checkClaude = vi.fn(async () => directClaude);
    const quota = createPaseoQuotaService({
      listUsage: paseoUsage!,
      checkCodex,
      checkClaude,
      now: () => NOW,
    });

    expect((await quota.read()).providers).toMatchObject([
      { provider: 'codex', source: null, canCheck: true },
      { provider: 'claude', source: null, canCheck: true },
      { provider: 'antigravity', source: null, canCheck: false },
    ]);
    expect(readPaseo).toHaveBeenCalledWith({ kind: 'usage' });
    expect(checkCodex).not.toHaveBeenCalled();
    expect(checkClaude).not.toHaveBeenCalled();

    expect((await quota.check('claude')).providers[1]).toMatchObject({
      provider: 'claude',
      source: 'direct',
      usedPercent: 23.4,
    });
    expect(checkClaude).toHaveBeenCalledTimes(1);
    expect(checkCodex).not.toHaveBeenCalled();
    expect((await quota.check('codex')).providers[0]).toMatchObject({
      provider: 'codex',
      source: 'direct',
      usedPercent: 42,
    });
    expect(checkCodex).toHaveBeenCalledTimes(1);
    expect(checkClaude).toHaveBeenCalledTimes(1);
  });

  it('reports the Antigravity summary bucket and other weekly buckets from Paseo, leaving short windows out', async () => {
    const { quota } = setup(
      report([
        {
          providerId: 'antigravity',
          status: 'available',
          fetchedAt: FETCHED,
          windows: [
            {
              ...window('five', 'Gemini · 5 hours', 80),
              durationSeconds: 18_000,
              summary: true,
            },
            { ...window('flash', 'Gemini Flash · Weekly', 12), durationSeconds: 604_800 },
            {
              ...window('pro', 'Gemini Pro · Weekly', 41),
              durationSeconds: 604_800,
              summary: true,
            },
            {
              ...window('other', 'Claude and GPT · Weekly', 29),
              durationSeconds: 604_800,
              summary: true,
            },
          ],
        },
      ]),
    );
    expect((await quota.read()).providers[2]).toEqual({
      provider: 'antigravity',
      label: 'Gemini Pro · Weekly',
      source: 'paseo',
      usedPercent: 41,
      refreshedAt: FETCHED,
      resetsAt: RESET,
      stale: false,
      canCheck: false,
      windows: [
        {
          id: 'flash',
          label: 'Gemini Flash · Weekly',
          usedPercent: 12,
          resetsAt: RESET,
          source: 'paseo',
          refreshedAt: FETCHED,
          stale: false,
        },
        {
          id: 'other',
          label: 'Claude and GPT · Weekly',
          usedPercent: 29,
          resetsAt: RESET,
          source: 'paseo',
          refreshedAt: FETCHED,
          stale: false,
        },
      ],
    });
  });

  it('uses the first 604800-second Antigravity window when there is no summary', async () => {
    const { quota } = setup(
      report([
        provider('antigravity', [
          window('unknown', 'Weekly', 90),
          { ...window('flash', 'Gemini Flash', 12), durationSeconds: 604_800 },
          { ...window('pro', 'Gemini Pro', 41), durationSeconds: 604_800 },
        ]),
      ]),
    );
    expect((await quota.read()).providers[2]).toMatchObject({
      provider: 'antigravity',
      usedPercent: 12,
      canCheck: false,
      windows: expect.arrayContaining([expect.objectContaining({ id: 'pro', usedPercent: 41 })]),
    });
  });

  it('makes Antigravity unavailable when its previous Paseo window has expired', async () => {
    const { quota, clock } = setup(
      report([
        provider('antigravity', [
          { ...window('pro', 'Gemini Pro', 41), durationSeconds: 604_800, summary: true },
        ]),
      ]),
    );
    expect((await quota.read()).providers[2]).toMatchObject({ usedPercent: 41, stale: false });

    clock(Date.parse(RESET));
    expect((await quota.read()).providers[2]).toMatchObject({
      provider: 'antigravity',
      source: null,
      usedPercent: null,
      canCheck: false,
    });
  });

  it('makes Antigravity unavailable when Paseo reports an error for its previous reading', async () => {
    const weekly = { ...window('pro', 'Gemini Pro', 41), durationSeconds: 604_800 };
    const { quota, clock, listUsage } = setup(report([provider('antigravity', [weekly])]));
    expect((await quota.read()).providers[2]).toMatchObject({ source: 'paseo', usedPercent: 41 });

    clock(NOW + 60_000);
    listUsage.mockResolvedValueOnce(report([{ ...provider('antigravity', []), status: 'error' }]));
    expect((await quota.read()).providers[2]).toMatchObject({
      source: null,
      usedPercent: null,
      canCheck: false,
      windows: [],
    });
  });

  it('makes Antigravity unavailable when the Paseo usage request fails', async () => {
    const weekly = { ...window('pro', 'Gemini Pro', 41), durationSeconds: 604_800 };
    const { quota, clock, listUsage } = setup(report([provider('antigravity', [weekly])]));
    expect((await quota.read()).providers[2]).toMatchObject({ source: 'paseo', usedPercent: 41 });

    clock(NOW + 60_000);
    listUsage.mockRejectedValueOnce(new Error('Paseo usage request failed'));
    expect((await quota.read()).providers[2]).toMatchObject({
      source: null,
      usedPercent: null,
      canCheck: false,
      windows: [],
    });
  });

  it('promotes a current weekly Antigravity window when the summary window expires', async () => {
    const summaryReset = new Date(NOW + 10_000).toISOString();
    const { quota, clock } = setup(
      report([
        provider('antigravity', [
          {
            ...window('pro', 'Gemini Pro', 41),
            durationSeconds: 604_800,
            summary: true,
            resetsAt: summaryReset,
          },
          { ...window('flash', 'Gemini Flash', 12), durationSeconds: 604_800 },
        ]),
      ]),
    );
    expect((await quota.read()).providers[2]).toMatchObject({
      label: 'Gemini Pro',
      usedPercent: 41,
    });

    clock(Date.parse(summaryReset));
    expect((await quota.read()).providers[2]).toMatchObject({
      label: 'Gemini Flash',
      source: 'paseo',
      usedPercent: 12,
      canCheck: false,
      windows: [],
    });
  });

  it('uses the current weekly window from another Antigravity source when the first source has expired', async () => {
    const expired = new Date(NOW - 1_000).toISOString();
    const { quota } = setup(
      report([
        provider('antigravity', [
          {
            ...window('old-pro', 'Gemini Pro', 65),
            durationSeconds: 604_800,
            summary: true,
            resetsAt: expired,
          },
        ]),
        provider('antigravity', [
          {
            ...window('pro', 'Gemini Pro', 41),
            durationSeconds: 604_800,
            summary: true,
            resetsAt: expired,
          },
          { ...window('flash', 'Gemini Flash', 12), durationSeconds: 604_800 },
        ]),
      ]),
    );

    expect((await quota.read()).providers[2]).toMatchObject({
      label: 'Gemini Flash',
      source: 'paseo',
      usedPercent: 12,
      canCheck: false,
      windows: [],
    });
  });

  it('falls back to the readings HQ saved when Paseo has none, without starting a check', async () => {
    const savedCodex = vi.fn((): AccountReport => ({
      account: 'chatgpt',
      unit: 'percent',
      scopeLabel: 'ChatGPT subscription plan limits',
      refreshedAt: FETCHED,
      rateLimits: [{ limitId: 'weekly', windowMinutes: 10_080, usedPercent: 37, resetsAt: RESET }],
    }));
    const checkCodex = vi.fn(async () => null);
    const checkClaude = vi.fn(async () => null);
    const quota = createPaseoQuotaService({
      listUsage: async () => {
        throw new Error('Paseo is not running');
      },
      checkCodex,
      checkClaude,
      savedCodex,
      savedClaude: () => directClaude,
      now: () => NOW,
    });

    expect((await quota.read()).providers).toMatchObject([
      { provider: 'codex', source: 'saved', usedPercent: 37, canCheck: true },
      {
        provider: 'claude',
        source: 'saved',
        usedPercent: 23.4,
        canCheck: true,
        windows: [{ id: 'seven_day_opus', usedPercent: 66 }],
      },
      { provider: 'antigravity', source: null, usedPercent: null, canCheck: false },
    ]);
    expect(checkCodex).not.toHaveBeenCalled();
    expect(checkClaude).not.toHaveBeenCalled();
  });

  it('prefers a newer saved ChatGPT weekly reading over an older manual check', async () => {
    const manual: AccountReport = {
      account: 'chatgpt',
      unit: 'percent',
      scopeLabel: 'ChatGPT subscription plan limits',
      refreshedAt: FETCHED,
      rateLimits: [{ limitId: 'weekly', windowMinutes: 10_080, usedPercent: 37, resetsAt: RESET }],
    };
    const saved = vi.fn<() => AccountReport | null>().mockReturnValue(null);
    const checkCodex = vi.fn(async () => manual);
    const nextRefresh = new Date(NOW + 60_000).toISOString();
    let now = NOW;
    const quota = createPaseoQuotaService({
      listUsage: async () => report([]),
      checkCodex,
      checkClaude: async () => null,
      savedCodex: saved,
      now: () => now,
    });

    expect((await quota.check('codex')).providers[0]).toMatchObject({ usedPercent: 37 });
    now += 60_000;
    saved.mockReturnValue({
      ...manual,
      refreshedAt: nextRefresh,
      rateLimits: [{ limitId: 'weekly', windowMinutes: 10_080, usedPercent: 42, resetsAt: RESET }],
    });

    expect((await quota.read()).providers[0]).toMatchObject({
      source: 'saved',
      usedPercent: 42,
      refreshedAt: nextRefresh,
    });
    expect(checkCodex).toHaveBeenCalledOnce();
  });

  it('uses only explicit general weekly limits, preserving each scoped weekly limit and its freshness', async () => {
    const { quota, listUsage, checkCodex, checkClaude } = setup(
      report([
        provider('codex', [
          window('unknown_secondary', 'Weekly', 33),
          window('weekly', 'Weekly', 0),
          window('limit:gpt-x:weekly', 'GPT X · Weekly', 47.5),
          window('code_review:weekly', 'Code review · Weekly', 55),
        ]),
        provider('claude', [
          window('five_hour', 'Session', 60),
          window('weekly_model_fable', 'Weekly · Fable', 65),
          window('weekly_surface_desktop', 'Weekly · Desktop', 13),
        ]),
      ]),
    );
    const first = quota.read();
    expect(await quota.read()).toEqual(await first);
    expect(listUsage).toHaveBeenCalledTimes(1);
    expect((await first).providers).toEqual([
      {
        provider: 'codex',
        label: 'Weekly',
        source: 'paseo',
        usedPercent: 0,
        refreshedAt: FETCHED,
        resetsAt: RESET,
        stale: false,
        canCheck: false,
        windows: [
          {
            id: 'limit:gpt-x:weekly',
            label: 'GPT X · Weekly',
            usedPercent: 47.5,
            resetsAt: RESET,
            source: 'paseo',
            refreshedAt: FETCHED,
            stale: false,
          },
          {
            id: 'code_review:weekly',
            label: 'Code review · Weekly',
            usedPercent: 55,
            resetsAt: RESET,
            source: 'paseo',
            refreshedAt: FETCHED,
            stale: false,
          },
        ],
      },
      {
        provider: 'claude',
        label: null,
        source: null,
        usedPercent: null,
        refreshedAt: null,
        resetsAt: null,
        stale: false,
        canCheck: true,
        windows: [
          {
            id: 'weekly_model_fable',
            label: 'Weekly · Fable',
            usedPercent: 65,
            resetsAt: RESET,
            source: 'paseo',
            refreshedAt: FETCHED,
            stale: false,
          },
          {
            id: 'weekly_surface_desktop',
            label: 'Weekly · Desktop',
            usedPercent: 13,
            resetsAt: RESET,
            source: 'paseo',
            refreshedAt: FETCHED,
            stale: false,
          },
        ],
      },
      {
        provider: 'antigravity',
        label: null,
        source: null,
        usedPercent: null,
        refreshedAt: null,
        resetsAt: null,
        stale: false,
        canCheck: false,
        windows: [],
      },
    ]);
    expect(checkCodex).not.toHaveBeenCalled();
    expect(checkClaude).not.toHaveBeenCalled();
  });

  it('drops a Codex check that finishes after ChatGPT was disconnected', async () => {
    const pending = deferred<AccountReport | null>();
    const quota = createPaseoQuotaService({
      listUsage: async () => report([]),
      checkCodex: () => pending.promise,
      checkClaude: async () => null,
      now: () => NOW,
    });
    const checking = quota.check('codex');
    await new Promise((resolve) => setTimeout(resolve, 0));
    quota.forgetCodex();
    pending.resolve({
      account: 'chatgpt',
      unit: 'percent',
      scopeLabel: 'ChatGPT subscription plan limits',
      refreshedAt: FETCHED,
      rateLimits: [{ limitId: 'weekly', windowMinutes: 10_080, usedPercent: 41, resetsAt: RESET }],
    });
    await checking;
    expect((await quota.read()).providers[0]).toMatchObject({ source: null, usedPercent: null });
  });

  it('starts the direct check after a bounded wait when the Paseo read stalls', async () => {
    const stalled = deferred<unknown>();
    const checkClaude = vi.fn(async () => directClaude);
    const quota = createPaseoQuotaService({
      listUsage: () => stalled.promise,
      checkCodex: async () => null,
      checkClaude,
      checkHostWaitMs: 10,
      now: () => NOW,
    });

    expect((await quota.check('claude')).providers[1]).toMatchObject({
      source: 'direct',
      usedPercent: 23.4,
    });
    expect(checkClaude).toHaveBeenCalledOnce();
    stalled.resolve(report([]));
  });

  it('drops a Codex check that was waiting for Paseo when ChatGPT disconnected', async () => {
    const pending = deferred<unknown>();
    const checkCodex = vi.fn(async () => null);
    let connected = true;
    const quota = createPaseoQuotaService({
      listUsage: () => pending.promise,
      checkCodex,
      checkClaude: async () => null,
      codexAllowed: () => connected,
      now: () => NOW,
    });

    const checking = quota.check('codex');
    connected = false;
    quota.forgetCodex();
    connected = true;
    pending.resolve(report([]));

    await checking;
    expect(checkCodex).not.toHaveBeenCalled();
  });

  it('honors an explicit Codex check after reconnect while the old check is still waiting for Paseo', async () => {
    const pending = deferred<unknown>();
    const result = deferred<AccountReport>();
    const checkCodex = vi.fn(() => result.promise);
    let connected = true;
    const quota = createPaseoQuotaService({
      listUsage: () => pending.promise,
      checkCodex,
      checkClaude: async () => null,
      codexAllowed: () => connected,
      now: () => NOW,
    });

    const oldCheck = quota.check('codex');
    connected = false;
    quota.forgetCodex();
    connected = true;
    const newCheck = quota.check('codex');
    pending.resolve(report([]));

    await oldCheck;
    const joinedCheck = quota.check('codex');
    result.resolve({
      account: 'chatgpt',
      unit: 'percent',
      scopeLabel: 'ChatGPT subscription plan limits',
      refreshedAt: FETCHED,
      rateLimits: [{ limitId: 'weekly', windowMinutes: 10_080, usedPercent: 42, resetsAt: RESET }],
    });
    expect((await newCheck).providers[0]).toMatchObject({ source: 'direct', usedPercent: 42 });
    expect((await joinedCheck).providers[0]).toMatchObject({ source: 'direct', usedPercent: 42 });
    expect(checkCodex).toHaveBeenCalledOnce();
  });

  it('checks the requested provider once, re-reading Paseo before any authorized fallback', async () => {
    const { quota, listUsage, checkCodex, checkClaude } = setup();
    await quota.read();
    listUsage.mockResolvedValueOnce(report([provider('claude', [window('weekly', 'Weekly', 50)])]));
    expect((await quota.check('claude')).providers[1]).toMatchObject({
      source: 'paseo',
      usedPercent: 50,
      canCheck: false,
    });
    expect(checkClaude).not.toHaveBeenCalled();
    listUsage.mockResolvedValue(
      report([provider('claude', [window('weekly_model_fable', 'Weekly · Fable', 65)])]),
    );
    const checking = quota.check('claude');
    expect(await quota.check('claude')).toEqual(await checking);
    expect(checkClaude).toHaveBeenCalledOnce();
    expect(checkCodex).not.toHaveBeenCalled();
    expect(listUsage).toHaveBeenCalledTimes(3);
    expect((await checking).providers[1]).toMatchObject({
      source: 'direct',
      usedPercent: 23.4,
      canCheck: true,
      resetsAt: RESET,
      windows: [
        { id: 'weekly_model_fable', source: 'paseo' },
        { id: 'seven_day_opus', source: 'direct' },
      ],
    });
    expect(await quota.read()).toEqual(await checking);
  });

  it('uses the aggregate report time when Paseo omits account timestamps and checks every same-provider report', async () => {
    const { quota, checkCodex } = setup(
      report([
        { providerId: 'codex', status: 'error', windows: [] },
        { providerId: 'codex', status: 'available', windows: [window('weekly', 'Weekly', 48)] },
        {
          providerId: 'codex',
          status: 'available',
          windows: [window('limit:another-account:weekly', 'Another model · Weekly', 15)],
        },
      ]),
    );
    expect((await quota.check('codex')).providers[0]).toMatchObject({
      usedPercent: 48,
      source: 'paseo',
      refreshedAt: FETCHED,
      stale: false,
      canCheck: false,
      windows: [],
    });
    expect(checkCodex).not.toHaveBeenCalled();
  });

  it('keeps cached host data stale on a failure and never falls back during reads', async () => {
    const { quota, listUsage, checkCodex, clock } = setup(
      report([
        provider('codex', [{ id: 'weekly', label: 'Weekly', remainingPct: 20, resetsAt: RESET }]),
      ]),
    );
    expect((await quota.read()).providers[0]).toMatchObject({
      source: 'paseo',
      usedPercent: 80,
      stale: false,
    });
    clock(NOW + 60_000);
    listUsage.mockRejectedValueOnce(new Error('upstream detail'));
    expect((await quota.read()).providers[0]).toMatchObject({
      source: 'paseo',
      refreshedAt: FETCHED,
      stale: true,
      canCheck: true,
    });
    expect(checkCodex).not.toHaveBeenCalled();
    clock(Date.parse(RESET));
    expect((await quota.read()).providers[0]).toMatchObject({ stale: true, canCheck: true });
  });

  it('ignores broken rows and does not use a direct token or legacy history report', async () => {
    const { quota, checkCodex, checkClaude } = setup(
      report([
        null,
        provider('codex', [
          null,
          window('five_hour', 'Weekly', 18),
          window('weekly', 'Weekly', -1),
        ]),
        provider('claude', [window('weekly_model_opus', 'Weekly · Opus', 5)]),
      ]),
    );
    checkCodex.mockResolvedValue({ ...directClaude, account: 'chatgpt', unit: 'tokens' });
    checkClaude.mockResolvedValue({ ...directClaude, provenance: 'claude_statusline' });
    expect((await quota.check('codex')).providers[0]).toMatchObject({
      usedPercent: null,
      source: null,
    });
    expect((await quota.check('claude')).providers[1]).toMatchObject({
      usedPercent: null,
      source: null,
      windows: [{ id: 'weekly_model_opus' }],
    });
  });

  it('discards an in-flight host read and direct result when quota data is cleared', async () => {
    const { quota, listUsage, checkClaude } = setup();
    const first = deferred<unknown>();
    listUsage.mockReturnValueOnce(first.promise);
    const oldCheck = quota.check('claude');
    quota.clear();
    first.resolve(report([provider('codex', [window('weekly', 'Weekly', 50)])]));
    expect((await oldCheck).providers[0]?.usedPercent).toBeNull();
    expect(checkClaude).not.toHaveBeenCalled();

    const directResult = deferred<AccountReport | null>();
    const started = deferred<void>();
    checkClaude.mockImplementationOnce(() => {
      started.resolve();
      return directResult.promise;
    });
    const direct = quota.check('claude');
    await started.promise;
    quota.clear();
    directResult.resolve(directClaude);
    expect((await direct).providers[1]?.usedPercent).toBeNull();
    expect((await quota.read()).providers[1]?.usedPercent).toBeNull();
  });

  it('limits managed direct access to the guarded per-provider action', async () => {
    const { quota, checkCodex, checkClaude } = setup();
    const legacyCheck = vi.fn<ClaudeAccounts['check']>();
    const claude = { check: legacyCheck } as unknown as ClaudeAccounts;
    const { app } = testApp({ paseoQuota: quota, claude });
    const plain = testApp().app;
    const bootstrap = await call(app, '/api/bootstrap', { headers: HOST });
    expect(await bootstrap.json()).toHaveProperty('paseoManaged', true);
    expect((await call(plain, '/api/paseo-quota', { headers: HOST })).status).toBe(404);
    expect((await call(app, '/api/paseo-quota', { headers: HOST })).status).toBe(200);
    expect(
      (
        await call(app, '/api/accounts/claude/plan-limits/check', {
          method: 'POST',
          headers: WRITE,
          body: '{"mode":"refresh"}',
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await call(app, '/api/paseo-quota/claude/check', {
          method: 'POST',
          headers: HOST,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await call(app, '/api/paseo-quota/antigravity/check', {
          method: 'POST',
          headers: WRITE,
          body: '{}',
        })
      ).status,
    ).toBe(404);
    expect(legacyCheck).not.toHaveBeenCalled();
    expect(checkClaude).not.toHaveBeenCalled();
    expect(
      (
        await call(app, '/api/paseo-quota/claude/check', {
          method: 'POST',
          headers: WRITE,
          body: '{}',
        })
      ).status,
    ).toBe(200);
    expect(checkClaude).toHaveBeenCalledOnce();
    expect(checkCodex).not.toHaveBeenCalled();
  });
});
it('keeps direct Claude checks unavailable without a reader', async () => {
  const quota = createPaseoQuotaService({
    listUsage: async () => ({ providers: [] }),
    checkCodex: async () => null,
    now: () => NOW,
  });
  for (const response of [await quota.read(), await quota.check('claude')]) {
    expect(response.providers[1]).toMatchObject({ provider: 'claude', canCheck: false });
    expect(response.providers[0]).toMatchObject({ provider: 'codex', canCheck: true });
  }
});
