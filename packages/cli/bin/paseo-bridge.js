import { paseoMessageBytes, serviceLines } from '../runtime/app/src/server/service-lines.js';
import { connectPlugin } from './connector.js';
import { packageVersion } from './runtime.js';

// The launcher owns this child and its single adapter connection. A stop or
// parent disconnect releases the adapter without managing the shared process.
if (!process.send || !process.connected) process.exit(1);
let socket;
let stopped = false;
function stop() {
  stopped = true;
  socket?.destroy();
  if (process.connected) process.disconnect();
}
process.once('disconnect', stop);
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

const startupErrors = new Set([
  'config-invalid',
  'already-running',
  'port-in-use',
  'version-mismatch',
  'database-recovery',
]);
function fail(code) {
  if (stopped) return;
  process.exitCode = 1;
  process.send({ type: 'error', code: startupErrors.has(code) ? code : 'startup-failed' }, stop);
}

async function start(message) {
  if (
    message?.type !== 'start' ||
    Object.keys(message).length !== 2 ||
    typeof message.version !== 'string'
  )
    return fail('config-invalid');
  if (message.version !== (await packageVersion())) return fail('version-mismatch');
  if (stopped) return;
  socket = await connectPlugin('paseo');
  socket.on('error', stop);
  socket.once('close', stop);
  if (stopped || socket.destroyed) return stop();

  const send = serviceLines({
    socket,
    maxRead: paseoMessageBytes,
    maxWrite: paseoMessageBytes,
    onMessage(value) {
      if (!process.connected || stopped) return stop();
      const writable = process.send(value, (error) => {
        if (error) stop();
        else socket.resume();
      });
      if (!writable) socket.pause();
    },
  });
  forward = (value) => {
    void send(value).catch(stop);
  };
  socket.resume();
  await send(message);
}

let forward;
let starting = false;
process.on('message', (message) => {
  if (message?.type === 'stop') return stop();
  if (stopped) return;
  if (!starting) {
    starting = true;
    void start(message).catch((error) => fail(error?.code));
  } else if (forward) {
    forward(message);
  } else {
    stop();
  }
});
