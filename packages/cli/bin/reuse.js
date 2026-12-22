import { execFile } from 'node:child_process';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { childEnvironment } from '../runtime/app/src/server/lib/child-environment.js';
import { contactControl, contactPlugin, readControl } from './local-control.js';
import { canonicalDataDir } from './launch-intent.js';

const exec = promisify(execFile);

async function filesHeldBy(pid, args) {
  const { stdout } = await exec(
    '/usr/sbin/lsof',
    ['-nP', '-a', '-p', String(pid), '-Fn', ...args],
    { env: childEnvironment(), timeout: 2000, maxBuffer: 32_768 },
  );
  return stdout.split('\n').filter((line) => line.startsWith('n'));
}

// A source install has no CLI control socket. Confirm its process holds the selected
// data directory's SQLite lease and serves the advertised standalone browser listener.
async function dashboardFromDirectory(dataDir, expectedVersion) {
  try {
    // Never use the weaker source-install check to bypass an unreadable CLI control record.
    for (const name of ['agent-productivity-cli.json', 'agent-productivity-service.json']) {
      try {
        await lstat(join(dataDir, name));
        return null;
      } catch (error) {
        if (error.code !== 'ENOENT') return null;
      }
    }
    const lock = join(dataDir, 'agent-productivity.lock');
    const stat = await lstat(lock);
    if (!stat.isFile() || stat.uid !== process.getuid()) return null;
    const record = await readFile(lock, 'utf8');
    const { pid, port, version, managed, cli } = JSON.parse(record);
    if (
      managed === true ||
      cli === true ||
      version !== 2 ||
      !Number.isSafeInteger(pid) ||
      pid <= 0 ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535
    ) {
      return null;
    }
    const lease = await realpath(join(dataDir, 'agent-productivity-lock.sqlite'));
    const url = `http://127.0.0.1:${port}`;
    const [leases, listeners] = await Promise.all([
      filesHeldBy(pid, [lease]),
      filesHeldBy(pid, [`-iTCP:${port}`, '-sTCP:LISTEN']),
    ]);
    if (!leases.includes(`n${lease}`) || !listeners.includes(`n127.0.0.1:${port}`)) return null;
    const health = await fetch(`${url}/api/health`, {
      signal: AbortSignal.timeout(1000),
      redirect: 'error',
    });
    if (!health.ok) return null;
    const body = await health.json();
    if (
      body.status === 'ok' &&
      body.version === expectedVersion &&
      (await readFile(lock, 'utf8')) === record
    ) {
      return url;
    }
  } catch {
    // The diagnostic could be stale, or a process may still be starting.
  }
  return null;
}

export async function existingService(path, version, role) {
  let dataDir;
  try {
    dataDir = await canonicalDataDir(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const control = readControl(dataDir, version);
  if (role) return contactPlugin(control, role);
  return control ? contactControl(control) : dashboardFromDirectory(dataDir, version);
}
