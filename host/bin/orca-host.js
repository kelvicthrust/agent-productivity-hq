import { connectPlugin } from './connector.js';

// stdio is private to the local worker or the existing authenticated SSH session.
// The client never supplies a path, role, credential or service address.
let socket;
let closed = false;
function close() {
  if (closed) return;
  closed = true;
  process.stdin.destroy();
  socket?.destroy();
}
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(signal, close);
process.stdin.once('end', close);
process.stdin.once('close', close);
process.stdin.on('error', close);
process.stdout.on('error', close);
try {
  socket = await connectPlugin('orca');
  socket.on('error', close);
  socket.once('close', close);
  if (closed) socket.destroy();
  else {
    // Even a half-open remote session cannot retain the service indefinitely.
    socket.setTimeout(130_000, close);
    process.stdin.pipe(socket).pipe(process.stdout);
  }
} catch {
  close();
  process.exitCode = 1;
}
