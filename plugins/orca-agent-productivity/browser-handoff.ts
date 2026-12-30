// Opens the selected panel dashboard in this machine's browser. A loopback server
// serves the panel build and relays its operations through the panel's binding.
// It holds no network target or stored secret, and never logs.
import { randomBytes } from 'node:crypto';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

export type BrowserBinding = {
  label: string;
  local: boolean;
  path: string;
  signal: AbortSignal;
  request(input: unknown, signal: AbortSignal): Promise<{ status: number; body: string }>;
};

// One tab: a single-use ticket, replaced by the tab's token when it opens.
type Grant = {
  binding: BrowserBinding;
  key: string;
  opened: boolean;
  expires: number;
  access: AbortController;
  expiry?: NodeJS.Timeout;
  revoke(): void;
};

const TICKET_AGE_MS = 2 * 60 * 1_000;
const SESSION_AGE_MS = 8 * 60 * 60 * 1_000;
const MAX_GRANTS = 8;
const OPEN_LIMIT = 1024;
// The operation limit is 64 KiB. This leaves room for a fully escaped encoding of it.
const REQUEST_LIMIT = 512 * 1024;
const PATH_LIMIT = 4096;
const PAGE = /^\/(?:hq|trends|delivery|usage|sources|setup)?(?:\?[^#\p{Cc}]*)?$/u;
// Flat build files only: no separators, escapes or leading dots in a file name.
const ASSET =
  /^\/(?:appearance\.js|logbook\.svg|(?:assets|host\/runtime\/app\/dist\/client\/assets)\/[\w-][\w.-]*\.(?:js|css|woff2|svg))$/;
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
};
const HEADERS = {
  'Cache-Control': 'no-cache, no-store',
  'Content-Security-Policy': [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

class Refusal extends Error {
  status: number;
  constructor(status: number) {
    super();
    this.status = status;
  }
}

const secret = () => randomBytes(32).toString('base64url');

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  // Drain an oversized body without keeping it, so the caller still gets the refusal.
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
  }
  if (size > limit) throw new Refusal(413);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Refusal(400);
  }
}

// Stop waiting on revocation, even if the work itself ignores its signal.
function unlessAborted<T>(start: () => Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    void (async () => start())()
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort));
  });
}

