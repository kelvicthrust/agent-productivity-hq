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

// The full validation, for any version. Keep the result inside this module: it
// holds the service secret.
function readService(dataDir) {
  try {
    const folder = realpathSync(dataDir);
    requireValid(
      folder === dataDir ||
        (process.platform === 'darwin' &&
          folder === dataDir.replace(/^\/(tmp|var)\//, '/private/$1/')),
    );
    const { item, bytes } = readRecord(folder);
    requireValid(
      item.parentIdentity === privateIdentity(dirname(item.path), 'directory') &&
        item.socketIdentity === privateIdentity(item.path, 'socket'),
    );
    return { item, bytes };
  } catch {
    return null;
  }
}

export function readControl(dataDir, version) {
  const service = readService(dataDir);
  if (!service || service.item.version !== version) return null;
  return Object.freeze({ ...service.item, bytes: service.bytes });
}

const semantic = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;

// Two prereleases of one release are not ordered here, so neither counts as older.
function precedes(candidate, version) {
  const left = semantic.exec(candidate);
  const right = semantic.exec(version);
  if (!left || !right) return false;
  for (const part of [1, 2, 3]) {
    const difference = Number(left[part]) - Number(right[part]);
    if (difference) return difference < 0;
  }
  return Boolean(left[4]) && !right[4];
}

// Only a yes or no: another version never receives the record or its secret.
export function hasOlderService(dataDir, version) {
  const service = readService(dataDir);
  return service !== null && precedes(service.item.version, version);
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
// direction and operation or plugin role. No reusable bearer credential is sent.
function proof(control, ...fields) {
  return createHmac('sha256', control.secret)
    .update(JSON.stringify([control.bytes, ...fields]))
    .digest('hex');
}

function valid(value, expected) {
  return hex.test(value) && timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

// Keep the stream in readable mode so that a plugin can register its own
// handlers after authentication without dropping a coalesced application frame.
function exchange(socket, receive, timeout) {
  let pending = Buffer.alloc(0);
  const deadline = setTimeout(() => socket.destroy(), timeout);
  const cleanup = () => clearTimeout(deadline);
  const fail = () => socket.destroy();
  function read() {
    const chunk = socket.read();
    if (!chunk) return;
    const end = chunk.indexOf(10);
    const length = end < 0 ? chunk.length : end;
    if (pending.length + length >= 160) return fail();
    pending = Buffer.concat([pending, chunk.subarray(0, length)]);
    if (end < 0) return;
    const frame = pending.toString('utf8');
    pending = Buffer.alloc(0);
    const tail = chunk.subarray(end + 1);
    const handover = () => {
      cleanup();
      socket.off('readable', read);
      socket.off('close', cleanup);
      socket.off('error', fail);
      if (tail.length) socket.unshift(tail);
    };
    try {
      receive(frame, handover, tail.length > 0);
    } catch {
      fail();
    }
  }
  socket.once('close', cleanup);
  socket.on('error', fail);
  socket.on('readable', read);
}

export const pluginRole = (action) => action === 'paseo' || action === 'orca';
const principal = (action) => (pluginRole(action) ? 'plugin' : 'terminal');

function accept(socket, control, stop, { open, attach }) {
  const server = nonce();
  let client;
  let used = false;
  exchange(
    socket,
    (frame, handover, extra) => {
      if (used || !current(control)) return socket.destroy();
      if (!client) {
        if (extra || !hex.test(frame)) return socket.destroy();
        client = frame;
        socket.write(server + ' ' + proof(control, 'server', client, server) + '\n');
        return;
      }
      const match = /^(open|stop|paseo|orca) ([0-9a-f]{64})$/.exec(frame);
      if (!match) return socket.destroy();
      const action = match[1];
      if (!valid(match[2], proof(control, principal(action), client, server, action))) {
        return socket.destroy();
      }
      used = true;
      const reply = (status) => proof(control, status, client, server, action) + '\n';
      if (pluginRole(action)) {
        if (!attach || control.mode !== 'normal') return socket.destroy();
        // Queue the receipt before any synchronous application writes. On
        // refusal, destroy the socket without flushing the queued success.
        socket.cork();
        socket.write(reply('done'));
        handover();
        attach(action, socket);
        socket.uncork();
        return;
      }
      if (extra) return socket.destroy();
      if (action === 'open') {
        open?.();
        socket.end(reply('done'));
      } else {
        Promise.resolve(stop()).then(
          (stopped) => socket.end(reply(stopped === false ? 'retained' : 'done')),
          () => socket.destroy(),
        );
      }
    },
    7000,
  );
}

export async function contactControl(control, stop = false) {
  return contact(control, stop ? 'stop' : 'open');
}

export async function contactPlugin(control, role) {
  if (!pluginRole(role)) throw new Error('Unknown HQ plugin role.');
  return contact(control, role);
}

async function contact(control, action) {
  const stop = action === 'stop';
  const plugin = pluginRole(action);
  const failure = stop ? false : null;
  if (!control || !current(control)) return failure;
  return new Promise((resolve, reject) => {
    const socket = createConnection(control.path);
    const client = nonce();
    let server;
    function closed() {
      if (stop && server) {
        const state = current(control) ? 'is still advertised' : 'is no longer advertised';
        reject(
          new Error(
            `Could not confirm the stop request. The original HQ service ${state}. Check its status before retrying.`,
          ),
        );
      } else if (plugin && server) {
        reject(
          Object.assign(
            new Error(
              'Could not attach to HQ. Close any other plugin session and check that both versions match.',
            ),
            { code: 'already-running' },
          ),
        );
      } else resolve(failure);
    }
    socket.once('close', closed);
    exchange(
      socket,
      (frame, handover, extra) => {
        if (!server) {
          const match = /^([0-9a-f]{64}) ([0-9a-f]{64})$/.exec(frame);
          if (
            extra ||
            !match ||
            !valid(match[2], proof(control, 'server', client, match[1])) ||
            !current(control)
          ) {
            return socket.destroy();
          }
          // A recovery record can outlive its service after a crash. Only a
          // live, authenticated recovery instance should prevent a restart.
          if (plugin && control.mode === 'recovery') {
            reject(
              Object.assign(
                new Error(
                  'HQ is in recovery mode. Open HQ from Terminal to check the data folder.',
                ),
                { code: 'database-recovery' },
              ),
            );
            return socket.destroy();
          }
          server = match[1];
          socket.write(
            action + ' ' + proof(control, principal(action), client, server, action) + '\n',
          );
          return;
        }
        if (extra && !plugin) return socket.destroy();
        if (stop && valid(frame, proof(control, 'retained', client, server, action))) {
          socket.off('close', closed);
          resolve('retained');
        } else if (
          valid(frame, proof(control, 'done', client, server, action)) &&
          (stop || current(control))
        ) {
          socket.off('close', closed);
          if (plugin) {
            handover();
            resolve(socket);
            return;
          }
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
export async function listenControl(intent, mode, stop, beforePublish, handlers = {}) {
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
    else accept(socket, control, stop, handlers);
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
