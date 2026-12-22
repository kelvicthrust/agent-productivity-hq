import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import {
  chmodSync,
  closeSync,
  constants,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { dirname, join } from 'node:path';

const controlFile = (dataDir) => join(dataDir, 'agent-productivity-service.json');
const nonce = () => randomBytes(32).toString('hex');
const hex = /^[a-f0-9]{64}$/;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const identity = (stat) => `${stat.dev}:${stat.ino}`;
const stat = (path) => lstatSync(path, { bigint: true });

function requireValid(ok) {
  if (!ok) throw new Error('Agent Productivity HQ service identity could not be verified.');
}

function privateIdentity(path, kind) {
  const item = stat(path);
  requireValid(item.uid === BigInt(process.getuid()));
  if (kind === 'directory') {
    requireValid(item.isDirectory() && (item.mode & 0o777n) === 0o700n);
  } else {
    requireValid(kind === 'socket' ? item.isSocket() : item.isFile() && item.size <= 8192n);
    requireValid(item.nlink === 1n && (item.mode & 0o777n) === 0o600n);
  }
  return identity(item);
}

// Open no-follow and check the descriptor too. A replacement record with the
// same contents must not authorize a stop or be removed by an older process.
function readRecord(dataDir) {
  const directoryIdentity = privateIdentity(dataDir, 'directory');
  const file = controlFile(dataDir);
  const recordIdentity = privateIdentity(file, 'file');
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    requireValid(identity(fstatSync(fd, { bigint: true })) === recordIdentity);
    const bytes = readFileSync(fd, 'utf8');
    let item;
    try {
      item = JSON.parse(bytes);
    } catch {
      throw new Error('Invalid private HQ service record. Check the data folder before retrying.');
    }
    requireValid(
      item.protocol === 1 &&
        item.state === 'ready' &&
        (item.mode === 'normal' || item.mode === 'recovery') &&
        typeof item.version === 'string' &&
        item.version.length > 0 &&
        typeof item.launchId === 'string' &&
        uuid.test(item.launchId) &&
        typeof item.instanceId === 'string' &&
        uuid.test(item.instanceId) &&
        item.path === `/tmp/agent-productivity-${item.launchId}/control.sock` &&
        typeof item.secret === 'string' &&
        hex.test(item.secret) &&
        Number.isInteger(item.port) &&
        item.port > 0 &&
        item.port <= 65535 &&
        item.dataDir === dataDir &&
        item.directoryIdentity === directoryIdentity &&
        item.recordIdentity === recordIdentity,
    );
    return { item, bytes };
  } finally {
    closeSync(fd);
  }
}

