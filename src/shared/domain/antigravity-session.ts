const CONVERSATION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function normalizeAntigravityConversationId(value: unknown): string | null {
  return typeof value === 'string' && CONVERSATION_ID.test(value) ? value.toLowerCase() : null;
}

/** Extract only the conversation ID from the observed Paseo v1 plugin handle. */
export function antigravityConversationId(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 256 || !value.startsWith('plugin:')) return null;
  try {
    const handle: unknown = JSON.parse(value.slice('plugin:'.length));
    if (!handle || typeof handle !== 'object' || !('version' in handle) || handle.version !== 1) {
      return null;
    }
    const data = 'data' in handle ? handle.data : null;
    if (!data || typeof data !== 'object' || 'conversationId' in data) return null;
    const id = 'sessionId' in data ? data.sessionId : null;
    return normalizeAntigravityConversationId(id);
  } catch {
    return null;
  }
}
