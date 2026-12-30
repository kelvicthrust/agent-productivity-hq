import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, realpath, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { installedService, runningService } from './runtime.js';

const operations = new WeakSet();
const launchId = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/;
const recordPath = (dir, id) => join(dir, `agent-productivity-launch-${id}.json`);
const identity = (stat) => `${stat.dev}:${stat.ino}`;
const invalid = () =>
  new Error('HQ could not verify the pending launch. Leave the record in place for inspection.');

export async function directoryIdentity(dataDir) {
  const stat = await lstat(dataDir, { bigint: true });
  if (
    !stat.isDirectory() ||
    stat.uid !== BigInt(process.getuid()) ||
    (stat.mode & 0o777n) !== 0o700n ||
    (await realpath(dataDir)) !== dataDir
  ) {
    throw new Error(
      `Agent Productivity HQ needs a private data directory owned by your account at ${dataDir}. Check its location and permissions.`,
    );
  }
  return identity(stat);
}

async function selectedDirectory(path, create) {
  // macOS aliases /tmp and /var to /private. Resolve those system paths,
  // rejecting user-provided redirects before creating anything beneath them.
  if (resolve(path) !== path) throw new Error('Expected an absolute HQ data directory.');
  const dir = process.platform === 'darwin' ? path.replace(/^\/(tmp|var)\//, '/private/$1/') : path;
  if (create) {
    let parent = '/';
    for (const part of dir.split('/').filter(Boolean)) {
      parent = join(parent, part);
      try {
        await mkdir(parent, { mode: 0o700 });
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        if (!(await lstat(parent)).isDirectory())
          throw new Error(`Invalid HQ data directory at ${parent}.`);
      }
    }
  }
  return { dataDir: dir, directoryIdentity: await directoryIdentity(dir) };
}

export async function canonicalDataDir(path) {
  return (await selectedDirectory(path, false)).dataDir;
}

function pending(id, directory, runtime, version, port, terminal, stat) {
  return Object.freeze({
    id,
    state: 'pending',
    ...directory,
    ...runtime,
    version,
    port,
    terminal,
    socketDir: `/tmp/agent-productivity-${id}`,
    recordIdentity: identity(stat),
  });
}

const serialize = (intent) => JSON.stringify(intent) + '\n';

export async function createIntent(config, version, terminal = true) {
  if (typeof terminal !== 'boolean') throw invalid();
  const runtime = await installedService(version);
  const dir = await selectedDirectory(config.dataDir, true);
  const id = randomUUID();
  const file = await open(recordPath(dir.dataDir, id), 'wx', 0o600);
  try {
    const intent = pending(
      id,
      dir,
      runtime,
      version,
      config.port,
      terminal,
      await file.stat({ bigint: true }),
    );
    await file.writeFile(serialize(intent));
    await file.sync();
    const folder = await open(dir.dataDir, 'r');
    try {
      await folder.sync();
    } finally {
      await folder.close();
    }
    operations.add(intent);
    return intent;
  } finally {
    await file.close();
  }
}

async function verify(dataDir, id, expected) {
  const path = recordPath(dataDir, id);
  const stat = await lstat(path, { bigint: true });
  if (
    !stat.isFile() ||
    stat.nlink !== 1n ||
    stat.uid !== BigInt(process.getuid()) ||
    (stat.mode & 0o777n) !== 0o600n
  ) {
    throw invalid();
  }
  const intent = expected(stat);
  const contents = serialize(intent);
  if (stat.size !== BigInt(Buffer.byteLength(contents))) throw invalid();
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (
      identity(await file.stat({ bigint: true })) !== identity(stat) ||
      (await file.readFile('utf8')) !== contents ||
      identity(await lstat(path, { bigint: true })) !== identity(stat)
    )
      throw invalid();
    return intent;
  } finally {
    await file.close();
  }
}

export async function readIntent(config, version) {
  const id = process.argv[2];
  const terminal = process.argv[3] === undefined;
  if (
    !launchId.test(id) ||
    (!terminal && process.argv[3] !== '--plugin') ||
    process.argv.length > 4
  )
    throw invalid();
  const runtime = await runningService(version);
  const dir = await selectedDirectory(config.dataDir, false);
  const intent = await verify(dir.dataDir, id, (stat) =>
    pending(id, dir, runtime, version, config.port, terminal, stat),
  );
  operations.add(intent);
  return intent;
}

export async function finishIntent(intent) {
  if (!operations.delete(intent)) throw invalid();
  const { dataDir, id } = intent;
  if (
    !launchId.test(id) ||
    intent.state !== 'pending' ||
    (await directoryIdentity(dataDir)) !== intent.directoryIdentity
  )
    throw invalid();
  await verify(dataDir, id, (stat) => {
    if (identity(stat) !== intent.recordIdentity) throw invalid();
    return intent;
  });
  await unlink(recordPath(dataDir, id));
}
