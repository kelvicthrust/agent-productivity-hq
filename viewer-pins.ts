import { isDeepStrictEqual } from 'node:util';
import { selectionSlot, pinsSlot } from './automatic-host.ts';
import type { Pairing } from './discovery.ts';
import { isBinding, type OrcaBinding } from './selection.ts';

// Pins for the data Macs this Mac views, one per pairing. The older single-choice
// slot counts as one more pin. It is read in place, never copied or written.
export { pinsSlot };
// Bounds what is parsed and stored, without fixing a number of Macs.
const BYTE_LIMIT = 256 * 1024;

type Storage = {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
};

function bounded(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value)) <= BYTE_LIMIT;
}

// A pairing, install, device and Tailscale identity each belong to one pin.
function overlaps(a: OrcaBinding, b: OrcaBinding) {
  return (
    a.id.toLowerCase() === b.id.toLowerCase() ||
    a.installationId === b.installationId ||
    a.pairedDeviceId === b.pairedDeviceId ||
    a.identity === b.identity
  );
}

// Add a pin without ever replacing one or sharing any part of it.
function add(pins: OrcaBinding[], pin: OrcaBinding) {
  const kept = pins.find((other) => other.id === pin.id);
  if (kept) {
    if (!isDeepStrictEqual(kept, pin)) throw Error();
    return pins;
  }
  if (pins.some((other) => overlaps(other, pin))) throw Error();
  return [...pins, pin];
}

// Both slots, fresh. Anything malformed or conflicting rejects the whole read.
async function load(storage: Storage): Promise<{ stored: OrcaBinding[]; pins: OrcaBinding[] }> {
  const [legacy, value] = await Promise.all([storage.get(selectionSlot), storage.get(pinsSlot)]);
  const stored: unknown = value === null ? [] : value;
  if (!Array.isArray(stored) || !bounded(stored) || !stored.every(isBinding)) throw Error();
  if (stored.some((pin, i) => stored.slice(i + 1).some((other) => overlaps(pin, other))))
    throw Error();
  if (legacy === null || legacy === 'local') return { stored, pins: stored };
  if (!isBinding(legacy)) throw Error();
  return { stored, pins: add(stored, legacy) };
}

// One writer per worker, so two targets cannot overwrite each other's new pin.
let writing = Promise.resolve();

function keep(storage: Storage, pin: OrcaBinding) {
  const result = writing.then(async () => {
    const { stored, pins } = await load(storage);
    // Already pinned, in either slot.
    if (add(pins, pin) === pins) return;
    const next = [...stored, pin];
    if (!bounded(next)) throw Error();
    await storage.set(pinsSlot, next);
    if (!isDeepStrictEqual(await storage.get(pinsSlot), next)) throw Error();
  });
  writing = result.catch(() => {});
  return result;
}

export function viewerPins(storage: Storage) {
  return {
    forTarget(target: Pairing) {
      const listed = { ...target };
      return {
        // An old pairing may have disappeared from Orca while its host still
        // has a grant. Check the resolved identity before sending a challenge.
        async inspect(identity: string) {
          const { pins } = await load(storage);
          if (pins.some((pin) => pin.identity === identity && pin.id !== listed.id))
            return 'conflict' as const;
          return pins.length ? ('existing' as const) : ('fresh' as const);
        },
        async read(): Promise<unknown> {
          const { pins } = await load(storage);
          return (
            pins.find((pin) => pin.id === listed.id) ??
            // Another pairing already holds this Mac. Return its pin so the viewer
            // refuses before contacting anything, rather than treating this as new.
            pins.find(
              (pin) =>
                pin.installationId === listed.installationId ||
                pin.pairedDeviceId === listed.pairedDeviceId,
            ) ??
            null
          );
        },
        async save(binding: OrcaBinding) {
          // A target can only pin itself, exactly as it was listed.
          if (
            !isBinding(binding) ||
            binding.id !== listed.id ||
            binding.installationId !== listed.installationId ||
            binding.pairedDeviceId !== listed.pairedDeviceId ||
            binding.pairingRevision !== listed.pairingRevision
          )
            throw Error();
          await keep(storage, { ...binding });
        },
      };
    },
  };
}
