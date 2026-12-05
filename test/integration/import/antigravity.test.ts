import { mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { createAntigravityAdapter } from '../../../src/server/collectors/antigravity/adapter.ts';
import { transcriptPath } from '../../../src/server/collectors/antigravity/discovery.ts';
import { createPaseoAdapter } from '../../../src/server/collectors/paseo/index.ts';
import { summarizeActivity } from '../../../src/server/db/queries/antigravity.ts';
import { joinPaseoSessions } from '../../../src/server/db/queries/paseo.ts';
import { getSourceState } from '../../../src/server/db/queries/sources.ts';
import {
  buildModels,
  buildOverview,
  buildRecords,
  buildSeries,
} from '../../../src/server/services/metrics.ts';
import { runRetention } from '../../../src/server/services/retention.ts';
import { buildSources } from '../../../src/server/services/sources.ts';
import {
  buildCategories,
  buildGroups,
  buildRoots,
  resolveUsageScope,
} from '../../../src/server/services/usage.ts';
import { daemonWith } from '../../collectors/paseo/helpers.ts';
import { tempDir } from '../../server/helpers.ts';
import { addEvent, addSession } from '../../server/usage/helpers.ts';
import { everythingStored, FORBIDDEN, startMachine, T0, TZ } from './helpers.ts';

const id = '12345678-1234-1234-1234-123456789abc';
const old = T0 - 10_000;

function line(step: number, at: number, extra: Record<string, unknown> = {}): string {
  return (
    JSON.stringify({
      step_index: step,
      created_at: new Date(at).toISOString(),
      input_tokens: 4,
      output_tokens: 11,
      cache_read_tokens: 60,
      model: 'fixture-model',
      content: 'never persist this fixture text',
      ...extra,
    }) + '\n'
  );
}

function workspace() {
  const home = tempDir();
  const file = transcriptPath(join(home, '.gemini', 'antigravity-cli', 'brain', id));
  mkdirSync(dirname(file), { recursive: true });
  const machine = startMachine({ home, wrap: () => [createAntigravityAdapter(home, TZ)] });
  return { file, machine };
}

it('refreshes retained CLI activity and replaces a rewritten snapshot without touching Codex or Claude usage', async () => {
  const { file, machine } = workspace();
  const { db } = machine;
  const events = () =>
    db
      .prepare('SELECT step_index, occurred_at FROM antigravity_activity ORDER BY step_index')
      .all();
  try {
    const baseline = line(5, old) + line(6, T0);
    writeFileSync(file, baseline);
    expect((await machine.refresh()).sources['antigravity']).toEqual({
      state: 'succeeded',
      imported: 1,
      duplicatesSkipped: 0,
      unreadable: 0,
    });
    expect(events()).toEqual([
      { step_index: 5, occurred_at: old },
      { step_index: 6, occurred_at: T0 },
    ]);
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({
      state: 'succeeded',
      duplicatesSkipped: 1,
    });

    machine.tick(1_000);
    const replacement = line(5, T0 + 1000);
    writeFileSync(file, replacement);
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({
      state: 'succeeded',
      imported: 0,
    });
    expect(events()).toEqual([{ step_index: 5, occurred_at: T0 + 1000 }]);
    expect(readFileSync(file, 'utf8')).toBe(replacement);
    expect(
      db.prepare('SELECT provider, provider_session_id, kind, repo_id FROM session').all(),
    ).toEqual([
      { provider: 'antigravity', provider_session_id: id, kind: 'unknown', repo_id: null },
    ]);
    expect(db.prepare('SELECT * FROM usage_event').all()).toEqual([]);
    expect(summarizeActivity(db)).toEqual({
      sessions: 1,
      oldest: T0 + 1_000,
      verified: T0 + 1_000,
      stale: 0,
    });
    expect(getSourceState(db, 'antigravity')?.lastAttemptResult).toBe('succeeded');

    runRetention(db, { nowMs: T0 + 368 * 86_400_000, timezone: TZ });
    expect(events()).toEqual([]);
    expect(db.prepare('SELECT * FROM antigravity_snapshot').all()).toEqual([]);
    expect(db.prepare('SELECT * FROM session').all()).toEqual([]);
  } finally {
    machine.close();
  }
});

it('keeps the entire last good snapshot when a replacement is incomplete, ambiguous or linked', async () => {
  const { file, machine } = workspace();
  try {
    const baseline = line(5, old);
    writeFileSync(file, baseline);
    await machine.refresh();
    machine.tick(1_000);
    for (const invalid of [line(7, T0) + '{', line(7, T0) + line(7, T0 + 500), '\n']) {
      writeFileSync(file, invalid);
      expect((await machine.refresh()).sources['antigravity']).toMatchObject({
        state: 'failed',
        unreadable: 1,
      });
      expect(summarizeActivity(machine.db)).toEqual({
        sessions: 1,
        oldest: old,
        verified: T0,
        stale: 1,
      });
    }
    const external = join(tempDir(), 'unrelated.jsonl');
    writeFileSync(external, line(7, T0));
    renameSync(file, `${file}.archived`);
    symlinkSync(external, file);
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({
      state: 'failed',
      unreadable: 1,
    });
    expect(summarizeActivity(machine.db)).toEqual({
      sessions: 1,
      oldest: old,
      verified: T0,
      stale: 1,
    });

    renameSync(`${file}.archived`, file);
    writeFileSync(file, baseline);
    await machine.refresh();
    expect(summarizeActivity(machine.db)).toEqual({
      sessions: 1,
      oldest: old,
      verified: T0 + 1_000,
      stale: 0,
    });

    writeFileSync(
      file,
      `${JSON.stringify({
        step_index: 1,
        created_at: new Date(old).toISOString(),
        type: 'SYSTEM_MESSAGE',
        source: 'SYSTEM',
        status: 'DONE',
        content: 'metadata-only rewrite',
      })}\n`,
    );
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(summarizeActivity(machine.db)).toEqual({
      sessions: 0,
      oldest: null,
      verified: null,
      stale: 0,
    });
  } finally {
    machine.close();
  }
});

it('reports recorded input and output with cache reads apart, per scope, and no activity as a Codex or Claude figure', async () => {
  const { file, machine } = workspace();
  const { db } = machine;
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
  try {
    const absent = buildOverview(db, filters, ctx);
    expect(absent.kpis.rootSessions).toEqual({ value: null });
    expect(absent.kpis.childAgents).toEqual({ value: null });

    writeFileSync(file, line(5, old) + line(6, T0, { model: undefined }));
    await machine.refresh();
    const scope = resolveUsageScope(db, filters, ctx);
    const activity = { coverage: 'partial', coveredFrom: '2026-11-05', sessions: 1 };
    expect(buildSources(db, { timezone: TZ, now: () => T0 }).sources).toContainEqual(
      expect.objectContaining({ id: 'antigravity', hasRetainedData: true, sessions: 1 }),
    );
    // Two steps of 4 input, 11 output and 60 cache reads: the total is input + output only.
    expect(buildCategories(db, scope, ctx)).toEqual({
      scope,
      paseoNote: null,
      antigravity: { ...activity, input: 8, output: 22, cacheRead: 120, total: 30 },
    });
    expect(buildOverview(db, filters, ctx)).toMatchObject({
      antigravity: activity,
      kpis: {
        localTokens: {
          antigravity: { coverage: 'partial', value: 30, coveredFrom: '2026-11-05' },
        },
        rootSessions: {
          value: 0,
          unknownRelationship: 1,
          crew: [],
          note: 'From retained Antigravity CLI records',
        },
        childAgents: {
          value: 0,
          paseo: 0,
          native: 0,
          crew: [],
          note: 'From retained Antigravity CLI records',
        },
      },
      repoRows: [expect.objectContaining({ group: 'unknown', tokens: { antigravity: 30 } })],
    });
    // Dates before retained CLI coverage stay unavailable (null), never counted as zero.
    const beforeHistory = buildOverview(
      db,
      { start: '2026-11-01', end: '2026-11-01', provider: 'antigravity' },
      ctx,
    );
    expect(beforeHistory.kpis.rootSessions).toEqual({ value: null });
    expect(beforeHistory.kpis.childAgents).toEqual({ value: null });
    expect(buildSeries(db, filters, ctx)).toMatchObject({
      antigravity: activity,
      buckets: [
        { tokens: { antigravity: 30 }, usage: { antigravity: 'partial', rail: 'partial' } },
      ],
    });
    expect(buildModels(db, filters, ctx)).toEqual({
      antigravity: {
        ...activity,
        rows: [
          { model: 'fixture-model', tokens: 15, sessions: 1, sharePercent: 50 },
          { model: 'unknown', tokens: 15, sessions: 1, sharePercent: 50 },
        ],
      },
    });
    expect(buildGroups(db, scope, ctx).groups).toEqual([
      expect.objectContaining({
        key: '__unknown',
        roots: 0,
        sessions: 1,
        tokens: { antigravity: 30 },
      }),
    ]);
    expect(buildRoots(db, scope, { groupKey: '__unknown', limit: 15 }).unknownRelationship).toEqual(
      [
        expect.objectContaining({
          provider: 'antigravity',
          kind: 'unknown',
          tokens: 30,
          model: 'fixture-model',
        }),
      ],
    );
    const records = buildRecords(db, filters, { limit: 30 }, ctx);
    expect(records).toMatchObject({ sessionTotal: 1, coverage: { antigravity: 'partial' } });
    expect(records.sessions).toEqual([
      expect.objectContaining({ provider: 'antigravity', kind: 'unknown', tokens: 30 }),
    ]);
    expect(
      buildRecords(db, { ...filters, provider: 'claude' }, { limit: 30 }, ctx).sessions,
    ).toEqual([]);
    expect(buildRecords(db, { ...filters, provider: 'all' }, { limit: 30 }, ctx).sessionTotal).toBe(
      1,
    );
    // Codex and Claude Code accounting is untouched: no usage_event row, and under "all" their tiles carry no Antigravity tokens.
    expect(db.prepare('SELECT * FROM usage_event').all()).toEqual([]);
    const all = buildOverview(db, { ...filters, provider: 'all' }, ctx);
    expect(all.kpis.localTokens?.antigravity?.value).toBe(30);
    expect(all.kpis.localTokens?.codex?.value ?? null).not.toBe(30);

    // A repo filter excludes sessions with no recorded repo, as it does for Codex and Claude Code.
    db.exec(
      "INSERT INTO repo (id, display_name, tracking_state, access_state, added_at) VALUES ('owner/name', 'owner/name', 'active', 'ok', 0)",
    );
    const repoScoped = { ...filters, repos: 'owner/name' };
    expect(buildUsageAntigravity(db, repoScoped, ctx)).toMatchObject({ sessions: 0, total: 0 });
  } finally {
    machine.close();
  }
});

it('reports the model recorded in a period when an Antigravity session changes models', async () => {
  const { file, machine } = workspace();
  const { db } = machine;
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-04', end: '2026-11-04', provider: 'antigravity' };
  try {
    writeFileSync(
      file,
      line(5, Date.parse('2026-11-04T12:00:00Z'), { model: 'earlier-model' }) +
        line(6, T0, { model: 'later-model', output_tokens: 50 }),
    );
    await machine.refresh();

    expect(buildRecords(db, filters, { limit: 30 }, ctx).sessions).toEqual([
      expect.objectContaining({ provider: 'antigravity', model: 'earlier-model', tokens: 15 }),
    ]);
    const scope = resolveUsageScope(db, filters, ctx);
    expect(buildRoots(db, scope, { groupKey: '__unknown', limit: 15 }).unknownRelationship).toEqual(
      [expect.objectContaining({ provider: 'antigravity', model: 'earlier-model', tokens: 15 })],
    );
  } finally {
    machine.close();
  }
});

it('shows a step without stored counters as unavailable and replaces it when the same step is read again with counters', async () => {
  const { file, machine } = workspace();
  const { db } = machine;
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
  try {
    writeFileSync(file, line(5, old) + line(6, T0));
    await machine.refresh();
    // A row written before token storage has NULL counters.
    db.prepare('UPDATE antigravity_activity SET input_tokens = NULL WHERE step_index = 6').run();
    const scope = resolveUsageScope(db, filters, ctx);
    expect(buildCategories(db, scope, ctx).antigravity).toEqual({
      coverage: 'partial',
      coveredFrom: '2026-11-05',
      sessions: 1,
    });
    expect(buildOverview(db, filters, ctx).kpis.localTokens?.antigravity).toMatchObject({
      coverage: 'partial',
      value: null,
    });
    expect(buildSeries(db, filters, ctx).buckets[0]?.tokens).toEqual({ antigravity: null });
    expect(buildModels(db, filters, ctx).antigravity).not.toHaveProperty('rows');
    expect(buildGroups(db, scope, ctx).groups?.[0]?.tokens).toEqual({});
    expect(buildRecords(db, filters, { limit: 30 }, ctx).sessions?.[0]?.tokens ?? null).toBeNull();

    // The identical file differs from the stored rows only in the counter, so the next verified read replaces them.
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({
      state: 'succeeded',
      duplicatesSkipped: 0,
    });
    expect(buildCategories(db, scope, ctx).antigravity).toMatchObject({ total: 30 });
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({
      duplicatesSkipped: 1,
    });
  } finally {
    machine.close();
  }
});

it('leaves cache reads unavailable when a step records none and keeps the total', async () => {
  const { file, machine } = workspace();
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
  try {
    writeFileSync(file, line(5, old) + line(6, T0, { cache_read_tokens: undefined }));
    await machine.refresh();
    const scope = resolveUsageScope(machine.db, filters, ctx);
    const ledger = buildCategories(machine.db, scope, ctx).antigravity;
    expect(ledger).toMatchObject({ input: 8, output: 22, total: 30 });
    expect(ledger).not.toHaveProperty('cacheRead');
  } finally {
    machine.close();
  }
});

function buildUsageAntigravity(
  db: Parameters<typeof resolveUsageScope>[0],
  filters: Record<string, string>,
  ctx: { nowMs: number; timezone: string },
) {
  return buildCategories(db, resolveUsageScope(db, filters, ctx), ctx).antigravity;
}

it('keeps Codex and Claude Code coverage and totals unchanged when Antigravity is added under all providers', async () => {
  const { file, machine } = workspace();
  const { db } = machine;
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'all' };
  try {
    writeFileSync(file, line(5, old));
    await machine.refresh();
    db.exec(`
      UPDATE source_state SET status = 'ok', oldest_event_at = ${T0 - 30 * 86_400_000},
        last_success_at = ${T0}, last_attempt_result = 'succeeded'
        WHERE source_id IN ('codex', 'claude');
      INSERT INTO session (id, provider, provider_session_id, kind, started_at, started_basis)
        VALUES (900, 'codex', 'codex-fixture', 'root', ${old}, 'first_event');
      INSERT INTO usage_event (provider, dedupe_key, session_id, occurred_at, model, provider_total)
        VALUES ('codex', 'fixture', 900, ${old}, 'fixture', 25);
    `);
    const [bucket] = buildSeries(db, filters, ctx).buckets;
    // Codex's own total stays 25 and Antigravity's 15 sits beside it, never added. Antigravity's partial coverage stays out of
    // the rail, which keeps describing the providers whose history is complete.
    expect(bucket?.tokens).toEqual({ codex: 25, claude: 0, antigravity: 15 });
    expect(bucket?.usage).toEqual({
      codex: 'ok',
      claude: 'ok',
      antigravity: 'partial',
      rail: 'ok',
    });
    const overview = buildOverview(db, filters, ctx);
    expect(overview.kpis.localTokens?.codex?.value).toBe(25);
    expect(overview.kpis.localTokens?.claude?.value).toBe(0);
    expect(overview.kpis.localTokens?.antigravity?.value).toBe(15);
  } finally {
    machine.close();
  }
});

