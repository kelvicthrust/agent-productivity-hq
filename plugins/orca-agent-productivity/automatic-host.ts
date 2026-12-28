import { grantSlot } from './remembered-access.ts';
import { viewerKeySlot } from './viewer-identity.ts';

export const selectionSlot = 'selected-mac-v1';
export const pinsSlot = 'viewer-mac-pins-v1';
export const sharingSlot = 'sharing-enabled-v1';

type Eligibility = {
  read(key: string): Promise<unknown>;
  get(key: string): Promise<string | null>;
  protection(): Promise<boolean>;
  noPairings(signal: AbortSignal): Promise<boolean>;
  devices(): Promise<{ id: string }[]>;
};

// Orca returns null for a key that has never been set. Explicit false means
// access was withdrawn or a save was interrupted. Neither permits enrollment.
// Several candidates are only an offer: the data host binds one after its proof.
export async function automaticViewer(ports: Eligibility, signal: AbortSignal) {
  async function pristine() {
    return (
      !signal.aborted &&
      (await ports.read(sharingSlot)) === null &&
      (await ports.read(selectionSlot)) === null &&
      (await ports.read(pinsSlot)) === null &&
      (await ports.protection()) === true &&
      (await ports.get(grantSlot)) === null &&
      (await ports.get(viewerKeySlot)) === null
    );
  }
  try {
    if (!(await pristine()) || !(await ports.noPairings(signal))) return null;
    const peers = await ports.devices();
    const ids = peers.map((peer) => peer.id);
    if (!ids.length || new Set(ids).size !== ids.length) return null;
    if (!(await pristine()) || signal.aborted) return null;
    return ids.length === 1 ? ids[0]! : ids;
  } catch {
    return null;
  }
}
