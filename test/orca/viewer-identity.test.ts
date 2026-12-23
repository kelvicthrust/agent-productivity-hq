import assert from 'node:assert/strict';
import { createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { it } from 'vitest';
import {
  fingerprint,
  type SecretStore,
  viewerIdentity,
} from '../../plugins/orca-agent-productivity/viewer-identity.ts';

function fixture() {
  const values = new Map<string, string>();
  const calls: string[] = [];
  const store: SecretStore = {
    async protection() {
      calls.push('protection');
      return true;
    },
    async get(key) {
      calls.push('get');
      return values.get(key) ?? null;
    },
    async set(key, value) {
      calls.push('set');
      values.set(key, value);
    },
  };
  return { store, values, calls };
}

it('creates one signing key across concurrent adapters and reloads it', async () => {
  const { store, values, calls } = fixture();
  const [first, second] = await Promise.all([viewerIdentity(store), viewerIdentity({ ...store })]);
  const loaded = await viewerIdentity(store);
  assert.equal(values.size, 1);
  assert.equal(calls.filter((call) => call === 'set').length, 1);
  assert.equal(first.publicKey, second.publicKey);
  assert.equal(first.publicKey, loaded.publicKey);
  assert.equal(loaded.privateKey.asymmetricKeyType, 'ed25519');
  const key = createPublicKey(loaded.privateKey);
  assert.equal(key.export({ type: 'spki', format: 'der' }).toString('base64url'), first.publicKey);
  const message = Buffer.from('mock challenge');
  assert.ok(verify(null, message, key, sign(null, message, first.privateKey)));
});

it('requires affirmative protection on every call, including after a successful load', async () => {
  const { store, calls } = fixture();
  await viewerIdentity(store);
  calls.length = 0;
  for (const status of [false, undefined, null, 'true', 1]) {
    store.protection = async () => status as boolean;
    await assert.rejects(viewerIdentity(store));
  }
  assert.deepEqual(calls, []);
});

it('stops before writing or reading back if protection disappears', async () => {
  for (const stop of ['get', 'set'] as const) {
    const { store, calls } = fixture();
    store.protection = async () => !calls.includes(stop);
    await assert.rejects(viewerIdentity(store));
    assert.deepEqual(calls, stop === 'get' ? ['get'] : ['get', 'set']);
  }
});

it('refuses to return a key when protection is lost during a read', async () => {
  const { store, calls } = fixture();
  await viewerIdentity(store);
  calls.length = 0;
  store.protection = async () => !calls.includes('get');
  await assert.rejects(viewerIdentity(store));
  assert.deepEqual(calls, ['get']);
});

it('rejects malformed and wrong-algorithm secrets without replacing them', async () => {
  const { store, calls } = fixture();
  const pkcs8 = { type: 'pkcs8', format: 'der' } as const;
  const wrong = generateKeyPairSync('x25519').privateKey.export(pkcs8).toString('base64url');
  const valid = generateKeyPairSync('ed25519').privateKey.export(pkcs8).toString('base64url');
  for (const value of [undefined, false, '', 'A'.repeat(64), wrong, valid + '=', valid + 'AA']) {
    store.get = async () => value as string;
    await assert.rejects(viewerIdentity(store));
  }
  assert.ok(!calls.includes('set'));
});

it('rejects missing or substituted readback without trying a second write', async () => {
  const other = generateKeyPairSync('ed25519')
    .privateKey.export({ type: 'pkcs8', format: 'der' })
    .toString('base64url');
  for (const replacement of [null, 'corrupt', other]) {
    const { store, calls } = fixture();
    store.get = async () => (calls.includes('set') ? replacement : null);
    await assert.rejects(viewerIdentity(store));
    assert.equal(calls.filter((call) => call === 'set').length, 1);
  }
});

it('discards store errors and recovers an interrupted write on the next queued call', async () => {
  const { store, calls } = fixture();
  const sanitized = (error: Error) =>
    error.message === 'Viewer identity unavailable.' && error.cause === undefined;
  for (const method of ['protection', 'get'] as const) {
    const broken = {
      ...store,
      [method]: async () => {
        throw new Error('sensitive store detail');
      },
    };
    await assert.rejects(viewerIdentity(broken), sanitized);
  }
  const interrupted = viewerIdentity({
    ...store,
    async set(key, value) {
      await store.set(key, value);
      throw new Error(value);
    },
  });
  const retry = viewerIdentity(store);
  await assert.rejects(interrupted, sanitized);
  await retry;
  assert.equal(calls.filter((call) => call === 'set').length, 1);
});

// RFC 8032 test 1 public key in the pilot's SPKI encoding.
const publicKey = 'MCowBQYDK2VwAyEA11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo';

it('fingerprints the DER bytes with the first 128 bits of SHA-256', () => {
  assert.equal(fingerprint(publicKey), '06E3 FD8F DA29 BB60 AB59 557D E61E DB0A');
});

it('rejects wrong algorithms, malformed DER, padding and noncanonical base64url aliases', () => {
  const wrong = generateKeyPairSync('x25519')
    .publicKey.export({ type: 'spki', format: 'der' })
    .toString('base64url');
  for (const value of [
    wrong,
    '',
    'A'.repeat(59),
    publicKey + '=',
    publicKey.replace('_', '/'),
    publicKey.slice(0, -1) + 'p',
    publicKey + 'AA',
  ]) {
    assert.throws(() => fingerprint(value));
  }
});
