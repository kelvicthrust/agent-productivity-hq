import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';

export const workflowActionKey = 'agent-productivity.action-needed';

export const readWorkspaceHandoffs = defineRpc({
  name: 'handoffs.read',
  input: z.strictObject({}),
  output: z.object({
    pending: z.array(z.string()),
    suggestions: z.array(z.object({ workspaceId: z.string(), stamp: z.string() })),
  }),
});
