import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { cp, lstat, mkdir, mkdtemp, realpath, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const source = dirname(import.meta.dirname);
const contents = [
  'bin',
  'runtime',
  'node_modules',
  'package.json',
  'LICENSE',
  'THIRD-PARTY-NOTICES.txt',
];
const service = 'bin/service.js';

function trustedEntry(path) {
  const stat = lstatSync(path);
  if (
    (!stat.isDirectory() && !stat.isFile()) ||
    stat.uid !== process.getuid() ||
    (stat.mode & 0o022) !== 0
  ) {
    throw new Error(`Untrusted Agent Productivity HQ runtime entry at ${path}.`);
  }
  return stat;
}

function manifest(path) {
  if (!trustedEntry(path).isFile()) throw new Error('Invalid HQ package manifest.');
  return JSON.parse(readFileSync(path, 'utf8'));
}

function checkApp(root, version) {
  const app = manifest(join(root, 'runtime/app/package.json'));
  if (app.name !== 'agent-productivity' || app.version !== version || app.type !== 'module') {
    throw Object.assign(new Error('Invalid Agent Productivity HQ application package.'), {
      code: 'version-mismatch',
    });
  }
}

export async function packageVersion() {
  const { name, version, bin, type } = manifest(join(source, 'package.json'));
  if (
    !(
      (name === '@kelvicthrust/agent-productivity-hq' &&
        bin?.['agent-productivity-hq'] === 'bin/agent-productivity-hq.js') ||
      (name === '@kelvicthrust/paseo-agent-productivity-hq' && bin === undefined)
    ) ||
    typeof version !== 'string' ||
    !/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/.test(version) ||
    type !== 'module'
  ) {
    throw new Error('Invalid Agent Productivity HQ package.');
  }
  // Reusing an existing service skips installation and its full tree check.
  checkApp(source, version);
  return version;
}

// Hash the exact shipped tree, including executable dependencies. Exclude npm's
// surrounding cache and installation metadata. Never follow a link while walking.
// npm creates executable symlinks for its own command runner. HQ only imports the packages.
const runtimeFile = (path) => !path.endsWith('/node_modules/.bin');

function fingerprint(root, version, fromNpm = false) {
  const hash = createHash('sha256');
  function visit(relative) {
    const path = join(root, relative);
    if (fromNpm && !runtimeFile(path)) return;
    const stat = trustedEntry(path);
    hash.update(JSON.stringify([relative, stat.isFile() ? stat.size : null]));
    if (stat.isDirectory()) {
      for (const child of readdirSync(path).sort()) visit(join(relative, child));
    } else {
      hash.update(readFileSync(path));
    }
  }
  for (const name of contents) visit(name);
  checkApp(root, version);
  for (const name of [
    service,
    'bin/local-control.js',
    'bin/lifecycle.js',
    'bin/launch-intent.js',
    'bin/runtime.js',
    'runtime/app/src/server/boot.js',
  ]) {
    if (!trustedEntry(join(root, name)).isFile()) throw new Error('Invalid HQ runtime.');
  }
  return hash.digest('hex');
}

async function requirePrivateDirectory(path) {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0) {
    throw new Error(
      `Agent Productivity HQ needs a private runtime directory owned by your account at ${path}.`,
    );
  }
}

async function runtimeRoot(create) {
  let path = await realpath(homedir());
  for (const name of ['Library', 'Application Support', 'agent-productivity-cli']) {
    path = join(path, name);
    if (create) await mkdir(path, { mode: 0o700, recursive: true });
    if (!trustedEntry(path).isDirectory()) throw new Error(`Invalid runtime directory at ${path}.`);
  }
  await requirePrivateDirectory(path);
  return path;
}

async function install(root, release) {
  const stage = await mkdtemp(join(root, '.install-'));
  let installed = false;
  try {
    for (const name of contents) {
      await cp(join(source, name), join(stage, name), { recursive: true, filter: runtimeFile });
    }
    try {
      await rename(stage, release);
      installed = true;
    } catch (error) {
      if (!['ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error;
      // A contender may have completed the same installation. Verify it below.
    }
  } finally {
    if (!installed) await rm(stage, { recursive: true, force: true });
  }
}

export async function installedService(version) {
  if ((await packageVersion()) !== version) throw new Error('HQ package version mismatch.');
  const build = fingerprint(source, version, true);
  const root = await runtimeRoot(true);
  const release = join(root, `${version}-${build}`);
  try {
    await requirePrivateDirectory(release);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await install(root, release);
  }
  await requirePrivateDirectory(release);
  if (fingerprint(release, version) !== build) {
    throw new Error(
      `The HQ runtime at ${release} does not match this package. Check the installation before retrying.`,
    );
  }
  return { service: join(release, service), build };
}

// Child-side verification derives the expected location from the running code,
// never from a path supplied in a pending record.
export async function runningService(version) {
  if ((await packageVersion()) !== version) throw new Error('HQ runtime version mismatch.');
  const root = await runtimeRoot(false);
  await requirePrivateDirectory(source);
  const build = fingerprint(source, version);
  if (source !== join(root, `${version}-${build}`))
    throw new Error('Unexpected HQ runtime location or build.');
  return { service: join(source, service), build };
}
