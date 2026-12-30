/// <reference types="vite/client" />

import { isOrcaBrowser, orcaBrowserRequest } from './orcaBrowser';
import { isUniversal, activeDestination } from './orcaConnection';
type PanelOperation = { method: string; url: string; body?: string };
interface OrcaFrame {
  plugin: {
    request(
      name: 'hq.connection',
      input: { action: string; id?: string },
      options: { signal?: AbortSignal; timeoutMs: number },
    ): Promise<unknown>;
    request(
      name: 'hq.request',
      input: PanelOperation | { session: string; operation: PanelOperation },
      options: { signal?: AbortSignal; timeoutMs: number },
    ): Promise<{ status: number; body: string }>;
    request(
      name: 'hq.browser',
      input: { session: string; path: string },
      options: { signal?: AbortSignal; timeoutMs: number },
    ): Promise<{ url: string }>;
  };
  shell?: { openExternal(url: string): Promise<{ opened: boolean }> };
}

// Only the packaged panel uses the host bridge. A browser page cannot opt in by defining window.orca.
export function isOrcaPanel(): boolean {
  return import.meta.env?.MODE === 'orca';
}

// Legacy pinned builds carry their data Mac at build time.
declare const __HQ_ORCA_HOST__: string;

export function remoteOrcaHost(): string | undefined {
  if (isUniversal()) {
    const target = activeDestination()?.destination;
    return target && !target.local ? target.label : undefined;
  }
  if (isOrcaPanel() && typeof __HQ_ORCA_HOST__ === 'string') return __HQ_ORCA_HOST__ || undefined;
  return undefined;
}

export function remoteHostDescription(host: string): string {
  return `In this ${isOrcaBrowser() ? 'tab' : 'panel'}, “this machine” means ${host}. HQ reads records, saves data and applies settings on that Mac.`;
}

export function orcaFrame() {
  return (globalThis as typeof globalThis & { orca?: OrcaFrame }).orca;
}

export async function panelRequest(
  method: string,
  url: string,
  body?: string,
  signal?: AbortSignal,
): Promise<Response> {
  // The external tab has no host bridge: the same operation goes to the loopback server that served it.
  const browser = isOrcaBrowser();
  const host = browser ? undefined : orcaFrame();
  if (!(browser || host) || !url.startsWith('/api/')) throw new Error('Dashboard API unavailable');
  signal?.throwIfAborted();
  const session = activeDestination();
  if ((browser || isUniversal()) && !session) throw Error('No selected data Mac');
  const operation = body === undefined ? { method, url } : { method, url, body };
  const stop = session
    ? AbortSignal.any(signal ? [signal, session.signal] : [session.signal])
    : signal;
  const reply = await (
    host
      ? host.plugin.request(
          'hq.request',
          session ? { session: session.destination.session, operation } : operation,
          { signal: stop, timeoutMs: 120000 },
        )
      : orcaBrowserRequest(operation, stop)
  ).catch((error) => {
    if (session && !stop?.aborted) session.leave(false);
    throw error;
  });
  stop?.throwIfAborted();
  if (!Number.isInteger(reply.status) || typeof reply.body !== 'string') {
    throw new Error('Invalid dashboard response');
  }
  return new Response(reply.status === 204 ? null : reply.body, { status: reply.status });
}
