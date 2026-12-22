import { once } from 'node:events';
import { duplexPair } from 'node:stream';
import { setImmediate as tick } from 'node:timers/promises';
import { Hono } from 'hono';
import { expect, it, vi } from 'vitest';
import { packageVersion, type RunningServer } from '../../src/server/boot.ts';
import type { HttpEnv } from '../../src/server/http/errors.ts';
import { createPaseoChannel } from '../../src/server/paseo-channel.ts';
import { serviceLines } from '../../src/server/service-lines.ts';

const start = { type: 'start', version: packageVersion() };
const attach = {
  type: 'attach-remote',
  id: 1,
  ownerLogin: 'owner@example.com',
  remoteHost: 'mini.tailnet.ts.net:8443',
};

function connect(attachRemote?: RunningServer['attachRemote']) {
  const [socket, plugin] = duplexPair();
  const managed = new Hono<HttpEnv>();
  managed.get('/api/bootstrap', (c) => c.json({ managed: true }));
  const track = vi.fn();
  const server = {
    mode: 'normal' as const,
    paseoApp: managed,
    attachRemote,
    trackManagedOperation: track,
  };
  const config = { host: '127.0.0.1' as const, port: 4317 };
  const onReady = vi.fn();
  const channel = createPaseoChannel({ server, config, socket, onReady });
  function send(message: object) {
    plugin.write(JSON.stringify(message) + '\n');
  }
  async function exchange(message: object) {
    const response = once(plugin, 'data');
    send(message);
    return JSON.parse(String((await response)[0]));
  }
  return { ...channel, socket, plugin, send, exchange, track, onReady };
}

it('uses only the managed app, validates operations and refuses service control', async () => {
  const session = connect();
  await expect(session.read({ kind: 'usage' })).rejects.toThrow();
  expect(session.onReady).not.toHaveBeenCalled();
  expect(await session.exchange(start)).toEqual({
    type: 'ready',
    version: start.version,
    port: 4317,
  });
  expect(session.onReady).toHaveBeenCalledOnce();
  expect(
    await session.exchange({ type: 'native', id: 1, request: { operation: 'bootstrap' } }),
  ).toMatchObject({
    type: 'native-result',
    id: 1,
    result: { ok: true, data: { managed: true } },
  });
  expect(
    await session.exchange({ type: 'native', id: 2, request: { operation: 'stop' } }),
  ).toMatchObject({
    type: 'native-result',
    id: 2,
    result: { ok: false, reason: 'invalid_input' },
  });
  expect(session.track).toHaveBeenCalledTimes(2);
  session.send({ type: 'stop' });
  await session.closed;
});

it('rejects startup drift and forbids remote access in the shared startup message', async () => {
  for (const message of [
    { ...start, version: '0.0.0-wrong' },
    { ...start, remoteHost: attach.remoteHost, ownerLogin: attach.ownerLogin },
  ]) {
    const session = connect();
    expect(await session.exchange(message)).toMatchObject({ type: 'error' });
    await session.closed;
    expect(session.onReady).not.toHaveBeenCalled();
  }
});

it('matches host reads on this connection and rejects unfinished reads on disconnect', async () => {
  const session = connect();
  await session.exchange(start);
  const next = once(session.plugin, 'data');
  const first = session.read({ kind: 'usage' });
  expect(JSON.parse(String((await next)[0]))).toEqual({
    type: 'paseo-read',
    id: 1,
    request: { kind: 'usage' },
  });
  session.send({ type: 'paseo-read-result', id: 1, ok: true, value: 'quota' });
  await expect(first).resolves.toBe('quota');
  const pending = expect(session.read({ kind: 'agents', options: {} })).rejects.toThrow();
  session.send({ type: 'paseo-read-result', id: 1, ok: true, value: 'expired' });
  session.plugin.end();
  await session.closed;
  await pending;
  await expect(session.read({ kind: 'usage' })).rejects.toThrow();
});

it('closes even a late share and never issues a queued ticket after the owner disconnects', async () => {
  const share = {
    port: 41238,
    close: vi.fn(async () => {}),
    issueBrowserTicket: vi.fn(() => null),
  };
  let finish!: () => void;
  const attached = new Promise<typeof share>((resolve) => {
    finish = () => resolve(share);
  });
  const attachRemote = vi.fn(() => attached);
  const session = connect(attachRemote);
  await session.exchange(start);
  expect(await session.exchange({ ...attach, ownerLogin: 'bad,owner' })).toMatchObject({
    ok: false,
  });
  expect(attachRemote).not.toHaveBeenCalled();
  session.send(attach);
  session.send({ type: 'issue-browser-ticket', id: 2 });
  await tick();
  expect(attachRemote).toHaveBeenCalledOnce();
  session.socket.destroy();
  await once(session.socket, 'close');
  finish();
  await session.closed;
  expect(share.close).toHaveBeenCalledOnce();
  expect(share.issueBrowserTicket).not.toHaveBeenCalled();
});

it('frames fragmented UTF-8 and multiple messages, and limits unterminated input in bytes', async () => {
  const [socket, plugin] = duplexPair();
  const onMessage = vi.fn();
  serviceLines({ socket, maxRead: 6, maxWrite: 6, onMessage });
  socket.resume();
  const bytes = Buffer.from('"😀"\ntrue\n');
  plugin.write(bytes.subarray(0, 2));
  plugin.write(bytes.subarray(2));
  await tick();
  expect(onMessage.mock.calls).toEqual([['😀'], [true]]);
  const closed = once(socket, 'close');
  plugin.write('😀😀');
  await closed;
});

it('fails closed on malformed frames and oversized outbound JSON', async () => {
  for (const data of ['not-json\n', Buffer.from([34, 0xff, 34, 10])]) {
    const [socket, plugin] = duplexPair();
    const onMessage = vi.fn();
    serviceLines({ socket, maxRead: 20, maxWrite: 20, onMessage });
    socket.resume();
    const closed = once(socket, 'close');
    plugin.write(data);
    await closed;
    expect(onMessage).not.toHaveBeenCalled();
  }
  const [socket] = duplexPair();
  const send = serviceLines({ socket, maxRead: 20, maxWrite: 5, onMessage: vi.fn() });
  await expect(send('😀')).rejects.toThrow();
  expect(socket.destroyed).toBe(true);
});
