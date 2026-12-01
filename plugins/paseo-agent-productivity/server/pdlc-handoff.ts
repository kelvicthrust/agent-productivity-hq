import { lstat } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

// PDLC 0.8.0 stores the attached harness and open requests together in its project database.
export async function pdlcNeedsOwner(directory: string, harness: string, sessionId: string) {
  if (!isAbsolute(directory) || !['claude', 'codex'].includes(harness) || !sessionId) return false;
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
      if (schema?.value !== '17') return false;
      return (
        database
          .prepare(
            `SELECT EXISTS (
              SELECT 1 FROM session WHERE id = 1 AND harness = ? AND session_id = ?
            ) AND (
              EXISTS (SELECT 1 FROM question WHERE answered_at IS NULL)
              OR EXISTS (SELECT 1 FROM needs_owner WHERE id = 1)
              OR EXISTS (
                SELECT 1 FROM review WHERE state = 'pending'
                  AND what IN ('product', 'direction', 'design', 'spec', 'candidate')
              )
            ) AS pending`,
          )
          .get(harness, sessionId)?.pending === 1
      );
    } finally {
      database.close();
    }
  } catch {
    // Unsupported, inaccessible and unavailable PDLC state cannot confirm an owner request.
    return false;
  }
}
