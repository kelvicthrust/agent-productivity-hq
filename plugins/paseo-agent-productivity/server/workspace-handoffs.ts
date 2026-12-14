import type { PluginHandlerContext } from '@getpaseo/plugin/server';
import { workflowActionKey } from '../shared/workspace-handoffs.ts';
import {
  lavishWorkspaceHandoffs,
  type LavishDetectionOptions,
  type LavishWorkspaceMatch,
} from './lavish-handoff.ts';

type Paseo = PluginHandlerContext['paseo'];
type Agent = Awaited<ReturnType<Paseo['agents']['list']>>['entries'][number]['agent'];
type Workspace = Awaited<ReturnType<Paseo['workspaces']['list']>>['entries'][number];

export interface WorkspaceHandoffSnapshot {
  /** Workspace IDs detected server-side (currently live Lavish review listeners). */
  pending: string[];
  /** Kept for wire compatibility with the handoffs.read RPC schema. */
  suggestions: { workspaceId: string; stamp: string }[];
  /** Detailed Lavish matches for notification dispatch and tap routing. */
  lavish: LavishWorkspaceMatch[];
  /** Workspaces currently holding explicit workflow metadata (`agent-productivity.action-needed`). */
  explicit: { workspaceId: string; workspaceName: string | null }[];
  /** Workspaces Paseo already marks as `needs_input` natively (suppresses duplicate alerts). */
  nativeNeedsInput: Set<string>;
  /** Current workspace display names by workspace ID. */
  workspaceNames: Map<string, string>;
}

async function listAllActiveAgents(paseo: Paseo): Promise<Agent[]> {
  const agents: Agent[] = [];
  let cursor: string | undefined;
  do {
    const page: Awaited<ReturnType<Paseo['agents']['list']>> = await paseo.agents.list({
      filter: { includeArchived: false },
      page: { limit: 200, cursor },
    });
    for (const { agent } of page.entries) agents.push(agent);
    cursor = page.pageInfo.hasMore ? (page.pageInfo.nextCursor ?? undefined) : undefined;
  } while (cursor);
  return agents;
}

async function listAllWorkspaces(paseo: Paseo): Promise<Workspace[]> {
  const workspaces: Workspace[] = [];
  let cursor: string | undefined;
  do {
    const page: Awaited<ReturnType<Paseo['workspaces']['list']>> = await paseo.workspaces.list({
      page: { limit: 200, cursor },
    });
    for (const workspace of page.entries) workspaces.push(workspace);
    cursor = page.pageInfo.hasMore ? (page.pageInfo.nextCursor ?? undefined) : undefined;
  } while (cursor);
  return workspaces;
}

/** Collect all active workspace handoff signals from Paseo listings and live Lavish listeners. */
export async function collectWorkspaceHandoffs(
  paseo: Paseo,
  options: LavishDetectionOptions = {},
): Promise<WorkspaceHandoffSnapshot> {
  const [agents, workspaces] = await Promise.all([
    listAllActiveAgents(paseo),
    listAllWorkspaces(paseo),
  ]);

  const activeWorkspaces = workspaces.filter((workspace) => !workspace.archivingAt);
  const workspaceNames = new Map<string, string>();
  const nativeNeedsInput = new Set<string>();
  const explicit: { workspaceId: string; workspaceName: string | null }[] = [];

  for (const workspace of activeWorkspaces) {
    if (workspace.name) workspaceNames.set(workspace.id, workspace.name);
    if (workspace.status === 'needs_input') {
      nativeNeedsInput.add(workspace.id);
      continue;
    }
    if (workspace.metadata?.[workflowActionKey] === true) {
      explicit.push({ workspaceId: workspace.id, workspaceName: workspace.name ?? null });
    }
  }

  const allLavish = await lavishWorkspaceHandoffs(activeWorkspaces, agents, options);
  const lavish = allLavish.filter((match) => !nativeNeedsInput.has(match.workspaceId));
  const explicitSet = new Set(explicit.map((entry) => entry.workspaceId));
  const pending = lavish
    .map((match) => match.workspaceId)
    .filter((workspaceId) => !explicitSet.has(workspaceId));

  return {
    pending,
    suggestions: [],
    lavish,
    explicit,
    nativeNeedsInput,
    workspaceNames,
  };
}

/** Public RPC shape returned by `handoffs.read`. */
export async function workspaceHandoffs(
  paseo: Paseo,
  options: LavishDetectionOptions = {},
): Promise<{ pending: string[]; suggestions: { workspaceId: string; stamp: string }[] }> {
  const snapshot = await collectWorkspaceHandoffs(paseo, options);
  return { pending: snapshot.pending, suggestions: snapshot.suggestions };
}
