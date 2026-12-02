import type { PluginHandlerContext } from '@getpaseo/plugin/server';
import { workflowActionKey } from '../shared/workspace-handoffs.ts';
import { pdlcNeedsOwner } from './pdlc-handoff.ts';

type Paseo = PluginHandlerContext['paseo'];
type Agent = Awaited<ReturnType<Paseo['agents']['list']>>['entries'][number]['agent'];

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
    }
    cursor = page.pageInfo.hasMore ? (page.pageInfo.nextCursor ?? undefined) : undefined;
  } while (cursor);
  return { pending, suggestions: [] };
}