it('explains a stale Antigravity total as the last verified read, not as missing recent days', async () => {
  const { file, machine } = workspace();
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
  try {
    writeFileSync(file, line(5, old) + line(6, T0));
    await machine.refresh();
    machine.tick(1_000);
    // A later read of the same conversation fails: what is shown stays the last verified read.
    writeFileSync(file, line(7, T0) + '{');
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'failed' });
    expect(buildOverview(machine.db, filters, ctx).kpis.localTokens?.antigravity).toMatchObject({
      coverage: 'stale',
      value: 30,
      note: 'From the last verified read',
    });
  } finally {
    machine.close();
  }
});

// Synthetic rows in the shape the CLI saves when a conversation runs `invoke_subagent`: the planner step that calls it, then the
// completed tool result naming the child conversation.
const child = '87654321-4321-4321-4321-cba987654321';

function invoke(step: number, at: number): string {
  return line(step, at, {
    type: 'PLANNER_RESPONSE',
    tool_calls: [
      { name: 'invoke_subagent', args: { Role: '"SENTINEL_ROLE"', TypeName: '"self"' } },
    ],
  });
}

function toolResult(step: number, at: number, content: string): string {
  return (
    JSON.stringify({
      step_index: step,
      source: 'MODEL',
      type: 'GENERIC',
      status: 'DONE',
      created_at: new Date(at).toISOString(),
      content,
    }) + '\n'
  );
}

