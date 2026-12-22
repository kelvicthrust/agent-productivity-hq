import { once } from 'node:events';
import { isAbsolute } from 'node:path';
import {
  AlreadyRunningError,
  DatabaseRecoveryError,
  PortInUseError,
  boot,
  packageVersion,
} from './boot.ts';
import { ConfigError, loadConfig } from './lib/config.ts';
import { liveBootDeps } from './live.ts';
import { parseRemote, paseoCommands, paseoReads } from './paseo-channel.ts';
import { paseoBootDeps } from './paseo-native.ts';

class VersionMismatchError extends Error {
  constructor() {
    super(
      'The installed Agent Productivity HQ runtime version does not match the Paseo plugin. Reinstall the plugin and try again.',
    );
    this.name = 'VersionMismatchError';
  }
}

function failureCode(error: unknown) {
  if (error instanceof AlreadyRunningError) return 'already-running';
  if (error instanceof PortInUseError) return 'port-in-use';
  if (error instanceof DatabaseRecoveryError) return 'database-recovery';
  if (error instanceof ConfigError) return 'config-invalid';
  if (error instanceof VersionMismatchError) return 'version-mismatch';
  return 'startup-failed';
}

function parseStart(value: unknown) {
  const message = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const { type, ownerLogin, remoteHost, version } = message;
  if (type !== 'start' || typeof version !== 'string' || !version.trim()) {
    throw new ConfigError(
      'Paseo must send a managed startup message with the installed application version.',
    );
  }
  const remote =
    ownerLogin === undefined && remoteHost === undefined
      ? undefined
      : parseRemote(ownerLogin, remoteHost);
  return { version, remote };
}

const send = process.send?.bind(process);
if (!send || !process.connected) {
  console.error(
    'Paseo must start the Agent Productivity HQ managed service with a parent connection.',
  );
  process.exit(1);
}

const reply = (message: Parameters<NonNullable<typeof process.send>>[0]) =>
  new Promise<void>((resolve, reject) => {
    send(message, (error) => (error ? reject(error) : resolve()));
  });

const stop = new AbortController();
const requestStop = () => stop.abort();
const { read: readPaseo, receive } = paseoReads(stop.signal, reply);
process.once('SIGINT', requestStop);
process.once('SIGTERM', requestStop);
process.once('disconnect', requestStop);
process.on('message', (message: unknown) => {
  if (message && typeof message === 'object' && 'type' in message && message.type === 'stop') {
    requestStop();
  } else {
    receive(message);
  }
});

let exitCode = 0;
try {
  const [message] = await once(process, 'message', { signal: stop.signal });
  stop.signal.throwIfAborted();
  const startup = parseStart(message);
  const version = packageVersion();
  if (!version || version !== startup.version) throw new VersionMismatchError();
  const dataDir = process.env['AGENT_PRODUCTIVITY_DATA_DIR'];
  if (dataDir && !isAbsolute(dataDir)) {
    throw new ConfigError(
      'Use an absolute AGENT_PRODUCTIVITY_DATA_DIR for the managed installation.',
    );
  }
  const config = loadConfig();
  const server = await boot(config, {
    ...liveBootDeps(),
    ...(startup.remote ? {} : paseoBootDeps(readPaseo)),
    version,
    managed: true,
    remote: startup.remote,
  });
  const { handle } = paseoCommands(server, config, stop.signal, reply);
  try {
    if (startup.remote && !server.remotePort)
      throw new Error('The Tailscale Serve listener did not start.');
    if (!stop.signal.aborted && process.connected) {
      process.on('message', handle);
      await reply({
        type: 'ready',
        version,
        port: config.port,
        ...(server.remotePort === undefined ? {} : { remotePort: server.remotePort }),
      });
      if (!stop.signal.aborted) await once(stop.signal, 'abort');
    }
  } finally {
    process.off('message', handle);
    await server.shutdown();
  }
} catch (error) {
  if (!stop.signal.aborted && process.connected) {
    exitCode = 1;
    const detail = error instanceof Error ? error.message : String(error);
    const message =
      error instanceof AlreadyRunningError
        ? `${detail} Stop the existing Agent Productivity HQ process before starting it from Paseo.`
        : detail;
    await reply({ type: 'error', code: failureCode(error), message }).catch(() =>
      console.error(message),
    );
  }
} finally {
  if (process.connected) process.disconnect?.();
}
process.exit(exitCode);
