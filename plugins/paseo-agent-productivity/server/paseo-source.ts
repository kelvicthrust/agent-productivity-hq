import type { PluginHandlerContext } from '@getpaseo/plugin/server';
import { z } from 'zod';
import { antigravityConversationId } from '../shared/antigravity-session.ts';
import type { JsonValue, PaseoRead } from '../shared/native.ts';

const agentOptions = z.object({
  filter: z.object({ includeArchived: z.boolean(), requiresAttention: z.literal(true).optional() }),
  sort: z
    .tuple([
      z.object({ key: z.literal('status_priority'), direction: z.literal('asc') }),
      z.object({ key: z.literal('updated_at'), direction: z.literal('desc') }),
    ])
    .optional(),
  page: z.object({ limit: z.number().int().positive().max(200), cursor: z.string().optional() }),
});

const parentLabel = 'paseo.parent-agent-id';

/**
 * Paseo keys each usage report by the source that produced it. Codex and Claude Code use their own IDs; an Antigravity quota
 * source can be built in (`antigravity`) or come from a plugin whose ID ends with it (`better-paseo-antigravity`).
 */
function quotaProvider(sourceId: string): 'codex' | 'claude' | 'antigravity' | null {
  if (sourceId === 'codex' || sourceId === 'claude') return sourceId;
  return /(?:^|[-_.])antigravity$/i.test(sourceId) ? 'antigravity' : null;
}
const json = (value: unknown): JsonValue => z.json().parse(JSON.parse(JSON.stringify(value)));

function sessionHandle(
  provider: string,
  value: string | null,
  runtimeProvider?: string | null,
): string | null | undefined {
  if (provider !== 'antigravity' || value === null) return value;
  if (runtimeProvider != null && runtimeProvider !== provider) return undefined;
  const sessionId = antigravityConversationId(value);
  return sessionId === null
    ? undefined
    : `plugin:${JSON.stringify({ version: 1, data: { sessionId } })}`;
}

/** Borrow the daemon's client and send only the fields HQ's collectors read. */
export function paseoSource(paseo: PluginHandlerContext['paseo']): PaseoRead {
  return async (request) => {
    if (request.kind === 'usage') {
      const result = await paseo.providers.listUsage();
      return json({
        fetchedAt: result.fetchedAt,
        providers: result.providers.flatMap(
          ({ providerId, status, fetchedAt, nextRefreshAt, windows }) => {
            const provider = quotaProvider(providerId);
            if (provider === null) return [];
            return [
              {
                providerId: provider,
                status,
                fetchedAt,
                nextRefreshAt,
                windows: windows.map((window) => {
                  const { id, label, usedPct, remainingPct, resetsAt } = window;
                  const extra = window as { durationSeconds?: unknown; summary?: unknown };
                  return {
                    id,
                    label,
                    usedPct,
                    remainingPct,
                    resetsAt,
                    ...(typeof extra.durationSeconds === 'number' && {
                      durationSeconds: extra.durationSeconds,
                    }),
                    ...(extra.summary === true && { summary: true }),
                  };
                }),
              },
            ];
          },
        ),
      });
    }

    const { filter, sort, page } = agentOptions.parse(request.options);
    const result = await paseo.agents.list({
      filter: { ...filter, includeBackground: true },
      ...(sort && { sort }),
      page,
    });
    return json({
      entries: result.entries.map(({ agent, project }) => ({
        agent: {
          id: agent.id,
          provider: agent.provider,
          ...(agent.provider === 'antigravity' && {
            model: agent.model,
            thinkingOptionId: agent.thinkingOptionId,
            effectiveThinkingOptionId: agent.effectiveThinkingOptionId,
          }),
          title: agent.title,
          workspaceId: agent.workspaceId,
          cwd: agent.cwd,
          labels: { [parentLabel]: agent.labels?.[parentLabel] },
          runtimeInfo: agent.runtimeInfo && {
            sessionId: sessionHandle(
              agent.provider,
              agent.runtimeInfo.sessionId,
              agent.runtimeInfo.provider,
            ),
            ...(agent.provider === 'antigravity' && {
              provider: agent.runtimeInfo.provider,
              model: agent.runtimeInfo.model,
              thinkingOptionId: agent.runtimeInfo.thinkingOptionId,
            }),
          },
          lastUserMessageAt: agent.lastUserMessageAt,
          persistence: agent.persistence && { provider: agent.persistence.provider },
          archivedAt: agent.archivedAt,
          status: agent.status,
          activeTurn: agent.activeTurn && { startedAt: agent.activeTurn.startedAt },
          backgroundWork: agent.backgroundWork && { count: agent.backgroundWork.count },
          pendingPermissions: agent.pendingPermissions?.slice(0, 1).map(({ kind }) => ({ kind })),
          requiresAttention: agent.requiresAttention,
          attentionReason: agent.attentionReason,
          attentionTimestamp: agent.attentionTimestamp,
          updatedAt: agent.updatedAt,
          createdAt: agent.createdAt,
          providerUnavailable: agent.providerUnavailable,
        },
        project: project && { workspaceName: project.workspaceName },
      })),
      pageInfo: result.pageInfo,
    });
  };
}
