import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { installedService, packageVersion } from './runtime.js';

const marker = '#!/bin/sh\n# Agent Productivity HQ Orca connector v1\n';
const quote = (text) => "'" + text.replaceAll("'", "'\\''") + "'";

async function privateFolder(path) {
  await mkdir(path, { recursive: true, mode: 0o700 });
  const info = await lstat(path);
  if (!info.isDirectory() || info.uid !== process.getuid() || (info.mode & 0o777) !== 0o700)
    throw new Error('HQ requires a private, owned Orca connector directory.');
}

// Pin the executable and staged host at install time. Neither a noninteractive SSH
// session nor an Orca worker needs to find node through a shell startup script.
export async function installOrcaHost(config) {
  const version = await packageVersion();
  const { service } = await installedService(version);
  const bin = dirname(service);
  const root = join(dirname(dirname(bin)), 'orca');
  await privateFolder(root);
  const folder = join(root, version);
  await privateFolder(folder);
  const path = join(folder, 'connect');
  const helper = join(bin, 'orca-host.js');
  if (!(await lstat(helper)).isFile()) throw new Error('The packaged Orca helper is missing.');
  const script =
    marker +
    'unset NODE_OPTIONS NODE_PATH AGENT_PRODUCTIVITY_HOST\n' +
    'export AGENT_PRODUCTIVITY_DATA_DIR=' +
    quote(config.dataDir) +
    '\n' +
    'export AGENT_PRODUCTIVITY_PORT=' +
    config.port +
    '\n' +
    'export PATH=' +
    quote(dirname(process.execPath)) +
    ':"$HOME/.local/bin":/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin\n' +
    'exec ' +
    quote(process.execPath) +
    ' ' +
    quote(helper) +
    '\n';
  const temp = join(folder, '.install-' + randomUUID());
  await writeFile(temp, script, { mode: 0o700, flag: 'wx' });
  try {
    const old = await lstat(path).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (
      old &&
      (!old.isFile() ||
        old.uid !== process.getuid() ||
        old.nlink !== 1 ||
        old.size > 8192 ||
        (old.mode & 0o777) !== 0o700 ||
        !(await readFile(path, 'utf8')).startsWith(marker))
    )
      throw new Error('An unrelated file occupies the HQ connector path. It was left untouched.');
    await rename(temp, path);
  } catch (error) {
    await unlink(temp);
    throw error;
  }
  return path;
}
