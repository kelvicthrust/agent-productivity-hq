/// <reference types="vite/client" />

import { z } from 'zod';

// The external tab of the Orca panel: the same packaged build, served on IPv4 loopback by the plugin worker, which relays each
// operation to the panel's selected Mac. The tab holds its own credential, never the Orca session.

export const ORCA_BROWSER_REOPEN = 'Reopen this dashboard from Agent HQ in Orca.';

const STORAGE_KEY = 'agent-productivity-hq:orca-browser';
const TICKET_PREFIX = '#hq=';
const TIMEOUT_MS = 120_000;

const Token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const Session = z.object({ token: Token, label: z.string().min(1), local: z.boolean() });
const Opened = Session.extend({
  path: z
    .string()
    .max(4096)
    .regex(/^\/(?:hq|trends|delivery|usage|sources|setup)?(?:\?[^#]*)?$/),
});
const Reply = z.object({ status: z.number().int(), body: z.string() });

type Post = typeof import('./api').postOrcaBrowser;
interface Browser {
  location: { pathname: string; search: string; hash: string };
  history: { state: unknown; replaceState(state: unknown, unused: string, url: string): void };
  sessionStorage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  };
}
let current: { browser: Browser; post: Post; session: z.infer<typeof Session> } | undefined;

export function isOrcaBrowser(): boolean {
  return current !== undefined;
}

function forget(browser: Browser) {
  current = undefined;
  try {
    browser.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}

/**
 * Exchange the link's one-time ticket, or restore this tab's session after a reload. The ticket leaves the address before the
 * first await. `null` means the tab has to be reopened from Orca.
 */
export async function openOrcaBrowser(
  browser: Browser,
  post: Post,
): Promise<{ label: string; local: boolean } | null> {
  const { hash, pathname, search } = browser.location;
  if (!hash.startsWith(TICKET_PREFIX)) {
    try {
      const saved = browser.sessionStorage.getItem(STORAGE_KEY);
      if (saved === null) return null;
      const session = Session.parse(JSON.parse(saved));
      current = { browser, post, session };
      return session;
    } catch {
      return null;
    }
  }

  browser.history.replaceState(browser.history.state, '', pathname + search);
  // A new link never falls back to an earlier session, even when its ticket is refused.
  forget(browser);
  try {
    const ticket = Token.parse(hash.slice(TICKET_PREFIX.length));
    const response = await post('/_hq/open', { ticket }, AbortSignal.timeout(TIMEOUT_MS));
    if (response.status !== 200) return null;
    const { path, ...session } = Opened.parse(await response.json());
    browser.history.replaceState(browser.history.state, '', path);
    current = { browser, post, session };
    try {
      browser.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // If storage is blocked, the session still works until this document reloads.
    }
    return session;
  } catch {
    return null;
  }
}

/** One dashboard operation. A rejection that is not the caller's own abort means the tab's session is over. */
export async function orcaBrowserRequest(
  operation: { method: string; url: string; body?: string },
  signal?: AbortSignal,
): Promise<{ status: number; body: string }> {
  if (!current) throw new Error(ORCA_BROWSER_REOPEN);
  const { browser, post, session } = current;
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const response = await post(
    '/_hq/request',
    operation,
    signal ? AbortSignal.any([signal, timeout]) : timeout,
    session.token,
  );
  // Only the server's refusal discards the saved session: a reload can also interrupt a request.
  if (response.status !== 200) {
    forget(browser);
    throw new Error(ORCA_BROWSER_REOPEN);
  }
  return Reply.parse(await response.json());
}
