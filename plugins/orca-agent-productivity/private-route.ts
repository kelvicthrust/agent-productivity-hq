import { execFile, execFileSync, fork, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  appendFileSync,
  closeSync,
  constants,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdtempSync,
  openSync,
  rmdirSync,
  unlinkSync,
  type Stats,
} from 'node:fs';
import { isIPv4, Socket } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { nodeExecutable } from './node-executable.ts';

const cli = '/Applications/Tailscale.app/Contents/MacOS/Tailscale';
const port = 44691;
const env = {
  TAILSCALE_BE_CLI: '1',
  TERM: 'dumb',
  PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
  HOME: userInfo().homedir,
};
const unavailable = () => new Error('The private HQ route could not be verified.');

function json(args: string[], timeout = 4000): Promise<unknown> {
  return new Promise<unknown>((resolve, reject) => {
    execFile(
      cli,
      args,
      {
        env,
        cwd: env.HOME,
        timeout,
        killSignal: 'SIGKILL',
        maxBuffer: 4 * 1024 * 1024,
        encoding: 'utf8',
      },
      (error, stdout) => {
        try {
          if (error) throw error;
          resolve(JSON.parse(stdout));
        } catch {
          reject(unavailable());
        }
      },
    );
  }).catch(() => {
    throw unavailable();
  });
}

export async function readStatus() {
  return json(['status', '--json']);
}

export async function readWhois(ip: string) {
  if (!isIPv4(ip) || !/^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip)) throw unavailable();
  return json(['whois', '--json', ip]);
}

function checkAddress(target: string, authority: string) {
  const local = /^http:\/\/127\.0\.0\.1:(\d{5})$/.exec(target);
  if (
    !local ||
    +local[1]! < 49152 ||
    +local[1]! > 65535 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2}ts\.net:44691$/.test(authority)
  )
    throw unavailable();
  return local[1]!;
}

