import { fork } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { tempDir } from '../server/helpers.ts';

it('relays the plugin IPC handshake, callbacks and native replies and consumes stop locally', async () => {
  // A fake connector replaces only the authenticated socket handoff. No daemon,
  // credentials or listener is used, and the child cannot start the service.
  const home = tempDir();
  const bin = join(home, 'bin');
  const runtime = join(home, 'runtime/app/src/server');
  mkdirSync(bin);
  mkdirSync(runtime, { recursive: true });
  const version = '1.2.3';
  writeFileSync(
    join(runtime, '../../package.json'),
    JSON.stringify({ name: 'agent-productivity', type: 'module', version }),
  );
  writeFileSync(
    join(home, 'package.json'),
    JSON.stringify({ type: 'module', name: '@kelvicthrust/paseo-agent-productivity-hq', version }),
  );
  for (const name of ['paseo-bridge.js', 'runtime.js'])
    copyFileSync(join('packages/cli/bin', name), join(bin, name));
  const lines = new URL('../../src/server/service-lines.ts', import.meta.url).href;
  writeFileSync(join(runtime, 'service-lines.js'), `export * from ${JSON.stringify(lines)};`);
  writeFileSync(
    join(bin, 'connector.js'),
    `
    import {duplexPair} from 'node:stream';
    import {serviceLines} from '../runtime/app/src/server/service-lines.js';
    export function connectPlugin(role) {
      if(role !== 'paseo') throw new Error();
      const [socket,peer] = duplexPair();
      const send = serviceLines({
        socket:peer,maxRead:1024,maxWrite:1024,
        onMessage(message) {
          if(message.type === 'start') void send({type:'ready',version:message.version,port:4317});
          else if(message.type === 'native') void send({type:'paseo-read',id:1,request:{kind:'usage'}});
          else if(message.type === 'paseo-read-result') void send({type:'native-result', id:7,result:{ok:true,data:message.value}});
          else process.exitCode = 2;
        }
      });
      peer.resume();
      return socket;
    }
  `,
  );
  const child = fork(join(bin, 'paseo-bridge.js'), [], {
    env: { HOME: home },
    execArgv: [],
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
  });
  const exited = once(child, 'exit');
  async function exchange(message: object) {
    const next = once(child, 'message', { signal: AbortSignal.timeout(2000) });
    child.send(message);
    return (await next)[0];
  }
  try {
    expect(await exchange({ type: 'start', version })).toEqual({
      type: 'ready',
      version,
      port: 4317,
    });
    expect(await exchange({ type: 'native', id: 7, request: { operation: 'usage' } })).toEqual({
      type: 'paseo-read',
      id: 1,
      request: { kind: 'usage' },
    });
    expect(await exchange({ type: 'paseo-read-result', id: 1, ok: true, value: 'quota' })).toEqual({
      type: 'native-result',
      id: 7,
      result: { ok: true, data: 'quota' },
    });
    child.send({ type: 'stop' });
    expect(await exited).toEqual([0, null]);
  } finally {
    if (child.connected) child.disconnect();
    await exited;
  }
});
