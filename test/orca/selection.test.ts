import { expect, it } from 'vitest';
import type { OrcaHost } from '../../plugins/orca-agent-productivity/discovery.ts';
import {
  selectOrcaHost,
  type OrcaVerification,
} from '../../plugins/orca-agent-productivity/selection.ts';

const mini: OrcaHost = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  label: 'Mac mini',
  runtimeId: 'runtime-one',
  installationId: 'installation-one',
  pairedDeviceId: 'device-one',
  pairingRevision: 12,
  tailnetHost: 'mini.example.ts.net',
  status: 'installed',
};
const other = {
  ...mini,
  id: '35b2ee83-0095-491b-9635-467b8c50ce42',
  installationId: 'installation-two',
};
const verified = { state: 'verified', identity: 'peer-one' } as const;
const saved = {
  id: mini.id,
  installationId: mini.installationId,
  pairedDeviceId: mini.pairedDeviceId,
  pairingRevision: mini.pairingRevision,
  identity: verified.identity,
};

function select(
  hosts: OrcaHost[],
  preference: unknown,
  proofs: [OrcaHost, OrcaVerification][],
  complete = true,
) {
  return selectOrcaHost({ hosts, complete }, preference, new Map(proofs));
}

it('opens only a unique verified remote and pins the stable identity after verification', () => {
  const result = select([mini, { ...other, status: 'missing' }], null, [[mini, verified]]);
  expect(result).toEqual({ state: 'ready', host: mini, binding: saved });
  expect(select([mini], null, []).state).toBe('unverified');
  expect(select([mini], null, [[{ ...mini }, verified]]).state).toBe('unverified');
  expect(select([mini], null, [[mini, { state: 'verified', identity: '' }]]).state).toBe(
    'unverified',
  );
});

it('keeps legacy pins folder-only and publisher pins independent of the release', () => {
  const pluginKey = 'kelvicthrust.agent-productivity-hq' as const;
  const published = { ...mini, pluginKey, sourceId: 'first' };
  const pin = { ...saved, pluginKey };
  expect(select([published], saved, [[published, verified]]).state).toBe('changed');
  expect(select([mini], pin, [[mini, verified]]).state).toBe('changed');
  expect(select([published], null, [[published, verified]])).toEqual({
    state: 'ready',
    host: published,
    binding: pin,
  });
  const updated = { ...published, sourceId: 'next' };
  expect(select([updated], pin, [[updated, verified]]).state).toBe('ready');
});

it('never guesses a target from partial, empty or ambiguous inventory', () => {
  expect(select([], null, []).state).toBe('choose');
  expect(select([mini], null, [[mini, verified]], false).state).toBe('unavailable');
  expect(
    select([mini, other], null, [
      [mini, verified],
      [other, { state: 'verified', identity: 'peer-two' }],
    ]).state,
  ).toBe('choose');
  expect(
    select([mini, { ...other, status: 'unavailable' }], null, [[mini, verified]]).state,
  ).not.toBe('ready');
  expect(select([mini, mini], saved, [[mini, verified]]).state).toBe('unverified');
});

it('keeps a saved Mac through restarts and renames, irrespective of other peers', () => {
  const renamed = { ...mini, label: 'Renamed', runtimeId: 'restarted' };
  expect(select([other, renamed], saved, [[renamed, verified]], false)).toEqual({
    state: 'ready',
    host: renamed,
    binding: saved,
  });
});

it('never replaces a missing or offline saved host with another eligible host', () => {
  expect(select([other], saved, [[other, verified]], false).state).toBe('unavailable');
  expect(select([other], saved, [[other, verified]]).state).toBe('revoked');
  for (const state of ['revoked', 'unavailable', 'unverified'] as const) {
    expect(
      select([mini, other], saved, [
        [mini, { state }],
        [other, verified],
      ]).state,
    ).toBe(state);
  }
});

it.each(['missing', 'incompatible', 'disabled', 'unavailable', 'unverified'] as const)(
  'reports %s on a saved host even with a second healthy peer',
  (status) => {
    expect(select([{ ...mini, status }, other], saved, [[other, verified]]).state).toBe(status);
  },
);

it('refuses changed pairings and replaced devices even when a new grant is valid', () => {
  for (const patch of [
    { installationId: 'replacement' },
    { pairedDeviceId: 'replacement' },
    { pairingRevision: 13 },
  ]) {
    const host = { ...mini, ...patch };
    expect(select([host], saved, [[host, verified]]).state).toBe('changed');
  }
  expect(select([mini], saved, [[mini, { ...verified, identity: 'peer-two' }]]).state).toBe(
    'changed',
  );
});

it('fails closed on malformed preferences and incomplete peer identities', () => {
  for (const invalid of [
    undefined,
    false,
    [],
    {},
    { ...saved, id: 'local' },
    { ...saved, identity: '' },
    { ...saved, installationId: null },
    { ...saved, pairedDeviceId: null },
    { ...saved, pairingRevision: 12.5 },
    { ...saved, address: 'spoof' },
    { ...saved, pluginKey: 'other.agent-productivity-hq' },
  ]) {
    expect(select([mini], invalid, [[mini, verified]]).state).toBe('unverified');
  }
  for (const field of ['installationId', 'pairedDeviceId', 'pairingRevision'] as const) {
    const host = { ...mini, [field]: null };
    expect(select([host], null, [[host, verified]]).state).toBe('unverified');
  }
});
