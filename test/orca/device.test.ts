import { expect, it } from 'vitest';
import {
  listViewers,
  resolveDataMac,
  viewerTicket,
  verifyViewer,
} from '../../plugins/orca-agent-productivity/device.ts';
import type { OrcaHost } from '../../plugins/orca-agent-productivity/discovery.ts';

const now = Date.parse('2026-07-01T00:00:00Z');
const future = '2026-09-01T00:00:00Z';
const profile = { ID: 12, LoginName: 'owner@example.test' };
const self = {
  ID: 'nHost',
  NodeID: 101,
  UserID: 12,
  HostName: 'Data Mac',
  DNSName: 'data.example.ts.net.',
  OS: 'macOS',
  Online: true,
  ExitNode: false,
  ExitNodeOption: false,
  TailscaleIPs: ['100.65.1.1'],
  KeyExpiry: future,
};
const peer = {
  ...self,
  ID: 'nViewer',
  NodeID: 102,
  HostName: 'Viewer Mac',
  DNSName: 'viewer.example.ts.net.',
  InNetworkMap: true,
  TailscaleIPs: ['100.65.1.2'],
};
const status = {
  BackendState: 'Running',
  Self: self,
  Peer: { 'key:example': peer },
  User: { '12': profile },
};
const node = {
  ID: 102,
  StableID: peer.ID,
  User: 12,
  Addresses: ['100.65.1.2/32'],
  KeyExpiry: future,
  Online: true,
};
const whois = { Node: node, UserProfile: profile };
const ticket = { hostId: self.ID, viewerId: peer.ID, userId: 12 };
const host: OrcaHost = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  label: 'Viewer Mac',
  runtimeId: 'runtime-one',
  installationId: 'installation-one',
  pairedDeviceId: 'device-one',
  pairingRevision: 12,
  tailnetHost: 'viewer.example.ts.net',
  status: 'installed',
};

it('projects only safe labels and stable IDs and rechecks the current peer', () => {
  expect(listViewers(status, now)).toEqual([{ id: peer.ID, label: peer.HostName }]);
  expect(viewerTicket(status, peer.ID, now)).toEqual(ticket);
  expect(viewerTicket(status, peer.HostName, now)).toBeNull();
  expect(verifyViewer(status, whois, ticket, now)).toBe(true);
  expect(verifyViewer(status, whois, null, now)).toBe(false);
  expect(verifyViewer(status, whois, { ...ticket, viewerId: self.ID }, now)).toBe(false);
  expect(verifyViewer(status, whois, { ...ticket, revoked: true }, now)).toBe(false);
});

it.each(['owner@example.test', 'viewer.example.ts.net', '/private/path', 'Untrusted\u202eMac'])(
  'does not expose an unsafe peer label %s',
  (HostName) => {
    const data = { ...status, Peer: { a: { ...peer, HostName } } };
    expect(listViewers(data, now)).toEqual([{ id: peer.ID, label: 'Mac' }]);
  },
);

it.each([
  { ID: 'nOther' },
  { UserID: 52 },
  { Online: false },
  { OS: 'linux' },
  { Tags: ['tag:admin'] },
  { InNetworkMap: false },
  { DNSName: 'viewer.another.ts.net.' },
  { AltSharerUserID: 13 },
  { ShareeNode: true },
  { ExitNode: true },
  { Expired: true },
  { KeyExpiry: 'bad' },
  { KeyExpiry: '2026-07-01T00:00:00Z' },
  { KeyExpiry: '2020-01-02T00:00:00Z' },
  { TailscaleIPs: [] },
  { TailscaleIPs: ['100.65.1.2', 'bad'] },
])('rejects a viewer with changed or disallowed peer metadata %o', (patch) => {
  const data = { ...status, Peer: { a: { ...peer, ...patch } } };
  expect(verifyViewer(data, whois, ticket, now)).toBe(false);
  expect(viewerTicket(data, peer.ID, now)).toBeNull();
});

it.each([
  null,
  {},
  { ...status, BackendState: 'Stopped' },
  { ...status, User: {} },
  { ...status, Peer: {} },
  { ...status, Peer: { a: peer, b: peer } },
  { ...status, Self: { ...self, ID: 'new-host' } },
  { ...status, Self: { ...self, Tags: ['tag:other'] } },
  { ...status, Peer: { a: peer, b: { ...peer, UserID: 99 } } },
])('refuses malformed, changed or revoked server state', (data) => {
  expect(verifyViewer(data, whois, ticket, now)).toBe(false);
});

it.each([
  { StableID: 'nOther' },
  { User: 66 },
  { ID: 9 },
  { Online: false },
  { Expired: true },
  { Sharer: 1 },
  { Tags: ['tag:other'] },
  { Hostinfo: { ShareeNode: true } },
  { Hostinfo: { ShareeNode: 'yes' } },
  { MachineAuthorized: false },
  { Addresses: ['100.65.1.2/32', '100.65.1.8/32'] },
  { Addresses: ['100.65.1.3/32'] },
  { KeyExpiry: '2020-01-01T00:00:00Z' },
])('rejects a conflicting requester %o', (patch) => {
  expect(verifyViewer(status, { ...whois, Node: { ...node, ...patch } }, ticket, now)).toBe(false);
});

it('requires matching requester and host account evidence', () => {
  for (const UserProfile of [null, {}, { ...profile, ID: 90 }, { ...profile, LoginName: 'other' }])
    expect(verifyViewer(status, { Node: node, UserProfile }, ticket, now)).toBe(false);
  expect(verifyViewer(status, whois, ticket, NaN)).toBe(false);
});

it('authorizes a selected device only, even when two eligible Macs have the same label', () => {
  const twin = {
    ...peer,
    ID: 'nTwin',
    NodeID: 103,
    DNSName: 'twin.example.ts.net.',
    TailscaleIPs: ['100.65.1.3'],
  };
  const data = { ...status, Peer: { a: peer, b: twin } };
  expect(listViewers(data, now)).toHaveLength(2);
  expect(verifyViewer(data, whois, viewerTicket(data, twin.ID, now), now)).toBe(false);
  expect(verifyViewer(data, whois, ticket, now)).toBe(true);
});

it('resolves direct DNS and assigned IP using the same stable identity', () => {
  const data = { ...status, Peer: { a: { ...peer, ExitNodeOption: true } } };
  for (const tailnetHost of ['viewer.example.ts.net', '100.65.1.2'])
    expect(resolveDataMac({ ...host, tailnetHost }, data, now)).toEqual({
      identity: peer.ID,
      dnsName: 'viewer.example.ts.net',
      ip: '100.65.1.2',
      viewerId: self.ID,
    });
});

it.each([null, 'Viewer Mac', 'viewer', 'data.example.ts.net', '100.65.1.1', '100.65.1.122'])(
  'never guesses a data host from %s',
  (tailnetHost) => {
    expect(resolveDataMac({ ...host, tailnetHost }, status, now)).toBeNull();
  },
);

it('rejects duplicate assignments even if the second listing would otherwise be ineligible', () => {
  const duplicate = { ...peer, ID: 'nOther', UserID: 70 };
  const data = { ...status, Peer: { a: peer, b: duplicate } };
  expect(resolveDataMac(host, data, now)).toBeNull();
  expect(resolveDataMac({ ...host, status: 'disabled' }, status, now)).toBeNull();
});
