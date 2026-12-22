import { parseAccount, parseDeviceLoginOffer, parseLoginOffer } from './parse.ts';
import type { LaunchAppServer } from './ports.ts';
import {
  failureOf,
  openSession,
  type Failure,
  type RpcSession,
  type SessionOptions,
} from './rpc.ts';

// Codex owns the browser callback or device polling and token storage. HQ keeps the child
// until sign-in ends (success, refusal, timeout or cancellation) and closes it in each case.
export const LOGIN_WAIT_MS = 10 * 60_000;

export type LoginOutcome = 'connected' | 'failed' | 'expired' | 'cancelled';
export type LoginMode = 'browser' | 'device';

interface LoginHandle {
  readonly done: Promise<LoginOutcome>;
  cancel(): void;
}

export type LoginFlow = LoginHandle &
  (
    | { mode: 'browser'; authUrl: string }
    | { mode: 'device'; authUrl: null; userCode: string; verificationUri: string }
  );

export type LoginStart =
  | { kind: 'started'; flow: LoginFlow }
  | { kind: 'existing' }
  | { kind: 'absent' }
  | { kind: 'failed'; why: Failure };

export interface LoginOptions extends SessionOptions {
  mode?: LoginMode;
  waitMs?: number;
}

export async function startChatgptLogin(
  launch: LaunchAppServer,
  options: LoginOptions = {},
): Promise<LoginStart> {
  const opened = await openSession(launch, options);
  if (opened.kind === 'absent') return { kind: 'absent' };
  if (opened.kind === 'failed') return { kind: 'failed', why: opened.why };
  const { session } = opened;
  let waiting = false;
  try {
    const account = await session.call('account/read', { refreshToken: false });
    if (options.proceed?.() === false) return { kind: 'failed', why: 'closed' };
    const current = account.kind === 'result' ? parseAccount(account.result) : null;
    if (current === 'chatgpt') return { kind: 'existing' };
    const mode = options.mode ?? 'browser';
    // Never initiate a remote login when the check for an existing sign-in failed.
    if (mode === 'device' && current === null)
      return { kind: 'failed', why: failureOf(account) ?? 'error' };

    const started = await session.call('account/login/start', {
      type: mode === 'device' ? 'chatgptDeviceCode' : 'chatgpt',
    });
    if (started.kind !== 'result') {
      return { kind: 'failed', why: failureOf(started) ?? 'error' };
    }
    const offer =
      mode === 'device' ? parseDeviceLoginOffer(started.result) : parseLoginOffer(started.result);
    if (offer === null) return { kind: 'failed', why: 'error' };

    const handle = waitForLogin(session, offer.loginId, mode, options.waitMs ?? LOGIN_WAIT_MS);
    waiting = true;
    return {
      kind: 'started',
      flow:
        'userCode' in offer
          ? {
              ...handle,
              mode: 'device',
              authUrl: null,
              userCode: offer.userCode,
              verificationUri: offer.verificationUri,
            }
          : { ...handle, mode: 'browser', authUrl: offer.authUrl },
    };
  } finally {
    if (!waiting) session.close();
  }
}

// Keep the offer (including a device code) out of the long-lived notification and cancellation handlers.
function waitForLogin(
  session: RpcSession,
  loginId: string,
  mode: LoginMode,
  waitMs: number,
): LoginHandle {
  let cancelled = false;
  const done = (async (): Promise<LoginOutcome> => {
    try {
      const ended = await session.waitForNotification(
        'account/login/completed',
        // Older browser flows can finish without an id. Device completions must identify this login.
        (params) =>
          params['loginId'] === loginId || (mode === 'browser' && params['loginId'] == null),
        waitMs,
      );
      if (cancelled) return 'cancelled';
      if (ended.kind === 'notification')
        return ended.params['success'] === true ? 'connected' : 'failed';
      return ended.kind === 'timeout' ? 'expired' : 'failed';
    } finally {
      session.close();
    }
  })();
  return {
    done,
    cancel() {
      cancelled = true;
      session.close();
    },
  };
}
