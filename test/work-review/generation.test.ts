import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { WorkReviewAccount, WorkReviewState } from '../../src/shared/contracts/work-review.ts';
import { boot, REFRESH_INTERVAL_MS } from '../../src/server/boot.ts';
import type { NetFetch } from '../../src/server/collectors/github/ports.ts';
import { WORK_REVIEW_MODELS_URL, WORK_REVIEW_RESPONSES_URL } from '../../src/server/lib/net.ts';
import { setMeta } from '../../src/server/db/queries/meta.ts';
import { upsertPullRequests } from '../../src/server/db/queries/prs.ts';
import { saveWorkNotes } from '../../src/server/db/queries/work-review.ts';
import {
  collectWorkReviewEvidence,
  preparedWorkNoteKey,
} from '../../src/server/services/work-review/evidence.ts';
import { workReviewKeyring } from '../../src/server/services/work-review/keyring.ts';
import {
  createWorkReviewWorker,
  WorkReviewWorkerError,
  type WorkReviewWorker,
} from '../../src/server/services/work-review/worker.ts';
import { createWorkReviewService } from '../../src/server/services/work-review/service.ts';
import { loadScenario, scriptedAppServer } from '../collectors/chatgpt/scripted.ts';
import { createMemoryKeyring } from '../fixtures/github/scripted-github.ts';
import { gate, scriptedAdapter, succeeds } from '../fixtures/scripted-adapters/scripted.ts';
import {
  call,
  HOST,
  memoryDb,
  memoryLogger,
  NOW,
  tempConfig,
  tempDir,
  testApp,
  TZ,
  WRITE,
} from '../server/helpers.ts';
import { addEvent, addRepo, addSession } from '../server/usage/helpers.ts';