export function readControl(dataDir, version) {
  try {
    const folder = realpathSync(dataDir);
    requireValid(
      folder === dataDir ||
        (process.platform === 'darwin' &&
          folder === dataDir.replace(/^\/(tmp|var)\//, '/private/$1/')),
    );
    const { item, bytes } = readRecord(folder);
    requireValid(
      item.version === version &&
        item.parentIdentity === privateIdentity(dirname(item.path), 'directory') &&
        item.socketIdentity === privateIdentity(item.path, 'socket'),
    );
    return Object.freeze({ ...item, bytes });
  } catch {
    return null;
  }
}

function current(control) {
  const latest = readControl(control.dataDir, control.version);
  return (
    latest !== null &&
    latest.bytes === control.bytes &&
    latest.path === control.path &&
    latest.port === control.port
  );
}

async function publish(intent, mode, path, parentIdentity, socketIdentity, retirePending) {
  const checkOwnership = () =>
    requireValid(
      privateIdentity(intent.dataDir, 'directory') === intent.directoryIdentity &&
        realpathSync(intent.dataDir) === intent.dataDir &&
        privateIdentity(dirname(path), 'directory') === parentIdentity &&
        privateIdentity(path, 'socket') === socketIdentity,
    );
  checkOwnership();
  const file = controlFile(intent.dataDir);
  const temporary = file + '.' + intent.id;
  const fd = openSync(temporary, 'wx', 0o600);
  const recordIdentity = identity(fstatSync(fd, { bigint: true }));
  try {
    const item = {
      protocol: 1,
      state: 'ready',
      mode,
      launchId: intent.id,
      instanceId: randomUUID(),
      version: intent.version,
      dataDir: intent.dataDir,
      directoryIdentity: intent.directoryIdentity,
      path,
      parentIdentity,
      socketIdentity,
      recordIdentity,
      port: intent.port,
      secret: nonce(),
    };
    const bytes = JSON.stringify(item) + '\n';
    writeFileSync(fd, bytes);
    fsyncSync(fd);
    // Keep the operation-bound staging file private until pending-state cleanup succeeds.
    // If interrupted here, only the canonical record can be discovered.
    await retirePending?.();
    checkOwnership();
    requireValid(privateIdentity(temporary, 'file') === recordIdentity);
    // Only the lease holder reaches publication. A crashed predecessor can
    // leave a record behind, but a foreign or malformed file stays untouched.
    try {
      readRecord(intent.dataDir);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    renameSync(temporary, file);
    return Object.freeze({ ...item, bytes });
  } catch (error) {
    if (privateIdentity(temporary, 'file') === recordIdentity) unlinkSync(temporary);
    throw error;
  } finally {
    closeSync(fd);
  }
}

// One exchange per connection. Only random challenges leave either process
// before authentication. The MAC binds both nonces to the exact ready record,
// direction and Terminal operation. No reusable bearer credential is sent.
function proof(control, ...fields) {
  return createHmac('sha256', control.secret)
    .update(JSON.stringify([control.bytes, ...fields]))
    .digest('hex');
}

function valid(value, expected) {
  return hex.test(value) && timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

function exchange(socket, receive, timeout) {
  let pending = '';
  const deadline = setTimeout(() => socket.destroy(), timeout);
  socket.once('close', () => clearTimeout(deadline));
  socket.on('error', () => socket.destroy());
  socket.setEncoding('utf8');
  socket.on('data', (chunk) => {
    pending += chunk;
    if (pending.length > 160) return socket.destroy();
    if (!pending.includes('\n')) return;
    if (pending.indexOf('\n') !== pending.length - 1) return socket.destroy();
    const frame = pending.slice(0, -1);
    pending = '';
    receive(frame);
  });
}

function accept(socket, control, stop) {
  const server = nonce();
  let client;
  let used = false;
  exchange(
    socket,
    (frame) => {
      if (used || !current(control)) return socket.destroy();
      if (!client) {
        if (!hex.test(frame)) return socket.destroy();
        client = frame;
        socket.write(server + ' ' + proof(control, 'server', client, server) + '\n');
        return;
      }
      const match = /^(open|stop) ([0-9a-f]{64})$/.exec(frame);
      if (!match || !valid(match[2], proof(control, 'terminal', client, server, match[1]))) {
        return socket.destroy();
      }
      used = true;
      const finish = () => socket.end(proof(control, 'done', client, server, match[1]) + '\n');
      if (match[1] === 'open') finish();
      else Promise.resolve(stop()).then(finish, () => socket.destroy());
    },
    7000,
  );
}

export async function contactControl(control, stop = false) {
  const failure = stop ? false : null;
  if (!control || !current(control)) return failure;
  return new Promise((resolve, reject) => {
    const socket = createConnection(control.path);
    const client = nonce();
    const action = stop ? 'stop' : 'open';
    let server;
    let confirmed = false;
    socket.once('close', () => {
      if (confirmed) return;
      if (stop && server) {
        const state = current(control) ? 'is still advertised' : 'is no longer advertised';
        reject(
          new Error(
            `Could not confirm the stop request. The original HQ service ${state}. Check its status before retrying.`,
          ),
        );
      } else resolve(failure);
    });
    exchange(
      socket,
      (frame) => {
        if (!server) {
          const match = /^([0-9a-f]{64}) ([0-9a-f]{64})$/.exec(frame);
          if (
            !match ||
            !valid(match[2], proof(control, 'server', client, match[1])) ||
            !current(control)
          ) {
            return socket.destroy();
          }
          server = match[1];
          socket.write(action + ' ' + proof(control, 'terminal', client, server, action) + '\n');
          return;
        }
        if (
          valid(frame, proof(control, 'done', client, server, action)) &&
          (stop || current(control))
        ) {
          confirmed = true;
          resolve(stop ? true : `http://127.0.0.1:${control.port}`);
        }
        socket.destroy();
      },
      stop ? 7000 : 1000,
    );
    socket.write(client + '\n');
  });
}

// Call only while holding the data directory lease. Node unlinks the path
// passed to listen() on close, so never bind directly to the public name.
export async function listenControl(intent, mode, stop, beforePublish) {
  const { socketDir, dataDir } = intent;
  requireValid(
    uuid.test(intent.id) &&
      socketDir === '/tmp/agent-productivity-' + intent.id &&
      realpathSync(dataDir) === dataDir &&
      privateIdentity(dataDir, 'directory') === intent.directoryIdentity,
  );
  const path = join(socketDir, 'control.sock');
  const staging = join(socketDir, randomBytes(12).toString('hex'));
  let control;
  let socketIdentity;
  let closed = false;
  mkdirSync(socketDir, { mode: 0o700 });
  const parentIdentity = privateIdentity(socketDir, 'directory');
  const server = createServer((socket) => {
    if (closed || !control) socket.destroy();
    else accept(socket, control, stop);
  });

  function close() {
    if (closed) return;
    closed = true;
    server.close();
    const owned = control && current(control);
    if (owned) unlinkSync(controlFile(dataDir));
    try {
      if (privateIdentity(socketDir, 'directory') !== parentIdentity) return false;
      if (socketIdentity) {
        if (privateIdentity(path, 'socket') !== socketIdentity) return false;
        unlinkSync(path);
      }
      rmdirSync(socketDir);
      return !control || owned;
    } catch (error) {
      if (error.code && !['ENOENT', 'ENOTEMPTY'].includes(error.code)) throw error;
      return false;
    }
  }

  try {
    server.listen(staging);
    await once(server, 'listening');
    chmodSync(staging, 0o600);
    socketIdentity = privateIdentity(staging, 'socket');
    renameSync(staging, path);
    control = await publish(intent, mode, path, parentIdentity, socketIdentity, beforePublish);
    requireValid(current(control));
    return {
      close,
      launchId: intent.id,
      closed: new Promise((resolve) => server.once('close', resolve)),
    };
  } catch (error) {
    close();
    throw error;
  }
}
