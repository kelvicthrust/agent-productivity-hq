import { execFile } from 'node:child_process';
import {
  chmod,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, expect, it } from 'vitest';

const run = promisify(execFile);
const version = '1.2.3';
let home: string;
let source: string;
let data: string;

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'hq-launch-')));
  source = join(home, 'package');
  data = join(home, 'data');
  const files = {
    'package.json': JSON.stringify({
      name: '@kelvicthrust/agent-productivity-hq',
      version,
      type: 'module',
      bin: { 'agent-productivity-hq': 'bin/agent-productivity-hq.js' },
    }),
    'runtime/app/package.json': JSON.stringify({
      name: 'agent-productivity',
      version,
      type: 'module',
    }),
    'runtime/app/src/server/boot.js': '',
    'node_modules/example/index.js': '',
    LICENSE: '',
    'THIRD-PARTY-NOTICES.txt': '',
  };
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(source, path)), { recursive: true });
    await writeFile(join(source, path), content);
  }
  await mkdir(join(source, 'bin'));
  for (const file of [
    'runtime.js',
    'connector.js',
    'reuse.js',
    'launch-intent.js',
    'service.js',
    'local-control.js',
    'lifecycle.js',
    'agent-productivity-hq.js',
  ]) {
    await copyFile(resolve('packages/cli/bin', file), join(source, 'bin', file));
  }
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

interface Intent {
  id: string;
  service: string;
  socketDir: string;
  dataDir: string;
  build: string;
  state: string;
}

