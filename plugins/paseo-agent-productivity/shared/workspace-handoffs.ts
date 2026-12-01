import { defineRpc, defineSettings } from '@getpaseo/plugin';
import { z } from 'zod';

export const workflowActionKey = 'agent-productivity.action-needed';
export const dismissedReviewKey = 'agent-productivity.dismissed-review';

export const handoffSettings = defineSettings({
  id: 'handoffs',
  scope: 'host',
  version: 1,
  schema: z.object({ suggestFromReplies: z.boolean().default(false) }),
});

export const readWorkspaceHandoffs = defineRpc({
  name: 'handoffs.read',
  input: z.strictObject({}),
  output: z.object({
    pending: z.array(z.string()),
    suggestions: z.array(z.object({ workspaceId: z.string(), stamp: z.string() })),
  }),
});
