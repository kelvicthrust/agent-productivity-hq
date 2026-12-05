import assert from 'node:assert/strict';
import test from 'node:test';
import type { PluginHandlerContext } from '@getpaseo/plugin/server';
import { paseoSource } from '../server/paseo-source.ts';

test('passes the priority and attention filters and projects only the allowed work metadata', async () => {
  const options = {
    filter: { includeArchived: false, requiresAttention: true },
    sort: [
      { key: 'status_priority', direction: 'asc' },
      { key: 'updated_at', direction: 'desc' },
    ],
    page: { limit: 60 },
  };
  const pageInfo = { hasMore: false, nextCursor: null };
  const paseo = {
    agents: {
      list: async (received: unknown) => {
        assert.deepEqual(received, {
          ...options,
          filter: { ...options.filter, includeBackground: true },
        });
        return {
          entries: [
            {
              agent: {
                id: 'agent',
                lastUserMessageAt: null,
                persistence: { provider: 'codex', sessionId: 'private-saved-session' },
                activeTurn: { startedAt: null, turnId: 'private-turn' },
                backgroundWork: { count: 1, description: 'private-process' },
                requiresAttention: true,
              },
            },
            { agent: { id: 'empty', lastUserMessageAt: null, persistence: null } },
            { agent: { id: 'unknown' } },
            {
              agent: {
                id: 'neon',
                provider: 'antigravity',
                model: 'gemini-4-neon',
                thinkingOptionId: 'high',
                effectiveThinkingOptionId: 'xhigh',
                config: { prompt: 'private' },
                runtimeInfo: {
                  provider: 'antigravity',
                  model: 'gemini-4-neon-xhigh',
                  sessionId:
                    'plugin:{"version":1,"data":{"sessionId":"5dfbf742-d5bd-4510-a293-1bfa6b49e2e7","prompt":"private"}}',
                },
              },
            },
          ],
          pageInfo,
        };
      },
    },
  } as unknown as PluginHandlerContext['paseo'];

  assert.deepEqual(await paseoSource(paseo)({ kind: 'agents', options }), {
    entries: [
      {
        agent: {
          id: 'agent',
          lastUserMessageAt: null,
          persistence: { provider: 'codex' },
          activeTurn: { startedAt: null },
          backgroundWork: { count: 1 },
          requiresAttention: true,
          labels: {},
        },
      },
      { agent: { id: 'empty', lastUserMessageAt: null, persistence: null, labels: {} } },
      { agent: { id: 'unknown', labels: {} } },
      {
        agent: {
          id: 'neon',
          provider: 'antigravity',
          model: 'gemini-4-neon',
          thinkingOptionId: 'high',
          effectiveThinkingOptionId: 'xhigh',
          runtimeInfo: {
            provider: 'antigravity',
            model: 'gemini-4-neon-xhigh',
            sessionId:
              'plugin:{"version":1,"data":{"sessionId":"5dfbf742-d5bd-4510-a293-1bfa6b49e2e7"}}',
          },
          labels: {},
        },
      },
    ],
    pageInfo,
  });
});

test('preserves valid Antigravity handles when runtimeInfo.provider is null and drops duplicate-key handles', async () => {
  const id = '5dfbf742-d5bd-4510-a293-1bfa6b49e2e7';
  const other = '3db10800-5fb8-463e-9d6f-dd4f7f2893d6';
  const options = { filter: { includeArchived: true }, page: { limit: 20 } };
  const pageInfo = { hasMore: false, nextCursor: null };
  const paseo = {
    agents: {
      list: async () => ({
        entries: [
          {
            agent: {
              id: 'null-runtime',
              provider: 'antigravity',
              runtimeInfo: {
                provider: null,
                sessionId: `plugin:{"version":1,"data":{"sessionId":"${id}","opaque":"drop"}}`,
              },
            },
          },
          {
            agent: {
              id: 'duplicate-key',
              provider: 'antigravity',
              runtimeInfo: {
                provider: 'antigravity',
                sessionId: `plugin:{"version":1,"data":{"sessionId":"${id}","sessionId":"${other}"}}`,
              },
            },
          },
          {
            agent: {
              id: 'mismatched-runtime',
              provider: 'antigravity',
              runtimeInfo: {
                provider: 'claude',
                sessionId: `plugin:{"version":1,"data":{"sessionId":"${id}"}}`,
              },
            },
          },
        ],
        pageInfo,
      }),
    },
  } as unknown as PluginHandlerContext['paseo'];

  assert.deepEqual(await paseoSource(paseo)({ kind: 'agents', options }), {
    entries: [
      {
        agent: {
          id: 'null-runtime',
          provider: 'antigravity',
          runtimeInfo: {
            provider: null,
            sessionId: `plugin:${JSON.stringify({ version: 1, data: { sessionId: id } })}`,
          },
          labels: {},
        },
      },
      {
        agent: {
          id: 'duplicate-key',
          provider: 'antigravity',
          runtimeInfo: { provider: 'antigravity' },
          labels: {},
        },
      },
      {
        agent: {
          id: 'mismatched-runtime',
          provider: 'antigravity',
          runtimeInfo: { provider: 'claude' },
          labels: {},
        },
      },
    ],
    pageInfo,
  });
});

test('projects Codex, Claude Code and Antigravity usage reports and leaves other sources out', async () => {
  const at = '2026-12-02T10:00:00.000Z';
  const weekly = { id: 'weekly', label: 'Weekly', usedPct: 40, remainingPct: 60, resetsAt: at };
  const paseo = {
    providers: {
      listUsage: async () => ({
        fetchedAt: at,
        providers: [
          {
            providerId: 'codex',
            status: 'available',
            fetchedAt: at,
            windows: [weekly],
            planLabel: 'Pro',
          },
          { providerId: 'claude', status: 'error', fetchedAt: at, windows: [], error: 'private' },
          {
            providerId: 'better-paseo-antigravity',
            displayName: 'Better Paseo Antigravity (private@example.com)',
            status: 'available',
            fetchedAt: at,
            windows: [
              { ...weekly, id: 'pro', durationSeconds: 604_800, summary: true, tone: 'default' },
              { ...weekly, id: 'flash', durationSeconds: 18_000 },
            ],
          },
          { providerId: 'opencode', status: 'available', fetchedAt: at, windows: [weekly] },
          {
            providerId: 'not-antigravity-plus',
            status: 'available',
            fetchedAt: at,
            windows: [weekly],
          },
        ],
      }),
    },
  } as unknown as PluginHandlerContext['paseo'];

  assert.deepEqual(await paseoSource(paseo)({ kind: 'usage' }), {
    fetchedAt: at,
    providers: [
      { providerId: 'codex', status: 'available', fetchedAt: at, windows: [weekly] },
      { providerId: 'claude', status: 'error', fetchedAt: at, windows: [] },
      {
        providerId: 'antigravity',
        status: 'available',
        fetchedAt: at,
        windows: [
          { ...weekly, id: 'pro', durationSeconds: 604_800, summary: true },
          { ...weekly, id: 'flash', durationSeconds: 18_000 },
        ],
      },
    ],
  });
});
