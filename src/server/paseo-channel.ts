import type { Duplex } from 'node:stream';
import { z } from 'zod';
import { packageVersion, type RunningServer } from './boot.ts';
import { ConfigError, type ServerConfig } from './lib/config.ts';
import { createPaseoNative, type NativeResult, type PaseoRead } from './paseo-native.ts';
import { serviceLines, paseoMessageBytes } from './service-lines.ts';

type Reply = (message: object) => Promise<void>;
type Config = Pick<ServerConfig, 'host' | 'port'>;
type Managed = Pick<RunningServer, 'attachRemote' | 'trackManagedOperation'>;

export function parseRemote(ownerLogin: unknown, remoteHost: unknown) {
  if (typeof ownerLogin !== 'string' || !/^[!-~]+$/.test(ownerLogin) || ownerLogin.includes(',')) {
    throw new ConfigError(
      'Paseo must supply a Tailscale owner login as a single printable ASCII value.',
    );
  }
  const host = typeof remoteHost === 'string' ? remoteHost.toLowerCase() : '';
  const match = host.match(
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+ts\.net(?::([1-9]\d{0,4}))?$/,
  );
  if (!match || (match[1] && Number(match[1]) > 65_535)) {
    throw new ConfigError(
      'Paseo must supply the Tailscale Serve hostname and its port when applicable.',
    );
  }
  return { host, ownerLogin };
}

const id = z.int().positive();
const readResult = z.discriminatedUnion('ok', [
  z.strictObject({
    type: z.literal('paseo-read-result'),
    id,
    ok: z.literal(true),
    value: z.json(),
  }),
  z.strictObject({ type: z.literal('paseo-read-result'), id, ok: z.literal(false) }),
]);
const operation = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('native'), id, request: z.json() }),
  z.strictObject({
    type: z.literal('attach-remote'),
    id,
    ownerLogin: z.string(),
    remoteHost: z.string(),
  }),
  z.strictObject({ type: z.literal('detach-remote'), id }),
  z.strictObject({ type: z.literal('issue-browser-ticket'), id }),
]);

export function paseoReads(signal: AbortSignal, reply: Reply) {
  const pendingReads = new Map<number, (result?: z.infer<typeof readResult>) => void>();
  let nextReadId = 0;
  const readPaseo: PaseoRead = (request) =>
    new Promise((resolve, reject) => {
      const readId = ++nextReadId;
      const timer = setTimeout(() => finish(), request.kind === 'usage' ? 24_000 : 8_000).unref();
      function finish(result?: z.infer<typeof readResult>) {
        clearTimeout(timer);
        pendingReads.delete(readId);
        if (result?.ok) resolve(result.value);
        else reject(new Error('The Paseo host read did not complete.'));
      }
      if (signal.aborted) {
        finish();
        return;
      }
      pendingReads.set(readId, finish);
      void reply({ type: 'paseo-read', id: readId, request }).catch(() => finish());
    });
  signal.addEventListener(
    'abort',
    () => {
      for (const finish of pendingReads.values()) finish();
    },
    { once: true },
  );

  function receive(message: unknown) {
    const read = readResult.safeParse(message);
    if (!read.success) return false;
    pendingReads.get(read.data.id)?.(read.data);
    return true;
  }
  return { read: readPaseo, receive };
}

