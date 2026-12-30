import { fork } from 'node:child_process';
import { dirname, isAbsolute, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { childEnvironment } from '../runtime/app/src/server/lib/child-environment.js';
import { loadConfig } from '../runtime/app/src/server/lib/config.js';
import {
  contactControl,
  contactPlugin,
  hasOlderService,
  pluginRole,
  readControl,
} from './local-control.js';
import { existingService } from './reuse.js';
import { createIntent, finishIntent } from './launch-intent.js';
import { packageVersion } from './runtime.js';

// Only the worker-launched helper needs to repeat Electron's Node bootstrap
// for its fork. Consume the switch before discovery can launch any other tool.
const electronHelper =
  process.argv[1] === join(import.meta.dirname, 'orca-host.js') &&
  process.versions.electron !== undefined &&
  process.env.ELECTRON_RUN_AS_NODE === '1';
delete process.env.ELECTRON_RUN_AS_NODE;

export function checkPlatform() {
  const match = /^(\d+)\.(\d+)\.\d+$/.exec(process.versions.node);
  const major = Number(match?.[1]);
  const supported = major >= 24 || (major === 22 && Number(match?.[2]) >= 16);
  if (process.platform !== 'darwin' || process.arch !== 'arm64' || !supported) {
    throw new Error(
      'Agent Productivity HQ requires Apple Silicon macOS and Node.js 22.x (22.16.0+) or any stable 24.0.0+.',
    );
  }
}

async function launch(intent, role) {
  const { service, dataDir, port, id } = intent;
  const env = childEnvironment({
    ...process.env,
    AGENT_PRODUCTIVITY_DATA_DIR: dataDir,
    AGENT_PRODUCTIVITY_PORT: String(port),
  });
  delete env.NODE_OPTIONS;
  delete env.NODE_PATH;
  delete env.ELECTRON_RUN_AS_NODE;
  if (electronHelper && role === 'orca') env.ELECTRON_RUN_AS_NODE = '1';
  let child;
  try {
    child = fork(service, intent.terminal ? [id] : [id, '--plugin'], {
      cwd: dirname(dirname(service)),
      detached: true,
      env,
      execArgv: [],
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
  } catch (error) {
    await finishIntent(intent);
    throw error;
  }
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      // Cancel only our own startup channel. A ready service can already have other callers.
      if (child.connected) child.disconnect();
      child.unref();
      reject(new Error('Agent Productivity HQ did not become ready within 20 seconds.'));
    }, 20_000);
    child.once('error', (error) => {
      clearTimeout(timeout);
      if (child.pid === undefined) void finishIntent(intent).then(() => reject(error), reject);
      else reject(error);
    });
    child.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Agent Productivity HQ exited before startup completed (code ${code}).`));
    });
    child.once('message', (result) => {
      clearTimeout(timeout);
      child.unref();
      child.channel?.unref();
      resolve(result);
    });
  });
}

export function openDashboard(config) {
  return openOrStart(config, null);
}

export async function connectPlugin(role) {
  checkPlatform();
  if (!pluginRole(role)) throw new Error('Unknown HQ plugin role.');
  let config;
  try {
    const path = process.env.AGENT_PRODUCTIVITY_DATA_DIR;
    if (path && !isAbsolute(path)) {
      throw new Error('Use an absolute AGENT_PRODUCTIVITY_DATA_DIR for the plugin.');
    }
    config = loadConfig();
  } catch (error) {
    throw Object.assign(error, { code: 'config-invalid' });
  }
  return openOrStart(config, role);
}

async function openOrStart(config, role) {
  const version = await packageVersion();
  const existing = await existingService(config.dataDir, version, role);
  if (existing) return existing;

  const intent = await createIntent(config, version, role === null);
  // The old owner may release its lock while the busy wait is in progress.
  // This observation is only a retry hint, never permission to attach or stop it.
  const upgrading = role === 'orca' && hasOlderService(intent.dataDir, version);
  const result = await launch(intent, role);
  if (result.kind === 'ready') {
    const control = readControl(intent.dataDir, version);
    if (result.launchId === intent.id && control?.launchId === intent.id) {
      const connection = role ? await contactPlugin(control, role) : await contactControl(control);
      if (connection) return connection;
    }
    throw new Error('Cannot verify the new HQ service. Check its data folder and retry.');
  }
  if (result.kind === 'busy') {
    for (let deadline = Date.now() + 8000; Date.now() < deadline;) {
      const connection = await existingService(config.dataDir, version, role);
      if (connection) return connection;
      await sleep(200);
    }
    // After a plugin update the previous version keeps the folder for a short while.
    if (upgrading || (role === 'orca' && hasOlderService(intent.dataDir, version))) {
      throw Object.assign(new Error('An older HQ version is still closing.'), {
        code: 'upgrade-pending',
      });
    }
    throw Object.assign(
      new Error(
        'Another HQ instance is starting or using this folder. Retry or stop it with the version that launched it.',
      ),
      { code: 'already-running' },
    );
  }
  throw Object.assign(new Error(result.message), { code: result.code });
}
