import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { isIPv4 } from 'node:net';
import { userInfo } from 'node:os';
import { isAbsolute } from 'node:path';
import { promisify } from 'node:util';
import { isUuid } from './enrollment.ts';

export type Pairing = {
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
export type OrcaHost = Pairing & {
  status: Status;
  pluginKey?: PluginKey;
  sourceId?: string;
};
export type OrcaInventory = { complete: boolean; hosts: OrcaHost[] };
type Run = (args: string[], signal: AbortSignal) => Promise<unknown>;

export const folderKey = 'local.agent-productivity-hq';
export const publisherKey = 'kelvicthrust.agent-productivity-hq';
type PluginKey = typeof folderKey | typeof publisherKey;
const repository = 'https://github.com/kelvicthrust/agent-productivity-hq';
const mirror = 'https://github.com/stablyai/orca-community-mirror.git';
const catalog = 'https://github.com/stablyai/orca-community-plugins.git';
const environmentId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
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

/** Check local inventory only. Never contact a paired server to decide whether to host. */
export async function noOrcaPairings(version: string, signal: AbortSignal, run: Run = runOrca) {
  try {
    const hosts = rows(await run(['host', 'list', '--json'], signal), 'hosts');
    if (!hosts.some((h) => h.kind === 'local') || hosts.some((h) => h.kind === 'environment'))
      return false;
    const entries = rows(await run(['environment', 'list', '--json'], signal), 'environments');
    if (entries.length || signal.aborted) return false;
    const local = await localInstallation(run, signal, version);
    return !signal.aborted && local.status === 'installed';
  } catch {
    return false;
  }
}

/** Caller checks the paired environment immediately before and after this read. */
export async function readEnrollmentNonce(
  id: string,
  pluginKey: string,
  attempt: string,
  signal: AbortSignal,
  run: Run = runOrca,
): Promise<string> {
  signal.throwIfAborted();
  if (pluginKey !== folderKey && pluginKey !== publisherKey) throw Error();
  if (!isUuid(id) || !isUuid(attempt)) throw Error();
  let reply: unknown;
  try {
    reply = await run(['plugin', 'logs', pluginKey, '--environment', id, '--json'], signal);
  } catch {
    // Child process errors can carry stdout, stderr and the full command line.
    signal.throwIfAborted();
    throw Error();
  }
  signal.throwIfAborted();
  if (!record(reply) || reply.ok !== true || !record(reply.result)) throw Error();
  const { lines, cursor } = reply.result;
  if (
    reply.result.pluginKey !== pluginKey ||
    typeof cursor !== 'string' ||
    !Array.isArray(lines) ||
    lines.length > 200
  )
    throw Error();
  const prefix = `hq-enroll-v1 ${attempt} `;
  let nonce: string | undefined;
  for (const entry of lines) {
    if (
      !record(entry) ||
      !Number.isFinite(entry.ts) ||
      typeof entry.level !== 'string' ||
      typeof entry.line !== 'string'
    )
      throw Error();
    if (!entry.line.startsWith(prefix)) continue;
    const value = entry.line.slice(prefix.length);
    if (nonce || !isUuid(value) || value === attempt) throw Error();
    nonce = value;
  }
  if (!nonce) throw Error();
  return nonce;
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

function pairings(reply: unknown, hosts: Record<string, unknown>[]) {
  const entries = rows(reply, 'environments');
  const ids = hosts.filter((h) => h.kind === 'environment').map((h) => h.id);
  if (!ids.every((id): id is string => typeof id === 'string' && environmentId.test(id)))
    throw Error();
  const expected = new Set(ids);
  // Orca also accepts names. Check raw names (including skipped deployments)
  // before sanitizing labels or using an ID as a CLI selector.
  const selectors = new Set(ids.map((id) => id.toLowerCase()));
  if (
    ids.length !== selectors.size ||
    entries.length !== ids.length ||
    hosts.some(
      (h) =>
        h.kind !== 'environment' && typeof h.id === 'string' && selectors.has(h.id.toLowerCase()),
    ) ||
    [...hosts, ...entries].some(
      ({ name }) => typeof name === 'string' && selectors.has(name.trim().toLowerCase()),
    )
  )
    throw new Error();
  return entries.flatMap((entry): Pairing | [] => {
    const { id, name } = entry;
    const revision = entry.pairingRevision ?? entry.createdAt;
    if (
      typeof id !== 'string' ||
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

/** Everything a listing says about one pairing, apart from its editable name. */
export function samePairing(a: Pairing, b: Pairing) {
  return (
    a.id === b.id &&
    a.pairingRevision === b.pairingRevision &&
    a.pairedDeviceId === b.pairedDeviceId &&
    a.installationId === b.installationId &&
    a.runtimeId === b.runtimeId &&
    a.tailnetHost === b.tailnetHost
  );
}

async function localPairings(run: Run, stop: AbortSignal) {
  // Both lists only read this Mac's pairing store, so read them together and let both
  // settle. The async wrapper also turns a synchronous launch failure into a rejection.
  const list = async (kind: 'host' | 'environment') => run([kind, 'list', '--json'], stop);
  const [hostList, environmentList] = await Promise.allSettled([list('host'), list('environment')]);
  stop.throwIfAborted();
  if (hostList.status === 'rejected' || environmentList.status === 'rejected') throw Error();
  const hosts = rows(hostList.value, 'hosts');
  return { hosts, entries: pairings(environmentList.value, hosts) };
}

/** This Mac's pairing store only. An empty list means no paired Macs; a failed read throws. */
export async function listPairings(signal: AbortSignal, run: Run = runOrca): Promise<Pairing[]> {
  signal.throwIfAborted();
  const stop = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  try {
    return (await localPairings(run, stop)).entries;
  } catch {
    signal.throwIfAborted();
    // Child process errors can carry stdout, stderr and the full command line.
    throw Error();
  }
}

function commit(value: unknown) {
  return typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);
}

function trustedSource(plugin: Record<string, unknown>, source: Record<string, unknown>) {
  if (plugin.pluginKey === folderKey)
    return (
      source.kind === 'local-path' &&
      (plugin.repository === null || plugin.repository === repository) &&
      source.marketplace == null &&
      source.authorRepository == null &&
      (plugin.publisher == null || plugin.publisher === 'local')
    );
  if (
    plugin.publisher !== 'kelvicthrust' ||
    plugin.repository !== repository ||
    !commit(source.resolvedCommit)
  )
    return false;
  if (source.kind === 'git')
    return (
      (source.url === repository || source.url === repository + '.git') &&
      source.marketplace == null &&
      (source.authorRepository == null || source.authorRepository === repository)
    );
  const { marketplace } = source;
  return (
    source.kind === 'marketplace' &&
    source.url === mirror &&
    source.authorRepository === repository &&
    record(marketplace) &&
    marketplace.reference === catalog &&
    marketplace.ref === 'main' &&
    commit(marketplace.resolvedCommit)
  );
}

type Installation =
  | { status: 'installed'; pluginKey: PluginKey; contentHash: string; sourceId: string }
  | { status: Exclude<Status, 'installed'> };

function installation(reply: unknown, version: string): Installation {
  const plugins = rows(reply, 'plugins');
  // Orca does not expose the running worker's key. Another publisher
  // with the same ID can block selection but can never qualify for it.
  let folder: Record<string, unknown> | undefined;
  let published: Record<string, unknown> | undefined;
  let ambiguous = false;
  for (const row of plugins) {
    const { pluginKey } = row;
    if (typeof pluginKey !== 'string' || !pluginKey.trim()) return { status: 'unverified' };
    if (pluginKey === folderKey) {
      if (folder) return { status: 'unverified' };
      folder = row;
    } else if (pluginKey === publisherKey) {
      if (published) return { status: 'unverified' };
      published = row;
    } else if (row.status !== 'disabled' && /(?:^|\.)agent-productivity-hq$/i.test(pluginKey)) {
      ambiguous = true;
    }
  }
  const plugin = published?.status === 'disabled' && folder ? folder : (published ?? folder);
  if (!plugin) return { status: 'missing' };
  if (
    ambiguous ||
    plugin.isDev !== false ||
    (published && published.status !== 'disabled' && folder && folder.status !== 'disabled')
  )
    return { status: 'unverified' };
  if (plugin.needsReconsent === true || plugin.status === 'disabled' || plugin.status === 'pending')
    return { status: 'disabled' };
  const { source, pluginKey } = plugin;
  if (
    (pluginKey !== folderKey && pluginKey !== publisherKey) ||
    plugin.hasWorker !== true ||
    plugin.execution !== 'trusted-worker' ||
    plugin.needsReconsent !== false ||
    typeof plugin.version !== 'string' ||
    (plugin.status !== 'idle' && plugin.status !== 'running') ||
    !record(source) ||
    typeof source.contentHash !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(source.contentHash) ||
    !trustedSource(plugin, source)
  )
    return { status: 'unverified' };
  if (plugin.version !== version) return { status: 'incompatible' };
  // Compare provenance within a live choice without exposing local paths.
  const sourceId = createHash('sha256').update(JSON.stringify(source)).digest('hex');
  return { status: 'installed', pluginKey, contentHash: source.contentHash, sourceId };
}

async function localInstallation(run: Run, signal: AbortSignal, version: string) {
  signal.throwIfAborted();
  return installation(await run(['plugin', 'list', '--json'], signal), version);
}

/** Worker-only discovery. A compatible install is neither a device grant nor a live HQ service.
 * With a target, only that unchanged pairing is probed. The other rows are returned unprobed
 * so the caller can detect conflicts; they are not candidates and are never shown.
 */
export async function discoverOrcaHosts(
  version: string,
  run: Run = runOrca,
  signal?: AbortSignal,
  target?: Pairing,
): Promise<OrcaInventory> {
  signal?.throwIfAborted();
  const timeout = AbortSignal.timeout(15_000);
  const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const { hosts, entries } = await localPairings(run, stop);
    if (!entries.length) {
      stop.throwIfAborted();
      return { complete: true, hosts: [] };
    }
    const local = await localInstallation(run, stop, version);
    if (local.status !== 'installed') throw Error();
    const results: OrcaHost[] = [];
    // A slow or offline sibling must not delay a targeted check.
    const probed = target ? entries.filter((entry) => samePairing(entry, target)) : entries;
    // Limit concurrent CLI processes without truncating the inventory.
    for (let i = 0; i < probed.length; i += 4) {
      stop.throwIfAborted();
      const probes = probed.slice(i, i + 4).map(async (entry): Promise<OrcaHost> => {
        let reply;
        try {
          reply = await run(['plugin', 'list', '--environment', entry.id, '--json'], stop);
        } catch {
          return { ...entry, status: 'unavailable' };
        }
        try {
          const remote = installation(reply, version);
          if (remote.status !== 'installed') return { ...entry, status: remote.status };
          if (remote.pluginKey !== local.pluginKey) return { ...entry, status: 'unverified' };
          // Same version, different files. Only a targeted check names it.
          if (remote.contentHash !== local.contentHash)
            return { ...entry, status: target ? 'incompatible' : 'unverified' };
          return {
            ...entry,
            status: 'installed',
            pluginKey: remote.pluginKey,
            sourceId: local.sourceId + remote.sourceId,
          };
        } catch {
          return { ...entry, status: 'unverified' };
        }
      });
      results.push(...(await Promise.all(probes)));
    }
    // The CLI also accepts names. Do not keep results if an ID was removed or re-paired mid-scan.
    stop.throwIfAborted();
    const after = pairings(await run(['environment', 'list', '--json'], stop), hosts);
    if (JSON.stringify(entries) !== JSON.stringify(after)) throw new Error();
    stop.throwIfAborted();
    return {
      complete: results.every(({ status }) => status !== 'unavailable' && status !== 'unverified'),
      hosts: target
        ? entries.map(
            (entry): OrcaHost =>
              results.find(({ id }) => id === entry.id) ?? { ...entry, status: 'unavailable' },
          )
        : results,
    };
  } catch {
    signal?.throwIfAborted();
    return { complete: false, hosts: [] };
  }
}