export function paseoCommands(
  server: Managed & Pick<RunningServer, 'app' | 'remotePort'>,
  config: Config,
  signal: AbortSignal,
  reply: Reply,
) {
  let remote: Awaited<ReturnType<NonNullable<typeof server.attachRemote>>> | undefined;
  let remoteOperation = Promise.resolve();
  const native = createPaseoNative({ server, config });
  function handle(raw: unknown) {
    if (signal.aborted) return false;
    const parsed = operation.safeParse(raw);
    if (!parsed.success) return false;
    const command = parsed.data;
    const respond = (
      value:
        | { type: 'native-result'; result: NativeResult }
        | { type: 'remote-result'; ok: boolean; port?: number }
        | { type: 'browser-ticket-result'; ok: false }
        | { type: 'browser-ticket-result'; ok: true; ticket: string; expiresAt: number },
    ) => {
      if (!signal.aborted) void reply({ id: command.id, ...value }).catch(() => undefined);
    };
    async function run() {
      if (signal.aborted) return;
      if (command.type === 'native') {
        try {
          respond({ type: 'native-result', result: await native(command.request) });
        } catch {
          respond({
            type: 'native-result',
            result: {
              ok: false,
              reason: 'dashboard-unavailable',
              message: 'Agent HQ could not complete the request.',
            },
          });
        }
        return;
      }
      try {
        if (command.type === 'issue-browser-ticket') {
          const issued = remote?.issueBrowserTicket();
          respond(
            issued
              ? { type: 'browser-ticket-result', ok: true, ...issued }
              : { type: 'browser-ticket-result', ok: false },
          );
        } else if (command.type === 'attach-remote') {
          const access = parseRemote(command.ownerLogin, command.remoteHost);
          if (remote || !server.attachRemote || server.remotePort) {
            throw new Error('Cannot attach the Tailscale Serve listener.');
          }
          remote = await server.attachRemote(access);
          respond({ type: 'remote-result', ok: true, port: remote.port });
        } else {
          await remote?.close();
          remote = undefined;
          respond({ type: 'remote-result', ok: true });
        }
      } catch {
        respond({
          type: command.type === 'issue-browser-ticket' ? 'browser-ticket-result' : 'remote-result',
          ok: false,
        });
      }
    }
    const work = command.type === 'native' ? run() : (remoteOperation = remoteOperation.then(run));
    server.trackManagedOperation?.(work);
    return true;
  }

  // A share may still be binding when its owner disappears. Wait for that
  // exact operation and close its handle before admitting the next owner.
  async function close() {
    await remoteOperation;
    await remote?.close();
  }
  return { handle, close };
}

const start = z.strictObject({ type: z.literal('start'), version: z.string().min(1) });

/** Only called after the control handshake admitted this socket as Paseo. */
export function createPaseoChannel({
  server,
  config,
  socket,
  onReady,
}: {
  server: Managed & Pick<RunningServer, 'paseoApp' | 'mode'>;
  config: Config;
  socket: Duplex;
  onReady?: () => void;
}): { read: PaseoRead; closed: Promise<void> } {
  const stop = new AbortController();
  const timer = setTimeout(() => socket.destroy(), 8_000).unref();
  let commands: ReturnType<typeof paseoCommands> | undefined;
  const reply = serviceLines({
    socket,
    maxRead: paseoMessageBytes,
    maxWrite: paseoMessageBytes,
    onMessage,
  });
  const reads = paseoReads(stop.signal, reply);
  function onMessage(message: unknown) {
    if (stop.signal.aborted) return;
    if (!commands) {
      const parsed = start.safeParse(message);
      const version = packageVersion();
      if (!parsed.success) return refuse('config-invalid');
      if (parsed.data.version !== version) return refuse('version-mismatch');
      if (server.mode === 'recovery') return refuse('database-recovery');
      if (!server.paseoApp || server.mode !== 'normal') return refuse('startup-failed');
      clearTimeout(timer);
      commands = paseoCommands({ ...server, app: server.paseoApp }, config, stop.signal, reply);
      void reply({ type: 'ready', version, port: config.port }).catch(disconnect);
      if (!socket.destroyed) onReady?.();
      return;
    }
    if (!reads.receive(message) && !commands.handle(message)) disconnect();
  }
  function refuse(code: string) {
    stop.abort();
    void reply({ type: 'error', code }).then(disconnect, disconnect);
  }
  function disconnect() {
    stop.abort();
    socket.destroy();
  }
  const closed = new Promise<void>((resolve, reject) => {
    socket.on('error', disconnect);
    socket.once('end', disconnect);
    function cleanup() {
      clearTimeout(timer);
      stop.abort();
      if (commands) commands.close().then(resolve, reject);
      else resolve();
    }
    if (socket.closed) cleanup();
    else {
      socket.once('close', cleanup);
      socket.resume();
    }
  });
  return {
    read: (request) =>
      commands && !socket.destroyed
        ? reads.read(request)
        : Promise.reject(new Error('The Paseo host is not ready.')),
    closed,
  };
}