function created(step: number, at: number, conversationId: string): string {
  return toolResult(
    step,
    at,
    'Created At: fixture\nCompleted At: fixture\nCreated the following subagent:\n' +
      `{\n  "conversationId": "${conversationId}",\n  "logAbsoluteUri": "file:///fixture",\n  "workspaceUris": []\n}` +
      '\nThe subagent will send you a message when it has completed its task. SENTINEL_RESULT',
  );
}

function childFile(home: string, conversation = child): string {
  const file = transcriptPath(join(home, '.gemini', 'antigravity-cli', 'brain', conversation));
  mkdirSync(dirname(file), { recursive: true });
  return file;
}

function relationships(db: Parameters<typeof summarizeActivity>[0]) {
  return db
    .prepare(
      `SELECT c.provider_session_id AS conversation, c.kind, p.provider_session_id AS parent, c.parent_basis, c.native_kind
         FROM session c LEFT JOIN session p ON p.id = c.parent_session_id ORDER BY c.provider_session_id`,
    )
    .all();
}

it('records a subagent the CLI says it created as a native child without moving any tokens', async () => {
  const home = tempDir();
  const parentFile = transcriptPath(join(home, '.gemini', 'antigravity-cli', 'brain', id));
  mkdirSync(dirname(parentFile), { recursive: true });
  const machine = startMachine({ home, wrap: () => [createAntigravityAdapter(home, TZ)] });
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
  try {
    writeFileSync(parentFile, invoke(5, T0) + created(6, T0, child));
    writeFileSync(childFile(home), line(0, T0, { input_tokens: 100, output_tokens: 7 }));
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(relationships(machine.db)).toEqual([
      { conversation: id, kind: 'unknown', parent: null, parent_basis: null, native_kind: null },
      {
        conversation: child,
        kind: 'child',
        parent: id,
        parent_basis: 'native',
        native_kind: 'antigravity_subagent',
      },
    ]);
    expect(Object.values(everythingStored(machine.db)).join('\n')).not.toMatch(FORBIDDEN);
    // Antigravity-only Overview counts retained CLI sessions and includes rabbit crew icons without Codex/Claude coverage.
    const antigravityOverview = buildOverview(machine.db, filters, ctx);
    expect(antigravityOverview.kpis.rootSessions).toEqual({
      value: 0,
      unknownRelationship: 1,
      crew: [],
      note: 'From retained Antigravity CLI records',
    });
    expect(antigravityOverview.kpis.childAgents).toEqual({
      value: 1,
      native: 1,
      paseo: 0,
      crew: ['antigravity'],
      note: 'From retained Antigravity CLI records',
    });
    expect(antigravityOverview.kpis.localTokens?.antigravity?.value).toBe(15 + 107);

    const allFilters = { ...filters, provider: 'all' };
    const partialAll = buildOverview(machine.db, allFilters, ctx);
    expect(partialAll.kpis.rootSessions).toEqual(antigravityOverview.kpis.rootSessions);
    expect(partialAll.kpis.childAgents).toEqual(antigravityOverview.kpis.childAgents);

    // When a retained conversation fails refresh (truncated JSON), the counts qualify from the last verified read.
    writeFileSync(parentFile, invoke(5, T0) + created(6, T0, child) + '{');
    machine.tick(500);
    await machine.refresh();
    const staleOverview = buildOverview(machine.db, filters, ctx);
    expect(staleOverview.kpis.rootSessions).toEqual({
      value: 0,
      unknownRelationship: 1,
      crew: [],
      note: 'From the last verified read',
    });
    expect(staleOverview.kpis.childAgents).toEqual({
      value: 1,
      native: 1,
      paseo: 0,
      crew: ['antigravity'],
      note: 'From the last verified read',
    });

    const staleAll = buildOverview(machine.db, allFilters, ctx);
    expect(staleAll.kpis.rootSessions).toEqual(staleOverview.kpis.rootSessions);
    expect(staleAll.kpis.childAgents).toEqual(staleOverview.kpis.childAgents);
    const future = buildOverview(
      machine.db,
      { ...allFilters, start: '2026-11-06', end: '2026-11-06' },
      ctx,
    );
    expect(future.kpis.rootSessions).toEqual({ value: null });
    expect(future.kpis.childAgents).toEqual({ value: null });

    const codexRoot = addSession(machine.db, { id: 100, startedAt: T0 - 1_000 });
    const codexChild = addSession(machine.db, {
      id: 101,
      kind: 'child',
      parent: codexRoot,
      basis: 'paseo',
      startedAt: T0,
    });
    addEvent(machine.db, { session: codexRoot, at: T0, input: 1 });
    addEvent(machine.db, { session: codexChild, at: T0, input: 2 });
    // A first import can commit files before its coverage is published. The qualified counts still describe only Antigravity.
    const importing = buildOverview(machine.db, allFilters, ctx);
    expect([importing.kpis.rootSessions, importing.kpis.childAgents]).toEqual([
      staleOverview.kpis.rootSessions,
      staleOverview.kpis.childAgents,
    ]);

    // When Codex/Claude also cover the period, All-providers Overview omits the Antigravity-only note and keeps rabbit crew icons.
    machine.db.exec(`
      UPDATE source_state SET status = 'ok', oldest_event_at = ${T0 - 30 * 86_400_000},
        last_success_at = ${T0}, last_attempt_result = 'succeeded'
        WHERE source_id IN ('codex', 'claude');
    `);
    const overview = buildOverview(machine.db, allFilters, ctx);
    expect(overview.kpis.rootSessions).toEqual({
      value: 1,
      unknownRelationship: 1,
      crew: ['codex'],
    });
    expect(overview.kpis.childAgents).toEqual({
      value: 2,
      native: 1,
      paseo: 1,
      crew: ['codex', 'antigravity'],
    });
    // Even with >10 newer Codex/Claude children, crew (capped at 10) still keeps an Antigravity entry visible.
    for (let i = 0; i < 11; i += 1) {
      const idNum = 200 + i;
      const extraChild = addSession(machine.db, {
        id: idNum,
        provider: i % 2 === 0 ? 'codex' : 'claude',
        kind: 'child',
        parent: codexRoot,
        basis: 'paseo',
        startedAt: T0 + (i + 1) * 1_000,
      });
      addEvent(machine.db, {
        session: extraChild,
        at: T0 + (i + 1) * 1_000,
        input: 1,
      });
    }
    const crowded = buildOverview(machine.db, allFilters, ctx);
    expect(crowded.kpis.childAgents?.value).toBe(13);
    expect(crowded.kpis.childAgents?.crew).toHaveLength(10);
    expect(crowded.kpis.childAgents?.crew).toContain('antigravity');
    expect(overview.kpis.localTokens?.antigravity?.value).toBe(15 + 107);
    expect(buildRecords(machine.db, filters, { limit: 30 }, ctx).sessions).toEqual([
      expect.objectContaining({
        provider: 'antigravity',
        relationshipLabel: 'Native subagent',
        tokens: 107,
      }),
      expect.objectContaining({
        provider: 'antigravity',
        relationshipLabel: 'Unknown relationship',
        tokens: 15,
      }),
    ]);

    // The parent's saved history later drops the claim: the recorded link stays.
    machine.tick(1_000);
    writeFileSync(parentFile, line(7, T0 + 1_000));
    await machine.refresh();
    expect(relationships(machine.db)).toContainEqual(
      expect.objectContaining({ conversation: child, parent: id, parent_basis: 'native' }),
    );
  } finally {
    machine.close();
  }
});

