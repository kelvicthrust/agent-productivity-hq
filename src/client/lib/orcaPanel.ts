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
