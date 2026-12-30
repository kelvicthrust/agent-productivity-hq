import { spawn } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isAbsolute, join } from 'node:path';
import {
  type Caller,
  DEADLINE_MS,
  operation,
  type Operation,
  REPLY_LIMIT,
  REQUEST_LIMIT,
  validateSshTarget,
} from '../../src/shared/orca-request.ts';
import { nodeExecutable } from './node-executable.ts';

export { createHqHandler } from '../../src/shared/orca-request.ts';

// Both values are pinned at packaging time. Only the local build uses an empty target.
const VERSION = '__HQ_VERSION__';
const TARGET = '__HQ_SSH_TARGET__';

// How long a dashboard bootstrap may keep trying while an older service closes.
const UPGRADE_WAIT_MS = 85_000;
const UPGRADE_RETRY_MS = 1_000;
const UPDATING = Buffer.from('{"updating":true}');

const upgradePending = () =>
  Object.assign(new Error('Agent Productivity HQ is updating.'), { code: 'upgrade-pending' });
const isUpgradePending = (error: unknown) =>
  (error as { code?: unknown } | null | undefined)?.code === 'upgrade-pending';

function pause(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    function abort() {
      clearTimeout(timer);
      reject(new Error());
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, UPGRADE_RETRY_MS);
    signal.addEventListener('abort', abort, { once: true });
  });
}

type Reply = { status: number; body: string };
type Pending = {
  signal: AbortSignal;
  finish(reply?: Reply): void;
};

function connect(version: string, target: string) {
  if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)) throw new Error();
  const { uid, homedir } = userInfo();
  if (!isAbsolute(homedir)) throw new Error();
  const path = [
    'Library',
    'Application Support',
    'agent-productivity-cli',
    'orca',
    version,
    'connect',
  ];
  const env = { HOME: homedir, PATH: '/usr/bin:/bin:/usr/sbin:/sbin' };
  const stdio = ['pipe', 'pipe', 'ignore'] as const;
  if (target !== '') {
    return spawn(
      '/usr/bin/ssh',
      [
        '-T',
        '-a',
        '-x',
        '-F',
        '/dev/null',
        '-o',
        'BatchMode=yes',
        '-o',
        'ClearAllForwardings=yes',
        '-o',
        'StrictHostKeyChecking=yes',
        '-o',
        'UpdateHostKeys=no',
        '-o',
        'ConnectTimeout=10',
        '--',
        validateSshTarget(target),
        `exec "$HOME/${path.join('/')}"`,
      ],
      {
        cwd: homedir,
        env: { ...env, SSH_AUTH_SOCK: process.env.SSH_AUTH_SOCK },
        stdio: [...stdio],
      },
    );
  }

  // Reject redirected or writable components before executing anything as the user.
  let file = homedir;
  for (const component of ['', ...path]) {
    file = join(file, component);
    const stat = lstatSync(file);
    const privatePath =
      component !== '' && component !== 'Library' && component !== 'Application Support';
    if (
      stat.uid !== uid ||
      (stat.mode & (privatePath ? 0o077 : 0o022)) !== 0 ||
      (component === 'connect' ? !stat.isFile() || !(stat.mode & 0o100) : !stat.isDirectory())
    )
      throw new Error();
  }
  return spawn(file, [], { cwd: homedir, env, stdio: [...stdio] });
}

function replyFrom(line: Buffer) {
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(line));
  const { id, status, body, error } = value;
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error();
  const fields = Object.keys(value).length;
  if (error === true && fields === 2) return { id };
  if (
    fields !== 3 ||
    !Number.isInteger(status) ||
    status < 200 ||
    status >= 600 ||
    (status >= 300 && status < 400) ||
    typeof body !== 'string' ||
    Buffer.byteLength(JSON.stringify({ status, body })) > REPLY_LIMIT - 4096
  )
    throw new Error();
  return { id, reply: { status, body } };
}

