import {
  defineAgentTool,
  type AgentToolDefinition,
  type PluginHandlerContext,
  type PluginServerContext,
} from '@getpaseo/plugin/server';
import { z } from 'zod';
import { workflowActionKey } from '../shared/workspace-handoffs.ts';
import type { HandoffWatcher } from './handoff-watcher.ts';

type Paseo = PluginHandlerContext['paseo'];

export const ACTION_HANDOFF_TOOL_NAME = 'signal_owner_action';
export const ACTION_HANDOFF_PROMPT =
  'When you pause or block waiting for the owner to review an external artifact (such as a Lavish page) or take an external action outside a native question card, call signal_owner_action with state "waiting" right before waiting, and state "clear" once their reply arrives.';

const MAX_SUMMARY_CHARS = 100;

const signalInputSchema = z.object({
  state: z.enum(['waiting', 'clear']),
  summary: z.string().max(120).optional(),
});

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    out += code <= 0x1f || code === 0x7f ? ' ' : input[i]!;
  }
  return out;
}

/** Strip control characters, collapse whitespace, and bound length for notification bodies. */
export function sanitizeActionSummary(raw: string | undefined): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = stripControlChars(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.length > MAX_SUMMARY_CHARS
    ? `${cleaned.slice(0, MAX_SUMMARY_CHARS - 1)}…`
    : cleaned;
}

export interface ActionHandoffController {
  tool: AgentToolDefinition;
  dispose(): void;
}

/**
 * Registers Option 1 entirely inside the Paseo plugin (zero skill or global AGENTS.md changes):
 * - Injects `signal_owner_action` + launch-only `appendSystemPrompt` on interactive non-background
 *   agent opens attached to a workspace.
 * - Tracks per-agent ownership so auto-clear on `agent.turn.before`, `agent.close.after`, and
 *   `agent.archive.after` never clobbers manual flags or sibling chats in the same workspace.
 */
