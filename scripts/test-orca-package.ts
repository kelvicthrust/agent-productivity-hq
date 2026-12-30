import assert from 'node:assert/strict';
import { execFile, execFileSync, fork, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { BootstrapResponse } from '../src/shared/contracts/bootstrap.ts';
import { SourcesResponse } from '../src/shared/contracts/sources.ts';

const root = resolve(import.meta.dirname, '..');
const { version } = JSON.parse(readFileSync(join(root, 'packages/cli/package.json'), 'utf8')) as {
  version: string;
};
// In embedded mode, exercise the same six client orders without installing a
// connector or requiring an external Node on PATH.
const release = process.argv[2] === '--release';
if (release && process.argv.length !== 5)
  throw new Error('Usage: pnpm test:orca-package --release <extracted-folder> <Orca.app>');
const embedded = release || process.argv[2] === '--embedded';
const plugin = release ? resolve(process.argv[3]!) : join(root, 'dist/orca-universal');
const runtime = join(
  release ? resolve(process.argv[4]!) : '/Applications/Orca.app',
  'Contents/MacOS/Orca',
);
const execute = promisify(execFile);
const orders = [
  ['Terminal', 'Paseo', 'Orca'],
  ['Terminal', 'Orca', 'Paseo'],
  ['Paseo', 'Terminal', 'Orca'],
  ['Paseo', 'Orca', 'Terminal'],
  ['Orca', 'Terminal', 'Paseo'],
  ['Orca', 'Paseo', 'Terminal'],
] as const;

function unpack(scratch: string, kind: string, name: string, archive?: string) {
  const dir = join(scratch, kind);
  mkdirSync(dir);
  const file = archive ?? join(root, 'dist', kind, `kelvicthrust-${name}-${version}.tgz`);
  execFileSync('tar', ['-xzf', resolve(file), '-C', dir]);
  return join(dir, 'package', 'bin');
}

// A second bind after shutdown proves that the loopback listener was released.
async function availablePort(port = 0) {
  const server = createServer();
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  await new Promise<void>((done) => server.close(() => done()));
  assert.ok(address && typeof address !== 'string');
  return address.port;
}

function checkBootstrap(value: unknown, managed: boolean) {
  const result = BootstrapResponse.parse(value);
  assert.equal(result.setupComplete, false);
  assert.equal(result.paseoManaged, managed ? true : undefined);
  if (managed) assert.equal(result.version, version);
}

const dataDir = (home: string) => join(home, "HQ's data");
const serviceRecord = 'agent-productivity-service.json';
const serviceLock = 'agent-productivity.lock';

async function checkOrder(
  home: string,
  cli: string,
  bridge: string,
  order: (typeof orders)[number],
  previousCli?: string,
) {
  mkdirSync(home, { mode: 0o700 });
  const port = await availablePort();
  const local = `http://127.0.0.1:${port}`;
  const data = dataDir(home);
  const record = join(data, serviceRecord);
  const env = {
    HOME: home,
    TMPDIR: home,
    PATH: '/usr/bin:/bin',
    AGENT_PRODUCTIVITY_DATA_DIR: data,
    AGENT_PRODUCTIVITY_PORT: String(port),
  };
  const run = async (action: string) =>
    (
      await execute(process.execPath, [cli, action], { cwd: home, env, timeout: 30_000 })
    ).stdout.trim();
  const helper = embedded
    ? join(plugin, 'host/bin/orca-host.js')
    : await run('--install-orca-host');
  if (!embedded) {
    assert.equal(
      helper,
      join(home, 'Library/Application Support/agent-productivity-cli/orca', version, 'connect'),
    );
    assert.ok(lstatSync(helper).isFile());
    assert.equal(lstatSync(helper).mode & 0o777, 0o700);
  }
  assert.ok(!existsSync(record));

  // Hold the same folder with a real, isolated older-version owner. Neither the
  // helper nor a failed attempt may attach, take over, stop it or leak its record.
  if (previousCli) {
    const previous = (action: string) =>
      execute(process.execPath, [previousCli, action], { cwd: home, env, timeout: 30_000 });
    try {
      const started = await previous('--no-open');
      assert.equal(started.stdout.trim(), local);
      const saved = readFileSync(record, 'utf8');
      assert.equal(JSON.parse(saved).version, '0.0.0');
      const result = await execute(runtime, [helper], {
        cwd: home,
        env: { ...env, PATH: '', ELECTRON_RUN_AS_NODE: '1' },
        timeout: 30_000,
      });
      assert.ok(result.stdout === '{"updating":true}\n', 'Expected only an upgrade notice');
      assert.ok(readFileSync(record, 'utf8') === saved, 'The older owner changed');
    } finally {
      if (existsSync(record)) await previous('stop');
    }
    assert.ok(!existsSync(record) && !existsSync(join(data, serviceLock)));
    await availablePort(port);
  }

  let instance: string | undefined;
  function checkService() {
    assert.equal(lstatSync(record).mode & 0o777, 0o600);
    const identity = JSON.parse(readFileSync(record, 'utf8'));
    assert.equal(identity.dataDir, data);
    assert.equal(identity.port, port);
    assert.equal(identity.version, version);
    assert.ok(identity.instanceId);
    instance ??= identity.instanceId;
    assert.equal(identity.instanceId, instance);
  }

  const stopped = new AbortController();
  const signal = AbortSignal.any([AbortSignal.timeout(60_000), stopped.signal]);
  const cleanup: Array<() => Promise<number | null>> = [];
  function watch(child: ChildProcess, stop: () => void) {
    child.on('error', (error) => stopped.abort(error));
    const closed = new Promise<number | null>((done) => {
      child.once('close', (code) => {
        stopped.abort(new Error(`Plugin closed with code ${code}`));
        done(code);
      });
    });
    cleanup.push(async () => {
      const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
      try {
        if (child.exitCode === null && child.signalCode === null) stop();
        return await closed;
      } finally {
        clearTimeout(timer);
      }
    });
  }

  function startOrca() {
    // Simulate a fresh noninteractive login with no Node on PATH and conflicting settings.
    const child = spawn(embedded ? runtime : helper, embedded ? [helper] : [], {
      cwd: home,
      env: {
        ...env,
        PATH: '',
        ...(embedded
          ? { ELECTRON_RUN_AS_NODE: '1' }
          : { AGENT_PRODUCTIVITY_PORT: '0', AGENT_PRODUCTIVITY_DATA_DIR: 'relative' }),
      },
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    watch(child, () => child.stdin.end());
    child.stdin.on('error', (error) => stopped.abort(error));
    const replies = createInterface({ input: child.stdout });
    let next = 0;
    return async () => {
      const id = ++next;
      const response = once(replies, 'line', { signal });
      child.stdin.write(
        JSON.stringify({
          id,
          version,
          remote: false,
          request: { method: 'GET', url: '/api/bootstrap' },
        }) + '\n',
      );
      const [line] = await response;
      const reply = JSON.parse(line);
      assert.equal(reply.id, id);
      assert.equal(reply.status, 200);
      checkBootstrap(JSON.parse(reply.body), false);
    };
  }

  async function startPaseo() {
    const child = fork(bridge, [], { cwd: home, env, execPath: process.execPath, execArgv: [] });
    watch(child, () => {
      if (child.connected) child.send({ type: 'stop' });
    });
    async function send(message: object) {
      const response = once(child, 'message', { signal });
      child.send(message);
      return (await response)[0];
    }
    assert.deepEqual(await send({ type: 'start', version }), { type: 'ready', version, port });
    let next = 0;
    return async () => {
      const id = ++next;
      const reply = await send({ type: 'native', id, request: { operation: 'bootstrap' } });
      assert.equal(reply.type, 'native-result');
      assert.equal(reply.id, id);
      assert.equal(reply.result.ok, true);
      checkBootstrap(reply.result.data, true);
    };
  }

  let orca: (() => Promise<void>) | undefined;
  let paseo: (() => Promise<void>) | undefined;
  async function probe(browser: boolean) {
    await orca?.();
    await paseo?.();
    checkService();
    const response = await fetch(local + '/api/bootstrap', { signal, redirect: 'error' });
    assert.equal(response.status, browser ? 200 : 404);
    if (browser) {
      checkBootstrap(await response.json(), false);
      // Inspect availability only. Never ask a real provider for a reading.
      const sources = await fetch(local + '/api/sources', { signal, redirect: 'error' });
      assert.equal(sources.status, 200);
      const claude = SourcesResponse.parse(await sources.json()).accounts?.find(
        (account) => account.id === 'claude',
      );
      assert.ok(claude);
      assert.equal(claude.reason === 'check_unavailable', embedded && order[0] === 'Orca');
    } else await response.body?.cancel();
  }

  try {
    let browser = false;
    for (const host of order) {
      if (host === 'Terminal') {
        assert.equal(await run('--no-open'), local);
        browser = true;
      } else if (host === 'Orca') orca = startOrca();
      else paseo = await startPaseo();
      await probe(browser);
    }
    assert.match(await run('stop'), /connected plugins/);
    await probe(false);
  } finally {
    const exits = await Promise.all(cleanup.map((stop) => stop()));
    // Only the authenticated CLI for this isolated home may stop the detached service.
    for (let i = 0; i < 10 && existsSync(record); i++) {
      checkService();
      if (!(await run('stop')).includes('connected plugins')) break;
      await sleep(100);
    }
    assert.ok(!existsSync(record));
    assert.ok(!existsSync(join(data, serviceLock)));
    await availablePort(port);
    for (const code of exits) assert.equal(code, 0);
  }
  if (!embedded && order === orders[0]) {
    writeFileSync(helper, 'unrelated file');
    await assert.rejects(run('--install-orca-host'), /unrelated file/);
    assert.equal(readFileSync(helper, 'utf8'), 'unrelated file');
  }
}

const upgradeHome = 'upgrade';
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'agent-productivity-orca-')));
try {
  const cli = unpack(
    scratch,
    'cli',
    'agent-productivity-hq',
    embedded ? undefined : process.argv[2],
  );
  const paseo = unpack(
    scratch,
    'paseo',
    'paseo-agent-productivity-hq',
    release ? undefined : process.argv[3],
  );
  for (const order of orders) {
    const home = join(scratch, order.join('-'));
    console.log(order.join(' → '));
    await checkOrder(
      home,
      join(cli, 'agent-productivity-hq.js'),
      join(paseo, 'paseo-bridge.js'),
      order,
    );
    rmSync(home, { recursive: true });
  }
  console.log('All six cold launch orders shared one service and released their listeners.');
  if (embedded) {
    // Use a separate unpack of the tested CLI with an earlier version marker.
    // This exercises a real lease without downloading or executing historical code in CI.
    const earlier = unpack(
      scratch,
      'earlier',
      'agent-productivity-hq',
      join(root, 'dist', 'cli', `kelvicthrust-agent-productivity-hq-${version}.tgz`),
    );
    for (const file of ['package.json', 'runtime/app/package.json']) {
      const path = join(earlier, '..', file);
      const metadata = JSON.parse(readFileSync(path, 'utf8'));
      assert.equal(metadata.version, version);
      writeFileSync(path, JSON.stringify({ ...metadata, version: '0.0.0' }));
    }
    await checkOrder(
      join(scratch, upgradeHome),
      join(cli, 'agent-productivity-hq.js'),
      join(paseo, 'paseo-bridge.js'),
      ['Orca', 'Terminal', 'Paseo'],
      join(earlier, 'agent-productivity-hq.js'),
    );
    console.log(
      'Orca recognized the older service and recovered in the same folder after it closed.',
    );
  }
} finally {
  const busy = [upgradeHome, ...orders.map((order) => order.join('-'))].some((folder) => {
    const data = dataDir(join(scratch, folder));
    return existsSync(join(data, serviceRecord)) || existsSync(join(data, serviceLock));
  });
  if (busy) console.error(`Could not confirm shutdown. Kept the test files at ${scratch}.`);
  else rmSync(scratch, { recursive: true, force: true });
}