it('waits for the child session and rejects unrelated, invalid, incomplete or looping claims', async () => {
  const home = tempDir();
  const parentFile = transcriptPath(join(home, '.gemini', 'antigravity-cli', 'brain', id));
  mkdirSync(dirname(parentFile), { recursive: true });
  const machine = startMachine({ home, wrap: () => [createAntigravityAdapter(home, TZ)] });
  const linked = () => relationships(machine.db).filter((row) => row.parent_basis !== null);
  try {
    // The same text without a preceding invoke_subagent call (for example a file that was read) is not a claim, and neither
    // is a truncated result.
    writeFileSync(parentFile, line(5, T0) + created(6, T0, child));
    writeFileSync(childFile(home), line(0, T0));
    await machine.refresh();
    expect(linked()).toEqual([]);
    const result = created(6, T0, child);
    for (const invalid of [
      result.replace('\\n}', '\\n<truncated 99 bytes>'),
      result.replace(',\\n', '\\n'),
      result.replace('"status":"DONE"', '"status":"RUNNING"'),
    ]) {
      writeFileSync(parentFile, invoke(5, T0) + invalid);
      expect((await machine.refresh()).sources['antigravity']).toMatchObject({
        state: 'succeeded',
      });
      expect(linked()).toEqual([]);
    }

    // A claim about a conversation HQ does not hold yet is applied once that conversation is read.
    const later = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    writeFileSync(parentFile, invoke(5, T0) + created(6, T0, later));
    await machine.refresh();
    expect(linked()).toEqual([]);
    writeFileSync(childFile(home, later), line(0, T0));
    await machine.refresh();
    expect(linked()).toEqual([expect.objectContaining({ conversation: later, parent: id })]);

    // The child claiming its parent back would close a loop and is refused.
    writeFileSync(childFile(home, later), invoke(0, T0) + created(1, T0, id));
    await machine.refresh();
    expect(linked()).toEqual([expect.objectContaining({ conversation: later, parent: id })]);
  } finally {
    machine.close();
  }
});

