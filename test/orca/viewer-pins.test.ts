import { expect, it, vi } from 'vitest';
import { selectionSlot } from '../../plugins/orca-agent-productivity/automatic-host.ts';
import type { Pairing } from '../../plugins/orca-agent-productivity/discovery.ts';
import { pinsSlot, viewerPins } from '../../plugins/orca-agent-productivity/viewer-pins.ts';

function memory(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: vi.fn(async (key: string): Promise<unknown> => structuredClone(data.get(key) ?? null)),
    set: vi.fn(async (key: string, value: unknown) => {
      data.set(key, structuredClone(value));
    }),
  };
}

function paired(n: number) {
  const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const shared = {
    id,
    pairingRevision: 1,
    pairedDeviceId: 'device-' + n,
    installationId: 'install-' + n,
  };
  const target: Pairing = { ...shared, label: 'Mac', runtimeId: null, tailnetHost: null };
  return { target, binding: { ...shared, identity: 'node-' + n } };
}
const one = paired(1);
const two = paired(2);

it('keeps every pin when many Macs save at once, without a host limit', async () => {
  const storage = memory();
  const pins = viewerPins(storage);
  const macs = Array.from({ length: 24 }, (_, n) => paired(n));
  expect(await pins.forTarget(one.target).read()).toBeNull();
  expect(storage.set).not.toHaveBeenCalled();
  await Promise.all(macs.map((mac) => pins.forTarget(mac.target).save(mac.binding)));
  for (const mac of macs)
    expect(await viewerPins(storage).forTarget(mac.target).read()).toEqual(mac.binding);
  expect(storage.data.get(pinsSlot)).toHaveLength(macs.length);
  expect(storage.set.mock.calls.every(([key]) => key === pinsSlot)).toBe(true);
});

it('reads the original choice from its own slot without copying or writing it', async () => {
  const storage = memory({ [selectionSlot]: one.binding });
  const pins = viewerPins(storage);
  expect(await pins.forTarget(two.target).read()).toBeNull();
  expect(await pins.forTarget(one.target).read()).toEqual(one.binding);
  await pins.forTarget(one.target).save(one.binding);
  expect(storage.set).not.toHaveBeenCalled();
  await pins.forTarget(two.target).save(two.binding);
  expect(storage.data.get(selectionSlot)).toEqual(one.binding);
  expect(storage.data.get(pinsSlot)).toEqual([two.binding]);
  expect(await pins.forTarget(one.target).read()).toEqual(one.binding);
  expect(storage.set.mock.calls.every(([key]) => key === pinsSlot)).toBe(true);
  // A This Mac choice already in the older slot leaves the newer pins usable.
  storage.data.set(selectionSlot, 'local');
  expect(await pins.forTarget(two.target).read()).toEqual(two.binding);
});

it.each(['installationId', 'pairedDeviceId', 'identity'] as const)(
  'never gives a second pairing the %s of a pinned Mac',
  async (field) => {
    for (const slot of [selectionSlot, pinsSlot]) {
      const storage = memory({ [slot]: slot === pinsSlot ? [one.binding] : one.binding });
      const binding = { ...two.binding, [field]: one.binding[field] };
      const target = { ...two.target };
      if (field !== 'identity') target[field] = one.binding[field];
      const pin = viewerPins(storage).forTarget(target);
      await expect(pin.save(binding)).rejects.toThrow();
      // The viewer gets another pairing's pin, so it refuses before any contact.
      // A Tailscale identity is not listed, so that overlap is only caught on save.
      expect(await pin.read()).toEqual(field === 'identity' ? null : one.binding);
      expect(storage.set).not.toHaveBeenCalled();
    }
  },
);

it('never replaces a pin or saves a binding for another listing', async () => {
  const storage = memory();
  const pins = viewerPins(storage);
  const pin = pins.forTarget(one.target);
  await pin.save(one.binding);
  await pin.save(one.binding);
  await expect(pin.save({ ...one.binding, identity: 'node-9' })).rejects.toThrow();
  await expect(
    pins
      .forTarget({ ...one.target, pairingRevision: 2 })
      .save({ ...one.binding, pairingRevision: 2 }),
  ).rejects.toThrow();
  await expect(pin.save(two.binding)).rejects.toThrow();
  expect(await pin.read()).toEqual(one.binding);
  expect(storage.set).toHaveBeenCalledOnce();
});

it.each([
  { [pinsSlot]: {} },
  { [pinsSlot]: [null] },
  { [pinsSlot]: [{ ...one.binding, extra: true }] },
  { [pinsSlot]: [one.binding, one.binding] },
  { [pinsSlot]: [one.binding, { ...two.binding, identity: one.binding.identity }] },
  { [selectionSlot]: 'other' },
  { [selectionSlot]: { ...one.binding, pairingRevision: 0 } },
  { [selectionSlot]: { ...one.binding, pairingRevision: 2 }, [pinsSlot]: [one.binding] },
])('rejects corrupt or conflicting storage without writing (%#)', async (initial) => {
  const storage = memory(initial);
  const pin = viewerPins(storage).forTarget(two.target);
  await expect(pin.read()).rejects.toThrow();
  await expect(pin.save(two.binding)).rejects.toThrow();
  expect(storage.set).not.toHaveBeenCalled();
});

it('fails on a lost read or unverified write and still accepts the next save', async () => {
  const storage = memory();
  const pin = viewerPins(storage).forTarget(one.target);
  storage.get.mockRejectedValueOnce(Error('private'));
  await expect(pin.read()).rejects.toThrow();
  storage.set.mockImplementationOnce(async () => {});
  await expect(pin.save(one.binding)).rejects.toThrow();
  await pin.save(one.binding);
  expect(await pin.read()).toEqual(one.binding);
});
