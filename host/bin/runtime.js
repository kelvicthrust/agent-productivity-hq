import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { cp, lstat, mkdir, mkdtemp, realpath, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const source = dirname(import.meta.dirname);
const npmContents = [
  'bin',
  'runtime',
  'node_modules',
  'package.json',
  'LICENSE',
  'THIRD-PARTY-NOTICES.txt',
];
const service = 'bin/service.js';
export const orcaPackageName = '@kelvicthrust/orca-agent-productivity-hq';
export const orcaBinFiles = Object.freeze([
  'connector.js',
  'launch-intent.js',
  'lifecycle.js',
  'local-control.js',
  'orca-host.js',
  'reuse.js',
  'runtime.js',
  'service.js',
]);
const orcaContents = npmContents.filter((name) => name !== 'node_modules');

// Electron has consumed this switch by the time the service loads its launcher.
// Don't pass it to provider tools, even those inheriting process.env directly.
if (process.argv[1] === join(source, service)) delete process.env.ELECTRON_RUN_AS_NODE;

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
  const stat = trustedEntry(path);
  if (!stat.isFile()) throw new Error('Invalid HQ package manifest.');
  const bytes = readFileSync(path);
  return { stat, bytes, value: JSON.parse(bytes.toString('utf8')) };
}

function checkApp(root, version) {
  const app = manifest(join(root, 'runtime/app/package.json')).value;
  if (app.name !== 'agent-productivity' || app.version !== version || app.type !== 'module') {
    throw Object.assign(new Error('Invalid Agent Productivity HQ application package.'), {
      code: 'version-mismatch',
    });
  }
}

function inspectPackage(root, mode = 'reuse') {
  const { value: pkg, bytes, stat } = manifest(join(root, 'package.json'));
  const { name, version, bin, type } = pkg;
  const embedded = name === orcaPackageName;
  if (
    !(
      (name === '@kelvicthrust/agent-productivity-hq' &&
        bin?.['agent-productivity-hq'] === 'bin/agent-productivity-hq.js') ||
      (name === '@kelvicthrust/paseo-agent-productivity-hq' && bin === undefined) ||
      (embedded &&
        pkg.private === true &&
        stat.nlink === 1 &&
        (stat.mode & 0o111) === 0 &&
        Object.keys(pkg).every((key) =>
          ['name', 'version', 'private', 'type', 'license', 'payloadSha256'].includes(key),
        ))
    ) ||
    typeof version !== 'string' ||
    !/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/.test(version) ||
    type !== 'module'
  ) {
    throw new Error('Invalid Agent Productivity HQ package.');
  }
  if (embedded) {
    // Verify even on reuse. The digest covers everything except the enclosing manifest.
    const payload = orcaPayloadDigest(root);
    if (payload !== pkg.payloadSha256) throw new Error('Invalid embedded HQ runtime inventory.');
    checkApp(root, version);
    const build = createHash('sha256').update(payload).update(bytes).digest('hex');
    return { version, build, contents: orcaContents };
  }
  // npm clients can reuse an existing service without staging their dependency tree.
  const build = mode === 'reuse' ? undefined : fingerprint(root, npmContents, mode === 'npm');
  checkApp(root, version);
  return { version, build, contents: npmContents };
}

export async function packageVersion() {
  return inspectPackage(source).version;
}

// Hash the exact shipped tree, including executable dependencies. Exclude npm's
// surrounding cache and installation metadata. Never follow a link while walking.
// npm creates executable symlinks for its own command runner. HQ only imports the packages.
const runtimeFile = (path) => !path.endsWith('/node_modules/.bin');

function fingerprint(root, contents, fromNpm, embedded = false) {
  const hash = createHash('sha256');
  function visit(relative) {
    const path = join(root, relative);
    if (fromNpm && !runtimeFile(path)) return;
    const stat = trustedEntry(path);
    if (
      embedded &&
      (/\/node_modules$/i.test(relative) ||
        (stat.isFile() &&
          ((stat.mode & 0o111) !== 0 ||
            stat.nlink !== 1 ||
            !/^(?:LICENSE|.+\.(?:js|mjs|json|sql|html|css|svg|woff2|txt))$/.test(relative))))
    ) {
      throw new Error(`Unexpected embedded HQ runtime entry at ${path}.`);
    }
    hash.update(JSON.stringify([relative, stat.isFile() ? stat.size : null]));
    if (stat.isDirectory()) {
      for (const child of readdirSync(path).sort()) visit(join(relative, child));
    } else {
      hash.update(readFileSync(path));
    }
  }
  for (const name of contents) visit(name);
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

// Shared by the packer and both ends of the private installation. A missing
// package.json is allowed only while computing the digest before publication.
export function orcaPayloadDigest(root) {
  const payload = orcaContents.filter((name) => name !== 'package.json');
  if (!trustedEntry(root).isDirectory() || !trustedEntry(join(root, 'bin')).isDirectory())
    throw new Error('Invalid embedded HQ runtime directory.');
  const entries = readdirSync(root).filter((name) => name !== 'package.json');
  if (
    entries.length !== payload.length ||
    entries.some((name) => !payload.includes(name)) ||
    readdirSync(join(root, 'bin')).length !== orcaBinFiles.length
  ) {
    throw new Error('Unexpected embedded HQ runtime inventory.');
  }
  const digest = fingerprint(root, payload, false, true);
  for (const file of [
    ...orcaBinFiles.map((name) => join('bin', name)),
    'LICENSE',
    'THIRD-PARTY-NOTICES.txt',
    'runtime/app/vendor/keychain.mjs',
    'runtime/app/dist/client/index.html',
    'runtime/app/dist/client/THIRD-PARTY-NOTICES.txt',
  ]) {
    if (!trustedEntry(join(root, file)).isFile()) throw new Error('Invalid embedded HQ runtime.');
  }
  return digest;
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

async function install(root, release, contents) {
  const stage = await mkdtemp(join(root, '.install-'));
  let installed = false;
  try {
    for (const name of contents) {
      await cp(join(source, name), join(stage, name), {
        recursive: true,
        filter: contents === npmContents ? runtimeFile : undefined,
      });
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
  const pkg = inspectPackage(source, 'npm');
  if (pkg.version !== version) throw new Error('HQ package version mismatch.');
  const { build, contents } = pkg;
  const root = await runtimeRoot(true);
  const release = join(root, `${version}-${build}`);
  try {
    await requirePrivateDirectory(release);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await install(root, release, contents);
  }
  await requirePrivateDirectory(release);
  if (inspectPackage(release, 'installed').build !== build) {
    throw new Error(
      `The HQ runtime at ${release} does not match this package. Check the installation before retrying.`,
    );
  }
  return { service: join(release, service), build };
}

// Child-side verification derives the expected location from the running code,
// never from a path supplied in a pending record.
export async function runningService(version) {
  const root = await runtimeRoot(false);
  await requirePrivateDirectory(source);
  const pkg = inspectPackage(source, 'installed');
  if (pkg.version !== version) throw new Error('HQ runtime version mismatch.');
  const { build } = pkg;
  if (source !== join(root, `${version}-${build}`))
    throw new Error('Unexpected HQ runtime location or build.');
  return { service: join(source, service), build };
}
