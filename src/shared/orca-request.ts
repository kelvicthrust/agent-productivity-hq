// Synthetic origin for URL validation and the in-process Hono request.
export const REQUEST_LIMIT = 64 * 1024;
export const REPLY_LIMIT = 1024 * 1024;
export const DEADLINE_MS = 115_000;
const ORIGIN = 'http://127.0.0.1:4317';
const MAX_BYTES = REPLY_LIMIT - 4096; // Leave room for Orca's JSON envelope.
const encoder = new TextEncoder();

export type Caller = {
  panel: { id: string; surface: string; contributionId: string };
  signal: AbortSignal;
};
export type Operation = { method: string; url: string; body?: string };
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

export function validateSshTarget(target: string): string {
  // A macOS short name and a fully qualified MagicDNS name. Reject shell or option syntax.
  const match = /^([A-Za-z_][\w.-]*)@([\w.-]+)\.ts\.net$/i.exec(target);
  if (
    !match ||
    target.length > 255 ||
    !match[2]!.includes('.') ||
    !match[2]!.split('.').every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label))
  )
    throw new Error('Expected a user@machine.tailnet.ts.net SSH target.');
  return target;
}

export function operation(input: unknown, { panel, signal }: Caller): Operation {
  if (panel?.surface !== 'panel' || panel.contributionId !== 'hq') throw new Error();
  signal.throwIfAborted();
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
  if (Object.keys(input).some((key) => !['method', 'url', 'body'].includes(key))) throw new Error();
  const { method, url, body } = input as Operation;
  if (
    typeof method !== 'string' ||
    !Object.hasOwn(routes, method) ||
    typeof url !== 'string' ||
    url.includes('#') ||
    encoder.encode(JSON.stringify({ method, url, body })).byteLength > REQUEST_LIMIT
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

export function createHqHandler(version: string, send: Send) {
  return async (input: unknown, { panel, signal }: Caller) => {
    const controller = new AbortController();
    try {
      const request = operation(input, { panel, signal });
      const deadline = AbortSignal.any([
        signal,
        controller.signal,
        AbortSignal.timeout(DEADLINE_MS),
      ]);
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
