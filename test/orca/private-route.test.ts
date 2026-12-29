import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  openRoute,
  readStatus,
  readWhois,
} from '../../plugins/orca-agent-productivity/private-route.ts';

// Every subprocess is a fake, including the watchdog. Never open a real Serve session in tests.
const fakes = vi.hoisted(() => ({
  cli: vi.fn(),
  fork: vi.fn(),
  temp: vi.fn(),
  sockets: vi.fn(),
  stat: vi.fn(),
}));
vi.mock('node:child_process', () => ({
  execFile: fakes.cli,
  execFileSync: fakes.sockets,
  fork: fakes.fork,
  spawn: vi.fn(),
}));
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  return { ...fs, fstatSync: (fd: number) => fakes.stat(fd) ?? fs.fstatSync(fd) };
});
vi.mock('node:os', async (original) => {
  const actual = await original<typeof import('node:os')>();
  return { ...actual, tmpdir: () => fakes.temp() ?? actual.tmpdir() };
});

const port = 44691;
const dns = 'mini.example.ts.net';
const authority = dns + ':' + port;
const target = 'http://127.0.0.1:54321';
const status = { BackendState: 'Running', Self: { DNSName: dns + '.' }, CertDomains: [dns] };
const route = {
  TCP: { [port]: { HTTPS: true } },
  Web: { [authority]: { Handlers: { '/': { Proxy: target } } } },
};
const previous = { TCP: { 443: { HTTPS: true } } };
const live = { ...previous, Foreground: { session: route } };
const binary = '/Applications/Tailscale.app/Contents/MacOS/Tailscale';
let state: unknown;
let active: unknown;
let scratch: string;
let unexpectedExit: () => void;
let onStart: () => void;
let onStop: () => void;
let controller: AbortController;

beforeEach(() => {
  vi.resetAllMocks();
  scratch = mkdtempSync(join(tmpdir(), 'hq-private-route-test-'));
  fakes.temp.mockReturnValue(scratch);
  controller = new AbortController();
  state = previous;
  active = live;
  onStart = () => {};
  onStop = () => {
    state = previous;
  };
  fakes.cli.mockImplementation((file, args, options, callback) => {
    expect(file).toBe(binary);
    expect(options.env.TAILSCALE_BE_CLI).toBe('1');
    expect(options.env.NODE_OPTIONS).toBeUndefined();
    expect(options.shell).toBeFalsy();
    const value = args[0] === 'serve' ? state : status;
    callback(null, JSON.stringify(value));
  });
  fakes.fork.mockImplementation((_file, args) => {
    const fake = Object.assign(new EventEmitter(), {
      connected: true,
      pid: 1234,
      disconnect() {
        fake.connected = false;
        onStop();
        queueMicrotask(() => fake.emit('close', 0));
      },
    });
    unexpectedExit = () => {
      fake.connected = false;
      state = previous;
      fake.emit('close', 1);
    };
    queueMicrotask(() => {
      state = active;
      onStart();
      fake.emit('message', { operation: args[1], pid: 4567 });
    });
    return fake;
  });
});

afterEach(() => {
  Reflect.deleteProperty(process.versions, 'bun');
  vi.useRealTimers();
  rmSync(scratch, { recursive: true, force: true });
});

const listener = {
  address: () => ({ address: '127.0.0.1', port: 54321 }),
  _handle: { fd: 27 },
} as unknown as Parameters<typeof openRoute>[5];
const start = (notify?: () => void) =>
  openRoute(port, target, authority, controller.signal, notify, listener);

const socketRow = `p${process.pid}\nf37\ntIPv4\nn127.0.0.1:54321\n`;
function withoutDescriptor(bun = true) {
  if (bun) Object.defineProperty(process.versions, 'bun', { value: '1.5.0', configurable: true });
  const http = { listening: true, address: listener.address } as typeof listener;
  return openRoute(port, target, authority, controller.signal, undefined, http);
}

it('pins the Bun HTTP socket from the exact worker and endpoint before handing it off', async () => {
  fakes.sockets.mockReturnValue(socketRow);
  fakes.stat.mockReturnValueOnce({ isSocket: () => true });
  const route = await withoutDescriptor();
  expect(fakes.sockets).toHaveBeenCalledWith(
    '/usr/sbin/lsof',
    ['-nP', '-a', '-p', String(process.pid), '-iTCP@127.0.0.1:54321', '-sTCP:LISTEN', '-Fpfnt'],
    expect.objectContaining({ timeout: 2000, encoding: 'utf8' }),
  );
  expect(fakes.stat).toHaveBeenCalledWith(37);
  expect(fakes.fork.mock.calls[0]![2].stdio[4]).toBe(37);
  await route.close();
  expect(readdirSync(scratch)).toEqual([]);
});

