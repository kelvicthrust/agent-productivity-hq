#!/usr/bin/env node
import { execFile, fork } from 'node:child_process';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { childEnvironment } from '../runtime/app/src/server/lib/child-environment.js';
import { loadConfig } from '../runtime/app/src/server/lib/config.js';
import { contactControl, readControl } from './local-control.js';
import { existingDashboard } from './reuse.js';
import { canonicalDataDir, createIntent, finishIntent } from './launch-intent.js';
import { packageVersion } from './runtime.js';

const exec = promisify(execFile);
const usage = 'Usage: agent-productivity-hq [--no-open | stop]';

function checkPlatform() {
  const match = /^(\d+)\.(\d+)\.\d+$/.exec(process.versions.node);
  const major = Number(match?.[1]);
  const supported = major >= 24 || (major === 22 && Number(match?.[2]) >= 16);
  if (process.platform !== 'darwin' || process.arch !== 'arm64' || !supported) {
    throw new Error(
      'Agent Productivity HQ requires Apple Silicon macOS and Node.js 22.x (22.16.0+) or any stable 24.0.0+.',
    );
  }
}

async function launch(intent) {
  const { service, dataDir, port, id } = intent;
  const env = childEnvironment({
    ...process.env,
    AGENT_PRODUCTIVITY_DATA_DIR: dataDir,
    AGENT_PRODUCTIVITY_PORT: String(port),
  });
  delete env.NODE_OPTIONS;
  delete env.NODE_PATH;
  let child;
  try {
    child = fork(service, [id], {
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

async function openOrStart(config) {
  const version = await packageVersion();
  const existing = await existingDashboard(config.dataDir, version);
  if (existing) return existing;

  const intent = await createIntent(config, version);
  const result = await launch(intent);
  if (result.kind === 'ready') {
    const control = await readControl(intent.dataDir, version);
    const url =
      result.launchId === intent.id &&
      control?.launchId === intent.id &&
      (await contactControl(control));
    if (url) return url;
    throw new Error('Cannot verify the new HQ service. Check its data folder and retry.');
  }
  if (result.kind === 'busy') {
    for (let deadline = Date.now() + 8000; Date.now() < deadline;) {
      const url = await existingDashboard(config.dataDir, version);
      if (url) return url;
      await sleep(200);
    }
    throw new Error(
      'Another HQ instance is starting or using this folder. Retry or stop it with the version that launched it.',
    );
  }
  throw new Error(result.message);
}

try {
  checkPlatform();
  const args = process.argv.slice(2);
  if (
    args.length > 1 ||
    (args.length === 1 && !['--no-open', 'stop', '--help'].includes(args[0]))
  ) {
    throw new Error(usage);
  }
  const config = loadConfig();
  if (args[0] === '--help') {
    console.log(usage);
  } else if (args[0] === 'stop') {
    const dataDir = await canonicalDataDir(config.dataDir).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    const control = dataDir && (await readControl(dataDir, await packageVersion()));
    if (!control || !(await contactControl(control, true))) {
      throw new Error(
        'No running instance started by this command was found for the selected data directory. Use the version that started it.',
      );
    }
    console.log('Agent Productivity HQ stopped.');
  } else {
    const url = await openOrStart(config);
    console.log(url);
    if (args[0] !== '--no-open') {
      await exec('/usr/bin/open', [url], { env: childEnvironment(), timeout: 3000 }).catch(() =>
        console.error('Could not open the browser automatically. Open the URL above.'),
      );
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
