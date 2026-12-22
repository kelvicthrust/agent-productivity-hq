#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { childEnvironment } from '../runtime/app/src/server/lib/child-environment.js';
import { loadConfig } from '../runtime/app/src/server/lib/config.js';
import { contactControl, readControl } from './local-control.js';
import { canonicalDataDir } from './launch-intent.js';
import { packageVersion } from './runtime.js';
import { checkPlatform, openDashboard } from './connector.js';
import { installOrcaHost } from './install-orca.js';

const exec = promisify(execFile);
const usage = 'Usage: agent-productivity-hq [--no-open | --install-orca-host | stop]';

try {
  checkPlatform();
  const args = process.argv.slice(2);
  if (
    args.length > 1 ||
    (args.length === 1 && !['--no-open', '--install-orca-host', 'stop', '--help'].includes(args[0]))
  ) {
    throw new Error(usage);
  }
  const config = loadConfig();
  if (args[0] === '--help') {
    console.log(usage);
  } else if (args[0] === '--install-orca-host') {
    console.log(await installOrcaHost(config));
  } else if (args[0] === 'stop') {
    const dataDir = await canonicalDataDir(config.dataDir).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    const control = dataDir && (await readControl(dataDir, await packageVersion()));
    const result = control && (await contactControl(control, true));
    if (!result) {
      throw new Error(
        'No running instance started by this command was found for the selected data directory. Use the version that started it.',
      );
    }
    console.log(
      result === 'retained'
        ? 'Terminal browser access stopped. Agent Productivity HQ is still running for connected plugins.'
        : 'Agent Productivity HQ stopped.',
    );
  } else {
    const url = await openDashboard(config);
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
