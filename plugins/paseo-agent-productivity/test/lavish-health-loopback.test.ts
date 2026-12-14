import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { LAVISH_HEALTH_MAX_BYTES, probeLavishHealth } from '../server/lavish-handoff.ts';

test('probeLavishHealth validates loopback JSON, rejects non-Lavish and oversized bodies', async () => {
  let mode: 'ok' | 'empty' | 'other-app' | 'error' | 'oversized' | 'invalid-json' = 'ok';
  const httpServer = createServer((req, res) => {
    if (req.url !== '/health') {
      res.statusCode = 404;
      res.end();
      return;
    }
    if (mode === 'error') {
      res.statusCode = 500;
      res.end('boom');
      return;
    }
    if (mode === 'invalid-json') {
      res.statusCode = 200;
      res.end('{not json');
      return;
    }
    if (mode === 'oversized') {
      res.statusCode = 200;
      res.end('x'.repeat(LAVISH_HEALTH_MAX_BYTES + 128));
      return;
    }
    if (mode === 'other-app') {
      res.statusCode = 200;
      res.end(
        JSON.stringify({ ok: true, app: 'something-else', listeners: [{ key: 'abcd1234' }] }),
      );
      return;
    }
    if (mode === 'empty') {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, app: 'lavish-axi', listeners: [] }));
      return;
    }
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        app: 'lavish-axi',
        listeners: [
          { key: '8aac7ae4268a22a3', label: 'agent' },
          { key: '8aac7ae4268a22a3', label: 'dup' },
          { key: '../bad', label: 'invalid' },
        ],
      }),
    );
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address() as AddressInfo;
  try {
    assert.deepEqual(await probeLavishHealth(port), [{ key: '8aac7ae4268a22a3' }]);
    mode = 'empty';
    assert.deepEqual(await probeLavishHealth(port), []);
    mode = 'other-app';
    assert.equal(await probeLavishHealth(port), null);
    mode = 'error';
    assert.equal(await probeLavishHealth(port), null);
    mode = 'invalid-json';
    assert.equal(await probeLavishHealth(port), null);
    mode = 'oversized';
    assert.equal(await probeLavishHealth(port), null);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }

  // Closed port fails closed cleanly.
  assert.equal(await probeLavishHealth(port), null);
});

test('the health deadline bounds the whole response even when bytes keep arriving', async () => {
  const server = createServer((_req, res) => {
    let ticks = 0;
    const timer = setInterval(() => {
      if (++ticks < 20) res.write(' ');
      else {
        clearInterval(timer);
        res.end(JSON.stringify({ ok: true, app: 'lavish-axi', listeners: [] }));
      }
    }, 10);
    res.once('close', () => clearInterval(timer));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    assert.equal(await probeLavishHealth(port, { timeoutMs: 100 }), null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