export function createBrowserHandoff(root: string, now: () => number = Date.now) {
  const grants = new Map<string, Grant>();
  let listening: Promise<Server> | undefined;
  let closing: Promise<void> | undefined;
  let idle: NodeJS.Timeout | undefined;
  let draining: Promise<void> | undefined;
  // Give an open tab time to receive a refusal and show its recovery message.
  function closeWhenIdle() {
    if (grants.size || closing || idle) return;
    idle = setTimeout(() => {
      idle = undefined;
      if (!grants.size && !closing) draining = stopListener();
    }, 60_000);
    idle.unref();
  }
  let host = '';

  function listen() {
    return (listening ??= new Promise<Server>((resolve, reject) => {
      const server = createServer((req, res) => void respond(req, res));
      server.requestTimeout = 30_000;
      server.on('error', reject);
      server.listen(0, '127.0.0.1', () => {
        host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
        resolve(server);
      });
    }).catch((error: unknown) => {
      listening = undefined;
      throw error;
    }));
  }

  function expire(tab: Grant, age: number) {
    clearTimeout(tab.expiry);
    tab.expires = now() + age;
    tab.expiry = setTimeout(tab.revoke, age);
    tab.expiry.unref();
  }

  function grant(binding: BrowserBinding) {
    for (const old of grants.values()) if (old.expires <= now()) old.revoke();
    // A closed tab is never reported, so make room instead of locking the owner out.
    if (grants.size >= MAX_GRANTS) grants.values().next().value?.revoke();
    const created: Grant = {
      binding,
      key: secret(),
      opened: false,
      expires: 0,
      access: new AbortController(),
      revoke() {
        clearTimeout(created.expiry);
        grants.delete(created.key);
        binding.signal.removeEventListener('abort', created.revoke);
        created.access.abort();
        closeWhenIdle();
      },
    };
    binding.signal.addEventListener('abort', created.revoke, { once: true });
    expire(created, TICKET_AGE_MS);
    grants.set(created.key, created);
    return created;
  }

  function find(key: string, opened: boolean) {
    const found = grants.get(key);
    if (found && found.expires <= now()) {
      found.revoke();
      return;
    }
    return found?.opened === opened ? found : undefined;
  }

  async function file(name: string) {
    try {
      const path = join(await realpath(root), name);
      // A symlink in any component below the root resolves to a different path.
      if ((await realpath(path)) !== path || !(await lstat(path)).isFile()) throw Error();
      return await readFile(path);
    } catch {
      throw new Refusal(404);
    }
  }

  async function serve(url: string, res: ServerResponse) {
    const page = PAGE.test(url);
    if (!page && !ASSET.test(url)) throw new Refusal(404);
    const name = page ? 'index.html' : url.slice(1);
    let body: string | Buffer = await file(name);
    if (page) {
      const html = body.toString('utf8');
      const head = /<head(?:\s[^>]*)?>/i;
      if (!head.test(html)) throw new Refusal(500);
      body = html.replace(head, (tag) => tag + '<meta name="hq-orca-browser" content="1">');
    }
    res.writeHead(200, { 'Content-Type': TYPES[name.slice(name.lastIndexOf('.') + 1)] }).end(body);
  }

  async function open(req: IncomingMessage) {
    const input = await readJson(req, OPEN_LIMIT);
    const ticket = (input as { ticket?: unknown } | null)?.ticket;
    if (
      typeof ticket !== 'string' ||
      !input ||
      typeof input !== 'object' ||
      Object.keys(input).length !== 1
    )
      throw new Refusal(400);
    // No await between finding the ticket and replacing it, so it opens once.
    const tab = find(ticket, false);
    if (!tab) throw new Refusal(401);
    grants.delete(tab.key);
    tab.key = secret();
    tab.opened = true;
    expire(tab, SESSION_AGE_MS);
    grants.set(tab.key, tab);
    const { label, local, path } = tab.binding;
    return { token: tab.key, label, local, path };
  }

  async function forward(req: IncomingMessage, res: ServerResponse) {
    const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
    const session = () => (token ? find(token, true) : undefined);
    if (!session()) throw new Refusal(401);
    const connection = new AbortController();
    res.once('close', () => {
      if (!res.writableFinished) connection.abort();
    });
    const input = await readJson(req, REQUEST_LIMIT);
    // Access can end while the body arrives, and again while the data Mac answers.
    const tab = session();
    if (!tab) throw new Refusal(401);
    const signal = AbortSignal.any([tab.access.signal, connection.signal]);
    try {
      const reply = await unlessAborted(() => tab.binding.request(input, signal), signal);
      if (!session()) throw new Refusal(401);
      return { status: reply.status, body: reply.body };
    } catch {
      throw new Refusal(session() ? 502 : 401);
    }
  }

  async function respond(req: IncomingMessage, res: ServerResponse) {
    for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
    try {
      // An exact Host defeats DNS rebinding.
      if (req.headers.host !== host) throw new Refusal(403);
      const url = req.url ?? '';
      if (req.method === 'GET') return await serve(url, res);
      if (req.method !== 'POST' || (url !== '/_hq/open' && url !== '/_hq/request'))
        throw new Refusal(404);
      if (req.headers.origin !== `http://${host}`) throw new Refusal(403);
      if (req.headers['content-type'] !== 'application/json') throw new Refusal(415);
      const reply = url === '/_hq/open' ? await open(req) : await forward(req, res);
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply));
    } catch (error) {
      // Never echo paths, payloads or transport errors.
      res.writeHead(error instanceof Refusal ? error.status : 500).end();
    }
  }

  async function stopListener() {
    const pending = listening;
    listening = undefined;
    const server = await pending?.catch(() => undefined);
    if (!server) return;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }

  return {
    async issue(binding: BrowserBinding, signal: AbortSignal): Promise<{ url: string }> {
      const check = () => {
        signal.throwIfAborted();
        binding.signal.throwIfAborted();
        if (closing) throw Error('Browser handoff is closed.');
      };
      check();
      if (binding.path.length > PATH_LIMIT || !PAGE.test(binding.path))
        throw Error('Unsupported dashboard path.');
      clearTimeout(idle);
      idle = undefined;
      await listen();
      try {
        check();
        return { url: `http://${host}/#hq=${grant(binding).key}` };
      } finally {
        closeWhenIdle();
      }
    },
    close(): Promise<void> {
      if (!closing) {
        closing = Promise.all([draining, stopListener()]).then(() => {});
        clearTimeout(idle);
        for (const tab of grants.values()) tab.revoke();
      }
      return closing;
    },
  };
}
