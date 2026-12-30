import { createPublicKey, sign, verify, type KeyObject } from 'node:crypto';
import { fingerprint } from './viewer-identity.ts';

export type Enrollment = {
  version: string;
  hostId: string;
  viewerId: string;
  publicKey: string;
  attempt: string;
  nonce: string;
};

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
}

// The paired Orca reader gets only the challenge. The independently reached
// viewer has to sign it along with a fresh probe from the private return path.
export function enrollmentLine(attempt: string, nonce: string) {
  if (!isUuid(attempt) || !isUuid(nonce)) throw Error();
  return 'hq-enroll-v1 ' + attempt + ' ' + nonce;
}

function message(input: Enrollment, probe: string) {
  const { version, hostId, viewerId, publicKey, attempt, nonce } = input;
  if (
    !isUuid(probe) ||
    !isUuid(attempt) ||
    !isUuid(nonce) ||
    !version ||
    !hostId ||
    !viewerId ||
    hostId === viewerId
  )
    throw Error();
  return Buffer.from(
    JSON.stringify([
      'agent-hq/orca/enrollment/v1',
      version,
      hostId,
      viewerId,
      publicKey,
      attempt,
      nonce,
      probe,
    ]),
  );
}

export function signEnrollment(input: Enrollment, probe: string, privateKey: KeyObject) {
  if (
    privateKey.type !== 'private' ||
    privateKey.asymmetricKeyType !== 'ed25519' ||
    createPublicKey(privateKey).export({ type: 'spki', format: 'der' }).toString('base64url') !==
      input.publicKey
  )
    throw Error();
  return sign(null, message(input, probe), privateKey).toString('base64url');
}

export function verifyEnrollment(input: Enrollment, probe: string, signature: unknown): boolean {
  try {
    if (typeof signature !== 'string' || !/^[\w-]{86}$/.test(signature)) return false;
    fingerprint(input.publicKey);
    const key = createPublicKey({
      type: 'spki',
      format: 'der',
      key: Buffer.from(input.publicKey, 'base64url'),
    });
    const bytes = Buffer.from(signature, 'base64url');
    return (
      bytes.toString('base64url') === signature && verify(null, message(input, probe), key, bytes)
    );
  } catch {
    return false;
  }
}
