import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type {
  AgentToolContext,
  PluginHookContext,
  PluginNotificationSendInput,
  PluginNotifications,
  PluginServerContext,
  PluginSessionOpenRequest,
} from '@getpaseo/plugin/server';
import {
  ACTION_HANDOFF_PROMPT,
  ACTION_HANDOFF_TOOL_NAME,
  registerActionHandoff,
  sanitizeActionSummary,
} from '../server/action-handoff.ts';
import { createHandoffWatcher } from '../server/handoff-watcher.ts';
import {
  lavishWorkspaceHandoffs,
  matchLavishSessionsToWorkspaces,
  parseLavishHealthPayload,
  parseLavishPort,
  readLavishOpenFiles,
} from '../server/lavish-handoff.ts';
import { collectWorkspaceHandoffs, workspaceHandoffs } from '../server/workspace-handoffs.ts';
import { workflowActionKey } from '../shared/workspace-handoffs.ts';

const antigravityHandle = (sessionId: string) =>
  `plugin:${JSON.stringify({ version: 1, data: { sessionId } })}`;

function fakePaseo(options: {
  agents?: Record<string, unknown>[];
  workspaces?: Record<string, unknown>[];
  setMetadata?: (workspaceId: string, patch: Record<string, unknown>) => Promise<void>;
}) {
  const agents = options.agents ?? [];
  const workspaces = options.workspaces ?? [];
  const metadataWrites: { workspaceId: string; patch: Record<string, unknown> }[] = [];
  const paseo = {
    agents: { list: async () => ({ entries: agents.map((agent) => ({ agent })), pageInfo: {} }) },
    workspaces: {
      list: async () => ({ entries: workspaces, pageInfo: {} }),
      ref: (workspaceId: string) => ({
        refresh: async () => workspaces.find((workspace) => workspace.id === workspaceId) ?? null,
        setMetadata: async (patch: Record<string, unknown>) => {
          metadataWrites.push({ workspaceId, patch });
          if (options.setMetadata) await options.setMetadata(workspaceId, patch);
        },
      }),
    },
  } as unknown as Parameters<typeof collectWorkspaceHandoffs>[0];
  return { paseo, metadataWrites };
}

function createFakeServer(notifications: PluginNotifications) {
  const hooks = new Map<string, (payload: unknown, ctx: PluginHookContext) => Promise<unknown>>();
  const server = {
    notifications,
    addHook(name: string, handler: (payload: unknown, ctx: PluginHookContext) => Promise<unknown>) {
      hooks.set(name, handler);
      return () => {
        if (hooks.get(name) === handler) hooks.delete(name);
      };
    },
  } as unknown as PluginServerContext;
  return {
    server,
    async invokeHook(
      name: string,
      payload: unknown,
      paseo: PluginHookContext['paseo'],
    ): Promise<unknown> {
      const handler = hooks.get(name);
      assert.ok(handler, `expected hook ${name} to be registered`);
      return handler(payload, { paseo, signal: new AbortController().signal });
    },
  };
}

test('parseLavishPort accepts default and valid ports and fails closed on invalid values', () => {
  assert.equal(parseLavishPort(undefined), 4387);
  assert.equal(parseLavishPort(''), 4387);
  assert.equal(parseLavishPort('  '), 4387);
  assert.equal(parseLavishPort('4387'), 4387);
  assert.equal(parseLavishPort('65535'), 65535);
  assert.equal(parseLavishPort('0'), null);
  assert.equal(parseLavishPort('65536'), null);
  assert.equal(parseLavishPort('-1'), null);
  assert.equal(parseLavishPort('4387abc'), null);
});

