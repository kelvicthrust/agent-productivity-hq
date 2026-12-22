import { AlreadyRunningError, boot } from '../runtime/app/src/server/boot.js';
import { loadConfig } from '../runtime/app/src/server/lib/config.js';
import { liveBootDeps } from '../runtime/app/src/server/live.js';
import { readIntent, finishIntent } from './launch-intent.js';
import { createLifecycle } from './lifecycle.js';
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
const lifecycle = createLifecycle(async () => {
  try {
    // Unpublish while holding the lease, before boot shuts down the browser,
    // drains accepted work and releases SQLite. Keep the stop reply writable.
    if (control?.close() === false) throw new Error('HQ left changed service files in place.');
  } finally {
    await dashboard?.shutdown();
  }
});

// The existing shutdown deadline can leave unfinished writers holding the
// lease until process exit. Let the authenticated reply flush before exiting.
function shutdown(signal = false) {
  const done = signal ? lifecycle.shutdown() : lifecycle.stopTerminal();
  if (lifecycle.phase === 'draining') {
    const exit = async (code) => {
      await control?.closed;
      process.exit(code);
    };
    void done.then(
      () => exit(0),
      () => exit(1),
    );
  }
  return done;
}

try {
  const config = loadConfig();
  intent = await readIntent(config, await packageVersion());
  requireLauncher();
  lifecycle.acquireTerminal();
  dashboard = await boot(config, { ...liveBootDeps(), cli: true });
  if (dashboard.mode === 'already_running') throw new AlreadyRunningError(null, config.lockPath);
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
  );
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => shutdown(true));
  }
  await reply({ kind: 'ready', url: dashboard.url, launchId: control.launchId });
} catch (error) {
  // Always settle both resources. A failed cleanup must not hide a boot error
  // or strand a lease holder when startup failed.
  const cleanup = await Promise.allSettled([
    lifecycle.shutdown(),
    ...(intent ? [finishIntent(intent)] : []),
  ]);
  const failed = cleanup.some((result) => result.status === 'rejected');
  const message = error instanceof Error ? error.message : String(error);
  await reply({
    kind: !failed && error instanceof AlreadyRunningError && !error.managed ? 'busy' : 'error',
    message: failed ? message + ' Check the private service files before retrying.' : message,
  });
  process.exitCode = 1;
} finally {
  if (process.connected) process.disconnect();
}
