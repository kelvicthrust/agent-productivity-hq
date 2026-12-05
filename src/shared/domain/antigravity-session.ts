const CONVERSATION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function normalizeAntigravityConversationId(value: unknown): string | null {
  return typeof value === 'string' && CONVERSATION_ID.test(value) ? value.toLowerCase() : null;
}

/** Reject duplicate keys in any JSON object so ambiguous handles cannot silently pick the last value. */
function hasUniqueObjectKeys(json: string): boolean {
  let at = 0;
  const skipSpace = () => {
    while (
      at < json.length &&
      (json[at] === ' ' || json[at] === '\t' || json[at] === '\r' || json[at] === '\n')
    ) {
      at++;
    }
  };
  const readString = (): string => {
    const start = at;
    at++;
    while (at < json.length) {
      const ch = json[at++];
      if (ch === '\\') {
        at++;
      } else if (ch === '"') {
        return JSON.parse(json.slice(start, at)) as string;
      }
    }
    throw new Error('Unterminated JSON string');
  };
  const visit = (): boolean => {
    skipSpace();
    const ch = json[at];
    if (ch === '{') {
      at++;
      const keys = new Set<string>();
      skipSpace();
      if (json[at] === '}') {
        at++;
        return true;
      }
      while (at < json.length) {
        skipSpace();
        const key = readString();
        if (keys.has(key)) return false;
        keys.add(key);
        skipSpace();
        at++;
        if (!visit()) return false;
        skipSpace();
        if (json[at] === ',') {
          at++;
          continue;
        }
        if (json[at] === '}') {
          at++;
          return true;
        }
        return false;
      }
      return false;
    }
    if (ch === '[') {
      at++;
      skipSpace();
      if (json[at] === ']') {
        at++;
        return true;
      }
      while (at < json.length) {
        if (!visit()) return false;
        skipSpace();
        if (json[at] === ',') {
          at++;
          continue;
        }
        if (json[at] === ']') {
          at++;
          return true;
        }
        return false;
      }
      return false;
    }
    if (ch === '"') {
      readString();
      return true;
    }
    while (
      at < json.length &&
      json[at] !== ',' &&
      json[at] !== '}' &&
      json[at] !== ']' &&
      json[at] !== ' ' &&
      json[at] !== '\t' &&
      json[at] !== '\r' &&
      json[at] !== '\n'
    ) {
      at++;
    }
    return true;
  };
  return visit();
}

/** Extract only the conversation ID from the observed Paseo v1 plugin handle. */
export function antigravityConversationId(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 256 || !value.startsWith('plugin:')) return null;
  const raw = value.slice('plugin:'.length);
  try {
    const handle: unknown = JSON.parse(raw);
    if (!hasUniqueObjectKeys(raw)) return null;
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
