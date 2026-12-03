import { mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { createAntigravityAdapter } from '../../../src/server/collectors/antigravity/adapter.ts';
import { transcriptPath } from '../../../src/server/collectors/antigravity/discovery.ts';
import { summarizeActivity } from '../../../src/server/db/queries/antigravity.ts';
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
import { tempDir } from '../../server/helpers.ts';
import { startMachine, T0, TZ } from './helpers.ts';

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
        rootSessions: { value: null, unknownRelationship: 1 },
      },
      repoRows: [expect.objectContaining({ group: 'unknown', tokens: { antigravity: 30 } })],
    });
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