type Embedded = { remote: boolean; signal: AbortSignal };
function embeddedConnector() {
  const { homedir, username } = userInfo();
  const dir = fileURLToPath(new URL('./host/', import.meta.url));
  return spawn(nodeExecutable(), [join(dir, 'bin', 'orca-host.js')], {
    cwd: dir,
    stdio: ['pipe', 'pipe', 'ignore'],
    env: {
      HOME: homedir,
      USER: username,
      PATH:
        join(homedir, '.local/bin') +
        ':/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
      ELECTRON_RUN_AS_NODE: '1',
    },
  });
}
function session(version: string, target: string, detach: () => void, embedded?: Embedded) {
  const child = embedded ? embeddedConnector() : connect(version, target);
  const pending = new Map<number, Pending>();
  let idle: NodeJS.Timeout | undefined;
  let closed = false;
  let exited = false;
  let killTimer: NodeJS.Timeout | undefined;
  let replied = false;
  let updating = false;

  function onExit() {
    exited = true;
    clearTimeout(killTimer);
    close();
  }

  function close() {
    if (closed) return;
    closed = true;
    embedded?.signal.removeEventListener('abort', close);
    detach();
    clearTimeout(idle);
    for (const call of pending.values()) call.finish();
    pending.clear();
    child.stdin.destroy();
    child.stdout.destroy();
    // Signal only our own still-live process. Never signal the separate HQ service.
    if (!exited && child.pid !== undefined && child.kill('SIGTERM')) {
      killTimer = setTimeout(() => {
        if (!exited) child.kill('SIGKILL');
      }, 1_000).unref();
    }
  }

  function checkDemand() {
    if (pending.size === 0) idle = setTimeout(close, 20_000);
    else if ([...pending.values()].every(({ signal }) => signal.aborted)) close();
  }

  embedded?.signal.addEventListener('abort', close, { once: true });
  child.on('error', close);
  child.once('exit', (code) => {
    // A clean embedded exit can arrive before its last frame. 'close' follows the drained pipe.
    if (embedded && code === 0) {
      exited = true;
      clearTimeout(killTimer);
    } else onExit();
  });
  child.once('close', onExit);
  child.stdin.on('error', close);
  child.stdout.on('error', close);
  child.stdout.once('end', close);
  const frame = Buffer.alloc(REPLY_LIMIT);
  let used = 0;
  child.stdout.on('data', (chunk: Buffer) => {
    try {
      let start = 0;
      while (start < chunk.length && !closed) {
        const newline = chunk.indexOf(10, start);
        const end = newline < 0 ? chunk.length : newline;
        if (used + end - start > REPLY_LIMIT) throw new Error();
        used += chunk.copy(frame, used, start, end);
        if (newline < 0) return;
        const message = frame.subarray(0, used);
        // Only our own helper may say this, and only instead of a first reply.
        if (embedded && !replied && message.equals(UPDATING)) {
          updating = true;
          return close();
        }
        const { id, reply } = replyFrom(message);
        replied = true;
        used = 0;
        start = end + 1;
        const call = pending.get(id);
        if (!call) throw new Error();
        pending.delete(id);
        call.finish(reply);
        checkDemand();
      }
    } catch {
      close();
    }
  });

  return (id: number, line: string, signal: AbortSignal) =>
    new Promise<Reply>((resolve, reject) => {
      if (closed || pending.size >= 64) return reject(new Error());
      clearTimeout(idle);
      const deadline = setTimeout(close, DEADLINE_MS);
      // Keep a canceled id until its reply arrives if other calls still own this session.
      function abort() {
        reject(new Error());
        checkDemand();
      }
      signal.addEventListener('abort', abort, { once: true });
      pending.set(id, {
        signal,
        finish(reply) {
          clearTimeout(deadline);
          signal.removeEventListener('abort', abort);
          if (reply) resolve(reply);
          else reject(updating ? upgradePending() : new Error());
        },
      });
      try {
        child.stdin.write(line);
      } catch {
        close();
      }
    });
}

export function createWorkerHandler(version: string, target: string, embedded?: Embedded) {
  let active: ReturnType<typeof session> | undefined;
  let sequence = 0;
  function send(request: Operation, signal: AbortSignal) {
    signal.throwIfAborted();
    const id = ++sequence;
    const line =
      JSON.stringify({ id, version, remote: embedded?.remote ?? target !== '', request }) + '\n';
    if (!Number.isSafeInteger(id) || Buffer.byteLength(line) > REQUEST_LIMIT) throw new Error();
    active ??= session(
      version,
      target,
      () => {
        active = undefined;
      },
      embedded,
    );
    return active(id, line, signal);
  }

  return async (input: unknown, caller: Caller & { waitForUpgrade?: boolean }) => {
    let read = false;
    let expiry: NodeJS.Timeout | undefined;
    try {
      embedded?.signal.throwIfAborted();
      const request = operation(input, caller);
      read = request.method === 'GET';
      // Dashboard bootstrap may wait for the previous service. Cards need the status immediately.
      const waits =
        embedded &&
        (embedded.remote || caller.waitForUpgrade) &&
        read &&
        request.url === '/api/bootstrap';
      const until = Date.now() + UPGRADE_WAIT_MS;
      let signal = caller.signal;
      if (waits) {
        // All attempts share the first one's deadline.
        const deadline = new AbortController();
        expiry = setTimeout(() => deadline.abort(), DEADLINE_MS);
        signal = AbortSignal.any([caller.signal, embedded.signal, deadline.signal]);
      }
      for (;;) {
        try {
          return await send(request, signal);
        } catch (error) {
          if (!waits || !isUpgradePending(error) || Date.now() + UPGRADE_RETRY_MS >= until)
            throw error;
          await pause(signal);
        }
      }
    } catch (error) {
      // Only an embedded local read learns why. Everything else stays opaque.
      if (read && embedded?.remote === false && isUpgradePending(error)) throw error;
      throw new Error('Agent Productivity HQ is unavailable.');
    } finally {
      clearTimeout(expiry);
    }
  };
}

type Orca = {
  panels: { handle(name: string, handler: ReturnType<typeof createWorkerHandler>): void };
};

export default function activate(orca: Orca) {
  orca.panels.handle('hq.request', createWorkerHandler(VERSION, TARGET));
}
