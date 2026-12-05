import { inTransaction, type Db } from '../open.ts';

export interface AntigravityActivityEvent {
  step: number;
  at: number;
  /** The step's own per-call counters, as recorded. Absent on a step that predates token storage. */
  input?: number | null;
  output?: number | null;
  cacheRead?: number | null;
  model?: string | null;
}

const sameEvent = (a: AntigravityActivityEvent, b: AntigravityActivityEvent): boolean =>
  a.step === b.step &&
  a.at === b.at &&
  (a.input ?? null) === (b.input ?? null) &&
  (a.output ?? null) === (b.output ?? null) &&
  (a.cacheRead ?? null) === (b.cacheRead ?? null) &&
  (a.model ?? null) === (b.model ?? null);

export function activitySnapshots(db: Db): Map<string, number> {
  const rows = db
    .prepare(
      `
    SELECT s.provider_session_id AS conversation, s.id
    FROM antigravity_snapshot a JOIN session s ON s.id = a.session_id
  `,
    )
    .all() as unknown as { conversation: string; id: number }[];
  return new Map(rows.map(({ conversation, id }) => [conversation, id]));
}

/** A verified snapshot supersedes the previous projection as a unit, including reused step numbers. */
export function replaceActivitySnapshot(
  db: Db,
  conversation: string,
  events: readonly AntigravityActivityEvent[],
  startedAt: number,
  verifiedAt: number,
): boolean {
  const ordered = events.toSorted((a, b) => a.step - b.step);
  const lastModel = ordered.findLast((event) => event.model)?.model ?? null;
  let first: number | null = null;
  let last: number | null = null;
  for (const event of events) {
    first = Math.min(first ?? event.at, event.at);
    last = Math.max(last ?? event.at, event.at);
  }
  return inTransaction(db, () => {
    const session = db
      .prepare(
        `
      INSERT INTO session (provider, provider_session_id, kind, started_at, started_basis, first_event_at, last_event_at, last_model)
      VALUES ('antigravity', ?, 'unknown', ?, 'first_event', ?, ?, ?)
      ON CONFLICT (provider, provider_session_id) DO UPDATE SET
        started_at = MIN(session.started_at, excluded.started_at),
        first_event_at = excluded.first_event_at, last_event_at = excluded.last_event_at,
        last_model = COALESCE(excluded.last_model, session.last_model)
      RETURNING id
    `,
      )
      .get(conversation, startedAt, first, last, lastModel) as { id: number };
    db.prepare(
      `
      INSERT INTO antigravity_snapshot (session_id, verified_at) VALUES (?, ?)
      ON CONFLICT (session_id) DO UPDATE SET verified_at = excluded.verified_at, stale = 0
    `,
    ).run(session.id, verifiedAt);
    const previous = db
      .prepare(
        `
      SELECT step_index AS step, occurred_at AS at, input_tokens AS input, output_tokens AS output,
             cache_read_tokens AS cacheRead, model
        FROM antigravity_activity WHERE session_id = ? ORDER BY step_index
    `,
      )
      .all(session.id) as unknown as AntigravityActivityEvent[];
    if (
      ordered.length === previous.length &&
      ordered.every((event, index) => sameEvent(event, previous[index]!))
    )
      return false;

    db.prepare('DELETE FROM antigravity_activity WHERE session_id = ?').run(session.id);
    const insert = db.prepare(
      `INSERT INTO antigravity_activity (session_id, step_index, occurred_at, input_tokens, output_tokens, cache_read_tokens, model)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const event of ordered) {
      insert.run(
        session.id,
        event.step,
        event.at,
        event.input ?? null,
        event.output ?? null,
        event.cacheRead ?? null,
        event.model ?? null,
      );
    }
    return true;
  });
}

/**
 * Records each subagent a parent conversation says it created as that parent's native child. Only sessions HQ already holds
 * are linked; a claim about a missing session waits for a later refresh. An existing native parent is kept, a Paseo-recorded
 * parent yields to the runtime's own record (including clearing a direct opposite Paseo edge on the parent so a stale Paseo
 * link cannot block a native claim), and any other edge that would close a loop through any provider is refused. A link is
 * never removed when a later read no longer shows the claim. Returns the number of children whose link changed.
 */
export function linkAntigravitySubagents(
  db: Db,
  claims: ReadonlyMap<string, readonly string[]>,
): number {
  if (claims.size === 0) return 0;
  return inTransaction(db, () => {
    const rows = db
      .prepare(
        `SELECT id, provider, provider_session_id AS conversation, parent_session_id AS parent,
                parent_basis AS basis
           FROM session`,
      )
      .all() as unknown as {
      id: number;
      provider: string;
      conversation: string;
      parent: number | null;
      basis: 'native' | 'paseo' | null;
    }[];
    const byConversation = new Map(
      rows.filter((row) => row.provider === 'antigravity').map((row) => [row.conversation, row]),
    );
    // Ancestry spans every provider, because a Paseo-recorded edge can pass through a Codex or Claude Code session.
    const parentOf = new Map(rows.map((row) => [row.id, row.parent]));
    const reaches = (from: number, target: number): boolean => {
      const seen = new Set<number>();
      for (let at: number | null | undefined = from; at != null && !seen.has(at);) {
        if (at === target) return true;
        seen.add(at);
        at = parentOf.get(at);
      }
      return false;
    };
    const clearPaseoParent = db.prepare(
      `UPDATE session SET kind = 'unknown', parent_session_id = NULL, parent_basis = NULL,
              native_kind = NULL WHERE id = ?`,
    );
    const link = db.prepare(
      `UPDATE session SET kind = 'child', parent_session_id = ?, parent_basis = 'native',
              native_kind = 'antigravity_subagent' WHERE id = ?`,
    );
    let changed = 0;
    for (const [parentConversation, children] of claims) {
      const parent = byConversation.get(parentConversation);
      if (parent === undefined) continue;
      for (const childConversation of children) {
        const child = byConversation.get(childConversation);
        if (child === undefined || child.id === parent.id || child.basis === 'native') continue;
        if (parent.parent === child.id && parent.basis === 'paseo') {
          clearPaseoParent.run(parent.id);
          parent.parent = null;
          parent.basis = null;
          parentOf.set(parent.id, null);
        }
        if (reaches(parent.id, child.id)) continue;
        link.run(parent.id, child.id);
        child.parent = parent.id;
        child.basis = 'native';
        parentOf.set(child.id, parent.id);
        changed++;
      }
    }
    return changed;
  });
}

export function markActivitySnapshotsStale(db: Db, ids: readonly number[]): void {
  if (ids.length === 0) return;
  db.prepare(
    `
    UPDATE antigravity_snapshot SET stale = 1
    WHERE session_id IN (SELECT value FROM json_each(?))
  `,
  ).run(JSON.stringify(ids));
}

export function clearActivitySnapshot(db: Db, id: number, verifiedAt: number): void {
  inTransaction(db, () => {
    db.prepare('DELETE FROM antigravity_activity WHERE session_id = ?').run(id);
    db.prepare('UPDATE session SET first_event_at = NULL, last_event_at = NULL WHERE id = ?').run(
      id,
    );
    db.prepare(
      'UPDATE antigravity_snapshot SET verified_at = ?, stale = 0 WHERE session_id = ?',
    ).run(verifiedAt, id);
  });
}

export interface AntigravityActivitySummary {
  sessions: number;
  oldest: number | null;
  verified: number | null;
  stale: number;
}

export function summarizeActivity(db: Db): AntigravityActivitySummary {
  return db
    .prepare(
      `
    SELECT COUNT(*) AS sessions, MIN(retained.first) AS oldest,
           MAX(a.verified_at) AS verified, COALESCE(SUM(a.stale), 0) AS stale
    FROM antigravity_snapshot a
    JOIN (SELECT session_id, MIN(occurred_at) AS first FROM antigravity_activity GROUP BY session_id) retained
    ON retained.session_id = a.session_id
  `,
    )
    .get() as unknown as AntigravityActivitySummary;
}

export function countActivitySessions(db: Db, from: number, to: number): number {
  const row = db
    .prepare(
      `
    SELECT COUNT(DISTINCT session_id) AS sessions FROM antigravity_activity
    WHERE occurred_at >= ? AND occurred_at < ?
  `,
    )
    .get(from, to) as { sessions: number };
  return row.sessions;
}

// ---- recorded token counters -----------------------------------------------------------------------------------------

/** What an Antigravity token read selects: steps in `[fromMs, toMs)`, and when set, the sessions with these repo ids. */
export interface AntigravityTokenFilter {
  fromMs: number;
  toMs: number;
  repos: readonly string[];
}

function tokenScope(filter: AntigravityTokenFilter): {
  where: string;
  params: (string | number)[];
} {
  const conditions = ['a.occurred_at >= ?', 'a.occurred_at < ?'];
  const params: (string | number)[] = [filter.fromMs, filter.toMs];
  if (filter.repos.length > 0) {
    conditions.push('s.repo_id IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(filter.repos));
  }
  return { where: conditions.join(' AND '), params };
}

/**
 * Category sums over the steps in scope. `steps` counts every step, and each `*Steps` count says how many of them carry that
 * category. A category is a figure only when every step carries it: a step without one (written before token storage) is
 * not a zero, so the caller reports the category as unavailable instead of printing a partial sum.
 */
export interface AntigravityLedgerRow {
  sessions: number;
  steps: number;
  tokenSteps: number;
  cacheSteps: number;
  input: number;
  output: number;
  cacheRead: number;
}

export function readAntigravityLedger(
  db: Db,
  filter: AntigravityTokenFilter,
): AntigravityLedgerRow {
  const { where, params } = tokenScope(filter);
  const row = db
    .prepare(
      `SELECT COUNT(DISTINCT a.session_id) AS sessions, COUNT(*) AS steps,
              COUNT(a.input_tokens) AS token_steps, COUNT(a.cache_read_tokens) AS cache_steps,
              COALESCE(SUM(a.input_tokens), 0) AS input, COALESCE(SUM(a.output_tokens), 0) AS output,
              COALESCE(SUM(a.cache_read_tokens), 0) AS cache_read
         FROM antigravity_activity a JOIN session s ON s.id = a.session_id
        WHERE ${where}`,
    )
    .get(...params) as unknown as {
    sessions: number;
    steps: number;
    token_steps: number;
    cache_steps: number;
    input: number;
    output: number;
    cache_read: number;
  };
  return {
    sessions: row.sessions,
    steps: row.steps,
    tokenSteps: row.token_steps,
    cacheSteps: row.cache_steps,
    input: row.input,
    output: row.output,
    cacheRead: row.cache_read,
  };
}

export interface AntigravityBucketRow {
  steps: number;
  tokenSteps: number;
  /** input + output over the bucket's steps. */
  total: number;
}

/** Recorded totals per bucket (`index` to row), from the same step set as every other figure. A bucket with no step has no row. */
export function readAntigravityBucketTokens(
  db: Db,
  buckets: readonly { index: number; fromMs: number; toMs: number }[],
  repos: readonly string[],
): Map<number, AntigravityBucketRow> {
  const out = new Map<number, AntigravityBucketRow>();
  if (buckets.length === 0) return out;
  const params: (string | number)[] = [
    JSON.stringify(buckets.map((bucket) => [bucket.index, bucket.fromMs, bucket.toMs])),
  ];
  let repoJoin = '';
  if (repos.length > 0) {
    repoJoin =
      'JOIN session s ON s.id = a.session_id AND s.repo_id IN (SELECT value FROM json_each(?))';
    params.push(JSON.stringify(repos));
  }
  const rows = db
    .prepare(
      `WITH b(i, s, e) AS (
         SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?)
       )
       SELECT b.i AS i, COUNT(*) AS steps, COUNT(a.input_tokens) AS token_steps,
              COALESCE(SUM(a.input_tokens), 0) + COALESCE(SUM(a.output_tokens), 0) AS total
         FROM b CROSS JOIN antigravity_activity a INDEXED BY antigravity_activity_time
           ON a.occurred_at >= b.s AND a.occurred_at < b.e
         ${repoJoin}
        GROUP BY b.i`,
    )
    .all(...params) as unknown as {
    i: number;
    steps: number;
    token_steps: number;
    total: number;
  }[];
  for (const row of rows) {
    out.set(row.i, { steps: row.steps, tokenSteps: row.token_steps, total: row.total });
  }
  return out;
}

export interface AntigravityModelRow {
  /** The recorded label, or null for a step that recorded none (compaction rows). */
  model: string | null;
  sessions: number;
  steps: number;
  tokenSteps: number;
  total: number;
}

/** Recorded totals per model label over the steps in scope. */
export function readAntigravityModelTotals(
  db: Db,
  filter: AntigravityTokenFilter,
): AntigravityModelRow[] {
  const { where, params } = tokenScope(filter);
  const rows = db
    .prepare(
      `SELECT a.model AS model, COUNT(DISTINCT a.session_id) AS sessions, COUNT(*) AS steps,
              COUNT(a.input_tokens) AS token_steps,
              COALESCE(SUM(a.input_tokens), 0) + COALESCE(SUM(a.output_tokens), 0) AS total
         FROM antigravity_activity a JOIN session s ON s.id = a.session_id
        WHERE ${where}
        GROUP BY a.model`,
    )
    .all(...params) as unknown as {
    model: string | null;
    sessions: number;
    steps: number;
    token_steps: number;
    total: number;
  }[];
  return rows.map((row) => ({
    model: row.model,
    sessions: row.sessions,
    steps: row.steps,
    tokenSteps: row.token_steps,
    total: row.total,
  }));
}
