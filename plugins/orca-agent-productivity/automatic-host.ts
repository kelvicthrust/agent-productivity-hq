import { grantSlot } from './remembered-access.ts';
import { viewerKeySlot } from './viewer-identity.ts';

export const selectionSlot = 'selected-mac-v1';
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
export async function automaticViewer(ports: Eligibility, signal: AbortSignal) {
  async function pristine() {
    return (
      !signal.aborted &&
      (await ports.read(sharingSlot)) === null &&
      (await ports.read(selectionSlot)) === null &&
      (await ports.protection()) === true &&
      (await ports.get(grantSlot)) === null &&
      (await ports.get(viewerKeySlot)) === null
    );
  }
  try {
    if (!(await pristine()) || !(await ports.noPairings(signal))) return null;
    const peers = await ports.devices();
    if (peers.length !== 1 || !(await pristine()) || signal.aborted) return null;
    return peers[0]!.id;
  } catch {
    return null;
  }
}