async function invoke(
  action: string,
  cwd = source,
  id = '',
  port = 4217,
  args: string[] = [],
): Promise<Intent> {
  const { stdout } = await run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { createIntent, readIntent, finishIntent, canonicalDataDir } from './bin/launch-intent.js';
     const config = { dataDir: process.env.DATA, port: ${port} };
     const version = '${version}';
     ${action}
     console.log(JSON.stringify(intent));`,
      'launcher',
      id,
      ...args,
    ],
    { cwd, env: { HOME: home, DATA: data } },
  );
  return JSON.parse(stdout) as Intent;
}

const create = () => invoke('const intent = await createIntent(config, version);');
const read = 'const intent = await readIntent(config, version);';
const record = (intent: Intent) => join(data, `agent-productivity-launch-${intent.id}.json`);

it('binds plugin launches to a verified intent without a persistent Terminal claim', async () => {
  const terminal = await create();
  expect(terminal).toHaveProperty('terminal', true);
  await writeFile(
    join(source, 'package.json'),
    JSON.stringify({
      name: '@kelvicthrust/paseo-agent-productivity-hq',
      version,
      type: 'module',
    }),
  );
  const intent = await invoke('const intent = await createIntent(config, version, false);');
  expect(intent).toHaveProperty('terminal', false);
  const release = resolve(intent.service, '../..');
  await expect(invoke(read, release, intent.id)).rejects.toThrow(/launch/i);
  await expect(invoke(read, release, intent.id, 4217, ['--plugin'])).resolves.toEqual(intent);
  await writeFile(record(intent), JSON.stringify({ ...intent, terminal: true }) + '\n');
  await expect(invoke(read, release, intent.id, 4217, ['--plugin'])).rejects.toThrow(/launch/i);
});

it('omits npm-generated executable links from the service runtime', async () => {
  await mkdir(join(source, 'node_modules/.bin'));
  await symlink('../example/index.js', join(source, 'node_modules/.bin/example'));
  const intent = await create();
  await expect(lstat(resolve(intent.service, '../../node_modules/.bin'))).rejects.toMatchObject({
    code: 'ENOENT',
  });
});

it('persists distinct private intents before spawn and retires only its own operation', async () => {
  const [first, second] = await Promise.all([create(), create()]);
  expect(first.service).toBe(second.service);
  expect(first.id).not.toBe(second.id);
  expect(first.socketDir).toBe('/tmp/agent-productivity-' + first.id);
  await expect(lstat(first.socketDir)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(first).toMatchObject({ dataDir: data, state: 'pending', version, port: 4217 });
  expect((await lstat(data)).mode & 0o777).toBe(0o700);
  expect((await lstat(record(first))).mode & 0o777).toBe(0o600);
  const release = resolve(first.service, '../..');
  expect((await lstat(release)).mode & 0o777).toBe(0o700);
  await expect(invoke(read, release, '../bad')).rejects.toThrow(/launch/i);
  await expect(invoke(read, release, first.id, 4218)).rejects.toThrow(/launch/i);
  await expect(invoke(read, source, first.id)).rejects.toThrow(/runtime/i);
  expect(await invoke(read + 'await finishIntent(intent);', release, first.id)).toEqual(first);
  await expect(lstat(record(first))).rejects.toMatchObject({ code: 'ENOENT' });
  expect(JSON.parse(await readFile(record(second), 'utf8'))).toEqual(second);
});

it('refuses replacement records even with identical bytes', async () => {
  const intent = await create();
  await expect(
    invoke(
      read +
        `
    import { copyFile, rename } from 'node:fs/promises';
    const file = process.env.DATA + '/agent-productivity-launch-' + intent.id + '.json';
    await rename(file, file + '.original');
    await copyFile(file + '.original', file);
    await finishIntent(intent);`,
      resolve(intent.service, '../..'),
      intent.id,
    ),
  ).rejects.toThrow(/launch/i);
  expect(JSON.parse(await readFile(record(intent), 'utf8'))).toEqual(intent);
});

it('refuses redirected or non-private data directories without modifying them', async () => {
  await mkdir(data, { mode: 0o755 });
  await chmod(data, 0o755);
  await expect(create()).rejects.toThrow(/private/i);
  expect((await lstat(data)).mode & 0o777).toBe(0o755);
  await chmod(data, 0o700);
  await rename(data, data + '-target');
  await symlink(data + '-target', data);
  await expect(create()).rejects.toThrow(/directory/i);
});

it('keeps distinct same-version builds and rejects tampering and redirected runtime files', async () => {
  const first = await create();
  await writeFile(join(source, 'bin/service.js'), 'changed');
  const second = await create();
  expect(second.build).not.toBe(first.build);
  expect(second.service).not.toBe(first.service);
  expect(await readFile(first.service, 'utf8')).not.toBe('changed');
  await writeFile(second.service, 'tampered');
  await expect(create()).rejects.toThrow(/runtime/i);
  await rm(second.service);
  await symlink(join(source, 'bin/service.js'), second.service);
  await expect(create()).rejects.toThrow(/runtime/i);
  await writeFile(join(source, 'runtime/app/package.json'), '{}');
  await expect(create()).rejects.toThrow(/package/i);
});

it('checks existing data without creating it and refuses redirects before preparation', async () => {
  const check = 'const intent = { dataDir: await canonicalDataDir(config.dataDir) };';
  await expect(invoke(check)).rejects.toThrow(/ENOENT/);
  await expect(lstat(data)).rejects.toMatchObject({ code: 'ENOENT' });
  await mkdir(data, { mode: 0o700 });
  expect(await invoke(check)).toEqual({ dataDir: data });
  const target = data;
  await symlink(target, data + '-link');
  data += '-link';
  await expect(invoke(check)).rejects.toThrow(/directory/i);
  data = join(data, 'nested');
  await expect(create()).rejects.toThrow(/directory/i);
  await expect(lstat(join(target, 'nested'))).rejects.toMatchObject({ code: 'ENOENT' });
});

it('retains pending state after a forged cleanup request or unsafe record change', async () => {
  const first = await create();
  const release = resolve(first.service, '../..');
  await expect(
    invoke(read + 'await finishIntent({...intent});', release, first.id),
  ).rejects.toThrow(/pending launch/i);
  await chmod(record(first), 0o644);
  await expect(invoke(read, release, first.id)).rejects.toThrow(/pending launch/i);
  await chmod(record(first), 0o600);
  await writeFile(record(first), JSON.stringify({ ...first, state: 'expired' }) + '\n');
  await expect(invoke(read, release, first.id)).rejects.toThrow(/pending launch/i);
  expect(JSON.parse(await readFile(record(first), 'utf8')).state).toBe('expired');
});

it.skipIf(process.platform !== 'darwin' || process.arch !== 'arm64')(
  'reuses the service for both plugin roles without opening Terminal or switching folders',
  async () => {
    const lib = join(source, 'runtime/app/src/server/lib');
    await mkdir(lib);
    await writeFile(
      join(lib, 'child-environment.js'),
      'export const childEnvironment = env => env;',
    );
    await writeFile(
      join(lib, 'config.js'),
      'export const loadConfig = () => ({dataDir: process.env.DATA, port:4217});',
    );
    const result = await invoke(`
      import { connectPlugin, openDashboard } from './bin/connector.js';
      import { listenControl } from './bin/local-control.js';
      import { writeFile } from 'node:fs/promises';
      import assert from 'node:assert/strict';
      const pending = await createIntent(config, version, false);
      const roles = [];
      let opens = 0;
      const listener = await listenControl(pending, 'normal', () => false,
        () => finishIntent(pending), {
          open() { opens++; },
          attach(role, socket) { roles.push(role); socket.resume(); },
        });
      try {
        await assert.rejects(connectPlugin('open'), /role/);
        process.env.AGENT_PRODUCTIVITY_DATA_DIR = 'relative';
        await assert.rejects(connectPlugin('paseo'), {code: 'config-invalid'});
        delete process.env.AGENT_PRODUCTIVITY_DATA_DIR;
        const first = await connectPlugin('paseo');
        const second = await connectPlugin('orca');
        first.destroy();
        second.destroy();
        assert.equal(opens, 0);
        assert.equal(await openDashboard(config), 'http://127.0.0.1:4217');
        await writeFile('./runtime/app/package.json', JSON.stringify({
          name: 'agent-productivity', version: '1.0.0', type: 'module',
        }));
        await assert.rejects(connectPlugin('paseo').then(socket => { socket.destroy(); }), {code: 'version-mismatch'});
      } finally {
        listener.close();
      }
      const intent = {roles, opens};
    `);
    expect(result).toEqual({ roles: ['paseo', 'orca'], opens: 1 });
  },
);
