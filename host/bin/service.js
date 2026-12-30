import {
  AlreadyRunningError,
  boot,
  DatabaseRecoveryError,
  PortInUseError,
} from '../runtime/app/src/server/boot.js';
import { loadConfig } from '../runtime/app/src/server/lib/config.js';
import { liveBootDeps } from '../runtime/app/src/server/live.js';
import { createPaseoChannel } from '../runtime/app/src/server/paseo-channel.js';
import { createOrcaChannel, orcaSignIns } from '../runtime/app/src/server/orca-channel.js';
import { readIntent, finishIntent } from './launch-intent.js';
import { boundedDrain, createLifecycle } from './lifecycle.js';
import { listenControl } from './local-control.js';
import { packageVersion } from './runtime.js';

const reply = (message) =>
  new Promise((resolve) => {
    if (process.connected) process.send(message, resolve);
    else resolve();
  });

function requireLauncher() {
  if (!process.connected) throw new Error('HQ startup was cancelled.');
}

let intent;
let dashboard;
let control;
let paseo;
const clients = new Set();
const signIns = orcaSignIns();
const lifecycle = createLifecycle(
  () =>
    boundedDrain(async () => {
      try {
        // Withdraw discovery while holding the lease. The authenticated stop reply remains writable.
        if (control?.close() === false) throw new Error('HQ left changed service files in place.');
      } finally {
        for (const socket of clients) socket.destroy();
        try {
          await dashboard?.idle?.();
        } finally {
          await dashboard?.shutdown();
        }
      }
    }),
  (code) => process.exit(code),
  signIns.deadline,
);

const shared = {
  browserEnabled: () => lifecycle.browserEnabled,
  active: () => lifecycle.phase === 'active',
  paseoRead: () => (paseo?.ready && !paseo.socket.destroyed ? paseo.read : undefined),
};

function open() {
  lifecycle.acquireTerminal();
  dashboard.claimsChanged?.();
}

function attach(config, version, role, socket) {
  if (dashboard.mode !== 'normal' || (role !== 'orca' && (role !== 'paseo' || paseo))) {
    throw new Error('HQ cannot attach this plugin.');
  }
  const release = lifecycle.attach();
  try {
    if (role === 'orca') {
      createOrcaChannel(dashboard, socket, config.port, version, signIns);
      clients.add(socket);
      socket.once('close', () => {
        clients.delete(socket);
        release();
        dashboard.claimsChanged?.();
      });
      dashboard.claimsChanged?.();
      return;
    }
    const channel = createPaseoChannel({
      server: dashboard,
      config,
      socket,
      onReady() {
        if (paseo?.socket === socket) {
          paseo.ready = true;
          dashboard.claimsChanged?.();
        }
      },
    });
    paseo = { socket, ready: false, read: channel.read };
    clients.add(socket);
    socket.once('close', () => dashboard.claimsChanged?.());
    const detach = () => {
      if (paseo?.socket === socket) paseo = undefined;
      clients.delete(socket);
      release();
      dashboard.claimsChanged?.();
    };
    void channel.closed.then(detach, detach);
  } catch (error) {
    release();
    throw error;
  }
}

async function shutdown(signal = false) {
  const done = signal ? lifecycle.shutdown() : lifecycle.stopTerminal();
  if (lifecycle.phase !== 'draining') {
    dashboard.claimsChanged?.();
    return false;
  }
  const exit = async (code) => {
    await control?.closed;
    process.exit(code);
  };
  void done.then(
    () => exit(0),
    () => exit(1),
  );
  await done;
  return true;
}

try {
  const config = loadConfig();
  const version = await packageVersion();
  intent = await readIntent(config, version);
  requireLauncher();
  if (intent.terminal) lifecycle.acquireTerminal();
  dashboard = await boot(config, { ...liveBootDeps(), cli: true, shared });
  if (dashboard.mode === 'already_running') throw new AlreadyRunningError(null, config.lockPath);
  if (dashboard.recovery && !intent.terminal) throw new DatabaseRecoveryError(dashboard.recovery);
  requireLauncher();
  control = await listenControl(
    intent,
    dashboard.mode,
    () => shutdown(),
    async () => {
      const pending = intent;
      intent = undefined;
      await finishIntent(pending);
      requireLauncher();
    },
    { open, attach: (role, socket) => attach(config, version, role, socket) },
  );
  // Also handles the gap between reporting ready and the first plugin attaching.
  lifecycle.waitForPlugin();
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(
      signal,
      () =>
        void shutdown(true).catch(() => {
          process.exitCode = 1;
        }),
    );
  }
  await reply({ kind: 'ready', url: dashboard.url, launchId: control.launchId });
} catch (error) {
  const cleanup = await Promise.allSettled([
    lifecycle.shutdown(),
    ...(intent ? [finishIntent(intent)] : []),
  ]);
  const failed = cleanup.some((result) => result.status === 'rejected');
  const message = error instanceof Error ? error.message : String(error);
  const code =
    error instanceof AlreadyRunningError
      ? 'already-running'
      : error instanceof PortInUseError
        ? 'port-in-use'
        : error instanceof DatabaseRecoveryError
          ? 'database-recovery'
          : 'startup-failed';
  await reply({
    kind: !failed && error instanceof AlreadyRunningError && !error.managed ? 'busy' : 'error',
    code,
    message: failed ? message + ' Check the private service files before retrying.' : message,
  });
  process.exitCode = 1;
} finally {
  if (process.connected) process.disconnect();
}