test('parseLavishHealthPayload validates lavish-axi JSON, deduplicates keys, and rejects invalid entries', () => {
  assert.deepEqual(
    parseLavishHealthPayload(
      JSON.stringify({
        ok: true,
        app: 'lavish-axi',
        listeners: [
          { key: '8aac7ae4268a22a3', label: 'agent' },
          { key: '8aac7ae4268a22a3', label: 'dup' },
          { key: '../bad', label: 'invalid' },
        ],
      }),
    ),
    [{ key: '8aac7ae4268a22a3' }],
  );
  assert.deepEqual(
    parseLavishHealthPayload(JSON.stringify({ ok: true, app: 'lavish-axi', listeners: [] })),
    [],
  );
  assert.equal(
    parseLavishHealthPayload(
      JSON.stringify({ ok: true, app: 'something-else', listeners: [{ key: 'abcd1234' }] }),
    ),
    null,
  );
  assert.equal(parseLavishHealthPayload('{not json'), null);
});

test('readLavishOpenFiles filters to live open listeners and rejects symlinks or unsafe permissions', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agent-hq-lavish-state-'));
  const uid = process.getuid!();
  try {
    const stateDir = join(root, 'state');
    mkdirSync(stateDir, { mode: 0o700 });
    const stateFile = join(stateDir, 'state.json');
    writeFileSync(
      stateFile,
      JSON.stringify({
        sessions: {
          liveOpen: {
            key: 'liveOpen',
            file: '/Users/test/repo/.lavish/plan.html',
            status: 'open',
            chat: [{ role: 'user', text: 'SENTINEL_PRIVATE_CHAT' }],
          },
          staleOpen: {
            key: 'staleOpen',
            file: '/Users/test/repo/.lavish/old.html',
            status: 'open',
          },
          endedLive: {
            key: 'endedLive',
            file: '/Users/test/repo/.lavish/ended.html',
            status: 'ended',
          },
          relativeFile: {
            key: 'relativeFile',
            file: 'relative/plan.html',
            status: 'open',
          },
        },
      }),
      { mode: 0o600 },
    );

    const openFiles = await readLavishOpenFiles(
      ['liveOpen', 'endedLive', 'relativeFile', 'missing'],
      stateDir,
      uid,
    );
    assert.deepEqual(openFiles, [{ key: 'liveOpen', file: '/Users/test/repo/.lavish/plan.html' }]);
    assert.equal(JSON.stringify(openFiles).includes('SENTINEL_PRIVATE_CHAT'), false);

    // Wrong UID fails closed.
    assert.deepEqual(await readLavishOpenFiles(['liveOpen'], stateDir, uid + 1), []);

    // Symlinked state directory fails closed.
    const symlinkDir = join(root, 'state-link');
    symlinkSync(stateDir, symlinkDir);
    assert.deepEqual(await readLavishOpenFiles(['liveOpen'], symlinkDir, uid), []);
    assert.deepEqual(await readLavishOpenFiles(['liveOpen'], symlinkDir + '/', uid), []);

    // Group-writable state file fails closed.
    chmodSync(stateFile, 0o660);
    assert.deepEqual(await readLavishOpenFiles(['liveOpen'], stateDir, uid), []);
    chmodSync(stateFile, 0o600);

    // Symlinked state.json fails closed.
    const linkDir = join(root, 'link-file-dir');
    mkdirSync(linkDir, { mode: 0o700 });
    symlinkSync(stateFile, join(linkDir, 'state.json'));
    assert.deepEqual(await readLavishOpenFiles(['liveOpen'], linkDir, uid), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('matches Antigravity brain UUIDs and workspace directory prefixes fail-closed', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agent-hq-lavish-match-'));
  try {
    const homeDir = join(root, 'home');
    const agyUuid = '4a08f837-7dbb-41b6-9dd1-3b1ca33ff8e9';
    const agyFile = join(
      homeDir,
      '.gemini',
      'antigravity-cli',
      'brain',
      agyUuid,
      'scratch',
      'plan.html',
    );
    const unknownAgyFile = join(
      homeDir,
      '.gemini',
      'antigravity-cli',
      'brain',
      '11111111-1111-4111-8111-111111111111',
      'scratch',
      'other.html',
    );
    const parentRepo = join(root, 'work', 'app');
    const nestedRepo = join(root, 'work', 'app', 'packages', 'sub');
    const siblingRepo = join(root, 'work', 'app-two');
    const dupRepo = join(root, 'work', 'shared');
    const tmpFile = join(root, 'tmp-outside', 'review.html');

    for (const dir of [
      join(homeDir, '.gemini', 'antigravity-cli', 'brain', agyUuid, 'scratch'),
      join(parentRepo, '.lavish'),
      join(nestedRepo, '.lavish'),
      join(siblingRepo, '.lavish'),
      join(dupRepo, '.lavish'),
      join(root, 'tmp-outside'),
    ]) {
      mkdirSync(dir, { recursive: true });
    }
    const nestedFile = join(nestedRepo, '.lavish', 'sub.html');
    const siblingFile = join(siblingRepo, '.lavish', 'two.html');
    const dupFile = join(dupRepo, '.lavish', 'ambiguous.html');
    for (const file of [agyFile, nestedFile, siblingFile, dupFile, tmpFile]) {
      writeFileSync(file, '<html/>');
    }

    const workspaces = [
      {
        id: 'ws-agy',
        name: 'Neon Fix',
        workspaceDirectory: join(root, 'work', 'toolkit'),
        status: 'running',
      },
      { id: 'ws-parent', name: 'App', workspaceDirectory: parentRepo, status: 'running' },
      { id: 'ws-nested', name: 'Sub', workspaceDirectory: nestedRepo, status: 'running' },
      { id: 'ws-sibling', name: 'App Two', workspaceDirectory: siblingRepo, status: 'running' },
      { id: 'ws-dup-a', name: 'Dup A', workspaceDirectory: dupRepo, status: 'running' },
      { id: 'ws-dup-b', name: 'Dup B', workspaceDirectory: dupRepo, status: 'running' },
      {
        id: 'ws-archived',
        name: 'Archived',
        workspaceDirectory: join(root, 'tmp-outside'),
        archivingAt: '2026-12-14T00:00:00Z',
      },
    ];
    const agents = [
      {
        id: 'agent-agy',
        workspaceId: 'ws-agy',
        provider: 'antigravity',
        status: 'running',
        updatedAt: '2026-12-14T05:51:29.988Z',
        runtimeInfo: {
          provider: 'antigravity',
          sessionId: antigravityHandle(agyUuid.toUpperCase()),
        },
        persistence: { provider: 'antigravity', sessionId: antigravityHandle(agyUuid) },
      },
      {
        id: 'agent-agy-mismatch',
        workspaceId: 'ws-parent',
        provider: 'antigravity',
        status: 'running',
        runtimeInfo: { provider: 'claude', sessionId: antigravityHandle(agyUuid) },
      },
      {
        id: 'agent-nested',
        workspaceId: 'ws-nested',
        provider: 'codex',
        status: 'running',
      },
    ];

    const matches = await matchLavishSessionsToWorkspaces(
      [
        { key: 'key-agy', file: agyFile },
        { key: 'key-unknown-agy', file: unknownAgyFile },
        { key: 'key-nested', file: nestedFile },
        { key: 'key-sibling', file: siblingFile },
        { key: 'key-dup', file: dupFile },
        { key: 'key-tmp', file: tmpFile },
      ],
      workspaces,
      agents,
      { homeDir },
    );

    assert.deepEqual(matches, [
      { workspaceId: 'ws-agy', workspaceName: 'Neon Fix', agentId: 'agent-agy', key: 'key-agy' },
      {
        workspaceId: 'ws-nested',
        workspaceName: 'Sub',
        agentId: 'agent-nested',
        key: 'key-nested',
      },
      { workspaceId: 'ws-sibling', workspaceName: 'App Two', agentId: null, key: 'key-sibling' },
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('workspaceHandoffs excludes needs_input and explicit metadata workspaces from pending RPC list', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'agent-hq-ws-rpc-'));
  try {
    const fileA = join(directory, 'a', '.lavish', 'plan.html');
    const fileB = join(directory, 'b', '.lavish', 'plan.html');
    const fileC = join(directory, 'c', '.lavish', 'plan.html');
    mkdirSync(join(directory, 'a', '.lavish'), { recursive: true });
    mkdirSync(join(directory, 'b', '.lavish'), { recursive: true });
    mkdirSync(join(directory, 'c', '.lavish'), { recursive: true });
    writeFileSync(fileA, '<html/>');
    writeFileSync(fileB, '<html/>');
    writeFileSync(fileC, '<html/>');

    const { paseo } = fakePaseo({
      workspaces: [
        {
          id: 'ws-lavish',
          name: 'Lavish',
          workspaceDirectory: join(directory, 'a'),
          status: 'running',
          metadata: {},
        },
        {
          id: 'ws-native',
          name: 'Native',
          workspaceDirectory: join(directory, 'b'),
          status: 'needs_input',
          metadata: {},
        },
        {
          id: 'ws-explicit',
          name: 'Explicit',
          workspaceDirectory: join(directory, 'c'),
          status: 'running',
          metadata: { [workflowActionKey]: true },
        },
      ],
    });

    const result = await workspaceHandoffs(paseo, {
      port: 4387,
      probeHealth: async () => [{ key: 'k1' }, { key: 'k2' }, { key: 'k3' }],
      readOpenFiles: async () => [
        { key: 'k1', file: fileA },
        { key: 'k2', file: fileB },
        { key: 'k3', file: fileC },
      ],
    });
    assert.deepEqual(result, { pending: ['ws-lavish'], suggestions: [] });

    // Empty listeners skips reading state.json entirely.
    let readCalled = false;
    const empty = await lavishWorkspaceHandoffs([], [], {
      port: 4387,
      probeHealth: async () => [],
      readOpenFiles: async () => {
        readCalled = true;
        return [];
      },
    });
    assert.deepEqual(empty, []);
    assert.equal(readCalled, false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('registerActionHandoff injects launch-only tool/prompt, authorizes callers, and auto-clears safely', async () => {
  const sent: PluginNotificationSendInput[] = [];
  const notifications: PluginNotifications = {
    async send(input) {
      sent.push(input);
      return { status: 'sent', notificationId: `n-${sent.length}` };
    },
  };
  const { server, invokeHook } = createFakeServer(notifications);
  const { paseo, metadataWrites } = fakePaseo({
    workspaces: [
      {
        id: 'ws-1',
        name: 'Toolkit',
        workspaceDirectory: '/tmp/ws-1',
        status: 'running',
        metadata: {},
      },
    ],
  });
  const watcher = createHandoffWatcher({
    notifications,
    pollIntervalMs: 60_000,
    collect: async () => ({
      pending: [],
      suggestions: [],
      lavish: [],
      explicit: [],
      nativeNeedsInput: new Set(),
      workspaceNames: new Map([['ws-1', 'Toolkit']]),
    }),
  });
  const controller = registerActionHandoff(server, watcher);
  try {
    // Interactive agent attached to workspace gets tool + launch-only prompt appended cleanly.
    const existingPrompt = 'Existing plugin prompt';
    const openReq: PluginSessionOpenRequest = {
      agentId: 'agent-1',
      workspaceId: 'ws-1',
      provider: 'antigravity',
      cwd: '/tmp/ws-1',
      reason: 'create',
      purpose: 'interactive',
      title: 'Fix',
      background: false,
      labels: {},
      metadata: {},
      appendSystemPrompt: [existingPrompt],
      tools: [],
      env: {},
      mcpServers: {},
    };
    const augmented = (await invokeHook(
      'agent.open.before',
      { request: openReq },
      paseo,
    )) as PluginSessionOpenRequest;
    assert.equal(augmented.tools.length, 1);
    assert.equal(augmented.tools[0]!.name, ACTION_HANDOFF_TOOL_NAME);
    assert.deepEqual(augmented.appendSystemPrompt, [existingPrompt, ACTION_HANDOFF_PROMPT]);

    // History, background, and workspace-less opens are left untouched.
    assert.equal(
      await invokeHook('agent.open.before', { request: { ...openReq, purpose: 'history' } }, paseo),
      undefined,
    );
    assert.equal(
      await invokeHook('agent.open.before', { request: { ...openReq, background: true } }, paseo),
      undefined,
    );
    assert.equal(
      await invokeHook('agent.open.before', { request: { ...openReq, workspaceId: null } }, paseo),
      undefined,
    );

    // Background or workspace-less caller is denied by the tool itself.
    const deniedBg = await controller.tool.execute({ state: 'waiting' }, {
      agent: {
        id: 'bg-1',
        workspaceId: 'ws-1',
        parentAgentId: null,
        provider: 'codex',
        cwd: '/tmp',
        title: null,
        background: true,
        metadata: {},
      },
      paseo,
      signal: new AbortController().signal,
    } as AgentToolContext);
    assert.equal(deniedBg.isError, true);
    assert.equal(metadataWrites.length, 0);
    assert.equal(sent.length, 0);

    // Interactive agent 1 signals waiting -> sets metadata + sends notification immediately.
    const agent1 = {
      id: 'agent-1',
      workspaceId: 'ws-1',
      parentAgentId: null,
      provider: 'antigravity',
      cwd: '/tmp/ws-1',
      title: 'Fix',
      background: false,
      metadata: {},
    };
    const agent2 = { ...agent1, id: 'agent-2' };
    const okWait = await controller.tool.execute(
      { state: 'waiting', summary: 'Review\n\tpre-code check\u0007' },
      { agent: agent1, paseo, signal: new AbortController().signal } as AgentToolContext,
    );
    assert.equal(okWait.isError, undefined);
    assert.deepEqual(metadataWrites.at(-1), {
      workspaceId: 'ws-1',
      patch: { [workflowActionKey]: true },
    });
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.title, 'Action needed — Toolkit');
    assert.equal(sent[0]!.body, 'Review pre-code check');
    assert.deepEqual(sent[0]!.open, { type: 'agent', agentId: 'agent-1' });

    // agent.turn.after deliberately does NOT clear (keeps background poll flagged).
    await invokeHook(
      'agent.turn.after',
      { agent: agent1, turnId: 't1', outcome: { kind: 'completed' } },
      paseo,
    );
    assert.equal(metadataWrites.length, 1);

    // Sibling agent 2 also signals waiting -> agent 1 starting a new turn must NOT clear agent 2's flag.
    await controller.tool.execute({ state: 'waiting', summary: 'Second review' }, {
      agent: agent2,
      paseo,
      signal: new AbortController().signal,
    } as AgentToolContext);
    const writesBeforeTurn = metadataWrites.length;
    await invokeHook('agent.turn.before', { agent: agent1, turnId: 't2' }, paseo);
    assert.equal(metadataWrites.length, writesBeforeTurn);

    // When agent 2 closes, last owner is gone -> auto-clears metadata.
    await invokeHook('agent.close.after', { agent: agent2 }, paseo);
    assert.deepEqual(metadataWrites.at(-1), {
      workspaceId: 'ws-1',
      patch: { [workflowActionKey]: null },
    });

    // Unowned manual flag is NOT cleared by an unrelated agent's turn.
    const writesAfterClear = metadataWrites.length;
    await invokeHook('agent.turn.before', { agent: agent1, turnId: 't3' }, paseo);
    assert.equal(metadataWrites.length, writesAfterClear);

    // A wait joining an existing manual workflow must not acquire ownership of its flag.
    const manual = fakePaseo({
      workspaces: [{ id: 'ws-1', status: 'running', metadata: { [workflowActionKey]: true } }],
    });
    await controller.tool.execute({ state: 'waiting' }, {
      agent: agent1,
      paseo: manual.paseo,
      signal: new AbortController().signal,
    } as AgentToolContext);
    await invokeHook('agent.turn.before', { agent: agent1, turnId: 't4' }, manual.paseo);
    assert.ok(!manual.metadataWrites.some(({ patch }) => patch[workflowActionKey] === null));

    // Workspace archive drops tracking without writing metadata to archived workspace.
    await controller.tool.execute({ state: 'waiting' }, {
      agent: agent1,
      paseo,
      signal: new AbortController().signal,
    } as AgentToolContext);
    const writesBeforeArchive = metadataWrites.length;
    await invokeHook('workspace.archive.after', { workspace: { id: 'ws-1' } }, paseo);
    await invokeHook('agent.archive.after', { agent: agent1, archivedAt: 'now' }, paseo);
    assert.equal(metadataWrites.length, writesBeforeArchive);

    assert.equal(sanitizeActionSummary('   \n\t  '), undefined);
    assert.equal(sanitizeActionSummary('a'.repeat(110))?.length, 100);
  } finally {
    controller.dispose();
    watcher.stop();
  }
});

test('handoff watcher suppresses startup baseline, deduplicates Option 1 + Option 2, and re-notifies on next round', async () => {
  const sent: PluginNotificationSendInput[] = [];
  let failNotifications = false;
  const notifications: PluginNotifications = {
    async send(input) {
      if (failNotifications) throw new Error('rate limited');
      sent.push(input);
      return { status: 'sent', notificationId: `n-${sent.length}` };
    },
  };

  let currentSnapshot: Awaited<ReturnType<typeof collectWorkspaceHandoffs>> = {
    pending: ['ws-boot'],
    suggestions: [],
    lavish: [
      {
        workspaceId: 'ws-boot',
        workspaceName: 'Already Waiting',
        agentId: 'a-boot',
        key: 'boot-key',
      },
    ],
    explicit: [],
    nativeNeedsInput: new Set(),
    workspaceNames: new Map([
      ['ws-boot', 'Already Waiting'],
      ['ws-live', 'Neon Fix'],
    ]),
  };

  let clock = 10_000;
  const watcher = createHandoffWatcher({
    notifications,
    pollIntervalMs: 60_000,
    cacheTtlMs: 2_000,
    now: () => clock,
    collect: async () => currentSnapshot,
  });
  const { paseo } = fakePaseo({});

  try {
    // First poll establishes startup baseline: badge returned, ZERO notifications sent.
    const first = await watcher.readHandoffs(paseo);
    assert.deepEqual(first, { pending: ['ws-boot'], suggestions: [] });
    assert.equal(sent.length, 0);

    // Within cache TTL, RPC returns cached result without re-polling.
    clock += 500;
    const cached = await watcher.readHandoffs(paseo);
    assert.deepEqual(cached, { pending: ['ws-boot'], suggestions: [] });

    // Transition: new Lavish review on ws-live -> sends exactly 1 notification.
    clock += 3_000;
    currentSnapshot = {
      pending: ['ws-live'],
      suggestions: [],
      lavish: [
        { workspaceId: 'ws-live', workspaceName: 'Neon Fix', agentId: 'a-live', key: 'k-round-1' },
      ],
      explicit: [],
      nativeNeedsInput: new Set(),
      workspaceNames: new Map([['ws-live', 'Neon Fix']]),
    };
    await watcher.readHandoffs(paseo);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.title, 'Action needed — Neon Fix');
    assert.equal(sent[0]!.body, 'A Lavish review is waiting for your feedback.');
    assert.deepEqual(sent[0]!.open, { type: 'agent', agentId: 'a-live' });

    // Steady-state next poll -> 0 duplicate notifications.
    clock += 3_000;
    await watcher.readHandoffs(paseo);
    assert.equal(sent.length, 1);

    // Option 1 explicit call while Lavish is ALREADY active on same workspace -> 0 duplicate notification.
    await watcher.notifyExplicitWaiting({
      workspaceId: 'ws-live',
      agentId: 'a-live',
      summary: 'Check review',
    });
    assert.equal(sent.length, 1);

    // Clear both -> next round notifies again!
    clock += 3_000;
    currentSnapshot = {
      pending: [],
      suggestions: [],
      lavish: [],
      explicit: [],
      nativeNeedsInput: new Set(),
      workspaceNames: new Map([['ws-live', 'Neon Fix']]),
    };
    await watcher.readHandoffs(paseo);

    // Option 1 fires FIRST, then Option 2 Lavish detects 1 tick later -> only 1 notification total!
    await watcher.notifyExplicitWaiting({
      workspaceId: 'ws-live',
      agentId: 'a-live',
      summary: 'Round 2 ready',
    });
    assert.equal(sent.length, 2);
    assert.equal(sent[1]!.body, 'Round 2 ready');

    clock += 3_000;
    currentSnapshot = {
      pending: [],
      suggestions: [],
      lavish: [
        { workspaceId: 'ws-live', workspaceName: 'Neon Fix', agentId: 'a-live', key: 'k-round-2' },
      ],
      explicit: [{ workspaceId: 'ws-live', workspaceName: 'Neon Fix' }],
      nativeNeedsInput: new Set(),
      workspaceNames: new Map([['ws-live', 'Neon Fix']]),
    };
    await watcher.readHandoffs(paseo);
    assert.equal(sent.length, 2);

    // Notification errors never crash the watcher.
    failNotifications = true;
    clock += 3_000;
    currentSnapshot = {
      pending: ['ws-err'],
      suggestions: [],
      lavish: [{ workspaceId: 'ws-err', workspaceName: 'Err', agentId: null, key: 'k-err' }],
      explicit: [],
      nativeNeedsInput: new Set(),
      workspaceNames: new Map([['ws-err', 'Err']]),
    };
    const res = await watcher.readHandoffs(paseo);
    assert.deepEqual(res, { pending: ['ws-err'], suggestions: [] });
  } finally {
    watcher.stop();
  }
});

test('clearExplicit during an in-flight poll prevents stale explicit metadata from re-notifying', async () => {
  const sent: PluginNotificationSendInput[] = [];
  const notifications: PluginNotifications = {
    async send(input) {
      sent.push(input);
      return { status: 'sent', notificationId: `n-${sent.length}` };
    },
  };

  let pollCount = 0;
  let releaseSecondPoll: (() => void) | null = null;
  let clock = 1_000;
  const watcher = createHandoffWatcher({
    notifications,
    pollIntervalMs: 60_000,
    cacheTtlMs: 2_000,
    now: () => clock,
    collect: async () => {
      pollCount++;
      if (pollCount === 1) {
        return {
          pending: [],
          suggestions: [],
          lavish: [],
          explicit: [],
          nativeNeedsInput: new Set(),
          workspaceNames: new Map([['ws-race', 'Race WS']]),
        };
      }
      await new Promise<void>((resolve) => {
        releaseSecondPoll = resolve;
      });
      return {
        pending: [],
        suggestions: [],
        lavish: [],
        explicit: [{ workspaceId: 'ws-race', workspaceName: 'Race WS' }],
        nativeNeedsInput: new Set(),
        workspaceNames: new Map([['ws-race', 'Race WS']]),
      };
    },
  });
  const { paseo } = fakePaseo({});

  try {
    // Baseline poll completes.
    await watcher.readHandoffs(paseo);
    assert.equal(sent.length, 0);

    // Agent signals waiting -> 1 notification.
    await watcher.notifyExplicitWaiting({
      workspaceId: 'ws-race',
      agentId: 'a1',
      summary: 'Check',
    });
    assert.equal(sent.length, 1);

    // Poll 2 starts while metadata is still true, then clearExplicit runs before Poll 2 resolves.
    clock += 3_000;
    const inflight = watcher.readHandoffs(paseo);
    await new Promise((resolve) => setTimeout(resolve, 10));
    watcher.clearExplicit('ws-race');
    releaseSecondPoll!();
    await inflight;

    // Stale poll result must NOT re-notify after clearExplicit.
    assert.equal(sent.length, 1);
  } finally {
    watcher.stop();
  }
});

test('unresolved review paths cannot establish workspace containment', async () => {
  const matches = await matchLavishSessionsToWorkspaces(
    [{ key: 'missing', file: '/repo/link/missing.html' }],
    [{ id: 'ws', workspaceDirectory: '/repo' }],
    [],
    {
      realpathFn: async (path) => {
        if (path.endsWith('missing.html')) throw new Error('missing target');
        return path;
      },
    },
  );
  assert.deepEqual(matches, []);
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function recordingNotifications() {
  const sent: PluginNotificationSendInput[] = [];
  const notifications: PluginNotifications = {
    async send(input) {
      sent.push(input);
      return { status: 'sent', notificationId: String(sent.length) };
    },
  };
  return { sent, notifications };
}

const emptySnapshot = () => ({
  pending: [],
  suggestions: [],
  lavish: [],
  explicit: [],
  nativeNeedsInput: new Set<string>(),
  workspaceNames: new Map<string, string>(),
});

for (const native of [true, false]) {
  test(
    native
      ? 'native input during a tool wait suppresses immediate notification'
      : 'closing an agent during an in-flight wait removes its flag',
    async () => {
      const { sent, notifications } = recordingNotifications();
      const { server, invokeHook } = createFakeServer(notifications);
      const started = deferred<void>();
      const write = deferred<void>();
      const workspace = { id: 'ws', status: 'running', metadata: {} };
      const { paseo, metadataWrites } = fakePaseo({
        workspaces: [workspace],
        setMetadata: async () => {
          started.resolve();
          await write.promise;
        },
      });
      const watcher = createHandoffWatcher({ notifications, collect: async () => emptySnapshot() });
      const controller = registerActionHandoff(server, watcher);
      try {
        await watcher.readHandoffs(paseo);
        if (native) workspace.status = 'needs_input';
        const agent = { id: 'a', workspaceId: 'ws', background: false };
        const waiting = controller.tool.execute({ state: 'waiting' }, {
          agent,
          paseo,
          signal: new AbortController().signal,
        } as AgentToolContext);
        await started.promise;
        const closing = invokeHook('agent.close.after', { agent }, paseo);
        write.resolve();
        await Promise.all([waiting, closing]);
        if (native) assert.equal(sent.length, 0);
        else assert.deepEqual(metadataWrites.at(-1)?.patch, { [workflowActionKey]: null });
      } finally {
        controller.dispose();
        watcher.stop();
      }
    },
  );
}

test('same page can notify on a second round inside Paseo’s 60 second dedup window', async () => {
  const { sent, notifications } = recordingNotifications();
  const { paseo } = fakePaseo({});
  let active = false;
  const watcher = createHandoffWatcher({
    notifications,
    cacheTtlMs: 0,
    collect: async () => ({
      ...emptySnapshot(),
      lavish: active
        ? [{ workspaceId: 'ws', agentId: null, workspaceName: null, key: 'same' }]
        : [],
    }),
  });
  try {
    for (const value of [false, true, false, true]) {
      active = value;
      await watcher.readHandoffs(paseo);
    }
    assert.equal(sent.length, 2);
    assert.notEqual(sent[0]?.key, sent[1]?.key);
  } finally {
    watcher.stop();
  }
});

test('an older poll cannot erase a newer tool wait and replay it next tick', async () => {
  const { sent, notifications } = recordingNotifications();
  const { paseo } = fakePaseo({});
  const delayed = deferred<ReturnType<typeof emptySnapshot>>();
  let count = 0;
  const watcher = createHandoffWatcher({
    notifications,
    cacheTtlMs: 0,
    collect: async () => {
      count++;
      if (count === 1) return emptySnapshot();
      if (count === 2) return delayed.promise;
      return { ...emptySnapshot(), explicit: [{ workspaceId: 'ws', workspaceName: null }] };
    },
  });
  try {
    await watcher.readHandoffs(paseo);
    const poll = watcher.readHandoffs(paseo);
    await watcher.notifyExplicitWaiting({ workspaceId: 'ws', agentId: 'a' });
    delayed.resolve(emptySnapshot());
    await poll;
    await watcher.readHandoffs(paseo);
    assert.equal(sent.length, 1);
  } finally {
    watcher.stop();
  }
});
