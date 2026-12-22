// Copied into the plugin without the app's dependency tree. The packager pins this version.
const VERSION = '__HQ_VERSION__';
const ORIGIN = 'http://127.0.0.1:4317';
const MAX_BYTES = 1024 * 1024 - 4096; // Leave room for Orca's JSON envelope.
const encoder = new TextEncoder();

type Caller = {
  panel: { id: string; surface: string; contributionId: string };
  signal: AbortSignal;
};
type Operation = { method: string; url: string; body?: string };
type Send = (url: string, init: RequestInit) => Promise<Response>;

// The standalone dashboard only. Usage group keys encode owner/name as one segment,
// and GitHub's opaque PR node ids may contain base64 punctuation.
const link = /^\/api\/prs\/(?:[\w-]|%2[BbFf]|%3[Dd])+\/links\/[1-9]\d*$/;
const routes: Record<string, RegExp[]> = {
  GET: [
    /^\/api\/(?:bootstrap|hq|overview|series|year|models|records|sources)$/,
    /^\/api\/hq\/claude-hooks$/,
    /^\/api\/work-review(?:\/(?:account|automation))?$/,
    /^\/api\/prs(?:\/(?:[\w-]|%2[BbFf]|%3[Dd])+)?$/,
    /^\/api\/usage\/(?:categories|groups)$/,
    /^\/api\/usage\/groups\/(?:__unknown|__untracked|[\w-]+%2[Ff][\w.-]+)\/roots$/,
    /^\/api\/repos(?:\/discover)?$/,
    /^\/api\/refresh\/[1-9]\d*$/,
    /^\/api\/accounts\/(?:github|chatgpt)\/connect\/[\w-]+$/,
    /^\/api\/accounts\/claude\/usage-capture\/preview$/,
  ],
  POST: [
    /^\/api\/(?:refresh|repos)$/,
    /^\/api\/repos\/[\w-]+\/[\w.-]+\/recheck$/,
    /^\/api\/accounts\/(?:github|chatgpt)\/(?:connect|disconnect)$/,
    /^\/api\/accounts\/claude\/plan-limits\/check$/,
    /^\/api\/work-review\/(?:account\/disconnect|automation|generate)$/,
    /^\/api\/setup\/(?:discover|complete|reset)$/,
  ],
  PUT: [
    link,
    /^\/api\/(?:hq\/claude-hooks|accounts\/github\/app|accounts\/claude\/usage-capture)$/,
  ],
  DELETE: [link, /^\/api\/repos\/[\w-]+\/[\w.-]+$/],
};

const fits = (value: unknown) => encoder.encode(JSON.stringify(value)).byteLength <= MAX_BYTES;

function operation(input: unknown): Operation {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
  if (Object.keys(input).some((key) => !['method', 'url', 'body'].includes(key))) throw new Error();
  const { method, url, body } = input as Operation;
  if (
    typeof method !== 'string' ||
    !Object.hasOwn(routes, method) ||
    typeof url !== 'string' ||
    url.includes('#') ||
    !fits({ method, url, body })
  )
    throw new Error();
  if (body !== undefined) {
    if (method === 'GET' || typeof body !== 'string') throw new Error();
    JSON.parse(body);
  }
  const target = new URL(ORIGIN + url);
  // Never authorize a path after normalization (dot segments, backslashes, controls).
  if (
    target.origin !== ORIGIN ||
    target.pathname + target.search !== url ||
    !routes[method]?.some((route) => route.test(target.pathname))
  )
    throw new Error();
  return { method, url, body };
}

async function call(send: Send, { method, url, body }: Operation, signal: AbortSignal) {
  signal.throwIfAborted();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-Agent-Productivity-Request'] = '1';
  }
  const response = await send(ORIGIN + url, {
    method,
    body,
    headers,
    signal,
    redirect: 'error',
    credentials: 'omit',
  });
  if (response.redirected || (response.status >= 300 && response.status < 400)) throw new Error();
  const result = { status: response.status, body: '' };
  if (!response.body) return result;
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) throw new Error();
    result.body += decoder.decode(value, { stream: true });
  }
  result.body += decoder.decode();
  if (!fits(result)) throw new Error();
  return result;
}

export function createHqHandler(version: string, send: Send = fetch) {
  return async (input: unknown, { panel, signal }: Caller) => {
    const controller = new AbortController();
    try {
      if (panel?.surface !== 'panel' || panel.contributionId !== 'hq') {
        throw new Error();
      }
      const request = operation(input);
      const deadline = AbortSignal.any([signal, controller.signal, AbortSignal.timeout(115_000)]);
      // A compatibility check on a trusted Mac, not authentication of the process on this port.
      const probe = await call(send, { method: 'GET', url: '/api/health' }, deadline);
      const health = JSON.parse(probe.body);
      if (
        probe.status !== 200 ||
        health.status !== 'ok' ||
        health.version !== version ||
        !Number.isSafeInteger(health.schemaVersion)
      )
        throw new Error();
      const result = await call(send, request, deadline);
      if (
        result.status === 200 &&
        request.url.split('?')[0] === '/api/bootstrap' &&
        JSON.parse(result.body).paseoManaged
      )
        throw new Error();
      return result;
    } catch {
      // Stop any unread stream. Never echo URLs, payloads or transport errors, or retry writes.
      controller.abort();
      throw new Error('Agent Productivity HQ is unavailable.');
    }
  };
}

type Orca = { panels: { handle(name: string, handler: ReturnType<typeof createHqHandler>): void } };

export default function activate(orca: Orca) {
  orca.panels.handle('hq.request', createHqHandler(VERSION));
}