export function registerActionHandoff(
  server: PluginServerContext,
  watcher: HandoffWatcher,
): ActionHandoffController {
  const ownedAgentsByWorkspace = new Map<string, Set<string>>();

  // Serialize tool calls and lifecycle cleanup per workspace, including writes in flight.
  const pending = new Map<string, Promise<void>>();
  function enqueue<T>(id: string, operation: () => Promise<T>): Promise<T> {
    const result = (pending.get(id) ?? Promise.resolve()).then(operation);
    const finish = () => {
      if (pending.get(id) === tail) pending.delete(id);
    };
    const tail = result.then(finish, finish);
    pending.set(id, tail);
    return result;
  }

  async function clearWorkspaceFlagBestEffort(paseo: Paseo, workspaceId: string): Promise<void> {
    try {
      await paseo.workspaces.ref(workspaceId).setMetadata({ [workflowActionKey]: null });
    } catch {
      // Best-effort cleanup never throws out of lifecycle hooks.
    }
    watcher.clearExplicit(workspaceId);
  }

  async function releaseOwnedAgent(
    paseo: Paseo,
    workspaceId: string | null,
    agentId: string,
  ): Promise<void> {
    if (!workspaceId) return;
    await enqueue(workspaceId, async () => {
      const owners = ownedAgentsByWorkspace.get(workspaceId);
      if (!owners || !owners.has(agentId)) return;
      owners.delete(agentId);
      if (owners.size > 0) return;
      ownedAgentsByWorkspace.delete(workspaceId);
      await clearWorkspaceFlagBestEffort(paseo, workspaceId);
    });
  }

  const tool = defineAgentTool({
    name: ACTION_HANDOFF_TOOL_NAME,
    title: 'Signal owner action',
    description:
      'Mark your current workspace as waiting for the owner (showing an Action needed badge and sending a notification), or clear the flag once the owner responds.',
    input: signalInputSchema,
    async execute(input, { agent, paseo }) {
      watcher.attach(paseo);
      if (agent.background || !agent.workspaceId) {
        return {
          isError: true,
          text: 'signal_owner_action is only available to interactive agents attached to a workspace.',
        };
      }
      const workspaceId = agent.workspaceId;

      return enqueue(workspaceId, async () => {
        if (input.state === 'waiting') {
          const summary = sanitizeActionSummary(input.summary);
          const ref = paseo.workspaces.ref(workspaceId);
          // Never take ownership of a flag already set by a separate workflow.
          if (!ownedAgentsByWorkspace.has(workspaceId)) {
            const before = await ref.refresh();
            if (before?.metadata?.[workflowActionKey] === true) {
              return { text: 'Workspace already marked as Action needed by another workflow.' };
            }
          }
          await ref.setMetadata({ [workflowActionKey]: true });
          const owners = ownedAgentsByWorkspace.get(workspaceId) ?? new Set<string>();
          owners.add(agent.id);
          ownedAgentsByWorkspace.set(workspaceId, owners);
          // The last background poll can predate a native question from a sibling agent.
          const workspace = await ref.refresh().catch(() => null);
          if (!workspace || workspace.status === 'needs_input' || workspace.archivingAt) {
            return { text: 'Workspace marked as Action needed.' };
          }
          await watcher.notifyExplicitWaiting({
            workspaceId,
            agentId: agent.id,
            summary,
          });
          return { text: 'Workspace marked as Action needed and owner notified.' };
        }

        const owners = ownedAgentsByWorkspace.get(workspaceId);
        if (owners) {
          owners.delete(agent.id);
          if (owners.size > 0) {
            return {
              text: 'Cleared this agent wait; another agent in the same workspace still needs owner action.',
            };
          }
          ownedAgentsByWorkspace.delete(workspaceId);
        }
        await paseo.workspaces.ref(workspaceId).setMetadata({ [workflowActionKey]: null });
        watcher.clearExplicit(workspaceId);
        return { text: 'Cleared workspace Action needed flag.' };
      });
    },
  });

  const unhooks = [
    server.addHook('agent.open.before', async ({ request }, { paseo }) => {
      // Never await writes to the opening agent here (avoids Paseo's 30 s open deadlock).
      watcher.attach(paseo);
      if (request.purpose !== 'interactive' || request.background || !request.workspaceId) {
        return;
      }
      return {
        ...request,
        tools: [...request.tools, tool],
        appendSystemPrompt: [...(request.appendSystemPrompt ?? []), ACTION_HANDOFF_PROMPT],
      };
    }),
    server.addHook('agent.turn.before', async ({ agent }, { paseo }) => {
      watcher.attach(paseo);
      await releaseOwnedAgent(paseo, agent.workspaceId, agent.id);
    }),
    server.addHook('agent.turn.after', async (_event, { paseo }) => {
      // Intentionally does NOT clear explicit flags so background polls remain marked until answered.
      watcher.attach(paseo);
    }),
    server.addHook('agent.create.after', async (_event, { paseo }) => {
      watcher.attach(paseo);
    }),
    server.addHook('agent.close.after', async ({ agent }, { paseo }) => {
      watcher.attach(paseo);
      await releaseOwnedAgent(paseo, agent.workspaceId, agent.id);
    }),
    server.addHook('agent.archive.after', async ({ agent }, { paseo }) => {
      watcher.attach(paseo);
      await releaseOwnedAgent(paseo, agent.workspaceId, agent.id);
    }),
    server.addHook('workspace.create.after', async (_event, { paseo }) => {
      watcher.attach(paseo);
    }),
    server.addHook('workspace.archive.after', async ({ workspace }) => {
      await enqueue(workspace.id, async () => {
        ownedAgentsByWorkspace.delete(workspace.id);
        watcher.dropWorkspace(workspace.id);
      });
    }),
  ];

  return {
    tool,
    dispose() {
      for (const unhook of unhooks) unhook();
      ownedAgentsByWorkspace.clear();
    },
  };
}
