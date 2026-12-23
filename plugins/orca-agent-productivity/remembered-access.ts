import { fingerprint, type SecretStore } from './viewer-identity.ts';
import type { ViewerTicket } from './device.ts';

export const grantSlot = 'approved-viewer-v1';
const revoked = 'revoked';
export type Grant = { ticket: ViewerTicket; publicKey: string };
export function sameDevice(a: ViewerTicket, b: ViewerTicket) {
  return a.viewerId === b.viewerId && a.hostId === b.hostId && a.userId === b.userId;
}

// The private host authorization is distinct from the viewing panel's preferred machine.
// Persist one complete record or a tombstone, never a partially populated permission.
export type HostStore = SecretStore & {
  enabled(): Promise<boolean>;
  mark(enabled: boolean): Promise<void>;
};
export function accessStore(store: HostStore) {
  let queue = Promise.resolve();
  function serial<T>(action: () => Promise<T>) {
    const task = queue.then(action);
    queue = task.then(
      () => {},
      () => {},
    );
    return task;
  }
  // The opt-in marker is cleared first, even if protected storage is locked.
  // A partial approval or a failed secrets deletion cannot revive an old grant.
  async function mark(enabled: boolean) {
    await store.mark(enabled);
    if ((await store.enabled()) !== enabled) throw Error();
  }
  function save(value: string, stillValid: () => boolean = () => true) {
    return serial(async () => {
      let failed = false;
      try {
        await mark(false);
      } catch {
        if (value !== revoked) throw Error();
        failed = true;
      }
      if ((await store.protection()) !== true || !stillValid()) throw Error();
      await store.set(grantSlot, value);
      if ((await store.get(grantSlot)) !== value || !stillValid()) throw Error();
      if (value !== revoked) await mark(true);
      if (failed) throw Error();
    });
  }
  return {
    read: () =>
      serial(async (): Promise<Grant | null> => {
        if ((await store.enabled()) !== true) return null;
        if ((await store.protection()) !== true) throw Error();
        const text = await store.get(grantSlot);
        if (text === null || text === revoked) return null;
        if (typeof text !== 'string' || text.length > 1024) throw Error();
        const data = JSON.parse(text);
        const { ticket, publicKey } = data;
        const id = (s: unknown) => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s);
        if (
          Object.keys(data).length !== 2 ||
          Object.keys(ticket).length !== 3 ||
          !id(ticket.hostId) ||
          !id(ticket.viewerId) ||
          ticket.hostId === ticket.viewerId ||
          !Number.isSafeInteger(ticket.userId) ||
          ticket.userId <= 0 ||
          typeof publicKey !== 'string'
        )
          throw Error();
        fingerprint(publicKey);
        return { ticket, publicKey };
      }),
    approve: (grant: Grant, stillValid: () => boolean) => save(JSON.stringify(grant), stillValid),
    revoke: () => save(revoked),
  };
}