it('links a child named by a compact JSON object in a completed invocation result', async () => {
  const { file, machine } = workspace();
  try {
    writeFileSync(
      file,
      invoke(5, T0) +
        toolResult(
          6,
          T0,
          `Created the following subagent:\n${JSON.stringify({ conversationId: child })}`,
        ),
    );
    writeFileSync(childFile(machine.home), line(0, T0));
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(relationships(machine.db)).toContainEqual(
      expect.objectContaining({ conversation: child, parent: id, parent_basis: 'native' }),
    );
  } finally {
    machine.close();
  }
});

it('does not match a later tool result to a failed subagent invocation', async () => {
  const { file, machine } = workspace();
  try {
    writeFileSync(
      file,
      invoke(5, T0) +
        toolResult(6, T0, 'Unable to start the subagent.') +
        JSON.stringify({
          step_index: 7,
          created_at: new Date(T0).toISOString(),
          type: 'USER_INPUT',
          source: 'USER',
          status: 'DONE',
          content: 'Read a sample of the CLI output.',
        }) +
        '\n' +
        line(8, T0, { type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'view_file' }] }) +
        created(9, T0, child),
    );
    writeFileSync(childFile(machine.home), line(0, T0));
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(relationships(machine.db)).toContainEqual(
      expect.objectContaining({ conversation: child, parent: null, parent_basis: null }),
    );
  } finally {
    machine.close();
  }
});

