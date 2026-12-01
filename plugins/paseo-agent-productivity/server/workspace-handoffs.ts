import { createHash } from 'node:crypto';
import type { PluginHandlerContext } from '@getpaseo/plugin/server';
import { dismissedReviewKey, workflowActionKey } from '../shared/workspace-handoffs.ts';
import { pdlcNeedsOwner } from './pdlc-handoff.ts';

type Paseo = PluginHandlerContext['paseo'];
type Agent = Awaited<ReturnType<Paseo['agents']['list']>>['entries'][number]['agent'];

function hasAction(text: string) {
  const plain = text
    .replace(/[*_\x60]/g, '')
    .trim()
    .replace(/[.!]$/, '');
  return (
    plain.length > 0 && !/^(?:none|n\/a|no action(?:s)? (?:needed|required)|[-—]+)$/i.test(plain)
  );
}

/** Read the final, formatted handoff. Ignore examples inside fenced code and quoted prose. */
export function hasYourActions(text: string) {
  if (text.length > 131_072) return false;
  let fence: string | undefined;
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = undefined;
    } else if (marker) {
      fence = marker;
    } else {
      lines.push(line);
    }
  }
  const heading = lines.findLastIndex((line) =>
    /^ {0,3}(?:#{1,6}\s+)?(?:\*\*|__)?Your actions(?::)?(?:\*\*|__)?\s*$/i.test(line),
  );
  if (heading === -1) return false;
  const section = lines.slice(heading + 1).filter((line) => line.trim());
  if (section.some((line) => /^ {0,3}#{1,6}\s/.test(line))) return false;
  if (!section[0]?.trimStart().startsWith('|')) {
    return section.some((line) => {
      const item = /^ {0,3}(?:[-*+]\s+|\d+[.)]\s+)(.+)$/.exec(line);
      return item !== null && hasAction(item[1]!);
    });
  }
  if (!/^\s*\|\s*(?:\*\*)?Action(?:s)?(?:\*\*)?\s*\|/i.test(section[0] ?? '')) return false;
  if (!/^\s*\|\s*:?-{3,}:?\s*\|/.test(section[1] ?? '')) return false;
  return section.slice(2).some((line) => {
    const cell = /^\s*\|([^|]+)\|/.exec(line);
    return cell !== null && hasAction(cell[1]!);
  });
}

function latestReplyCandidate(agent: Agent) {
  return (agent.status === 'idle' || agent.status === 'closed') && !agent.activeTurn;
}

async function suggestedReply(paseo: Paseo, agent: Agent) {
  const page = await paseo.agents.ref(agent.id).timeline.refetch({
    direction: 'tail',
    limit: 48,
    projection: 'projected',
  });
  if (page.error || page.agentId !== agent.id || page.gap || page.hasNewer) return undefined;
  if (!page.agent || !latestReplyCandidate(page.agent)) return undefined;
  const reply = page.entries.findLast(
    ({ item }) => item.type === 'assistant_message' || item.type === 'user_message',
  );
  return reply?.item.type === 'assistant_message' && hasYourActions(reply.item.text)
    ? `${agent.id}:${page.epoch}:${reply.seqEnd}`
    : null;
}

export function createWorkspaceHandoffs() {
  let cached = new Map<string, { revision: string; suggestion: string | null }>();

  return async (paseo: Paseo, includeSuggestions: boolean) => {
    const agentsByWorkspace = new Map<string, Agent[]>();
    const agents = new Map<string, Agent>();
    let cursor: string | undefined;
    do {
      const page: Awaited<ReturnType<Paseo['agents']['list']>> = await paseo.agents.list({
        filter: { includeArchived: false },
        page: { limit: 200, cursor },
      });
      for (const { agent } of page.entries) agents.set(agent.id, agent);
      cursor = page.pageInfo.hasMore ? (page.pageInfo.nextCursor ?? undefined) : undefined;
    } while (cursor);
    for (const agent of agents.values()) {
      if (!agent.workspaceId || agent.archivedAt) continue;
      const parentId = agent.labels?.['paseo.parent-agent-id'];
      if (parentId && agents.get(parentId)?.workspaceId === agent.workspaceId) continue;
      const workspaceAgents = agentsByWorkspace.get(agent.workspaceId) ?? [];
      workspaceAgents.push(agent);
      agentsByWorkspace.set(agent.workspaceId, workspaceAgents);
    }

    const pending: string[] = [];
    const suggestions: { workspaceId: string; stamp: string }[] = [];
    const nextCache = new Map<string, { revision: string; suggestion: string | null }>();
    cursor = undefined;
    do {
      const page: Awaited<ReturnType<Paseo['workspaces']['list']>> = await paseo.workspaces.list({
        page: { limit: 200, cursor },
      });
      for (const workspace of page.entries) {
        if (
          workspace.archivingAt ||
          workspace.status === 'needs_input' ||
          workspace.metadata?.[workflowActionKey] === true
        )
          continue;
        const chats = agentsByWorkspace.get(workspace.id) ?? [];
        for (const agent of chats) {
          const sessionId = agent.runtimeInfo?.sessionId ?? agent.persistence?.sessionId;
          if (
            sessionId &&
            agent.cwd === workspace.workspaceDirectory &&
            (await pdlcNeedsOwner(
              agent.cwd,
              agent.persistence?.provider ?? agent.provider,
              sessionId,
            ))
          ) {
            pending.push(workspace.id);
            break;
          }
        }
        if (!includeSuggestions || pending.at(-1) === workspace.id) continue;
        const matches: string[] = [];
        for (const agent of chats.filter(latestReplyCandidate)) {
          const sessionId = agent.runtimeInfo?.sessionId ?? agent.persistence?.sessionId;
          const revision = JSON.stringify([agent.updatedAt, agent.lastUserMessageAt, sessionId]);
          const previous = cached.get(agent.id);
          try {
            const suggestion =
              previous?.revision === revision
                ? previous.suggestion
                : await suggestedReply(paseo, agent);
            if (suggestion !== undefined) nextCache.set(agent.id, { revision, suggestion });
            if (suggestion) matches.push(suggestion);
          } catch {
            // A timeline can be unavailable without affecting other workspaces.
          }
        }
        if (matches.length) {
          const stamp = createHash('sha256').update(JSON.stringify(matches.sort())).digest('hex');
          if (workspace.metadata?.[dismissedReviewKey] !== stamp) {
            suggestions.push({ workspaceId: workspace.id, stamp });
          }
        }
      }
      cursor = page.pageInfo.hasMore ? (page.pageInfo.nextCursor ?? undefined) : undefined;
    } while (cursor);
    cached = nextCache;
    return { pending, suggestions };
  };
}
