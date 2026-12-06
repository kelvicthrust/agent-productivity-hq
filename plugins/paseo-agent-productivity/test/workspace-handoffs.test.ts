import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { workspaceHandoffs } from '../server/workspace-handoffs.ts';

const antigravityHandle = (sessionId: string) =>
  `plugin:${JSON.stringify({ version: 1, data: { sessionId } })}`;

function createPdlcDatabase(
  directory: string,
  options: { schemaVersion: string; harness: string; sessionId: string },
) {
  const local = join(directory, '.pdlc', 'local');
  mkdirSync(local, { recursive: true });
  const dbPath = join(local, 'pdlc.db');
  const db = new DatabaseSync(dbPath);
  chmodSync(dbPath, 0o600);
  db.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    CREATE TABLE session (id INT, harness TEXT, session_id TEXT);
    CREATE TABLE question (answered_at TEXT);
    CREATE TABLE needs_owner (id INT);
    CREATE TABLE review (what TEXT, state TEXT);
  `);
  db.prepare("INSERT INTO meta VALUES ('schema_version', ?)").run(options.schemaVersion);
  db.prepare('INSERT INTO session VALUES (1, ?, ?)').run(options.harness, options.sessionId);
  db.exec(
    "INSERT INTO question VALUES (NULL); INSERT INTO review VALUES ('milestone:1', 'pending');",
  );
  return db;
}

function fakePaseo(agents: Record<string, unknown>[], directory: string) {
  const workspaces = agents.map(({ workspaceId }) => ({
    id: workspaceId,
    workspaceDirectory: directory,
    status: 'running',
    metadata: {} as Record<string, string>,
  }));
  return {
    agents: { list: async () => ({ entries: agents.map((agent) => ({ agent })), pageInfo: {} }) },
    workspaces: { list: async () => ({ entries: workspaces, pageInfo: {} }) },
  } as unknown as Parameters<typeof workspaceHandoffs>[0];
}

test('routes PDLC only to the attached chat through passive listings', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'agent-hq-handoffs-'));
  const db = createPdlcDatabase(directory, {
    schemaVersion: '17',
    harness: 'claude',
    sessionId: 'provider-1',
  });
  try {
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
    const paseo = fakePaseo(agents, directory);

    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    db.exec("UPDATE question SET answered_at = 'now'");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: [], suggestions: [] });
    db.exec("INSERT INTO review VALUES ('candidate', 'pending')");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    db.exec("UPDATE review SET state = 'accepted'; INSERT INTO needs_owner VALUES (1)");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    // Schema 22 (PDLC 0.13.0) remains supported for Claude and Codex.
    db.exec("UPDATE meta SET value = '22' WHERE key = 'schema_version'");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['owner'], suggestions: [] });
    db.exec("UPDATE session SET session_id = 'PROVIDER-1' WHERE id = 1");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: [], suggestions: [] });
    db.exec("UPDATE session SET session_id = 'provider-1' WHERE id = 1");
    // Provider mismatch between runtimeInfo and persistence is rejected even when the session ID matches.
    const mismatchOnly = fakePaseo(
      [
        {
          id: 'mismatch-owner',
          workspaceId: 'mismatch-owner',
          provider: 'claude',
          cwd: directory,
          status: 'idle',
          updatedAt: 's1',
          runtimeInfo: { provider: 'claude', sessionId: 'provider-1' },
          persistence: { provider: 'antigravity', sessionId: 'provider-1' },
        },
        {
          id: 'runtime-mismatch',
          workspaceId: 'runtime-mismatch',
          provider: 'claude',
          cwd: directory,
          status: 'idle',
          updatedAt: 's1',
          runtimeInfo: { provider: 'codex', sessionId: 'provider-1' },
          persistence: { provider: 'claude', sessionId: 'provider-1' },
        },
      ],
      directory,
    );
    assert.deepEqual(await workspaceHandoffs(mismatchOnly), { pending: [], suggestions: [] });

    // Cold session (runtimeInfo absent, persistence present) still matches.
    const coldOwner = fakePaseo(
      [
        {
          id: 'cold-owner',
          workspaceId: 'cold-owner',
          provider: 'claude',
          cwd: directory,
          status: 'idle',
          updatedAt: 's1',
          runtimeInfo: null,
          persistence: { provider: 'claude', sessionId: 'provider-1' },
        },
      ],
      directory,
    );
    assert.deepEqual(await workspaceHandoffs(coldOwner), {
      pending: ['cold-owner'],
      suggestions: [],
    });

    const fixed = join(directory, 'unsafe');
    symlinkSync(directory, fixed);
    for (const item of agents) item.cwd = fixed;
    assert.deepEqual(await workspaceHandoffs(fakePaseo(agents, fixed)), {
      pending: [],
      suggestions: [],
    });
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('matches Antigravity PDLC sessions on schema 18 through 22 and rejects invalid handles', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'agent-hq-handoffs-agy-'));
  const conversationId = '59b38758-b44b-4643-978a-469d10d000c9';
  const wrapped = antigravityHandle(conversationId);
  const db = createPdlcDatabase(directory, {
    schemaVersion: '18',
    harness: 'agy',
    sessionId: conversationId,
  });
  try {
    const agents = [
      {
        id: 'agy-owner',
        workspaceId: 'agy-owner',
        provider: 'antigravity',
        cwd: directory,
        status: 'running',
        updatedAt: 's1',
        runtimeInfo: { provider: 'antigravity', sessionId: wrapped },
        persistence: { provider: 'antigravity', sessionId: wrapped },
      },
      {
        id: 'agy-raw',
        workspaceId: 'agy-raw',
        provider: 'antigravity',
        cwd: directory,
        status: 'running',
        updatedAt: 's1',
        runtimeInfo: { provider: 'antigravity', sessionId: conversationId },
        persistence: { provider: 'antigravity', sessionId: conversationId },
      },
      {
        id: 'agy-bad-runtime',
        workspaceId: 'agy-bad-runtime',
        provider: 'antigravity',
        cwd: directory,
        status: 'running',
        updatedAt: 's1',
        runtimeInfo: {
          provider: 'antigravity',
          sessionId: `plugin:${JSON.stringify({ version: 2, data: { sessionId: conversationId } })}`,
        },
        persistence: { provider: 'antigravity', sessionId: wrapped },
      },
      {
        id: 'agy-mismatch',
        workspaceId: 'agy-mismatch',
        provider: 'antigravity',
        cwd: directory,
        status: 'running',
        updatedAt: 's1',
        runtimeInfo: { provider: 'claude', sessionId: wrapped },
        persistence: { provider: 'antigravity', sessionId: wrapped },
      },
      {
        id: 'agy-other',
        workspaceId: 'agy-other',
        provider: 'antigravity',
        cwd: directory,
        status: 'running',
        updatedAt: 's1',
        runtimeInfo: {
          provider: 'antigravity',
          sessionId: antigravityHandle('82b4fd3c-8435-444e-a8f5-6bf9e3af4d02'),
        },
        persistence: null,
      },
    ];
    const paseo = fakePaseo(agents, directory);

    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['agy-owner'], suggestions: [] });

    // Schema 17 predates PDLC Antigravity support and must fail closed for agy.
    db.exec("UPDATE meta SET value = '17' WHERE key = 'schema_version'");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: [], suggestions: [] });

    // Schema 22 (PDLC 0.13.0) with uppercase UUID stored in PDLC still matches.
    db.exec("UPDATE meta SET value = '22' WHERE key = 'schema_version'");
    db.prepare('UPDATE session SET session_id = ? WHERE id = 1').run(conversationId.toUpperCase());
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['agy-owner'], suggestions: [] });

    // Clears once answered, then re-triggers on gating review and needs_owner.
    db.exec("UPDATE question SET answered_at = 'now'");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: [], suggestions: [] });
    db.exec("INSERT INTO review VALUES ('spec', 'pending')");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['agy-owner'], suggestions: [] });
    db.exec("UPDATE review SET state = 'accepted'; INSERT INTO needs_owner VALUES (1)");
    assert.deepEqual(await workspaceHandoffs(paseo), { pending: ['agy-owner'], suggestions: [] });

    // Cold Antigravity chat (runtimeInfo null, persistence holds wrapped handle) matches.
    const coldAgy = fakePaseo(
      [
        {
          id: 'agy-cold',
          workspaceId: 'agy-cold',
          provider: 'antigravity',
          cwd: directory,
          status: 'idle',
          updatedAt: 's1',
          runtimeInfo: null,
          persistence: { provider: 'antigravity', sessionId: wrapped },
        },
      ],
      directory,
    );
    assert.deepEqual(await workspaceHandoffs(coldAgy), { pending: ['agy-cold'], suggestions: [] });

    // Matches WAL-mode PDLC databases and Codex sessions on schema 22.
    db.exec('PRAGMA journal_mode = WAL');
    db.exec("UPDATE session SET harness = 'codex', session_id = 'codex-thread-1' WHERE id = 1");
    const codexOwner = fakePaseo(
      [
        {
          id: 'codex-owner',
          workspaceId: 'codex-owner',
          provider: 'codex',
          cwd: directory,
          status: 'running',
          updatedAt: 's1',
          runtimeInfo: { provider: 'codex', sessionId: 'codex-thread-1' },
          persistence: { provider: 'codex', sessionId: 'codex-thread-1' },
        },
      ],
      directory,
    );
    assert.deepEqual(await workspaceHandoffs(codexOwner), {
      pending: ['codex-owner'],
      suggestions: [],
    });
    db.exec("UPDATE session SET session_id = 'CODEX-THREAD-1' WHERE id = 1");
    assert.deepEqual(await workspaceHandoffs(codexOwner), { pending: [], suggestions: [] });
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('requires canonical PDLC schema versions for every supported harness', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'agent-hq-handoffs-schema-'));
  const sessionId = '59b38758-b44b-4643-978a-469d10d000c9';
  const db = createPdlcDatabase(directory, { schemaVersion: '18', harness: 'agy', sessionId });
  try {
    const attach = db.prepare('UPDATE session SET harness = ? WHERE id = 1');
    const setVersion = db.prepare("UPDATE meta SET value = ? WHERE key = 'schema_version'");
    for (const [provider, harness] of [
      ['claude', 'claude'],
      ['codex', 'codex'],
      ['antigravity', 'agy'],
    ]) {
      await t.test(provider, async () => {
        attach.run(harness);
        const paseo = fakePaseo(
          [
            {
              id: 'owner',
              workspaceId: 'owner',
              provider,
              cwd: directory,
              runtimeInfo: {
                provider,
                sessionId: harness === 'agy' ? antigravityHandle(sessionId) : sessionId,
              },
            },
          ],
          directory,
        );
        for (const version of ['17', '18', '19', '20', '21', '22']) {
          setVersion.run(version);
          const expected = harness === 'agy' && version === '17' ? [] : ['owner'];
          assert.deepEqual((await workspaceHandoffs(paseo)).pending, expected, version);
        }
        // PDLC stores the decimal version text without padding, signs, or exponents.
        for (const version of ['16', '23', '18.0', '1.8e1', '+18', '22a', '', '018']) {
          setVersion.run(version);
          assert.deepEqual((await workspaceHandoffs(paseo)).pending, [], version);
        }
      });
    }
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
