import { execFile } from 'node:child_process';
import { isIPv4 } from 'node:net';
import { userInfo } from 'node:os';
import { isAbsolute } from 'node:path';
import { promisify } from 'node:util';

type Pairing = {
  id: string;
  label: string;
  pairingRevision: number;
  pairedDeviceId: string | null;
  installationId: string | null;
  runtimeId: string | null;
  // A routing hint only. Even a direct endpoint must be verified against the intended device.
  tailnetHost: string | null;
};
type Status = 'installed' | 'missing' | 'disabled' | 'incompatible' | 'unverified' | 'unavailable';
export type OrcaHost = Pairing & { status: Status };
export type OrcaInventory = { complete: boolean; hosts: OrcaHost[] };
type Run = (args: string[], signal: AbortSignal) => Promise<unknown>;

const exec = promisify(execFile);
const runOrca: Run = async (args, signal) => {
  const { homedir } = userInfo();
  const profile = process.env.ORCA_USER_DATA_PATH;
  if (!isAbsolute(homedir) || (profile !== undefined && !isAbsolute(profile))) throw new Error();
  // Keep Orca's own profile but strip ambient environment selectors, pairing codes, shell
  // startup files, Node options and CLI handoff overrides. Never resolve a binary via the workspace.
  const { stdout } = await exec('/Applications/Orca.app/Contents/Resources/bin/orca', args, {
    cwd: homedir,
    env: { HOME: homedir, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ORCA_USER_DATA_PATH: profile },
    encoding: 'utf8',
    timeout: 5_000,
    maxBuffer: 2 * 1024 * 1024,
    signal,
  });
  return JSON.parse(stdout);
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function rows(value: unknown, key: 'hosts' | 'environments' | 'plugins') {
  if (!record(value) || value.ok !== true || !record(value.result)) throw new Error();
  // plugin list strips the RPC envelope. The other two commands read the local pairing store.
  if (
    key !== 'plugins' &&
    (value.id !== 'local' || !record(value._meta) || value._meta.runtimeId !== 'local')
  )
    throw new Error();
  const entries: unknown = value.result[key];
  if (!Array.isArray(entries) || !entries.every(record)) throw new Error();
  return entries;
}

function identifier(value: unknown) {
  if (value == null) return null;
  if (typeof value !== 'string' || !/^[a-zA-Z0-9._:-]{1,128}$/.test(value)) throw new Error();
  return value;
}

function tailnetHost(row: Record<string, unknown>): string | null {
  if (!Array.isArray(row.endpoints) || typeof row.preferredEndpointId !== 'string') return null;
  const matches = row.endpoints.filter((e) => record(e) && e.id === row.preferredEndpointId);
  const entry = matches[0];
  if (matches.length !== 1 || !record(entry) || entry.kind !== 'websocket') return null;
  const url = entry.endpoint;
  if (typeof url !== 'string') return null;
  const rawHost = /^wss?:\/\/([a-z0-9.-]+)(?::\d+)?\/?$/i.exec(url)?.[1];
  const host = URL.parse(url)?.hostname;
  if (!host || host.length > 253 || host !== rawHost?.toLowerCase()) return null;
  if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2}ts\.net$/.test(host)) return host;
  return isIPv4(host) && /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ? host : null;
}

async function pairings(run: Run, signal: AbortSignal, ids: unknown[]) {
  signal.throwIfAborted();
  const entries = rows(await run(['environment', 'list', '--json'], signal), 'environments');
  const expected = new Set(ids);
  if (ids.length !== expected.size || entries.length !== ids.length) throw new Error();
  return entries.flatMap((entry): Pairing | [] => {
    const { id, name } = entry;
    const revision = entry.pairingRevision ?? entry.createdAt;
    if (
      typeof id !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      !expected.delete(id) ||
      typeof revision !== 'number' ||
      !Number.isSafeInteger(revision) ||
      revision <= 0 ||
      typeof name !== 'string'
    )
      throw new Error();
    // Match Orca's user-paired servers. Do not wake an ephemeral VM or an Orca-managed deployment.
    if (entry.source === 'ephemeral-vm' || entry.orcadDeployment) return [];
    if (entry.source !== undefined && entry.source !== 'manual') throw new Error();
    return {
      id,
      label: /^[\p{L}\p{N} ._()’'-]{1,80}$/u.test(name) && name.trim() ? name.trim() : 'Paired Mac',
      pairingRevision: revision,
      pairedDeviceId: identifier(entry.pairedDeviceId),
      installationId: identifier(entry.installationId),
      runtimeId: identifier(entry.runtimeId),
      tailnetHost: tailnetHost(entry),
    };
  });
}

function pluginStatus(reply: unknown, version: string, key: string): Status {
  const plugins = rows(reply, 'plugins');
  if (plugins.some((p) => typeof p.pluginKey !== 'string')) return 'unverified';
  // Accept only the exact local-folder key. A different publisher must qualify separately.
  const matches = plugins.filter((p) => p.pluginKey === key);
  const plugin = matches[0];
  if (!plugin) return 'missing';
  if (matches.length !== 1 || plugin.isDev !== false) return 'unverified';
  if (plugin.needsReconsent === true || plugin.status === 'disabled' || plugin.status === 'pending')
    return 'disabled';
  if (
    plugin.hasWorker !== true ||
    plugin.execution !== 'trusted-worker' ||
    plugin.needsReconsent !== false ||
    typeof plugin.version !== 'string' ||
    (plugin.status !== 'idle' && plugin.status !== 'running')
  )
    return 'unverified';
  return plugin.version === version ? 'installed' : 'incompatible';
}

/** Worker-only discovery. A compatible install is neither a device grant nor a live HQ service. */
export async function discoverOrcaHosts(
  version: string,
  run: Run = runOrca,
  signal?: AbortSignal,
): Promise<OrcaInventory> {
  signal?.throwIfAborted();
  const timeout = AbortSignal.timeout(15_000);
  const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const hosts = rows(await run(['host', 'list', '--json'], stop), 'hosts');
    const ids = hosts.filter((h) => h.kind === 'environment').map((h) => h.id);
    const entries = await pairings(run, stop, ids);
    const results: OrcaHost[] = [];
    // Limit concurrent CLI processes without truncating the inventory.
    for (let i = 0; i < entries.length; i += 4) {
      stop.throwIfAborted();
      const probes = entries.slice(i, i + 4).map(async (entry): Promise<OrcaHost> => {
        let reply;
        try {
          reply = await run(['plugin', 'list', '--environment', entry.id, '--json'], stop);
        } catch {
          return { ...entry, status: 'unavailable' };
        }
        try {
          return { ...entry, status: pluginStatus(reply, version, 'local.agent-productivity-hq') };
        } catch {
          return { ...entry, status: 'unverified' };
        }
      });
      results.push(...(await Promise.all(probes)));
    }
    // The CLI also accepts names. Do not keep results if an ID was removed or re-paired mid-scan.
    if (
      entries.length &&
      JSON.stringify(entries) !== JSON.stringify(await pairings(run, stop, ids))
    )
      throw new Error();
    stop.throwIfAborted();
    return {
      complete: results.every(({ status }) => status !== 'unavailable' && status !== 'unverified'),
      hosts: results,
    };
  } catch {
    signal?.throwIfAborted();
    return { complete: false, hosts: [] };
  }
}
