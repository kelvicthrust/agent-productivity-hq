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

function line(step: number, at: number): string {
  return (
    JSON.stringify({
      step_index: step,
      created_at: new Date(at).toISOString(),
      input_tokens: 4,
      output_tokens: 11,
      cache_read_tokens: 60,
      content: 'never persist this fixture text',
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

it('refreshes retained CLI activity, replaces a rewritten snapshot and leaves tokens unmeasured', async () => {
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

it('reports the same retained activity across periods and scopes without contributing tokens', async () => {
  const { file, machine } = workspace();
  const { db } = machine;
  const ctx = { nowMs: T0, timezone: TZ };
  const filters = { start: '2026-11-05', end: '2026-11-05', provider: 'antigravity' };
  try {
    writeFileSync(file, line(5, old) + line(6, T0));
    await machine.refresh();
    const scope = resolveUsageScope(db, filters, ctx);
    const activity = { coverage: 'partial', coveredFrom: '2026-11-05', sessions: 1 };
    expect(buildSources(db, { timezone: TZ, now: () => T0 }).sources).toContainEqual(
      expect.objectContaining({ id: 'antigravity', hasRetainedData: true, sessions: 1 }),
    );
    expect(buildCategories(db, scope, ctx)).toEqual({
      scope,
      paseoNote: null,
      antigravity: activity,
    });
    expect(buildOverview(db, filters, ctx)).toMatchObject({
      antigravity: activity,
      kpis: { localTokens: {}, rootSessions: { value: null, unknownRelationship: 1 } },
    });
    expect(buildSeries(db, filters, ctx)).toMatchObject({
      antigravity: activity,
      buckets: [{ tokens: {} }],
    });
    expect(buildModels(db, filters, ctx)).toEqual({ antigravity: activity });
    expect(buildGroups(db, scope).groups).toEqual([
      expect.objectContaining({ key: '__unknown', roots: 0, sessions: 1, tokens: {} }),
    ]);
    expect(buildRoots(db, scope, { groupKey: '__unknown', limit: 15 }).unknownRelationship).toEqual(
      [expect.objectContaining({ provider: 'antigravity', kind: 'unknown', tokens: null })],
    );
    const records = buildRecords(db, filters, { limit: 30 }, ctx);
    expect(records).toMatchObject({ sessionTotal: 1, coverage: { antigravity: 'partial' } });
    expect(records.sessions).toEqual([
      expect.objectContaining({ provider: 'antigravity', kind: 'unknown', tokens: null }),
    ]);
    expect(
      buildRecords(db, { ...filters, provider: 'claude' }, { limit: 30 }, ctx).sessions,
    ).toEqual([]);
    expect(buildRecords(db, { ...filters, provider: 'all' }, { limit: 30 }, ctx).sessionTotal).toBe(
      1,
    );
  } finally {
    machine.close();
  }
});
