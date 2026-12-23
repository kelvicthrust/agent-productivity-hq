import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import {
  signEnrollment,
  verifyEnrollment,
  enrollmentLine,
  isUuid,
} from '../../plugins/orca-agent-productivity/enrollment.ts';

const pair = generateKeyPairSync('ed25519');
const publicKey = pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
const input = {
  version: '1.8.0',
  hostId: 'mini',
  viewerId: 'laptop',
  publicKey,
  attempt: randomUUID(),
  nonce: randomUUID(),
};
const probe = randomUUID();

it('only publishes an opaque attempt and public challenge to Orca', () => {
  expect(enrollmentLine(input.attempt, input.nonce)).toBe(
    'hq-enroll-v1 ' + input.attempt + ' ' + input.nonce,
  );
  for (const invalid of ['local', input.nonce + '\n', input.nonce.toUpperCase(), 1, null]) {
    expect(isUuid(invalid)).toBe(false);
    expect(() => enrollmentLine(input.attempt, invalid as string)).toThrow();
  }
});

it('binds proof to one enrollment, both devices, the callback and the exact viewer key', () => {
  const proof = signEnrollment(input, probe, pair.privateKey);
  expect(verifyEnrollment(input, probe, proof)).toBe(true);
  for (const key of Object.keys(input)) {
    expect(verifyEnrollment({ ...input, [key]: randomUUID() }, probe, proof)).toBe(false);
  }
  expect(verifyEnrollment(input, randomUUID(), proof)).toBe(false);
  for (const bad of [null, {}, proof + '=', proof + '\n', input.nonce])
    expect(verifyEnrollment(input, probe, bad)).toBe(false);
  expect(() => signEnrollment(input, probe, generateKeyPairSync('ed25519').privateKey)).toThrow();
});