it('uses the subagent invocation result when another tool returns a creation record', async () => {
  const { file, machine } = workspace();
  const quotedChild = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  try {
    writeFileSync(
      file,
      line(5, T0, {
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'view_file' }, { name: 'invoke_subagent' }],
      }) +
        created(6, T0, quotedChild) +
        created(7, T0, child),
    );
    writeFileSync(childFile(machine.home, quotedChild), line(0, T0));
    writeFileSync(childFile(machine.home), line(0, T0));
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(relationships(machine.db).filter((row) => row.parent_basis !== null)).toEqual([
      expect.objectContaining({ conversation: child, parent: id, parent_basis: 'native' }),
    ]);
  } finally {
    machine.close();
  }
});

it('replaces a Paseo parent and preserves the native parent through competing claims', async () => {
  const { file, machine } = workspace();
  const { db, home } = machine;
  const other = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const otherFile = childFile(home, other);
  try {
    writeFileSync(file, line(0, T0));
    writeFileSync(childFile(home), line(0, T0));
    writeFileSync(otherFile, line(0, T0));
    await machine.refresh();
    db.exec(`
      INSERT INTO paseo_agent (id, provider, provider_session_id, parent_agent_id, first_seen_at, last_seen_at)
        VALUES ('paseo-parent', 'antigravity', '${other}', NULL, ${T0}, ${T0}),
               ('paseo-child', 'antigravity', '${child}', 'paseo-parent', ${T0}, ${T0});
    `);
    joinPaseoSessions(db);
    expect(relationships(db)).toContainEqual(
      expect.objectContaining({ conversation: child, parent: other, parent_basis: 'paseo' }),
    );

    writeFileSync(file, invoke(0, T0) + created(1, T0, child));
    await machine.refresh();
    const native = expect.objectContaining({
      conversation: child,
      kind: 'child',
      parent: id,
      parent_basis: 'native',
      native_kind: 'antigravity_subagent',
    });
    expect(relationships(db)).toContainEqual(native);

    writeFileSync(file, line(0, T0));
    writeFileSync(otherFile, invoke(0, T0) + created(1, T0, child));
    await machine.refresh();
    expect(relationships(db)).toContainEqual(native);
    joinPaseoSessions(db);
    expect(relationships(db)).toContainEqual(native);
  } finally {
    machine.close();
  }
});

