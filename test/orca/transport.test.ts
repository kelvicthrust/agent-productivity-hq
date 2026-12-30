import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, expect, it, vi } from 'vitest';
import { createWorkerHandler } from '../../plugins/orca-agent-productivity/worker.ts';

const spawn = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ spawn }));
const stat = vi.hoisted(() => vi.fn());
vi.mock('node:fs', () => ({ lstatSync: stat }));
vi.mock('node:os', () => ({
  userInfo: () => ({ uid: 501, username: 'hq-owner', homedir: '/Users/HQ Owner' }),
}));
const version = '1.8.0';
const target = 'owner@mini.tailnet.ts.net';
const request = { method: 'POST', url: '/api/setup/reset', body: '{"confirmed":true}' };
const caller = {
  panel: { id: 'panel-1', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};
const unavailable = /^Agent Productivity HQ is unavailable\.$/;

function fakeChild() {
  return Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    pid: 721,
    kill: vi.fn(() => true),
  });
}

function helper() {
  const child = fakeChild();
  spawn.mockReturnValueOnce(child);
  return child;
}

const updating = '{"updating":true}\n';
const bootstrapRead = { method: 'GET', url: '/api/bootstrap' };
const embedded = (remote: boolean) =>
  createWorkerHandler(version, '', { remote, signal: new AbortController().signal });

it('keeps the installed CLI helper silent on an upgrade for local and SSH callers', async () => {
  const entry = '../../packages/cli/bin/orca-host.js';
  vi.doMock('../../packages/cli/bin/connector.js', () => ({
    connectPlugin: async () => {
      throw Object.assign(Error('private'), { code: 'upgrade-pending' });
    },
  }));
  const stdout = new PassThrough();
  const helperProcess = Object.create(process, {
    stdin: { value: new PassThrough() },
    stdout: { value: stdout },
    once: { value: vi.fn() },
    exitCode: { value: 0, writable: true },
  });
  vi.stubGlobal('process', helperProcess);
  try {
    await import(entry);
    expect(stdout.read()).toBeNull();
    expect(helperProcess.exitCode).toBe(1);
  } finally {
    vi.unstubAllGlobals();
    vi.doUnmock('../../packages/cli/bin/connector.js');
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(process.versions, 'bun');
  spawn.mockReset();
  stat.mockReset();
});

it('pins the SSH transport and sends validated operations only over stdin', async () => {
  vi.useFakeTimers();
  const child = helper();
  const handle = createWorkerHandler(version, target);
  const writes = vi.spyOn(child.stdin, 'write');
  const first = handle(request, caller);
  const second = handle({ method: 'GET', url: '/api/hq' }, caller);
  expect(spawn).toHaveBeenCalledTimes(1);
  const [command, args, options] = spawn.mock.calls[0]!;
  expect(command).toBe('/usr/bin/ssh');
  expect(args).toEqual(
    expect.arrayContaining([
      '-T',
      '-F',
      '/dev/null',
      '-a',
      '-x',
      'BatchMode=yes',
      'ClearAllForwardings=yes',
      'StrictHostKeyChecking=yes',
      'UpdateHostKeys=no',
      'ConnectTimeout=10',
    ]),
  );
  expect(args.slice(-3)).toEqual([
    '--',
    target,
    'exec "$HOME/Library/Application Support/agent-productivity-cli/orca/1.8.0/connect"',
  ]);
  expect(options.stdio).toEqual(['pipe', 'pipe', 'ignore']);
  expect(options.env.NODE_OPTIONS).toBeUndefined();
  expect(writes.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
    { id: 1, version, remote: true, request },
    { id: 2, version, remote: true, request: { method: 'GET', url: '/api/hq' } },
  ]);
  const reply = Buffer.from(
    '{"id":2,"status":200,"body":"ü"}\n{"id":1,"status":409,"body":"{}"}\n',
  );
  const cut = reply.indexOf('ü') + 1;
  child.stdout.write(reply.subarray(0, cut));
  child.stdout.write(reply.subarray(cut));
  expect(await second).toEqual({ status: 200, body: 'ü' });
  expect(await first).toEqual({ status: 409, body: '{}' });
  vi.advanceTimersByTime(19_999);
  expect(child.kill).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(child.kill).toHaveBeenCalledOnce();
});

