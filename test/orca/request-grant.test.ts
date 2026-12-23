import { generateKeyPairSync } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  createRequestGrant,
  signOperation,
} from '../../plugins/orca-agent-productivity/request-grant.ts';
const viewer = generateKeyPairSync('ed25519');
const intruder = generateKeyPairSync('ed25519');
const operation = { method: 'POST', url: '/api/refresh', body: '{"sources":["codex"]}' };
const target = { hostId: 'nHost', viewerId: 'nViewer', version: '1.8.0' };
function fixture() {
  let now = 0;
  const grant = createRequestGrant(target, viewer.publicKey, () => now);
  const challenge = grant.challenge();
  const signed = signOperation(target, challenge, operation, viewer.privateKey);
  return {
    grant,
    challenge,
    signed,
    expire: () => {
      now = 120000;
    },
  };
}
it('binds an approved worker to a single action and consumes it once', () => {
  const { grant, signed } = fixture();
  expect(grant.consume(signed)).toEqual(operation);
  expect(() => grant.consume(signed)).toThrow();
});
it('rejects an unsigned change, another viewer, a re-targeted action and an old build', () => {
  for (const changed of [{ viewerId: 'nOther' }, { hostId: 'nOther' }, { version: '1.7.9' }]) {
    const { grant, challenge } = fixture();
    const wrong = signOperation({ ...target, ...changed }, challenge, operation, viewer.privateKey);
    expect(() => grant.consume(wrong)).toThrow();
  }
  const { grant, challenge, signed } = fixture();
  expect(() =>
    grant.consume(signOperation(target, challenge, operation, intruder.privateKey)),
  ).toThrow();
  const second = fixture();
  expect(() =>
    second.grant.consume({ ...second.signed, request: { ...operation, url: '/api/setup/reset' } }),
  ).toThrow();
  expect(() => second.grant.consume(signed)).toThrow();
});
it('rejects expired grants, revoked grants and unexpected routing or control fields', () => {
  const { grant, expire, signed } = fixture();
  expire();
  expect(() => grant.consume(signed)).toThrow();
  const b = fixture();
  b.grant.revoke();
  expect(() => b.grant.consume(b.signed)).toThrow();
  expect(() => b.grant.challenge()).toThrow();
  const c = fixture();
  expect(() => c.grant.consume({ ...c.signed, address: 'elsewhere' })).toThrow();
  expect(() =>
    signOperation(target, c.challenge, { method: 'GET', url: '/api/health' }, viewer.privateKey),
  ).toThrow();
});

it('limits challenges to 64 and expires them at the request deadline', () => {
  let now = 0;
  const grant = createRequestGrant(target, viewer.publicKey, () => now);
  const challenges = Array.from({ length: 64 }, () => grant.challenge());
  expect(new Set(challenges).size).toBe(64);
  expect(() => grant.challenge()).toThrow();
  now = 114_999;
  const sign = (i: number) => signOperation(target, challenges[i]!, operation, viewer.privateKey);
  expect(grant.consume(sign(63))).toEqual(operation);
  now++;
  expect(() => grant.consume(sign(0))).toThrow();
  expect(grant.challenge()).toBeTruthy();
});

it('includes signature and JSON escaping in the frame limit and signs the complete body', () => {
  const { grant, challenge } = fixture();
  const sign = (size: number) =>
    signOperation(
      target,
      challenge,
      { ...operation, body: JSON.stringify('x'.repeat(size)) },
      viewer.privateKey,
    );
  const available = 65536 - Buffer.byteLength(JSON.stringify(sign(0)));
  const signed = sign(available);
  expect(Buffer.byteLength(JSON.stringify(signed))).toBe(65536);
  expect(() => sign(available + 1)).toThrow();
  expect(() => grant.consume({ ...signed, request: operation })).toThrow();
  expect(() => grant.consume(signed)).toThrow();
});
