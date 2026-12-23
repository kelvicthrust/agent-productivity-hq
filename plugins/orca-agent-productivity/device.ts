import { isIPv4, isIPv6 } from 'node:net';
import type { OrcaHost } from './discovery.ts';

// Worker-only selection record. Never accept a ticket from the client as proof of a grant.
export type ViewerTicket = { hostId: string; viewerId: string; userId: number };
type Row = Record<string, unknown>;
type Mac = {
  id: string;
  userId: number;
  nodeId: number;
  label: string;
  dnsName: string;
  ip: string;
};

function row(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function active(node: Row, now: number) {
  const expiry = node.KeyExpiry;
  // Tailscale omits KeyExpiry for a non-expiring key.
  return (
    positive(now) &&
    node.Online === true &&
    (node.MachineAuthorized === undefined || node.MachineAuthorized === true) &&
    (node.Expired === undefined || node.Expired === false) &&
    (node.Tags === undefined || (Array.isArray(node.Tags) && node.Tags.length === 0)) &&
    (node.ShareeNode === undefined || node.ShareeNode === false) &&
    (expiry === undefined ||
      (typeof expiry === 'string' &&
        /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(expiry) &&
        Date.parse(expiry) > now))
  );
}

function tailnetIP(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    isIPv4(value) &&
    /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(value)
  );
}

function dnsName(node: Row) {
  if (typeof node.DNSName !== 'string') return null;
  const name = node.DNSName.toLowerCase();
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2}ts\.net\.$/.test(name)
    ? name.slice(0, -1)
    : null;
}

function mac(node: Row, now: number): Mac | null {
  const { ID, UserID, NodeID, HostName, TailscaleIPs } = node;
  const dns = dnsName(node);
  if (
    !active(node, now) ||
    typeof ID !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(ID) ||
    !positive(UserID) ||
    !positive(NodeID) ||
    node.OS !== 'macOS' ||
    node.ExitNode !== false ||
    (node.AltSharerUserID !== undefined && node.AltSharerUserID !== 0) ||
    !dns ||
    !Array.isArray(TailscaleIPs) ||
    !TailscaleIPs.every((ip) => tailnetIP(ip) || (typeof ip === 'string' && isIPv6(ip)))
  )
    return null;
  const ips = TailscaleIPs.filter(tailnetIP);
  if (ips.length !== 1) return null;
  const label =
    typeof HostName === 'string' && /^[\p{L}\p{N} _()’'-]{1,80}$/u.test(HostName)
      ? HostName.trim()
      : '';
  return {
    id: ID,
    userId: UserID,
    nodeId: NodeID,
    label: label || 'Mac',
    dnsName: dns,
    ip: ips[0]!,
  };
}

function conflicts(all: Row[]) {
  const seen = new Set<unknown>();
  const duplicates = new Set<unknown>();
  for (const entry of all) {
    const ips = Array.isArray(entry.TailscaleIPs) ? entry.TailscaleIPs : [];
    for (const key of [entry.ID, entry.NodeID, dnsName(entry), ...ips]) {
      if (seen.has(key)) duplicates.add(key);
      seen.add(key);
    }
  }
  return (peer: Mac) =>
    [peer.id, peer.nodeId, peer.dnsName, peer.ip].some((key) => duplicates.has(key));
}

function inventory(status: unknown, now: number) {
  if (
    !row(status) ||
    status.BackendState !== 'Running' ||
    !row(status.Self) ||
    !row(status.Peer) ||
    !row(status.User)
  )
    return null;
  const self = mac(status.Self, now);
  if (!self) return null;
  const user = status.User[String(self.userId)];
  if (
    !row(user) ||
    user.ID !== self.userId ||
    typeof user.LoginName !== 'string' ||
    !user.LoginName.trim()
  )
    return null;
  const peers = Object.values(status.Peer);
  if (!peers.every(row)) return null;
  // Check ambiguity before filtering out disallowed devices. A conflicting route never wins.
  const ambiguous = conflicts([status.Self, ...peers]);
  const eligible: Mac[] = [];
  for (const entry of peers) {
    const peer = mac(entry, now);
    if (
      !peer ||
      ambiguous(peer) ||
      entry.InNetworkMap !== true ||
      peer.userId !== self.userId ||
      peer.dnsName.slice(peer.dnsName.indexOf('.')) !==
        self.dnsName.slice(self.dnsName.indexOf('.'))
    )
      continue;
    eligible.push(peer);
  }
  return { self, login: user.LoginName, eligible };
}

/** Only this projection is suitable for display. Names never select a device. */
export function listViewers(status: unknown, now: number) {
  return inventory(status, now)?.eligible.map(({ id, label }) => ({ id, label })) ?? [];
}

export function viewerTicket(
  status: unknown,
  selectedId: string,
  now: number,
): ViewerTicket | null {
  const current = inventory(status, now);
  if (!current?.eligible.some((peer) => peer.id === selectedId)) return null;
  return { hostId: current.self.id, viewerId: selectedId, userId: current.self.userId };
}

/** Require fresh local status, WhoIs for the authenticated caller and the current host-side grant.
 * This comparison does not authenticate transport or turn a forwarded header into caller proof.
 */
export function verifyViewer(
  status: unknown,
  whois: unknown,
  ticket: unknown,
  now: number,
): boolean {
  const current = inventory(status, now);
  if (
    !current ||
    !row(ticket) ||
    Object.keys(ticket).length !== 3 ||
    ticket.hostId !== current.self.id ||
    ticket.userId !== current.self.userId ||
    !row(whois) ||
    !row(whois.Node) ||
    !row(whois.UserProfile)
  )
    return false;
  const peer = current.eligible.find((p) => p.id === ticket.viewerId);
  const { Node: node, UserProfile: user } = whois;
  return (
    !!peer &&
    active(node, now) &&
    node.StableID === peer.id &&
    node.ID === peer.nodeId &&
    node.User === peer.userId &&
    user.ID === peer.userId &&
    user.LoginName === current.login &&
    (node.Sharer === undefined || node.Sharer === 0) &&
    (node.Hostinfo === undefined ||
      (row(node.Hostinfo) &&
        (node.Hostinfo.ShareeNode === undefined || node.Hostinfo.ShareeNode === false))) &&
    Array.isArray(node.Addresses) &&
    node.Addresses.includes(peer.ip + '/32') &&
    node.Addresses.every(
      (addr) =>
        addr === peer.ip + '/32' ||
        (typeof addr === 'string' && addr.endsWith('/128') && isIPv6(addr.slice(0, -4))),
    )
  );
}

/** Worker-only target. The authenticated channel must still prove this identity and its grant. */
export function resolveDataMac(host: OrcaHost, status: unknown, now: number) {
  if (host.status !== 'installed' || !host.tailnetHost) return null;
  const current = inventory(status, now);
  if (!current) return null;
  const peer = current.eligible.find(
    (p) => p.dnsName === host.tailnetHost || p.ip === host.tailnetHost,
  );
  return peer
    ? { identity: peer.id, dnsName: peer.dnsName, ip: peer.ip, viewerId: current.self.id }
    : null;
}
