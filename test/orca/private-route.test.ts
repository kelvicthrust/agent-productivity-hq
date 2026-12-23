import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  openRoute,
  readStatus,
  readWhois,
} from '../../plugins/orca-agent-productivity/private-route.ts';

// Every subprocess is a fake, including the watchdog. Never open a real Serve session in tests.
const fakes = vi.hoisted(() => ({ cli: vi.fn(), fork: vi.fn(), temp: vi.fn() }));
vi.mock('node:child_process', () => ({ execFile: fakes.cli, fork: fakes.fork, spawn: vi.fn() }));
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
  vi.useRealTimers();
  rmSync(scratch, { recursive: true, force: true });
});

const listener = {
  address: () => ({ address: '127.0.0.1', port: 54321 }),
  _handle: { fd: 27 },
} as unknown as Parameters<typeof openRoute>[5];
const start = (notify?: () => void) =>
  openRoute(port, target, authority, controller.signal, notify, listener);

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