function modelResponse(result: unknown) {
  return new Response(
    'data: ' +
      JSON.stringify({
        type: 'response.completed',
        response: {
          model: 'gpt-6-luna',
          status: 'completed',
          output: [
            {
              type: 'message',
              role: 'assistant',
              content: [{ type: 'output_text', text: JSON.stringify(result) }],
            },
          ],
        },
      }) +
      '\n\n',
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

it('generates a cited non-PR update from a mixed imported session through the normal HTTP path', async () => {
  const home = tempDir();
  const root = join(home, '.claude', 'projects', 'example');
  mkdirSync(root, { recursive: true });
  const source = join(root, 'local-pilot.jsonl');
  const message = (type: string, content: unknown) =>
    JSON.stringify({
      type,
      sessionId: 'local-pilot',
      timestamp: new Date(NOW - 1000).toISOString(),
      message: { role: type, content },
    });
  const body =
    [
      message('user', 'Look into flaky cursor handling in the import job.'),
      message('assistant', [
        {
          type: 'text',
          text: 'Tracing the parser located a cursor reset when the importer resumes after interruption.',
        },
      ]),
      message('user', 'What should I cook for dinner?'),
      message('user', [{ type: 'tool_result', content: 'PRIVATE_TOOL_OUTPUT' }]),
    ].join('\n') + '\n';
  writeFileSync(source, body);
  const db = memoryDb();
  setMeta(db, 'setup_completed_at', '1');
  addSession(db, {
    id: 1,
    provider: 'claude',
    psid: 'local-pilot',
    startedAt: NOW - 10_000,
    kind: 'root',
  });
  addEvent(db, { session: 1, at: NOW - 1000 });
  db.prepare(
    "INSERT INTO source_file(id,source_id,path,size,mtime_ms,head_hash,read_offset,state) VALUES(1,'claude',?,?,1,?,?,'ok')",
  ).run(
    source,
    Buffer.byteLength(body),
    createHash('sha256').update(body).digest('hex'),
    Buffer.byteLength(body),
  );
  db.exec('UPDATE usage_event SET source_file_id=1');
  const requests: string[] = [];
  const note = 'I traced an import failure to its checkpoint logic.';
  const net: NetFetch = async (url, init) => {
    if (url === WORK_REVIEW_MODELS_URL)
      return Response.json({ models: [{ slug: 'gpt-6-luna', visibility: 'list' }] });
    expect(url).toBe(WORK_REVIEW_RESPONSES_URL);
    const payload = JSON.parse(init!.body!) as { input: { content: string }[] };
    const input = payload.input[0]!.content;
    requests.push(input);
    const result =
      requests.length === 1
        ? { notes: [{ kind: 'progress', text: note }] }
        : {
            headline: 'I found why import retries lose their position.',
            ids: ['0'],
            bullets: [{ kind: 'progress', text: note, ids: ['0'] }],
          };
    return modelResponse(result);
  };
  const service = createWorkReviewService({
    db,
    now: () => NOW,
    timezone: TZ,
    local: { home, env: {} },
    worker: createWorkReviewWorker({
      net,
      accessToken: async () => 'synthetic.oauth.grant',
      invalidateAccessToken: async () => {},
    }),
  });
  const { app, entries } = testApp({ db, workReview: service });
  const generate = () =>
    call(app, '/api/work-review/generate', {
      method: 'POST',
      headers: WRITE,
      body: JSON.stringify({ consent: true }),
    });
  expect((await generate()).status).toBe(202);
  await service.idle();
  const report = WorkReviewState.parse(
    await (await call(app, '/api/work-review', { headers: HOST })).json(),
  );
  expect(report.status, report.message ?? '').toBe('idle');
  expect(requests).toHaveLength(2);
  expect(requests[0]).toContain('cook for dinner');
  expect(requests[0]).not.toContain('PRIVATE_TOOL_OUTPUT');
  expect(requests[1]).toContain(note);
  expect(requests[1]).not.toContain('dinner');
  expect(report.review?.bullets).toMatchObject([
    { kind: 'progress', evidence: [{ kind: 'session', id: '1', notes: [note] }] },
  ]);
  const stored = JSON.stringify([
    db.prepare('SELECT * FROM work_review_note').all(),
    db.prepare('SELECT * FROM work_review_version').all(),
    entries,
  ]);
  for (const privateText of [
    'cook for dinner',
    'Look into flaky',
    'Tracing the parser',
    'PRIVATE_TOOL_OUTPUT',
    'synthetic.oauth.grant',
  ])
    expect(stored).not.toContain(privateText);
  expect((await generate()).status).toBe(200);
  expect(requests).toHaveLength(2);
  db.close();
});

it('boot schedules opted-in Work Review after the source refresh finishes', async () => {
  const config = tempConfig();
  const keyring = createMemoryKeyring();
  const releaseImport = gate();
  const adapter = scriptedAdapter('github', [
    async ({ db }) => {
      await releaseImport.promise;
      upsertPullRequests(db, [
        {
          nodeId: 'scheduled-pr',
          repoId: 'me/app',
          number: 5,
          title: 'Repair import retries',
          url: 'https://github.com/me/app/pull/5',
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
      return succeeds({ imported: 1 });
    },
  ]);
  const modelNet = vi.fn<NetFetch>(async (url, init) => {
    if (url === WORK_REVIEW_MODELS_URL)
      return Response.json({ models: [{ slug: 'gpt-6-luna', visibility: 'list' }] });
    expect(url).toBe(WORK_REVIEW_RESPONSES_URL);
    expect(init?.body).toContain('Repair import retries');
    return modelResponse({
      headline: 'I fixed a retry issue in the importer.',
      ids: ['0'],
      bullets: [],
    });
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(NOW);
  let server: Awaited<ReturnType<typeof boot>> | undefined;
  try {
    server = await boot(config, {
      timezone: TZ,
      adapters: [adapter],
      logger: memoryLogger().logger,
      listen: async () => ({ close: (done) => done?.() }),
      workReview: { keyring, modelNet, authNet: vi.fn() },
    });
    const db = server.db!;
    setMeta(db, 'setup_completed_at', '1');
    setMeta(db, 'github_login', 'me');
    addRepo(db, 'me/app');
    const optedIn = await call(server.app, '/api/work-review/automation', {
      method: 'POST',
      headers: WRITE,
      body: JSON.stringify({ enabled: true }),
    });
    expect(optedIn.status).toBe(200);
    expect(modelNet).not.toHaveBeenCalled();
    workReviewKeyring(db, keyring).set(
      'agent-productivity-work-review',
      createHash('sha256').update(config.dataDir).digest('hex'),
      JSON.stringify({
        hostId: 'urn:uuid:12345678-1234-1234-1234-123456789abc',
        profile: { clientId: 'oaiapp_fixture', subject: 'fixture-owner', email: null },
        credentials: {
          access: 'synthetic-test-grant',
          refresh: null,
          accessExpiresAt: NOW + 24 * 3_600_000,
          refreshExpiresAt: NOW + 24 * 3_600_000,
          scopes: ['resource.invoke', 'chatgpt.tokens.use.direct'],
        },
      }),
    );
    await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS);
    expect(adapter.calls).toBe(1);
    expect(modelNet).not.toHaveBeenCalled();

    releaseImport.release();
    await vi.advanceTimersByTimeAsync(1);
    const report = await call(server.app, '/api/work-review', { headers: HOST });
    expect(WorkReviewState.parse(await report.json()).review).toMatchObject({
      version: 1,
      headlineEvidence: [{ id: 'scheduled-pr', kind: 'pr' }],
    });
    expect(modelNet).toHaveBeenCalledTimes(2); // Catalog read and summary.
  } finally {
    releaseImport.release();
    await server?.shutdown();
    vi.useRealTimers();
  }
});

it('uses the Sources-owned Codex account for weekly and manual reviews without rebinding consent', async () => {
  let connectionId: string | null = null;
  const status = vi.fn(async () =>
    connectionId === null
      ? { status: 'sign_in_required' as const }
      : { status: 'connected' as const, connectionId },
  );
  const summarize = vi.fn<WorkReviewWorker['summarize']>();
  const write = vi.fn<NonNullable<WorkReviewWorker['write']>>(async ({ items }) => ({
    summary: { headline: 'I improved the import.', ids: [items[0]!.id], bullets: [] },
    notes: [],
  }));
  const worker = vi.fn(() => ({ extract: vi.fn(), summarize, write }));
  const appServer = scriptedAppServer(loadScenario('chatgpt-with-threads'));
  const server = await boot(tempConfig(), {
    now: () => NOW,
    timezone: TZ,
    scheduler: false,
    logger: memoryLogger().logger,
    listen: async () => ({ close: (done) => done?.() }),
    chatgpt: appServer,
    workReviewCodex: { status, worker },
  });

  try {
    const db = server.db!;
    setMeta(db, 'setup_completed_at', '1');
    setMeta(db, 'github_login', 'me');
    addRepo(db, 'me/app');
    function addPullRequest(number: number) {
      upsertPullRequests(db, [
        {
          nodeId: 'sources-pr-' + number,
          repoId: 'me/app',
          number,
          title: 'Improve imports',
          url: 'https://github.com/me/app/pull/' + number,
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
    }
    addPullRequest(1);
    const post = (path: string, body: object) =>
      call(server.app, path, { method: 'POST', headers: WRITE, body: JSON.stringify(body) });
    const get = (path: string) => call(server.app, path, { headers: HOST });
    const accountPath = '/api/work-review/account';
    const automationPath = '/api/work-review/automation';
    const generatePath = '/api/work-review/generate';
    const choice = { provider: 'chatgpt', source: 'sources' };
    expect(WorkReviewAccount.parse(await (await get(accountPath)).json())).toMatchObject({
      status: 'disconnected',
      providers: [{ ...choice, status: 'disconnected' }],
      legacyGrant: false,
    });
    expect((await post(accountPath + '/connect', {})).status).toBe(400);
    setMeta(db, 'work_review_automatic_refresh', '1');
    expect(await (await get(automationPath)).json()).toEqual({
      enabled: true,
      provider: 'chatgpt',
      source: 'legacy',
      ready: false,
    });
    await post(automationPath, { enabled: false });

    expect(await (await post(automationPath, { enabled: true, ...choice })).json()).toEqual({
      enabled: true,
      ...choice,
      ready: false,
    });
    expect(worker).not.toHaveBeenCalled();
    connectionId = 'fixture-first-account';
    expect((await post('/api/accounts/chatgpt/connect', {})).status).toBe(200);
    expect(WorkReviewAccount.parse(await (await get(accountPath)).json())).toMatchObject({
      status: 'connected',
      providers: [{ ...choice, status: 'connected' }],
    });
    await vi.waitFor(async () => {
      expect(
        WorkReviewState.parse(await (await get('/api/work-review')).json()).review,
      ).toMatchObject({
        headline: 'I improved the import.',
        version: 1,
        headlineEvidence: [{ id: 'sources-pr-1' }],
      });
    });
    expect(worker).toHaveBeenCalledOnce();
    expect(worker).toHaveBeenCalledWith('fixture-first-account');

    connectionId = 'fixture-second-account';
    addPullRequest(2);
    expect(await (await get(automationPath)).json()).toEqual({
      enabled: true,
      ...choice,
      ready: false,
    });
    expect(
      (await post(generatePath, { consent: true, provider: 'chatgpt', source: 'legacy' })).status,
    ).toBe(502);
    expect((await post(generatePath, { consent: true, ...choice })).status).toBe(202);
    await vi.waitFor(async () => {
      expect(
        WorkReviewState.parse(await (await get('/api/work-review')).json()).review?.version,
      ).toBe(2);
    });
    expect(
      (await post(generatePath, { consent: true, ...choice, regenerateVersion: 2 })).status,
    ).toBe(202);
    await vi.waitFor(async () => {
      expect(WorkReviewState.parse(await (await get('/api/work-review')).json())).toMatchObject({
        review: { version: 3 },
        versions: [3, 2, 1],
        changed: false,
      });
    });
    expect(worker).toHaveBeenLastCalledWith('fixture-second-account');
    expect(write).toHaveBeenCalledTimes(3);
    expect(summarize).not.toHaveBeenCalled();
    expect(await (await get(automationPath)).json()).toMatchObject({ ready: false });
    expect((await post('/api/accounts/chatgpt/disconnect', {})).status).toBe(200);
    status.mockClear();
    expect(await (await get(automationPath)).json()).toEqual({ enabled: false });
    expect(WorkReviewAccount.parse(await (await get(accountPath)).json()).status).toBe(
      'disconnected',
    );
    expect(status).not.toHaveBeenCalled();
  } finally {
    await server.shutdown();
  }
});

it('prepares a dense eight-day scope once and saves a cited review from one restricted writer call', async () => {
  const db = memoryDb();
  setMeta(db, 'setup_completed_at', '1');
  setMeta(db, 'github_login', 'me');
  addRepo(db, 'me/app');
  const dayMs = 86_400_000;
  for (let index = 0; index < 495; index++) {
    const at = NOW - (index % 8) * dayMs - 1_000;
    const id = index + 1;
    addSession(db, { id, startedAt: at, name: `Investigate checkpoint ${id}`, repo: 'me/app' });
    addEvent(db, { session: id, at });
  }
  upsertPullRequests(db, [
    {
      nodeId: 'fixture-checkpoint-pr',
      repoId: 'me/app',
      number: 1,
      title: 'Improve import checkpoint handling',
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
  const submitted = gate();
  const release = gate();
  const summarize = vi.fn<WorkReviewWorker['summarize']>();
  const extract = vi.fn<WorkReviewWorker['extract']>();
  const write = vi.fn<NonNullable<WorkReviewWorker['write']>>(async ({ items }) => {
    submitted.release();
    await release.promise;
    const pr = items.find(({ kind }) => kind === 'shipped')!;
    const session = items.find(({ kind }) => kind === 'session')!;
    expect(items.length).toBeLessThanOrEqual(48);
    expect(items.filter(({ kind }) => kind === 'session').length).toBeLessThanOrEqual(12);
    expect(new Set(items.map(({ date }) => date)).size).toBe(8);
    return {
      summary: {
        headline: 'I improved how imports save checkpoints.',
        ids: [pr.id],
        bullets: [
          { kind: 'progress', text: 'I focused on checkpoint investigation.', ids: [session.id] },
        ],
      },
      notes: [
        {
          id: session.id,
          notes: [{ kind: 'progress', text: 'I focused on checkpoint investigation.' }],
        },
      ],
      omissions: { noteGroups: 2, claims: 1 },
    };
  });
  const readAccount = vi.fn(async () => ({
    account: { status: 'connected' as const, message: null, account: null },
    connectionId: 'synthetic-sources-account',
  }));
  const onFailure = vi.fn(() => {
    throw new Error('Synthetic diagnostic sink failure');
  });
  const service = createWorkReviewService({
    db,
    now: () => NOW,
    timezone: TZ,
    onFailure,
    providers: [
      {
        provider: 'chatgpt',
        source: 'sources',
        read: readAccount,
        worker: () => ({ extract, summarize, write }),
      },
    ],
  });
  const filters = { start: '2026-10-28', end: '2026-11-04' };

  try {
    const started = await service.requestGeneration(filters, false, 'chatgpt', 'sources');
    expect(started).toMatchObject({ status: 'running', phase: 'preparing' });
    expect(started.coverage?.join(' ')).toContain('495 session-days');
    await submitted.promise;
    expect(service.read(filters)).toMatchObject({ status: 'running', phase: 'writing' });
    expect(await service.requestGeneration(filters, false, 'chatgpt', 'sources')).toMatchObject({
      status: 'running',
    });
    release.release();
    await service.idle();
    const completed = service.read(filters);
    expect(completed.status, completed.message ?? '').toBe('idle');
    expect(completed.review).toMatchObject({
      version: 1,
      headlineEvidence: [{ id: 'fixture-checkpoint-pr', kind: 'pr' }],
      bullets: [
        { evidence: [{ kind: 'session', notes: ['I focused on checkpoint investigation.'] }] },
      ],
    });
    expect(completed.review?.coverage.join(' ')).toContain('of 495 scoped session-days');
    expect(completed.review?.coverage).toContain(
      'HQ omitted 1 draft claim and 2 session note groups during validation.',
    );
    expect(completed.changed).toBe(false);
    expect(await service.requestGeneration(filters, false, 'chatgpt', 'sources')).toEqual(
      completed,
    );
    expect(readAccount).toHaveBeenCalledOnce();
    expect(write).toHaveBeenCalledOnce();
    expect(extract).not.toHaveBeenCalled();
    expect(summarize).not.toHaveBeenCalled();

    const revising = gate();
    const finishRevision = gate();
    write.mockImplementationOnce(async () => {
      revising.release();
      await finishRevision.promise;
      throw new WorkReviewWorkerError('invalid_output', 'session_notes');
    });
    try {
      await service.requestGeneration(filters, true, 'chatgpt', 'sources', 1);
      await revising.promise;
      expect(service.read(filters)).toMatchObject({ status: 'running', phase: 'writing' });
      expect(service.read(filters, 1)).toEqual(completed);
      finishRevision.release();
      await service.idle();
      expect(service.read(filters)).toMatchObject({
        status: 'failed',
        message: 'HQ couldn’t validate the Work Review response. Try generating it again.',
      });
      expect(onFailure).toHaveBeenCalledExactlyOnceWith({
        stage: 'write',
        code: 'invalid_output',
        outputIssue: 'session_notes',
        elapsedMs: expect.any(Number),
      });
      expect(service.read(filters, 1)).toEqual(completed);
    } finally {
      finishRevision.release();
    }
  } finally {
    release.release();
    await service.close();
  }
});

it('allows retry when evidence is unavailable and keeps evaluated empty scopes empty', async () => {
  const db = memoryDb();
  setMeta(db, 'setup_completed_at', '1');
  addSession(db, { id: 1, provider: 'claude', psid: 'unavailable', startedAt: NOW });
  addEvent(db, { session: 1, at: NOW });
  const write = vi.fn<NonNullable<WorkReviewWorker['write']>>();
  const service = createWorkReviewService({
    db,
    now: () => NOW,
    timezone: TZ,
    providers: [
      {
        provider: 'chatgpt',
        source: 'sources',
        read: async () => ({
          account: { status: 'connected', account: null, message: null },
          connectionId: 'fixture',
        }),
        worker: () => ({ write, extract: vi.fn(), summarize: vi.fn() }),
      },
    ],
  });
  const filters = { start: '2026-11-04', end: '2026-11-04' };
  try {
    await service.requestGeneration(filters, false, 'chatgpt', 'sources');
    await service.idle();
    const result = service.read(filters);
    expect(result).toMatchObject({
      status: 'failed',
      review: null,
      versions: [],
      message: 'HQ found activity for these dates, but no usable evidence for a Work Review.',
    });
    expect(result.empty).toBeUndefined();
    expect(result.coverage?.join(' ')).toContain('1 scoped session-day');
    expect(write).not.toHaveBeenCalled();

    const { sessionDays } = collectWorkReviewEvidence(
      db,
      { ...filters, provider: 'all', author: 'mine', gran: 'day', repos: [], timezone: TZ },
      NOW,
    );
    const [day] = sessionDays;
    expect(day).toBeDefined();
    saveWorkNotes(
      db,
      preparedWorkNoteKey(day!.cacheKey),
      day!.fingerprint,
      day!.sourceHash,
      NOW,
      [],
      false,
    );
    await service.requestGeneration(filters, false, 'chatgpt', 'sources');
    await service.idle();
    expect(service.read(filters)).toMatchObject({
      status: 'idle',
      empty: true,
      review: null,
      versions: [],
      message: 'The selected evidence did not contain a work update for these dates.',
    });
    expect(write).not.toHaveBeenCalled();
  } finally {
    await service.close();
  }
});
