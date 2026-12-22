import type { Duplex } from 'node:stream';
import { createHqHandler, REPLY_LIMIT, REQUEST_LIMIT } from '../shared/orca-request.ts';
import type { RunningServer } from './boot.ts';
import { serviceLines } from './service-lines.ts';
import { ConnectResponse } from '../shared/contracts/accounts.ts';

// A worker may close while the owner is in a provider's browser. Remember only
// the dashboard poll ID and deadline, never a provider code or sign-in URL.
export function orcaSignIns() {
  const pending = new Map<string, { id: string; expires: number }>();
  return {
    deadline: () => Math.max(0, ...Array.from(pending.values(), (flow) => flow.expires)),
    observe(request: unknown, reply: { status: number; body: string }) {
      if (reply.status < 200 || reply.status >= 300) return;
      const { method, url } = request as { method: string; url: string };
      if (method === 'POST' && url === '/api/setup/reset') return pending.clear();
      const match = url.match(
        /^\/api\/accounts\/(chatgpt|github)\/(connect|disconnect)(?:\/([\w-]+))?$/,
      );
      if (!match) return;
      const account = match[1]!;
      if (method === 'POST') {
        pending.delete(account);
        if (match[2] !== 'connect') return;
        const offer = ConnectResponse.safeParse(JSON.parse(reply.body)).data;
        if (!offer?.loginId || !offer.expiresAt || offer.mode === 'existing') return;
        const now = Date.now();
        const expires = Math.min(Date.parse(offer.expiresAt), now + 20 * 60_000);
        if (expires > now) pending.set(account, { id: offer.loginId, expires });
      } else if (
        match[3] &&
        pending.get(account)?.id === match[3] &&
        JSON.parse(reply.body).state !== 'pending'
      ) {
        pending.delete(account);
      }
    },
  };
}

// This endpoint runs on the data Mac only after the private service accepted an Orca
// connection. It constructs its own request context and never accepts headers or roles.
export function createOrcaChannel(
  server: Pick<RunningServer, 'app' | 'trackManagedOperation'>,
  socket: Duplex,
  port: number,
  version: string,
  signIns = orcaSignIns(),
) {
  const lifetime = new AbortController();
  const authority = '127.0.0.1:' + port;
  const handler = (remoteOrca: boolean) =>
    createHqHandler(version, async (url, init) => {
      const target = new URL(url);
      target.port = String(port);
      const headers = new Headers(init.headers);
      headers.set('host', authority);
      return server.app.request(target.href, { ...init, headers }, { remoteOrca });
    });
  const local = handler(false);
  const remote = handler(true);
  const context = {
    panel: { surface: 'panel', contributionId: 'hq', id: 'orca' },
    signal: lifetime.signal,
  };
  let last = 0;
  let inFlight = 0;
  const send = serviceLines({
    socket,
    maxRead: REQUEST_LIMIT,
    maxWrite: REPLY_LIMIT,
    onMessage(input) {
      if (
        !input ||
        typeof input !== 'object' ||
        !('id' in input) ||
        !('request' in input) ||
        !('version' in input) ||
        input.version !== version ||
        !('remote' in input) ||
        typeof input.remote !== 'boolean' ||
        Object.keys(input).length !== 4 ||
        typeof input.id !== 'number' ||
        !Number.isSafeInteger(input.id) ||
        input.id <= last ||
        inFlight >= 64
      ) {
        socket.destroy();
        return;
      }
      const id = (last = input.id);
      const dispatch = input.remote ? remote : local;
      inFlight++;
      const work = dispatch(input.request, context)
        .then(
          (result) => {
            signIns.observe(input.request, result);
            return send({ id, ...result });
          },
          () => send({ id, error: true }),
        )
        .catch(() => {
          socket.destroy();
        })
        .finally(() => {
          inFlight--;
        });
      server.trackManagedOperation?.(work);
    },
  });
  const disconnect = () => {
    lifetime.abort();
    socket.destroy();
  };
  socket.once('end', disconnect);
  socket.on('error', disconnect);
  socket.once('close', () => lifetime.abort());
  socket.resume();
}
