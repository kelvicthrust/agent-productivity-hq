import { inTransaction, type Db } from '../open.ts';

export interface AntigravityActivityEvent {
  step: number;
  at: number;
}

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
      INSERT INTO session (provider, provider_session_id, kind, started_at, started_basis, first_event_at, last_event_at)
      VALUES ('antigravity', ?, 'unknown', ?, 'first_event', ?, ?)
      ON CONFLICT (provider, provider_session_id) DO UPDATE SET
        started_at = MIN(session.started_at, excluded.started_at),
        first_event_at = excluded.first_event_at, last_event_at = excluded.last_event_at
      RETURNING id
    `,
      )
      .get(conversation, startedAt, first, last) as { id: number };
    db.prepare(
      `
      INSERT INTO antigravity_snapshot (session_id, verified_at) VALUES (?, ?)
      ON CONFLICT (session_id) DO UPDATE SET verified_at = excluded.verified_at, stale = 0
    `,
    ).run(session.id, verifiedAt);
    const previous = db
      .prepare(
        `
      SELECT step_index AS step, occurred_at AS at FROM antigravity_activity
      WHERE session_id = ? ORDER BY step_index
    `,
      )
      .all(session.id) as unknown as AntigravityActivityEvent[];
    if (
      ordered.length === previous.length &&
      ordered.every(
        (event, index) => event.step === previous[index]?.step && event.at === previous[index].at,
      )
    )
      return false;

    db.prepare('DELETE FROM antigravity_activity WHERE session_id = ?').run(session.id);
    const insert = db.prepare('INSERT INTO antigravity_activity VALUES (?, ?, ?)');
    for (const { step, at } of ordered) insert.run(session.id, step, at);
    return true;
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
