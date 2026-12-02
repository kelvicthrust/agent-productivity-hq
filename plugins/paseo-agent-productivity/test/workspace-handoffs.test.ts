import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { workspaceHandoffs } from '../server/workspace-handoffs.ts';

test('routes PDLC only to the attached chat through passive listings', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'agent-hq-handoffs-'));
  const local = join(directory, '.pdlc', 'local');
  mkdirSync(local, { recursive: true });
  const dbPath = join(local, 'pdlc.db');
  const db = new DatabaseSync(dbPath);
  chmodSync(dbPath, 0o600);
  try {
    db.exec(`
      CREATE TABLE meta (key TEXT, value TEXT);
      INSERT INTO meta VALUES ('schema_version', '17');
      CREATE TABLE session (id INT, harness TEXT, session_id TEXT);
      INSERT INTO session VALUES (1, 'claude', 'provider-1');
      CREATE TABLE question (answered_at TEXT);
      INSERT INTO question VALUES (NULL);
      CREATE TABLE needs_owner (id INT);
      CREATE TABLE review (what TEXT, state TEXT);
      INSERT INTO review VALUES ('milestone:1', 'pending');
    `);
    const agents = ['owner', 'other', 'cold', 'neon', 'mismatch'].map((id, index) => ({
      id,
      workspaceId: id,
      provider: id === 'neon' ? 'antigravity' : 'claude',
      cwd: directory,
      status: 'idle',
      updatedAt: 's1',
      runtimeInfo: { provider: 'claude', sessionId: `provider-${index + 1}` },
      persistence:
        id === 'cold'
          ? null
          : {
              provider: id === 'neon' || id === 'mismatch' ? 'antigravity' : 'claude',
              sessionId: `provider-${index + 1}`,
            },
    }));
    const workspaces = agents.map(({ workspaceId }) => ({
      id: workspaceId,
      workspaceDirectory: directory,
      status: 'running',
      metadata: {} as Record<string, string>,
    }));
    const paseo = {
      agents: { list: async () => ({ entries: agents.map((agent) => ({ agent })), pageInfo: {} }) },
      workspaces: { list: async () => ({ entries: workspaces, pageInfo: {} }) },
    } as unknown as Parameters<typeof workspaceHandoffs>[0];

    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    db.exec("UPDATE question SET answered_at = 'now'");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: [], suggestions: [] });
    db.exec("INSERT INTO review VALUES ('candidate', 'pending')");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    db.exec("UPDATE review SET state = 'accepted'; INSERT INTO needs_owner VALUES (1)");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    const fixed = join(directory, 'unsafe');
    symlinkSync(directory, fixed);
    for (const item of agents) item.cwd = fixed;
    for (const item of workspaces) item.workspaceDirectory = fixed;
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: [], suggestions: [] });
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
