import type { PluginHandlerContext } from '@getpaseo/plugin/server';
import { antigravityConversationId } from '../shared/antigravity-session.ts';
import { workflowActionKey } from '../shared/workspace-handoffs.ts';
import { pdlcNeedsOwner } from './pdlc-handoff.ts';

type Paseo = PluginHandlerContext['paseo'];
type Agent = Awaited<ReturnType<Paseo['agents']['list']>>['entries'][number]['agent'];

function pdlcSession(
  agent: Agent,
): { harness: 'claude' | 'codex' | 'agy'; sessionId: string } | null {
  const provider = agent.provider;
  if (
    (agent.runtimeInfo?.provider != null && agent.runtimeInfo.provider !== provider) ||
    (agent.persistence?.provider != null && agent.persistence.provider !== provider)
  ) {
    return null;
  }
  const rawSessionId = agent.runtimeInfo?.sessionId ?? agent.persistence?.sessionId;
  if (!rawSessionId) return null;
  if (provider === 'antigravity') {
    const sessionId = antigravityConversationId(rawSessionId);
    return sessionId ? { harness: 'agy', sessionId } : null;
  }
  if (provider === 'claude' || provider === 'codex') {
    return { harness: provider, sessionId: rawSessionId };
  }
  return null;
}

export async function workspaceHandoffs(paseo: Paseo) {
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
        const session = pdlcSession(agent);
        if (
          session &&
          agent.cwd === workspace.workspaceDirectory &&
          (await pdlcNeedsOwner(agent.cwd, session.harness, session.sessionId))
        ) {
          pending.push(workspace.id);
          break;
        }
      }
    }
    cursor = page.pageInfo.hasMore ? (page.pageInfo.nextCursor ?? undefined) : undefined;
  } while (cursor);
  return { pending, suggestions: [] };
}
