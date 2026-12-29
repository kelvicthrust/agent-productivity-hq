import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
} from 'node:crypto';

export type SecretStore = {
  protection(): Promise<boolean>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
};

export const viewerKeySlot = 'hq.viewer.ed25519.v1';
const pkcs8 = { type: 'pkcs8', format: 'der' } as const;
const spki = { type: 'spki', format: 'der' } as const;

async function requireProtection(store: SecretStore) {
  if ((await store.protection()) !== true) throw new Error();
}

async function loadIdentity(store: SecretStore) {
  try {
    await requireProtection(store);
    let encoded = await store.get(viewerKeySlot);
    if (encoded === null) {
      const { privateKey } = generateKeyPairSync('ed25519');
      encoded = privateKey.export(pkcs8).toString('base64url');
      await requireProtection(store);
      await store.set(viewerKeySlot, encoded);
      await requireProtection(store);
      if ((await store.get(viewerKeySlot)) !== encoded) throw new Error();
    }
    await requireProtection(store);

    // Node accepts alternate base64 spellings and DER with trailing bytes.
    if (typeof encoded !== 'string' || encoded.length !== 64) throw new Error();
    const privateKey = createPrivateKey({ ...pkcs8, key: Buffer.from(encoded, 'base64url') });
    if (
      privateKey.asymmetricKeyType !== 'ed25519' ||
      privateKey.export(pkcs8).toString('base64url') !== encoded
    )
      throw new Error();
    const publicKey = createPublicKey(privateKey).export(spki).toString('base64url');
    return { privateKey, publicKey };
  } catch {
    // A store exception may include the value passed to set().
    throw new Error('Viewer identity unavailable.');
  }
}

// Different adapters can wrap the same Orca slot. Serialize in this worker
// and retain neither a key nor a failed result between calls.
let pending = Promise.resolve();

export function viewerIdentity(
  store: SecretStore,
): Promise<{ privateKey: KeyObject; publicKey: string }> {
  const result = pending.then(() => loadIdentity(store));
  pending = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function fingerprint(publicKey: string): string {
  if (typeof publicKey !== 'string' || publicKey.length !== 59) throw new Error();
  const der = Buffer.from(publicKey, 'base64url');
  const key = createPublicKey({ ...spki, key: der });
  if (key.asymmetricKeyType !== 'ed25519' || key.export(spki).toString('base64url') !== publicKey)
    throw new Error();
  const hex = createHash('sha256').update(der).digest('hex').slice(0, 32).toUpperCase();
  return hex.match(/.{4}/g)!.join(' ');
}