type Row = Record<string, unknown>;
function row(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function configuration(timeout?: number) {
  const value = (await json(['serve', 'status', '--json'], timeout)) ?? {};
  if (!row(value)) throw unavailable();
  for (const [key, map] of Object.entries(value)) {
    if (!['TCP', 'Web', 'Services', 'AllowFunnel', 'Foreground'].includes(key) || !row(map))
      throw unavailable();
  }
  const { Foreground = {}, ...other } = value;
  if (!row(Foreground)) throw unavailable();
  return { ...other, Foreground };
}

type Config = Awaited<ReturnType<typeof configuration>>;
function newSession(before: Config, after: Config, target: string, authority: string) {
  const Foreground = { ...after.Foreground };
  const added = Object.keys(Foreground).filter((key) => !Object.hasOwn(before.Foreground, key));
  const id = added[0];
  const expected = {
    TCP: { [port]: { HTTPS: true } },
    Web: { [authority]: { Handlers: { '/': { Proxy: target } } } },
  };
  if (added.length !== 1 || !id || !isDeepStrictEqual(Foreground[id], expected))
    throw unavailable();
  delete Foreground[id];
  if (!isDeepStrictEqual({ ...after, Foreground }, before)) throw unavailable();
  return id;
}

// A worker crash closes this IPC pipe. The watchdog owns just this native CLI child,
// and Tailscale ties the foreground route to the lifetime of its bus session.
function watchdog(operation: string, target: string, authority: string) {
  checkAddress(target, authority);
  if (!process.connected || !/^[a-f0-9-]{36}$/.test(operation)) throw unavailable();
  const serve = spawn(cli, ['serve', '--bg=false', '--https=' + port, target], {
    env,
    cwd: env.HOME,
    // Inherit a duplicate of the worker's listening socket. If the guard dies
    // abruptly the CLI itself keeps the port unavailable for unrelated processes.
    stdio: ['ignore', 'pipe', 'ignore', 4],
  });
  let stopping = false;
  let acknowledged = false;
  let buffer = '';
  function stop() {
    if (stopping) return;
    stopping = true;
    if (serve.pid && serve.exitCode === null && serve.signalCode === null) {
      serve.kill('SIGTERM');
      setTimeout(() => {
        if (serve.exitCode === null && serve.signalCode === null) serve.kill('SIGKILL');
      }, 1_000).unref();
    }
  }
  for (const event of ['disconnect', 'SIGTERM', 'SIGINT', 'SIGHUP']) process.once(event, stop);
  serve.once('error', stop);
  // Passing fd 4 through spawn can clear O_NONBLOCK on the shared socket,
  // stalling Bun's HTTP accept loop. Opening the guard's copy through libuv
  // restores it. Neither read nor write through the guard's copy.
  let guard: Socket | undefined;
  serve.once('close', () => {
    guard?.destroy();
    if (process.connected) process.disconnect!();
    process.exitCode = stopping ? 0 : 1;
  });
  try {
    guard = new Socket({ fd: 4, readable: false, writable: false });
    guard.once('error', stop);
    guard.unref();
  } catch {
    stop();
    return;
  }
  serve.stdout!.setEncoding('utf8').on('data', (chunk: string) => {
    if (stopping || acknowledged) return;
    buffer = (buffer + chunk).slice(-8192);
    if (
      buffer
        .split('\n')
        .slice(0, -1)
        .some(
          (line) =>
            line.trim() === 'https://' + authority || line.trim() === 'https://' + authority + '/',
        )
    ) {
      acknowledged = true;
      process.send!({ operation, pid: serve.pid }, (error: Error | null) => {
        if (error) stop();
      });
    }
  });
}

if (import.meta.main && process.argv[2] === '--hq-private-serve' && process.argv.length === 6) {
  watchdog(process.argv[3]!, process.argv[4]!, process.argv[5]!);
}

function journal(target: string) {
  const dir = mkdtempSync(join(tmpdir(), 'hq-orca-route-'));
  const file = join(dir, 'intent.jsonl');
  const operation = randomUUID();
  let owned: Stats | undefined;
  function verify(info: Stats) {
    if (
      !info.isFile() ||
      info.nlink !== 1 ||
      (owned && (info.dev !== owned.dev || info.ino !== owned.ino))
    )
      throw unavailable();
    owned = info;
  }
  function record(phase: string, details: Row = {}) {
    const event = { operation, phase, port, target, ...details };
    const fd = openSync(
      file,
      owned ? constants.O_WRONLY | constants.O_APPEND | constants.O_NOFOLLOW : 'wx',
      0o600,
    );
    try {
      verify(fstatSync(fd));
      appendFileSync(fd, JSON.stringify(event) + '\n');
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }
  record('pending');
  return {
    operation,
    record,
    retire() {
      verify(lstatSync(file));
      unlinkSync(file);
      rmdirSync(dir);
    },
  };
}

async function restored(before: Config) {
  const deadline = Date.now() + 6500;
  for (let i = 0; i < 10; i++) {
    const left = deadline - Date.now();
    if (left <= 0) break;
    if (isDeepStrictEqual(await configuration(Math.min(left, 4000)), before)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw unavailable();
}

function bounded<T>(promise: Promise<T>, timeout: number) {
  let timer: NodeJS.Timeout;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(unavailable()), timeout);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

// Bun's HTTP listener can lack Node's _handle.fd. Resolve only this worker's
// exact listening socket. Never yield to another JS task before fork inherits it.
function listenerFd(listener: Server, target: string): number {
  const address = listener.address();
  if (
    !address ||
    typeof address === 'string' ||
    address.address !== '127.0.0.1' ||
    target !== 'http://127.0.0.1:' + address.port
  )
    throw unavailable();
  const fd = (listener as Server & { _handle?: { fd?: number } })._handle?.fd;
  if (typeof fd === 'number' && Number.isSafeInteger(fd) && fd >= 3) return fd;
  if (fd !== undefined || !process.versions['bun'] || !listener.listening) throw unavailable();
  try {
    const endpoint = '127.0.0.1:' + address.port;
    const text = execFileSync(
      '/usr/sbin/lsof',
      ['-nP', '-a', '-p', String(process.pid), '-iTCP@' + endpoint, '-sTCP:LISTEN', '-Fpfnt'],
      {
        cwd: env.HOME,
        env,
        encoding: 'utf8',
        timeout: 2000,
        maxBuffer: 4096,
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    );
    const descriptor = Number(text.match(/\nf(\d+)\n/)?.[1]);
    if (
      Number.isSafeInteger(descriptor) &&
      descriptor >= 3 &&
      text === `p${process.pid}\nf${descriptor}\ntIPv4\nn${endpoint}\n` &&
      listener.listening &&
      isDeepStrictEqual(listener.address(), address) &&
      fstatSync(descriptor).isSocket()
    )
      return descriptor;
  } catch {
    // Never surface process details or fall back to an unguarded route.
  }
  throw unavailable();
}

function launch(operation: string, target: string, authority: string, fd: number): ChildProcess {
  return fork(
    new URL('./private-route.ts', import.meta.url),
    ['--hq-private-serve', operation, target, authority],
    {
      cwd: env.HOME,
      execPath: nodeExecutable(),
      execArgv: [],
      // A Bun worker and its Node guard only share the JSON IPC format.
      serialization: 'json',
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: ['ignore', 'ignore', 'ignore', 'ipc', fd],
    },
  );
}

export async function openRoute(
  requested: number,
  target: string,
  authority: string,
  signal: AbortSignal,
  notify: (() => void) | undefined,
  listener: Server,
  retain?: (route: { close: () => Promise<void> }) => void,
) {
  signal.throwIfAborted();
  if (requested !== port) throw unavailable();
  const local = checkAddress(target, authority);
  const status = await readStatus();
  signal.throwIfAborted();
  if (
    !row(status) ||
    status.BackendState !== 'Running' ||
    !row(status.Self) ||
    status.Self.DNSName !== authority.split(':')[0] + '.' ||
    !Array.isArray(status.CertDomains) ||
    !status.CertDomains.includes(authority.split(':')[0])
  )
    throw unavailable();
  const before = await configuration();
  // Check all scopes, including other hostnames, Services, AllowFunnel and existing proxy
  // destinations. Reject even incidental references rather than modifying another share.
  if (
    new RegExp('(?:^|[^0-9])0*(?:' + port + '|' + local + ')(?:[^0-9]|$)').test(
      JSON.stringify(before),
    )
  )
    throw unavailable();
  signal.throwIfAborted();
  const fd = listenerFd(listener, target);
  const receipt = journal(target);
  let child: ChildProcess;
  try {
    child = launch(receipt.operation, target, authority, fd);
  } catch {
    receipt.retire();
    throw unavailable();
  }
  let active = false;
  let closing: Promise<void> | undefined;
  const closed = new Promise<void>((resolve) => {
    // Orca's Electron runtime can report only exit after an IPC disconnect.
    // Always verify Serve separately, even when the guard has exited.
    function ended() {
      child.off('exit', ended);
      child.off('close', ended);
      resolve();
      if (active && !closing) {
        stop();
        notify?.();
      }
    }
    child.once('exit', ended);
    child.once('close', ended);
  });
  const ready = new Promise<number>((resolve, reject) => {
    child.once('error', () => reject(unavailable()));
    void closed.then(() => reject(unavailable()));
    child.once('message', (message: unknown) => {
      if (
        !row(message) ||
        message.operation !== receipt.operation ||
        typeof message.pid !== 'number' ||
        !Number.isSafeInteger(message.pid) ||
        message.pid <= 0
      )
        return reject(unavailable());
      resolve(message.pid);
    });
  });
  function close() {
    return (closing ??= (async () => {
      active = false;
      signal.removeEventListener('abort', stop);
      if (child.connected) child.disconnect();
      await bounded(closed, 4000);
      // On drift, failed verification, or a crash leave the private receipt. Never use a
      // stale PID, a port number, or "serve off/reset" to repair an unexplained resource.
      await restored(before);
      receipt.retire();
    })().catch((error) => {
      closing = undefined;
      throw error;
    }));
  }
  function stop() {
    void close().catch(() => {});
  }
  signal.addEventListener('abort', stop, { once: true });
  try {
    // Make teardown retryable even if activation and its own cleanup both fail.
    retain?.({ close });
    const pid = await bounded(ready, 9_000);
    receipt.record('starting', { guard: child.pid, pid });
    signal.throwIfAborted();
    const session = newSession(before, await configuration(), target, authority);
    signal.throwIfAborted();
    if (!child.connected) throw unavailable();
    receipt.record('active', { pid, session });
    active = true;
    return { close };
  } catch {
    await close();
    throw unavailable();
  }
}
