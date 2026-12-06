import { lstat } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { normalizeAntigravityConversationId } from '../shared/antigravity-session.ts';

const MIN_SCHEMA_VERSION = 17;
const MIN_AGY_SCHEMA_VERSION = 18;
const MAX_SCHEMA_VERSION = 22;
const HARNESSES = new Set(['claude', 'codex', 'agy']);

// PDLC 0.8.0–0.13.0 (schemas 17–22; agy added in schema 18) stores the attached harness and open requests in its project database.
export async function pdlcNeedsOwner(directory: string, harness: string, sessionId: string) {
  if (!isAbsolute(directory) || !HARNESSES.has(harness) || !sessionId) return false;
  const normalizedSessionId =
    harness === 'agy' ? normalizeAntigravityConversationId(sessionId) : sessionId;
  if (!normalizedSessionId) return false;
  const uid = process.getuid?.();
  if (uid === undefined) return false;
  try {
    let folder = directory;
    for (const part of ['', '.pdlc', 'local']) {
      folder = join(folder, part);
      const stat = await lstat(folder);
      if (!stat.isDirectory() || stat.uid !== uid || (stat.mode & 0o022) !== 0) return false;
    }
    const path = join(folder, 'pdlc.db');
    for (const suffix of ['', '-wal', '-shm']) {
      const stat = await lstat(path + suffix).catch((error: unknown) => {
        if (suffix && (error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      });
      if (stat && (!stat.isFile() || stat.uid !== uid || (stat.mode & 0o077) !== 0)) return false;
    }
    const { DatabaseSync } = await import('node:sqlite');
    const database = new DatabaseSync(path, { readOnly: true });
    try {
      database.exec('PRAGMA trusted_schema = OFF');
      const schema = database.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get();
      const rawSchema = schema?.value;
      if (typeof rawSchema !== 'string' || !/^[1-9]\d*$/.test(rawSchema)) return false;
      const schemaVersion = Number(rawSchema);
      const minVersion = harness === 'agy' ? MIN_AGY_SCHEMA_VERSION : MIN_SCHEMA_VERSION;
      if (schemaVersion < minVersion || schemaVersion > MAX_SCHEMA_VERSION) return false;
      const sessionPredicate =
        harness === 'agy'
          ? 'SELECT 1 FROM session WHERE id = 1 AND harness = ? AND lower(session_id) = ?'
          : 'SELECT 1 FROM session WHERE id = 1 AND harness = ? AND session_id = ?';
      return (
        database
          .prepare(
            `SELECT EXISTS (
              ${sessionPredicate}
            ) AND (
              EXISTS (SELECT 1 FROM question WHERE answered_at IS NULL)
              OR EXISTS (SELECT 1 FROM needs_owner WHERE id = 1)
              OR EXISTS (
                SELECT 1 FROM review WHERE state = 'pending'
                  AND what IN ('product', 'direction', 'design', 'spec', 'candidate')
              )
            ) AS pending`,
          )
          .get(harness, normalizedSessionId)?.pending === 1
      );
    } finally {
      database.close();
    }
  } catch {
    // Unsupported, inaccessible and unavailable PDLC state cannot confirm an owner request.
    return false;
  }
}
