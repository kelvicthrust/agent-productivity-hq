import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createWorkspaceHandoffs, hasYourActions } from '../server/workspace-handoffs.ts';

const reply =
  'Summary\n\n**Your actions**\n\n| Action | Where |\n| --- | --- |\n| Answer Q3 | App |';

test('recognizes an action list or table and ignores none, prose, and fenced examples', () => {
  assert.equal(hasYourActions(reply), true);
  assert.equal(hasYourActions('### Your actions\n\n- Reply when ready.'), true);
  assert.equal(hasYourActions('**Your actions**\n\n- None.'), false);
  assert.equal(hasYourActions(reply.replace('Answer Q3', 'None')), false);
  assert.equal(hasYourActions('**Your actions**\n\nSome prose here.'), false);
  assert.equal(hasYourActions('```md\n' + reply + '\n```'), false);
  assert.equal(hasYourActions(reply + '\n\n## Another section\n\n- Ignore this'), false);
});

test('routes PDLC only to the attached chat and enables the reply fallback on request', async () => {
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
    const agents = ['owner', 'other'].map((id, index) => ({
      id,
      workspaceId: id,
      provider: 'claude',
      cwd: directory,
      status: 'idle',
      updatedAt: 's1',
      runtimeInfo: { sessionId: `provider-${index + 1}` },
    }));
    const workspaces = agents.map(({ workspaceId }) => ({
      id: workspaceId,
      workspaceDirectory: directory,
      status: 'running',
      metadata: {} as Record<string, string>,
    }));
    let latestIsUser = false;
    const readIds: string[] = [];
    const paseo = {
      agents: {
        list: async () => ({ entries: agents.map((agent) => ({ agent })), pageInfo: {} }),
        ref: (id: string) => ({
          timeline: {
            refetch: async () => {
              readIds.push(id);
              return {
                agentId: id,
                agent: { status: 'idle' },
                epoch: 'sample',
                entries: [
                  { seqEnd: 2, item: { type: 'assistant_message', text: reply } },
                  ...(latestIsUser ? [{ seqEnd: 3, item: { type: 'user_message' } }] : []),
                ],
              };
            },
          },
        }),
      },
      workspaces: { list: async () => ({ entries: workspaces, pageInfo: {} }) },
    } as unknown as Parameters<ReturnType<typeof createWorkspaceHandoffs>>[0];
    const read = createWorkspaceHandoffs();

    assert.deepEqual(await read(paseo, false), { pending: ['owner'], suggestions: [] });
    assert.deepEqual(readIds, []);
    const result = await read(paseo, true);
    assert.deepEqual(result.pending, ['owner']);
    assert.deepEqual(readIds, ['other']);
    assert.equal(result.suggestions[0]?.workspaceId, 'other');
    workspaces[1]!.metadata['agent-productivity.dismissed-review'] = result.suggestions[0]!.stamp;
    assert.deepEqual(await read(paseo, true), { pending: ['owner'], suggestions: [] });
    assert.deepEqual(readIds, ['other']);

    db.exec("UPDATE question SET answered_at = 'now'");
    latestIsUser = true;
    for (const agent of agents) agent.updatedAt = 's2';
    assert.deepEqual(await read(paseo, true), { pending: [], suggestions: [] });
    db.exec("INSERT INTO review VALUES ('candidate', 'pending')");
    assert.deepEqual(await read(paseo, false), { pending: ['owner'], suggestions: [] });
    db.exec("UPDATE review SET state = 'accepted'; INSERT INTO needs_owner VALUES (1)");
    assert.deepEqual(await read(paseo, false), { pending: ['owner'], suggestions: [] });
    const fixed = join(directory, 'unsafe');
    symlinkSync(directory, fixed);
    for (const item of agents) item.cwd = fixed;
    for (const item of workspaces) item.workspaceDirectory = fixed;
    assert.deepEqual(await read(paseo, false), { pending: [], suggestions: [] });
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