it('lists a native subagent and its Paseo-linked parent as orphans of the same group', async () => {
  const { file, machine } = workspace();
  const { db, home } = machine;
  const grandparent = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  try {
    writeFileSync(file, invoke(0, T0) + created(1, T0, child));
    writeFileSync(childFile(home), line(0, T0));
    writeFileSync(childFile(home, grandparent), line(0, T0));
    await machine.refresh();
    db.prepare(
      `INSERT INTO paseo_agent (id, provider, provider_session_id, parent_agent_id, first_seen_at, last_seen_at)
       VALUES ('grandparent', 'antigravity', ?, NULL, ?, ?),
              ('parent', 'antigravity', ?, 'grandparent', ?, ?)`,
    ).run(grandparent, T0, T0, id, T0, T0);
    expect(joinPaseoSessions(db).parented).toBe(1);

    // The parent is now a Paseo child whose own parent is not a root, so the subagent and its parent are both orphans of the
    // same group. The browser and Paseo label for that case is covered in test/client/usageTree.test.ts and the plugin tests.
    const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
    const ctx = { nowMs: T0, timezone: TZ };
    const scope = resolveUsageScope(db, filters, ctx);
    const { orphans = [] } = buildRoots(db, scope, { groupKey: '__unknown', limit: 15 });
    const subagent = orphans.find(
      ({ relationshipLabel }) => relationshipLabel === 'Native subagent',
    );
    expect(subagent).toBeDefined();
    expect(orphans).toContainEqual(
      expect.objectContaining({ id: subagent?.parentId, kind: 'child' }),
    );
    expect(buildOverview(db, filters, ctx).kpis.childAgents).toEqual({
      value: 2,
      paseo: 1,
      native: 1,
      crew: ['antigravity', 'antigravity'],
      note: 'From retained Antigravity CLI records',
    });
  } finally {
    machine.close();
  }
});

it('refuses a native link that would close a loop through a Codex session', async () => {
  const { file, machine } = workspace();
  const { db, home } = machine;
  try {
    writeFileSync(file, line(0, T0));
    writeFileSync(childFile(home), line(0, T0));
    await machine.refresh();
    db.exec(`
      INSERT INTO session (id, provider, provider_session_id, kind, started_at, started_basis)
        VALUES (900, 'codex', 'codex-fixture', 'root', ${T0}, 'first_event');
      INSERT INTO usage_event (provider, dedupe_key, session_id, occurred_at, model, provider_total)
        VALUES ('codex', 'fixture', 900, ${T0}, 'fixture', 25);
      INSERT INTO paseo_agent (id, provider, provider_session_id, parent_agent_id, first_seen_at, last_seen_at)
        VALUES ('first', 'antigravity', '${id}', 'middle', ${T0}, ${T0}),
               ('middle', 'codex', 'codex-fixture', 'last', ${T0}, ${T0}),
               ('last', 'antigravity', '${child}', NULL, ${T0}, ${T0});
    `);
    expect(joinPaseoSessions(db).parented).toBe(2);
    const before = relationships(db);
    expect(before).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ conversation: id, parent: 'codex-fixture' }),
        expect.objectContaining({ conversation: 'codex-fixture', parent: child }),
      ]),
    );

    writeFileSync(file, invoke(0, T0) + created(1, T0, child));
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(relationships(db)).toEqual(before);
  } finally {
    machine.close();
  }
});

it('preserves native Antigravity parentage when an opposite Paseo link was imported first', async () => {
  const home = tempDir();
  const file = childFile(home, id);
  const daemon = daemonWith({
    list: () => ({
      entries: [
        {
          agent: {
            id: 'paseo-first',
            provider: 'antigravity',
            labels: { 'paseo.parent-agent-id': 'paseo-second' },
            runtimeInfo: {
              sessionId: `plugin:${JSON.stringify({ version: 1, data: { sessionId: id } })}`,
            },
          },
        },
        {
          agent: {
            id: 'paseo-second',
            provider: 'antigravity',
            runtimeInfo: {
              sessionId: `plugin:${JSON.stringify({ version: 1, data: { sessionId: child } })}`,
            },
          },
        },
      ],
      pageInfo: { hasMore: false, nextCursor: null },
    }),
  });
  const machine = startMachine({
    home,
    wrap: () => [createAntigravityAdapter(home, TZ), createPaseoAdapter({ open: daemon.open })],
  });
  try {
    writeFileSync(file, line(0, T0));
    writeFileSync(childFile(home), line(0, T0));
    await machine.refresh();
    expect(relationships(machine.db)).toContainEqual(
      expect.objectContaining({ conversation: id, parent: child, parent_basis: 'paseo' }),
    );

    writeFileSync(file, line(0, T0) + invoke(1, T0) + created(2, T0, child));
    expect((await machine.refresh()).sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(relationships(machine.db)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ conversation: id, parent: null, parent_basis: null }),
        expect.objectContaining({ conversation: child, parent: id, parent_basis: 'native' }),
      ]),
    );
  } finally {
    machine.close();
  }
});

