import { execFile } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, expect, it } from 'vitest';
import manifest from '../../package.json' with { type: 'json' };

const { version } = manifest;
const { orcaBinFiles, orcaPackageName, orcaPayloadDigest } = createRequire(import.meta.url)(
  '../../packages/cli/bin/runtime.js',
);
const run = promisify(execFile);
let home: string;
let host: string;
const keychain = 'runtime/app/vendor/keychain.mjs';

function seal() {
  writeFileSync(
    join(host, 'package.json'),
    JSON.stringify({
      name: orcaPackageName,
      version,
      type: 'module',
      private: true,
      payloadSha256: orcaPayloadDigest(host),
    }),
  );
}

beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'hq orca-')));
  host = join(home, 'host');
  mkdirSync(join(host, 'bin'), { recursive: true });
  for (const file of orcaBinFiles) {
    copyFileSync(join('packages/cli/bin', file), join(host, 'bin', file));
  }
  for (const file of [
    'LICENSE',
    'THIRD-PARTY-NOTICES.txt',
    'runtime/app/dist/client/THIRD-PARTY-NOTICES.txt',
    'runtime/app/dist/client/index.html',
    'runtime/app/src/server/boot.js',
    keychain,
  ]) {
    mkdirSync(dirname(join(host, file)), { recursive: true });
    writeFileSync(join(host, file), file);
  }
  writeFileSync(
    join(host, 'runtime/app/package.json'),
    JSON.stringify({ name: 'agent-productivity', version, type: 'module' }),
  );
  seal();
});

afterEach(() => rmSync(home, { force: true, recursive: true }));

async function invoke(action: string, cwd = host) {
  const { stdout } = await run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { packageVersion, installedService, runningService } from './bin/runtime.js';
       const version = await packageVersion();
       console.log(JSON.stringify(await ${action}));`,
    ],
    { cwd, env: { HOME: home } },
  );
  return JSON.parse(stdout);
}

const install = () => invoke('installedService(version)');

it('stages one private embedded build and independently verifies it in the child', async () => {
  expect([...orcaBinFiles]).toEqual([
    'connector.js',
    'launch-intent.js',
    'lifecycle.js',
    'local-control.js',
    'orca-host.js',
    'reuse.js',
    'runtime.js',
    'service.js',
  ]);
  const [first, second] = await Promise.all([install(), install()]);
  expect(first).toEqual(second);
  const release = dirname(dirname(first.service));
  expect(release).toBe(
    join(home, 'Library/Application Support/agent-productivity-cli', `${version}-${first.build}`),
  );
  await expect(invoke('runningService(version)', release)).resolves.toEqual(first);
  writeFileSync(join(host, keychain), 'revised');
  await expect(invoke('version')).rejects.toThrow(/inventory/);
  seal();
  expect((await install()).build).not.toBe(first.build);
  writeFileSync(join(release, 'runtime/app/vendor/extra.js'), '');
  await expect(invoke('runningService(version)', release)).rejects.toThrow(/inventory/);
});

it('rejects links, executable files, native bindings and extra entries', async () => {
  const file = join(host, keychain);
  chmodSync(file, 0o755);
  expect(seal).toThrow(/runtime/);
  rmSync(file);
  symlinkSync(join(host, 'LICENSE'), file);
  expect(seal).toThrow(/runtime/);
  rmSync(file);
  writeFileSync(file, '');
  writeFileSync(join(host, 'runtime/app/vendor/binding.node'), '');
  expect(seal).toThrow(/runtime/);
  rmSync(join(host, 'runtime/app/vendor/binding.node'));
  writeFileSync(join(host, 'bin/install-orca.js'), '');
  expect(seal).toThrow(/inventory/);
  rmSync(join(host, 'bin/install-orca.js'));
  mkdirSync(join(host, 'node_modules'));
  await expect(install()).rejects.toThrow(/inventory/);
});

it('never treats a missing npm install or ambiguous identity as embedded', async () => {
  const path = join(host, 'package.json');
  const pkg = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, JSON.stringify({ ...pkg, bin: {} }));
  await expect(install()).rejects.toThrow(/package/);
  const name = '@kelvicthrust/paseo-agent-productivity-hq';
  writeFileSync(path, JSON.stringify({ ...pkg, name }));
  await expect(install()).rejects.toThrow(/node_modules/);
});

it('scopes Electron Node mode to the Orca helper fork without launching a service', async () => {
  const lib = join(host, 'runtime/app/src/server/lib');
  mkdirSync(lib);
  writeFileSync(join(lib, 'child-environment.js'), 'export const childEnvironment = env => env;');
  writeFileSync(
    join(lib, 'config.js'),
    'export const loadConfig = () => ({dataDir: process.env.HOME + "/data", port: 4217});',
  );
  writeFileSync(join(host, 'bin/reuse.js'), 'export const existingService = () => null;');
  writeFileSync(
    join(host, 'bin/launch-intent.js'),
    `export const createIntent = config => ({...config, service: "bin/service.js", id: "test"});
     export const finishIntent = () => {};`,
  );
  seal();
  const { stdout } = await run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import childProcess from 'node:child_process';
       import { syncBuiltinESMExports } from 'node:module';
       import assert from 'node:assert/strict';
       Object.defineProperty(process, 'platform', { value: 'darwin' });
       Object.defineProperty(process, 'arch', { value: 'arm64' });
       Object.defineProperty(process.versions, 'electron', { value: 'test' });
       process.argv[1] = process.cwd() + '/bin/orca-host.js';
       const flags = [];
       childProcess.fork = (service, args, options) => {
         flags.push(options.env.ELECTRON_RUN_AS_NODE ?? 'removed');
         throw Error('simulated fork failure');
       };
       syncBuiltinESMExports();
       const { connectPlugin } = await import('./bin/connector.js');
       assert.equal(process.env.ELECTRON_RUN_AS_NODE, undefined);
       for (const role of ['orca', 'paseo']) {
         await assert.rejects(connectPlugin(role), /simulated fork failure/);
       }
       console.log(JSON.stringify(flags));`,
    ],
    { cwd: host, env: { HOME: home, ELECTRON_RUN_AS_NODE: '1' } },
  );
  expect(JSON.parse(stdout)).toEqual(['1', 'removed']);
});

it('consumes the Electron bootstrap switch before the service can launch tools', async () => {
  const { stdout } = await run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `process.argv[1] = process.cwd() + '/bin/service.js';
       await import('./bin/runtime.js');
       console.log(process.env.ELECTRON_RUN_AS_NODE ?? 'removed');`,
    ],
    { cwd: host, env: { HOME: home, ELECTRON_RUN_AS_NODE: '1' } },
  );
  expect(stdout.trim()).toBe('removed');
});