it('denies invalid callers, targets, paths, canceled and oversized frames before spawning', async () => {
  const handle = createWorkerHandler(version, target);
  for (const value of [
    '-oProxyCommand=x',
    'mini',
    'owner@host.net',
    'owner@ts.net',
    'owner@single.ts.net',
    'u@host.tail.ts.net\n',
    'u@host.tail.ts.net;id',
    'u@host..ts.net',
    'u@-mini.tail.ts.net',
  ]) {
    await expect(createWorkerHandler(version, value)(request, caller)).rejects.toThrow(unavailable);
  }
  await expect(createWorkerHandler('1.2.3/$HOME', target)(request, caller)).rejects.toThrow(
    unavailable,
  );
  await expect(
    handle(request, { ...caller, panel: { ...caller.panel, contributionId: 'other' } }),
  ).rejects.toThrow(unavailable);
  await expect(handle(request, { ...caller, signal: AbortSignal.abort() })).rejects.toThrow(
    unavailable,
  );
  for (const input of [
    { ...request, url: '/api/paseo-handoff' },
    { ...request, target },
    { ...request, body: JSON.stringify('ü'.repeat(32750)) },
  ]) {
    await expect(handle(input, caller)).rejects.toThrow(unavailable);
  }
  expect(spawn).not.toHaveBeenCalled();
});

