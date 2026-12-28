import { BootstrapResponse } from '../../shared/contracts/bootstrap';
import { orcaFrame, isOrcaPanel } from './orcaPanel';

declare const __HQ_UNIVERSAL__: boolean;
export function isUniversal() {
  return isOrcaPanel() && typeof __HQ_UNIVERSAL__ !== 'undefined' && __HQ_UNIVERSAL__;
}
export type Choice = { id: string; label: string };
export type HostState = {
  local?: boolean;
  active: boolean;
  automatic?: boolean;
  remembered: boolean;
  pending: string | null;
  cleanupPending: boolean;
  blocked: boolean;
  canRetry?: boolean;
  viewerLabel?: string | null;
};
export type Destination = {
  state: 'ready';
  label: string;
  session: string;
  local: boolean;
  hosts: Choice[];
};
export type View =
  | Destination
  | { state: 'pending'; label: string; fingerprint: string; id?: string; hosts: Choice[] }
  | {
      state:
        | 'choose'
        | 'unavailable'
        | 'missing'
        | 'disabled'
        | 'incompatible'
        | 'revoked'
        | 'changed'
        | 'locked'
        | 'unverified';
      hosts: Choice[];
    };
/** A connection reply as sent: a remote `ready` may add the worker's first bootstrap read. */
export type Reply = Exclude<View, Destination> | (Destination & { bootstrap?: string });

/**
 * Separate that one-time read so neither the view nor the bound destination keeps it.
 * Anything unreadable is dropped, and the dashboard reads bootstrap as usual.
 */
export function splitBootstrap(reply: Reply): { view: View; bootstrap?: BootstrapResponse } {
  if (reply.state !== 'ready') return { view: reply };
  const { bootstrap, ...view } = reply;
  if (view.local !== false || typeof bootstrap !== 'string') return { view };
  try {
    const parsed = BootstrapResponse.safeParse(JSON.parse(bootstrap));
    if (parsed.success && !parsed.data.paseoManaged) return { view, bootstrap: parsed.data };
  } catch {
    // Not JSON: use the normal read.
  }
  return { view };
}
export async function connection<T>(action: string, id?: string, signal?: AbortSignal): Promise<T> {
  const bridge = orcaFrame();
  if (!isUniversal() || !bridge) throw Error();
  const reply = await bridge.plugin.request('hq.connection', id ? { action, id } : { action }, {
    signal,
    timeoutMs: 120000,
  });
  signal?.throwIfAborted();
  if (!reply || typeof reply !== 'object') throw Error();
  return reply as T;
}

// A new document gets a single data session. Reload before activating another
// one so late sign-in polls, mutations and cached reports cannot cross hosts.
let current:
  { destination: Destination; leave: (manage: boolean) => void; signal: AbortSignal } | undefined;
export function bindDestination(
  destination: Destination,
  leave: (manage: boolean) => void,
  signal: AbortSignal,
) {
  if (!destination.session || !destination.label || typeof destination.local !== 'boolean')
    throw Error();
  current = { destination, leave, signal };
}
export function activeDestination() {
  return current?.signal.aborted ? undefined : current;
}
export function manageConnection() {
  activeDestination()?.leave(true);
}