it.each([
  '',
  socketRow + socketRow,
  socketRow + 'f38\ntIPv4\nn127.0.0.1:54321\n',
  socketRow.replace('f37', 'f2'),
  socketRow.replace('IPv4', 'IPv6'),
  socketRow.replace('127.0.0.1', '0.0.0.0'),
  socketRow.replace('54321', '54322'),
  socketRow.replace(`p${process.pid}`, 'p0'),
])('rejects unverified listener %s without recording a route', async (text) => {
  fakes.sockets.mockReturnValue(text);
  // Even a live socket cannot make an ambiguous or mismatched record safe.
  fakes.stat.mockReturnValueOnce({ isSocket: () => true });
  await expect(withoutDescriptor()).rejects.toThrow();
  expect(fakes.fork).not.toHaveBeenCalled();
  expect(readdirSync(scratch)).toEqual([]);
});

it('rejects an exact listener record when its descriptor is no longer a socket', async () => {
  fakes.sockets.mockReturnValue(socketRow);
  fakes.stat.mockReturnValueOnce({ isSocket: () => false });
  await expect(withoutDescriptor()).rejects.toThrow();
  expect(fakes.fork).not.toHaveBeenCalled();
  expect(readdirSync(scratch)).toEqual([]);
});

it('never searches for a missing descriptor on Node', async () => {
  await expect(withoutDescriptor(false)).rejects.toThrow();
  expect(fakes.sockets).not.toHaveBeenCalled();
  expect(readdirSync(scratch)).toEqual([]);
});

it('retires its own intent if fork throws before returning a child', async () => {
  fakes.fork.mockImplementationOnce(() => {
    throw Error('fixture');
  });
  await expect(start()).rejects.toThrow();
  expect(readdirSync(scratch)).toEqual([]);
});

it('runs only the pinned native read commands with bounded inputs', async () => {
  expect(await readStatus()).toEqual(status);
  await readWhois('100.65.1.2');
  for (const ip of ['--help', '127.0.0.1', '100.65.1.2:1000', '100.65.1.2;anything', '100.63.0.1'])
    await expect(readWhois(ip)).rejects.toThrow();
  expect(fakes.cli.mock.calls.map(([, args]) => args)).toEqual([
    ['status', '--json'],
    ['whois', '--json', '100.65.1.2'],
  ]);
});

it.each([
  [443, target, authority],
  [port, 'http://127.0.0.1:4317', authority],
  [port, 'http://localhost:54321', authority],
  [port, target + '/api', authority],
  [port, 'http://127.0.0.1:65536', authority],
  [port, target, 'foreign.example.ts.net:44691'],
  [port, target, 'mini.example.ts.net:443'],
] as const)('denies unsafe route %s %s %s', async (p, url, name) => {
  await expect(openRoute(p, url, name, controller.signal, undefined, listener)).rejects.toThrow();
  expect(fakes.fork).not.toHaveBeenCalled();
});

it.each([
  route,
  { Foreground: { another: route } },
  { Services: { other: route } },
  { AllowFunnel: { [authority]: true } },
  { AllowFunnel: { 'another.example.ts.net:044691': true } },
  { Web: { ['foreign.example.ts.net:' + port]: {} } },
  { TCP: { 4000: { TCPForward: 'localhost:54321' } } },
  { Foreground: [] },
  { FutureMap: {} },
])('preserves conflicts and unknown configuration without spawning', async (conflict) => {
  state = conflict;
  await expect(start()).rejects.toThrow();
  expect(fakes.fork).not.toHaveBeenCalled();
  expect(state).toEqual(conflict);
});

