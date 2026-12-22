/// <reference types="vite/client" />

interface OrcaFrame {
  plugin: {
    request(
      name: 'hq.request',
      input: { method: string; url: string; body?: string },
      options: { signal?: AbortSignal; timeoutMs: number },
    ): Promise<{ status: number; body: string }>;
  };
  shell?: { openExternal(url: string): Promise<{ opened: boolean }> };
}

// Only the packaged panel uses the host bridge. A browser page cannot opt in by defining window.orca.
export function isOrcaPanel(): boolean {
  return import.meta.env?.MODE === 'orca';
}

// Only the packager sets the host. Never infer a destination from a URL or browser storage.
declare const __HQ_ORCA_HOST__: string;

export function remoteOrcaHost(): string | undefined {
  if (isOrcaPanel() && typeof __HQ_ORCA_HOST__ === 'string') return __HQ_ORCA_HOST__ || undefined;
  return undefined;
}

export function remoteHostDescription(host: string): string {
  return `In this panel, “this machine” means ${host}. HQ reads records, saves data and applies settings on that Mac.`;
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
  const host = orcaFrame();
  if (!host || !url.startsWith('/api/')) throw new Error('Dashboard API unavailable');
  signal?.throwIfAborted();
  const reply = await host.plugin.request(
    'hq.request',
    body === undefined ? { method, url } : { method, url, body },
    { signal, timeoutMs: 120_000 },
  );
  signal?.throwIfAborted();
  if (!Number.isInteger(reply.status) || typeof reply.body !== 'string') {
    throw new Error('Invalid dashboard response');
  }
  return new Response(reply.status === 204 ? null : reply.body, { status: reply.status });
}
