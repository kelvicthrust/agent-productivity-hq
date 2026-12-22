import { once } from 'node:events';
import { createConnection, createServer } from 'node:net';
import { randomUUID } from 'node:crypto';
import {
  lstat,
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const { createLifecycle } = require('../../packages/cli/bin/lifecycle.js');
const {
  readControl,
  contactControl,
  listenControl,
} = require('../../packages/cli/bin/local-control.js');
const version = '1.0.0';
const record = 'agent-productivity-service.json';
const url = 'http://127.0.0.1:4317';
const cleanup: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  vi.useRealTimers();
  while (cleanup.length) await cleanup.pop()?.();
});

it('keeps a single Terminal claim, cancels idle on reconnect, and seals draining synchronously', async () => {
  vi.useFakeTimers();
  const drain = vi.fn();
  const state = createLifecycle(drain);
  state.acquireTerminal();
  state.acquireTerminal();
  const detach = state.attach();
  await state.stopTerminal();
  expect(state.browserEnabled).toBe(false);
  expect(state.phase).toBe('active');
  detach();
  detach();
  expect(state.phase).toBe('idle');
  await vi.advanceTimersByTimeAsync(59_999);
  const next = state.attach();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(drain).not.toHaveBeenCalled();
  next();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(state.phase).toBe('draining');
  expect(() => state.attach()).toThrow();
  expect(() => state.acquireTerminal()).toThrow();
  expect(drain).toHaveBeenCalledOnce();
});

it('releases the last Terminal claim immediately and waits for just one drain', async () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  const drain = vi.fn(() => promise);
  const state = createLifecycle(drain);
  state.acquireTerminal();
  const result = state.stopTerminal();
  expect(state.phase).toBe('draining');
  expect(state.browserEnabled).toBe(false);
  const again = state.stopTerminal();
  resolve();
  await Promise.all([result, again]);
  expect(drain).toHaveBeenCalledOnce();
});

async function fixture() {
  const id = randomUUID();
  const socketDir = '/tmp/agent-productivity-' + id;
  const dataDir = await realpath(await mkdtemp(join(tmpdir(), 'terminal-')));
  const metadata = await lstat(dataDir, { bigint: true });
  const intent = {
    directoryIdentity: metadata.dev + ':' + metadata.ino,
    id,
    version,
    socketDir,
    dataDir,
    port: 4317,
  };
  const path = join(socketDir, 'control.sock');
  const file = join(dataDir, record);
  cleanup.push(() => rm(dataDir, { recursive: true, force: true }));
  const stop = vi.fn();
  const listener = await listenControl(intent, 'normal', stop);
  cleanup.push(() => rm(socketDir, { recursive: true, force: true }));
  cleanup.push(() => listener.close());
  return { ...intent, path, file, stop, listener };
}

it('requires current version, folder, owner-only socket and record on every contact', async () => {
  const f = await fixture();
  const control = await readControl(f.dataDir, version);
  expect(await contactControl(control)).toBe(url);
  expect(await readControl(f.dataDir, '1.1.0')).toBeNull();
  const copy = join(f.dataDir, 'copy');
  await mkdir(copy, { mode: 0o700 });
  await copyFile(f.file, join(copy, record));
  expect(await readControl(copy, version)).toBeNull();
  for (const [path, mode] of [
    [f.path, 0o600],
    [f.socketDir, 0o700],
    [f.file, 0o600],
  ] as const) {
    await chmod(path, 0o777);
    expect(await readControl(f.dataDir, version)).toBeNull();
    expect(await contactControl(control, true)).toBe(false);
    await chmod(path, mode);
  }
  expect(f.stop).not.toHaveBeenCalled();
  expect(await contactControl(control, true)).toBe(true);
  expect(f.stop).toHaveBeenCalledOnce();
});

it('keeps discovery unavailable until the launcher retires the pending record', async () => {
  const f = await fixture();
  f.listener.close();
  const retire = vi.fn(async () => {
    await Promise.resolve();
    expect(readControl(f.dataDir, version)).toBeNull();
    throw new Error('pending record changed');
  });
  await expect(listenControl(f, 'normal', f.stop, retire)).rejects.toThrow(
    'pending record changed',
  );
  expect(retire).toHaveBeenCalledOnce();
  await expect(lstat(f.file)).rejects.toMatchObject({ code: 'ENOENT' });
  await expect(lstat(f.socketDir)).rejects.toMatchObject({ code: 'ENOENT' });
});

it('reports an unconfirmed stop without replaying when the service drops the reply', async () => {
  const f = await fixture();
  f.stop.mockImplementationOnce(async () => {
    f.listener.close();
    throw new Error('lost reply');
  });
  await expect(contactControl(readControl(f.dataDir, version), true)).rejects.toThrow(
    /could not confirm.*no longer advertised/i,
  );
  expect(f.stop).toHaveBeenCalledOnce();
});

it('preserves a replaced record and refuses to stop through it', async () => {
  const f = await fixture();
  const control = await readControl(f.dataDir, version);
  await rename(f.file, f.file + '.old');
  await copyFile(f.file + '.old', f.file);
  expect(await contactControl(control, true)).toBe(false);
  expect(f.stop).not.toHaveBeenCalled();
  await f.listener.close();
  expect(await readFile(f.file, 'utf8')).toContain(f.id);
});

it('preserves a replacement at the published socket name after server close', async () => {
  const f = await fixture();
  await rename(f.path, f.path + '.old');
  await writeFile(f.path, 'replacement');
  await f.listener.close();
  expect(await readFile(f.path, 'utf8')).toBe('replacement');
});

it('withholds stop and credentials until the live service proves ownership', async () => {
  const f = await fixture();
  await rename(f.path, f.path + '.original');
  const seen: string[] = [];
  const impostor = createServer((socket) => {
    socket.on('data', (chunk) => {
      seen.push(String(chunk));
      socket.write('0'.repeat(64) + ' ' + '0'.repeat(64) + '\n');
    });
  });
  impostor.listen(f.path);
  await once(impostor, 'listening');
  cleanup.push(() => new Promise<void>((done) => impostor.close(() => done())));
  await chmod(f.path, 0o600);
  const metadata = await lstat(f.path, { bigint: true });
  const record = JSON.parse(await readFile(f.file, 'utf8'));
  record.socketIdentity = metadata.dev + ':' + metadata.ino;
  await writeFile(f.file, JSON.stringify(record) + '\n');
  const control = await readControl(f.dataDir, version);
  expect(await contactControl(control, true)).toBe(false);
  expect(seen.join('')).toMatch(/^[0-9a-f]{64}\n$/);
  expect(seen.join('')).not.toContain(record.secret);
  expect(f.stop).not.toHaveBeenCalled();
});

it('rejects a stop request without Terminal authentication', async () => {
  const f = await fixture();
  const connection = createConnection(f.path);
  const closed = once(connection, 'close');
  connection.write('0'.repeat(64) + '\n');
  await once(connection, 'data');
  connection.write('stop ' + '0'.repeat(64) + '\n');
  await closed;
  expect(f.stop).not.toHaveBeenCalled();
  expect(await contactControl(await readControl(f.dataDir, version))).toBe(url);
});

it('keeps a foreign file in place if publication fails and removes only its own new socket', async () => {
  const f = await fixture();
  await f.listener.close();
  await writeFile(f.file, 'unrelated', { mode: 0o600 });
  await expect(listenControl(f, 'normal', f.stop)).rejects.toThrow();
  await expect(lstat(f.socketDir)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await readFile(f.file, 'utf8')).toBe('unrelated');
});
