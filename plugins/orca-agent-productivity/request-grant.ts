import { randomUUID, sign, verify, type KeyObject } from 'node:crypto';
import {
  DEADLINE_MS,
  operation,
  REQUEST_LIMIT,
  type Operation,
} from '../../src/shared/orca-request.ts';

// Bind each action to the locally checked devices and installed build.
// A signature proves possession only. Host approval is a separate gate.
type Target = { hostId: string; viewerId: string; version: string };
const validate = (request: unknown) =>
  operation(request, {
    panel: { id: 'private-channel', contributionId: 'hq', surface: 'panel' },
    signal: new AbortController().signal,
  });

function message(target: Target, challenge: string, request: Operation) {
  return Buffer.from(
    JSON.stringify([
      'agent-hq/orca/v1',
      target.hostId,
      target.viewerId,
      target.version,
      challenge,
      request,
    ]),
  );
}

export function signOperation(target: Target, challenge: string, input: unknown, key: KeyObject) {
  if (
    key.type !== 'private' ||
    key.asymmetricKeyType !== 'ed25519' ||
    typeof challenge !== 'string' ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(challenge)
  )
    throw new Error();
  const request = validate(input);
  const signature = sign(null, message(target, challenge, request), key).toString('base64url');
  const frame = { challenge, request, signature };
  if (Buffer.byteLength(JSON.stringify(frame)) > REQUEST_LIMIT) throw new Error();
  return frame;
}

// One grant per device approval. Outstanding challenges are memory-only and
// disappear on restart, disconnect or revocation. Never retry a consumed action.
export function createRequestGrant(target: Target, viewerKey: KeyObject, now = Date.now) {
  if (viewerKey.type !== 'public' || viewerKey.asymmetricKeyType !== 'ed25519') throw new Error();
  const binding = { ...target };
  const pending = new Map<string, number>();
  let revoked = false;
  return {
    revoke() {
      revoked = true;
      pending.clear();
    },
    challenge() {
      const t = now();
      for (const [id, expires] of pending) if (expires <= t) pending.delete(id);
      if (revoked || pending.size >= 64) throw new Error();
      const challenge = randomUUID();
      pending.set(challenge, t + DEADLINE_MS);
      return challenge;
    },
    consume(frame: unknown) {
      if (
        revoked ||
        !frame ||
        typeof frame !== 'object' ||
        Array.isArray(frame) ||
        Object.keys(frame).length !== 3 ||
        !Object.hasOwn(frame, 'challenge') ||
        !Object.hasOwn(frame, 'request') ||
        !Object.hasOwn(frame, 'signature') ||
        Buffer.byteLength(JSON.stringify(frame)) > REQUEST_LIMIT
      )
        throw new Error();
      const { challenge, signature, request } = frame as Record<string, unknown>;
      if (
        typeof challenge !== 'string' ||
        typeof signature !== 'string' ||
        !/^[\w-]{86}$/.test(signature)
      )
        throw new Error();
      const expires = pending.get(challenge);
      if (expires === undefined || !pending.delete(challenge) || now() >= expires)
        throw new Error();
      const checked = validate(request);
      const bytes = Buffer.from(signature, 'base64url');
      if (
        bytes.toString('base64url') !== signature ||
        !verify(null, message(binding, challenge, checked), viewerKey, bytes)
      )
        throw new Error();
      return checked;
    },
  };
}

function date(value: unknown) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

// Standalone HQ normally omits version (the bridge checks health). Keep the
// worker dependency-free and require its bootstrap fields in that case.
export function validBootstrap(reply: { status: number; body: string }, version: string) {
  if (reply.status !== 200 || !version) return false;
  try {
    const data: unknown = JSON.parse(reply.body);
    // HQ emits compact JSON. Reject duplicate keys in the inner body too.
    if (
      !data ||
      typeof data !== 'object' ||
      Array.isArray(data) ||
      JSON.stringify(data) !== reply.body ||
      'paseoManaged' in data
    )
      return false;
    if ('version' in data) return data.version === version;
    const { setupComplete, timezone, today, lookbackStart, issues, githubLogin, greetingName } =
      data as Record<string, unknown>;
    return (
      typeof setupComplete === 'boolean' &&
      typeof timezone === 'string' &&
      !!timezone.trim() &&
      date(today) &&
      date(lookbackStart) &&
      (githubLogin == null || typeof githubLogin === 'string') &&
      (greetingName == null || typeof greetingName === 'string') &&
      Array.isArray(issues) &&
      issues.every((issue) => {
        if (!issue || typeof issue !== 'object' || Array.isArray(issue)) return false;
        const { kind, id, label } = issue;
        return (
          (kind === undefined || ['source', 'account', 'repo'].includes(kind)) &&
          (id === undefined || typeof id === 'string') &&
          (label === undefined || typeof label === 'string')
        );
      })
    );
  } catch {
    return false;
  }
}