it.each([
  { worker: 'Node', bun: undefined, binary: process.execPath },
  { worker: 'compiled Bun', bun: '1.3.0', binary: '/Applications/Orca.app/Contents/MacOS/Orca' },
])('launches the guard from a $worker worker with exact options', async ({ bun, binary }) => {
  if (bun) Object.defineProperty(process.versions, 'bun', { value: bun, configurable: true });
  const handle = await start();
  expect(fakes.fork).toHaveBeenCalledOnce();
  const [file, args, options] = fakes.fork.mock.calls[0]!;
  const guard = join(import.meta.dirname, '../../plugins/orca-agent-productivity/private-route.ts');
  expect(String(file)).toBe(pathToFileURL(guard).href);
  expect(args).toEqual([
    '--hq-private-serve',
    expect.stringMatching(/^[a-f0-9-]{36}$/),
    target,
    authority,
  ]);
  const home = userInfo().homedir;
  expect(options).toStrictEqual({
    cwd: home,
    execPath: binary,
    execArgv: [],
    serialization: 'json',
    env: {
      TAILSCALE_BE_CLI: '1',
      TERM: 'dumb',
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
      HOME: home,
      ELECTRON_RUN_AS_NODE: '1',
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc', 27],
  });
  await handle.close();
  expect(readdirSync(scratch)).toEqual([]);
  expect(state).toEqual(previous);
});

it('records ownership, requires exact foreground state and retires only the owned session', async () => {
  const notify = vi.fn();
  const handle = await start(notify);
  expect(fakes.fork).toHaveBeenCalledOnce();
  expect(fakes.fork.mock.calls[0]![2]).toMatchObject({
    execArgv: [],
    env: { ELECTRON_RUN_AS_NODE: '1' },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc', 27],
  });
  const [dir] = readdirSync(scratch);
  const receipt = readFileSync(join(scratch, dir!, 'intent.jsonl'), 'utf8');
  expect(receipt).toContain('"phase":"pending"');
  expect(receipt).toContain('"session":"session"');
  await Promise.all([handle.close(), handle.close()]);
  expect(notify).not.toHaveBeenCalled();
  expect(readdirSync(scratch)).toEqual([]);
  expect(state).toEqual(previous);
  expect(fakes.cli.mock.calls.every(([, args]) => args.includes('--json'))).toBe(true);
});

it('verifies route withdrawal after an Electron IPC child exits without emitting close', async () => {
  const handle = await start();
  const guard = fakes.fork.mock.results[0]!.value as EventEmitter;
  guard.removeAllListeners('close');
  onStop = () => {
    state = previous;
    queueMicrotask(() => guard.emit('exit', 0));
  };
  await handle.close();
  expect(readdirSync(scratch)).toEqual([]);
});

it.each([
  route,
  { ...live, AllowFunnel: { [authority]: true } },
  { ...live, Foreground: { abc: { ...route, TCP: {} } } },
  { ...live, Foreground: { abc: { ...route, Web: {} } } },
])('discards a mismatched or non-private acknowledgment', async (bad) => {
  active = bad;
  await expect(start()).rejects.toThrow();
  expect(state).toEqual(previous);
});

it('honors cancellation before and during activation', async () => {
  controller.abort();
  await expect(start()).rejects.toThrow();
  expect(fakes.cli).not.toHaveBeenCalled();
  controller = new AbortController();
  onStart = () => controller.abort();
  await expect(start()).rejects.toThrow();
  expect(state).toEqual(previous);
});

it('stops an unacknowledged foreground child on timeout', async () => {
  vi.useFakeTimers();
  onStart = () => {
    fakes.fork.mock.results[0]!.value.removeAllListeners('message');
  };
  const rejected = expect(start()).rejects.toThrow();
  await vi.runAllTimersAsync();
  await rejected;
  expect(state).toEqual(previous);
  expect(readdirSync(scratch)).toEqual([]);
});

it('rejects a stale watchdog receipt for a different operation', async () => {
  onStart = () => {
    fakes.fork.mock.results[0]!.value.emit('message', { operation: 'stale', pid: 42 });
  };
  await expect(start()).rejects.toThrow();
  expect(state).toEqual(previous);
});

it('never returns native errors or private output to callers', async () => {
  fakes.cli.mockImplementationOnce(() => {
    throw new Error('/private/cli');
  });
  await expect(readStatus()).rejects.toThrow('The private HQ route could not be verified.');
  fakes.cli.mockImplementationOnce((_file, _args, _opts, callback) => callback(null, 'private'));
  await expect(readStatus()).rejects.toThrow('The private HQ route could not be verified.');
});

it('notifies on unexpected process exit, and closes on cancellation', async () => {
  const notify = vi.fn();
  const handle = await start(notify);
  unexpectedExit();
  await handle.close();
  expect(notify).toHaveBeenCalledOnce();
  const next = await start(notify);
  controller.abort();
  await next.close();
  expect(notify).toHaveBeenCalledOnce();
  expect(state).toEqual(previous);
});

it('keeps a receipt when cleanup cannot be verified and never issues off or reset', async () => {
  vi.useFakeTimers();
  const handle = await start();
  onStop = () => {};
  const closed = expect(handle.close()).rejects.toThrow();
  await vi.runAllTimersAsync();
  await closed;
  expect(state).toEqual(live);
  expect(readdirSync(scratch)).toHaveLength(1);
  expect(fakes.cli.mock.calls.every(([, args]) => args.includes('--json'))).toBe(true);
});
