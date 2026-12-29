import {
  folderKey,
  publisherKey,
  samePairing,
  type OrcaHost,
  type OrcaInventory,
  type Pairing,
} from './discovery.ts';

export type OrcaBinding = {
  id: string;
  installationId: string;
  pairedDeviceId: string;
  pairingRevision: number;
  identity: string;
  // The original five-field pin belongs exclusively to folder installs.
  pluginKey?: typeof publisherKey;
};

// The worker supplies a fresh result for this exact row after checking both the
// device and its grant. An inventory entry alone never establishes authority.
export type OrcaVerification =
  { state: 'verified'; identity: string } | { state: 'revoked' | 'unavailable' | 'unverified' };

type Blocked = {
  state: 'choose' | 'changed' | 'revoked' | Exclude<OrcaHost['status'], 'installed'>;
};
type Selection = { state: 'ready'; host: OrcaHost; binding: OrcaBinding } | Blocked;

function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(value);
}

export function isBinding(value: unknown): value is OrcaBinding {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const fields = ['id', 'installationId', 'pairedDeviceId', 'pairingRevision', 'identity'];
  if ('pluginKey' in value) {
    if (value.pluginKey !== publisherKey) return false;
    fields.push('pluginKey');
  }
  if (
    Object.keys(value).length !== fields.length ||
    !fields.every((key) => Object.hasOwn(value, key))
  )
    return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(record.id) &&
    identifier(record.installationId) &&
    identifier(record.pairedDeviceId) &&
    typeof record.pairingRevision === 'number' &&
    Number.isSafeInteger(record.pairingRevision) &&
    record.pairingRevision > 0 &&
    identifier(record.identity)
  );
}

// null is an explicitly empty profile. A failed read or corrupt pin cannot turn
// a previously selected remote into a new automatic selection.
export function candidateOrcaHost(
  { hosts, complete }: OrcaInventory,
  saved: unknown,
): { state: 'candidate'; host: OrcaHost; saved: OrcaBinding | null } | Blocked {
  if (saved !== null && !isBinding(saved)) return { state: 'unverified' };
  if (new Set(hosts.map((host) => host.id)).size !== hosts.length) return { state: 'unverified' };
  let host: OrcaHost | undefined;
  if (saved) {
    host = hosts.find((row) => row.id === saved.id);
    if (!host) return { state: complete ? 'revoked' : 'unavailable' };
    if (
      host.installationId !== saved.installationId ||
      host.pairedDeviceId !== saved.pairedDeviceId ||
      host.pairingRevision !== saved.pairingRevision
    )
      return { state: 'changed' };
  } else {
    if (!complete || hosts.some((row) => row.status === 'unavailable'))
      return { state: 'unavailable' };
    if (hosts.some((row) => row.status === 'unverified')) return { state: 'unverified' };
    const candidates =
      hosts.length === 1 ? hosts : hosts.filter((row) => row.status === 'installed');
    host = candidates[0];
    if (!host || candidates.length !== 1) return { state: 'choose' };
  }
  if (host.status !== 'installed') return { state: host.status };
  if (saved && (saved.pluginKey ?? folderKey) !== (host.pluginKey ?? folderKey))
    return { state: 'changed' };
  if (!identifier(host.installationId) || !identifier(host.pairedDeviceId))
    return { state: 'unverified' };
  return { state: 'candidate', host, saved };
}

// Two listed pairings naming one install, device or runtime leave no single target.
function sharesMac(a: Pairing, b: Pairing) {
  return (['installationId', 'pairedDeviceId', 'runtimeId'] as const).some(
    (key) => a[key] !== null && a[key] === b[key],
  );
}

// One listed pairing, judged against the whole inventory. Other rows can only block it.
// They are never chosen instead, and their outages do not affect it.
export function targetOrcaHost(
  { hosts, complete }: OrcaInventory,
  saved: unknown,
  target: Pairing,
): ReturnType<typeof candidateOrcaHost> {
  if (new Set(hosts.map((row) => row.id)).size !== hosts.length) return { state: 'unverified' };
  const host = hosts.find((row) => row.id === target.id);
  if (!host) return { state: complete ? 'revoked' : 'unavailable' };
  if (!samePairing(host, target)) return { state: 'changed' };
  if (hosts.some((other) => other !== host && sharesMac(host, other)))
    return { state: 'unverified' };
  // Another pairing's pin is a conflict, not an empty profile.
  if (isBinding(saved) && saved.id !== host.id) return { state: 'changed' };
  return candidateOrcaHost({ complete: true, hosts: [host] }, saved);
}

export function orcaBinding(host: OrcaHost, identity: string) {
  const { id, installationId, pairedDeviceId, pairingRevision, pluginKey } = host;
  const binding = {
    id,
    installationId,
    pairedDeviceId,
    pairingRevision,
    identity,
    ...(pluginKey === publisherKey ? { pluginKey } : {}),
  };
  return isBinding(binding) ? binding : null;
}

export function selectOrcaHost(
  inventory: OrcaInventory,
  preference: unknown,
  proofs: ReadonlyMap<OrcaHost, OrcaVerification>,
): Selection {
  const choice = candidateOrcaHost(inventory, preference);
  if (choice.state !== 'candidate') return choice;
  const { host, saved } = choice;
  const proof = proofs.get(host);
  if (proof?.state !== 'verified') return { state: proof?.state ?? 'unverified' };
  const binding = orcaBinding(host, proof.identity);
  if (!binding) return { state: 'unverified' };
  if (saved && proof.identity !== saved.identity) return { state: 'changed' };
  return { state: 'ready', host, binding };
}