it('pins local execution to an owner-private installation with no SSH fallback', async () => {
  const handle = createWorkerHandler(version, '');
  const path =
    '/Users/HQ Owner/Library/Application Support/agent-productivity-cli/orca/1.8.0/connect';
  function valid(file: string) {
    return {
      mode: file.includes('agent-productivity-cli') ? 0o700 : 0o755,
      uid: 501,
      isFile: () => file === path,
      isDirectory: () => file !== path,
    };
  }
  stat.mockImplementation(() => {
    throw new Error('missing helper');
  });
  await expect(handle(request, caller)).rejects.toThrow(unavailable);
  for (const [suffix, change] of [
    ['Library', { mode: 0o775 }],
    ['Application Support', { uid: 502 }],
    ['agent-productivity-cli', { mode: 0o755 }],
    ['orca', { isDirectory: () => false }],
    ['connect', { isFile: () => false }],
    ['connect', { mode: 0o600 }],
  ] as const) {
    stat.mockImplementation((file: string) =>
      file.endsWith(suffix) ? { ...valid(file), ...change } : valid(file),
    );
    await expect(handle(request, caller)).rejects.toThrow(unavailable);
  }
  expect(spawn).not.toHaveBeenCalled();
  stat.mockImplementation(valid);
  const child = helper();
  const pending = handle(request, caller);
  expect(spawn).toHaveBeenCalledExactlyOnceWith(path, [], {
    cwd: '/Users/HQ Owner',
    env: { HOME: '/Users/HQ Owner', PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  child.emit('exit', 1);
  await expect(pending).rejects.toThrow(unavailable);
});

it('closes a stalled process on deadline and never replays a lost write', async () => {
  vi.useFakeTimers();
  const handle = createWorkerHandler(version, target);
  const child = helper();
  const writes = vi.spyOn(child.stdin, 'write');
  const pending = handle(request, caller);
  vi.advanceTimersByTime(115_000);
  await expect(pending).rejects.toThrow(unavailable);
  expect(child.kill).toHaveBeenCalledOnce();
  expect(writes).toHaveBeenCalledOnce();
  expect(spawn).toHaveBeenCalledOnce();
  const next = helper();
  const send = vi.spyOn(next.stdin, 'write');
  const read = handle({ method: 'GET', url: '/api/hq' }, caller);
  child.emit('close', 1);
  expect(send).toHaveBeenCalledExactlyOnceWith(
    JSON.stringify({ id: 2, version, remote: true, request: { method: 'GET', url: '/api/hq' } }) +
      '\n',
  );
  next.stdout.write('{"id":2,"status":200,"body":"{}"}\n');
  expect(await read).toEqual({ status: 200, body: '{}' });
  next.emit('exit', 0);
});

it('discards a canceled reply without disrupting live calls and closes on the last cancellation', async () => {
  const child = helper();
  const handle = createWorkerHandler(version, target);
  const first = new AbortController();
  const read = handle({ method: 'GET', url: '/api/hq' }, { ...caller, signal: first.signal });
  const write = handle(request, caller);
  first.abort();
  await expect(read).rejects.toThrow(unavailable);
  expect(child.kill).not.toHaveBeenCalled();
  child.stdout.write('{"id":1,"error":true}\n{"id":2,"status":204,"body":""}\n');
  expect(await write).toEqual({ status: 204, body: '' });
  const second = new AbortController();
  const pending = handle(request, { ...caller, signal: second.signal });
  second.abort();
  await expect(pending).rejects.toThrow(unavailable);
  expect(child.kill).toHaveBeenCalledOnce();
});

it('closes without exposing diagnostics on protocol and connection failures', async () => {
  const handle = createWorkerHandler(version, target);
  for (const event of [
    'error',
    'exit',
    'stdin',
    'stdout',
    'oversize',
    'invalid',
    'redirect',
    'unknown-id',
    'extra-key',
    'utf8',
    'reply-error',
  ]) {
    const child = helper();
    const pending = handle(request, caller);
    const id = spawn.mock.calls.length;
    const diagnostic = new Error('private diagnostic');
    if (event === 'error') child.emit('error', diagnostic);
    if (event === 'exit') child.emit('exit', 1);
    if (event === 'stdin' || event === 'stdout') child[event].emit('error', diagnostic);
    if (event === 'oversize') child.stdout.write(Buffer.alloc(1024 * 1024 + 1));
    if (event === 'invalid') child.stdout.write('private log\n');
    if (event === 'utf8') child.stdout.write(Buffer.from([255, 10]));
    if (event === 'redirect')
      child.stdout.write(JSON.stringify({ id, status: 302, body: '' }) + '\n');
    if (event === 'unknown-id')
      child.stdout.write(JSON.stringify({ id: id + 1, status: 200, body: '' }) + '\n');
    if (event === 'extra-key')
      child.stdout.write(JSON.stringify({ id, status: 200, body: '', token: 'secret' }) + '\n');
    if (event === 'reply-error') child.stdout.write(JSON.stringify({ id, error: true }) + '\n');
    await expect(pending).rejects.toThrow(unavailable);
    if (event === 'reply-error') child.emit('exit', 1);
    expect(child.kill).toHaveBeenCalledTimes(event === 'exit' || event === 'reply-error' ? 0 : 1);
  }
});

it('forces a stalled helper to exit only while its original child handle remains live', async () => {
  vi.useFakeTimers();
  const handle = createWorkerHandler(version, target);
  for (const exits of [true, false]) {
    const child = helper();
    const controller = new AbortController();
    const pending = handle(request, { ...caller, signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow(unavailable);
    expect(child.kill).toHaveBeenCalledExactlyOnceWith('SIGTERM');
    if (exits) child.emit('exit', 0);
    vi.advanceTimersByTime(1_000);
    if (exits) expect(child.kill).toHaveBeenCalledOnce();
    else expect(child.kill).toHaveBeenLastCalledWith('SIGKILL');
  }
});
it('types a pending upgrade for local embedded reads only, even when exit precedes the frame', async () => {
  const child = helper();
  const handle = embedded(false);
  const read = handle(bootstrapRead, caller);
  const write = handle(request, caller);
  const results = Promise.all([
    expect(read).rejects.toMatchObject({ code: 'upgrade-pending' }),
    expect(write).rejects.toThrow(unavailable),
  ]);
  child.emit('exit', 0);
  child.stdout.write(updating);
  await results;
  expect(spawn).toHaveBeenCalledOnce();
});

it.each([
  { from: 'SSH', make: () => createWorkerHandler(version, target), frame: updating },
  { from: 'spaced', make: () => embedded(false), frame: '{"updating": true}\n' },
  { from: 'extended', make: () => embedded(false), frame: '{"updating":true,"token":"x"}\n' },
  { from: 'remote non-bootstrap', make: () => embedded(true), frame: updating },
])('keeps a $from updating frame opaque and never retries it', async ({ make, frame }) => {
  const child = helper();
  const pending = make()({ method: 'GET', url: '/api/hq' }, caller);
  child.stdout.write(frame);
  await expect(pending).rejects.toThrow(unavailable);
  expect(spawn).toHaveBeenCalledOnce();
});

it('rejects an updating frame that follows a reply', async () => {
  const child = helper();
  const handle = embedded(false);
  const first = handle(bootstrapRead, caller);
  const second = handle(bootstrapRead, caller);
  const rejected = expect(second).rejects.toThrow(unavailable);
  child.stdout.write('{"id":1,"status":200,"body":"{}"}\n' + updating);
  expect(await first).toEqual({ status: 200, body: '{}' });
  await rejected;
});

it.each([true, false])(
  'retries a selected bootstrap read through an upgrade (remote %s)',
  async (remote) => {
    vi.useFakeTimers();
    const handle = embedded(remote);
    const first = helper();
    const read = handle(bootstrapRead, { ...caller, waitForUpgrade: !remote });
    first.stdout.write(updating);
    const next = helper();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(spawn).toHaveBeenCalledTimes(2);
    next.stdout.write('{"id":2,"status":200,"body":"{}"}\n');
    expect(await read).toEqual({ status: 200, body: '{}' });
  },
);

it('stops retrying a remote bootstrap after the startup window', async () => {
  vi.useFakeTimers();
  spawn.mockImplementation(() => {
    const child = fakeChild();
    setTimeout(() => child.stdout.write(updating), 8_000);
    return child;
  });
  const rejected = expect(embedded(true)(bootstrapRead, caller)).rejects.toThrow(unavailable);
  await vi.advanceTimersByTimeAsync(90_000);
  await rejected;
  await vi.advanceTimersByTimeAsync(30_000);
  expect(spawn).toHaveBeenCalledTimes(10);
});

it('ends a remote bootstrap wait on cancellation or any other failure', async () => {
  vi.useFakeTimers();
  const handle = embedded(true);
  const controller = new AbortController();
  const child = helper();
  const canceled = handle(bootstrapRead, { ...caller, signal: controller.signal });
  child.stdout.write(updating);
  await vi.advanceTimersByTimeAsync(0);
  controller.abort();
  await expect(canceled).rejects.toThrow(unavailable);
  const broken = helper();
  const failed = handle(bootstrapRead, caller);
  broken.emit('exit', 1);
  await expect(failed).rejects.toThrow(unavailable);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(spawn).toHaveBeenCalledTimes(2);
});

it.each([
  { worker: 'Node', bun: undefined, binary: process.execPath },
  { worker: 'compiled Bun', bun: '1.3.0', binary: '/Applications/Orca.app/Contents/MacOS/Orca' },
])(
  'runs the embedded host from a $worker worker only on demand with remote operations',
  async ({ bun, binary }) => {
    if (bun) Object.defineProperty(process.versions, 'bun', { value: bun, configurable: true });
    const lifetime = new AbortController();
    const handle = createWorkerHandler(version, '', { remote: true, signal: lifetime.signal });
    expect(spawn).not.toHaveBeenCalled();
    const child = helper();
    const writes = vi.spyOn(child.stdin, 'write');
    const result = handle({ method: 'GET', url: '/api/bootstrap' }, caller);
    const dir = join(import.meta.dirname, '../../plugins/orca-agent-productivity/host/');
    expect(spawn).toHaveBeenCalledExactlyOnceWith(binary, [join(dir, 'bin', 'orca-host.js')], {
      cwd: dir,
      stdio: ['pipe', 'pipe', 'ignore'],
      env: {
        HOME: '/Users/HQ Owner',
        USER: 'hq-owner',
        PATH: '/Users/HQ Owner/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
        ELECTRON_RUN_AS_NODE: '1',
      },
    });
    expect(JSON.parse(String(writes.mock.calls[0]?.[0]))).toMatchObject({ remote: true });
    lifetime.abort();
    await expect(result).rejects.toThrow(unavailable);
    expect(child.kill).toHaveBeenCalledWith('SIGTERM');
  },
);