it('shows Paseo titles, workspace labels, and Paseo parent links on Antigravity sessions in Usage and Records', async () => {
  const home = tempDir();
  const file = transcriptPath(join(home, '.gemini', 'antigravity-cli', 'brain', id));
  const paseoChild = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const untitled = 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff';
  mkdirSync(dirname(file), { recursive: true });
  const handle = (sessionId: string) =>
    `plugin:${JSON.stringify({ version: 1, data: { sessionId } })}`;
  const daemon = daemonWith({
    list: () => ({
      entries: [
        {
          agent: {
            id: 'ag-parent',
            provider: 'antigravity',
            title: 'Neon lead',
            runtimeInfo: { provider: 'antigravity', sessionId: handle(id) },
          },
          project: { workspaceName: 'hq-workspace' },
        },
        {
          agent: {
            id: 'ag-paseo-child',
            provider: 'antigravity',
            title: 'Paseo helper',
            labels: { 'paseo.parent-agent-id': 'ag-parent' },
            runtimeInfo: { provider: 'antigravity', sessionId: handle(paseoChild) },
          },
          project: { workspaceName: 'hq-workspace' },
        },
        {
          agent: {
            id: 'ag-native-child',
            provider: 'antigravity',
            title: 'Native helper',
            labels: { 'paseo.parent-agent-id': 'ag-paseo-child' },
            runtimeInfo: { provider: 'antigravity', sessionId: handle(child) },
          },
          project: { workspaceName: 'hq-workspace' },
        },
        {
          agent: {
            id: 'ag-untitled',
            provider: 'antigravity',
            title: null,
            runtimeInfo: { provider: null, sessionId: handle(untitled) },
          },
          project: { workspaceName: 'untitled-workspace' },
        },
      ],
      pageInfo: { hasMore: false, nextCursor: null },
    }),
  });
  const machine = startMachine({
    home,
    wrap: () => [createAntigravityAdapter(home, TZ), createPaseoAdapter({ open: daemon.open })],
  });
  try {
    writeFileSync(file, invoke(0, T0) + created(1, T0, child));
    writeFileSync(childFile(home), line(0, T0));
    writeFileSync(childFile(home, paseoChild), line(0, T0));
    writeFileSync(childFile(home, untitled), line(0, T0));
    const run = await machine.refresh();
    expect(run.sources['antigravity']).toMatchObject({ state: 'succeeded' });
    expect(run.sources['paseo']).toMatchObject({ state: 'succeeded' });

    const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
    const scope = resolveUsageScope(machine.db, filters, { nowMs: T0, timezone: TZ });
    const usage = buildRoots(machine.db, scope, { groupKey: '__unknown', limit: 15 });
    expect(usage.unknownRelationship).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          provider: 'antigravity',
          named: true,
          nameLead: 'Neon lead',
          nameSource: 'paseo',
          paseo: { agentId: 'ag-parent', workspace: 'hq-workspace' },
        }),
        expect.objectContaining({
          provider: 'antigravity',
          named: false,
          nameLead: 'Unknown relationship',
          nameSource: null,
          paseo: { agentId: 'ag-untitled', workspace: 'untitled-workspace' },
        }),
      ]),
    );
    expect(usage.orphans).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          provider: 'antigravity',
          kind: 'child',
          relationshipLabel: 'Paseo child agent',
          nameLead: 'Paseo helper',
          nameSource: 'paseo',
          paseo: { agentId: 'ag-paseo-child', workspace: 'hq-workspace' },
        }),
        expect.objectContaining({
          provider: 'antigravity',
          kind: 'child',
          relationshipLabel: 'Native subagent',
          nameLead: 'Native helper',
          nameSource: 'paseo',
          paseo: { agentId: 'ag-native-child', workspace: 'hq-workspace' },
        }),
      ]),
    );

    const records = buildRecords(machine.db, filters, { limit: 15 }, { nowMs: T0, timezone: TZ });
    expect(records.sessions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          nameLead: 'Neon lead',
          paseo: { agentId: 'ag-parent', workspace: 'hq-workspace' },
        }),
        expect.objectContaining({
          named: false,
          nameLead: 'Unknown relationship',
          paseo: { agentId: 'ag-untitled', workspace: 'untitled-workspace' },
        }),
        expect.objectContaining({
          nameLead: 'Paseo helper',
          relationshipLabel: 'Paseo child agent',
          paseo: { agentId: 'ag-paseo-child', workspace: 'hq-workspace' },
        }),
        expect.objectContaining({
          nameLead: 'Native helper',
          relationshipLabel: 'Native subagent',
          paseo: { agentId: 'ag-native-child', workspace: 'hq-workspace' },
        }),
      ]),
    );
  } finally {
    machine.close();
  }
});
