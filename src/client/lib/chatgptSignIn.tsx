import { useEffect, useState } from 'react';
import { useChatgptConnect, useChatgptPoll, type Connected } from './accounts';
import { ApiRequestError } from './api';
import { useBootstrap } from './bootstrap';
import { formatWhen } from './format';
import { isOrcaPanel, remoteOrcaHost } from './orcaPanel';

interface Flow {
  loginId: string;
  authUrl: string | null;
  expires: string | null;
  deadline?: number;
}

export function signInCaption(local: string) {
  const host = remoteOrcaHost();
  return host ? `HQ uses the existing Codex sign-in on ${host} or signs Codex in there.` : local;
}

export function onDataMac(message: string) {
  const host = remoteOrcaHost();
  return host ? message.replaceAll(/this (?:computer|machine)/g, host) : message;
}

export function SignInInstructions({
  waiting,
  lost,
  code,
  id,
}: {
  waiting: { lost: string; body: string };
  lost: boolean;
  code: string | undefined;
  id: string;
}) {
  const host = remoteOrcaHost();
  return (
    <p id={id} className="text-caption text-ink-muted wrap-anywhere">
      {!host ? (
        lost ? (
          waiting.lost
        ) : (
          waiting.body
        )
      ) : lost ? (
        `A ChatGPT sign-in is waiting on ${host}. Cancel it or start again to sign Codex in on that Mac with a new code.`
      ) : (
        <>
          Open the ChatGPT sign-in page and enter this code to sign Codex in on {host}. Keep the
          code private.
          <code className="mt-2 block w-fit select-all rounded-sm border border-border bg-surface px-3 py-1.5 font-mono text-[20px] font-semibold leading-7 tracking-[0.12em] text-ink">
            {code}
          </code>
        </>
      )}
    </p>
  );
}

// The initiating row alone can display the offer. The server remains authoritative for connection status.
export function useChatgptSignIn(fallback: string, onExisting?: () => void) {
  const bootstrap = useBootstrap().data;
  const connect = useChatgptConnect();
  const [flow, setFlow] = useState<Flow | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const poll = useChatgptPoll(flow?.loginId ?? null);
  const pollState = flow === null ? null : poll.isError ? 'error' : (poll.data?.state ?? 'pending');
  const outcome = pollState === null || pollState === 'pending' ? null : pollState;
  const remote = remoteOrcaHost();
  const { reset, data } = connect;

  // Drop the device response on completion or expiry, even when polling stalls. Keep the login ID
  // for the final poll, which may still confirm a successful sign-in.
  useEffect(() => {
    if (!remote || !data) return;
    if (!flow?.deadline || outcome !== null) {
      reset();
      return;
    }
    const timer = window.setTimeout(reset, flow.deadline - Date.now());
    return () => window.clearTimeout(timer);
  }, [remote, data, flow, outcome, reset]);

  function started(answer: Connected) {
    if (answer.mode === 'existing') {
      onExisting?.();
      return;
    }
    const { loginId, expiresAt } = answer;
    const expires = expiresAt
      ? formatWhen(
          expiresAt,
          bootstrap ? { timeZone: bootstrap.timezone, today: bootstrap.today } : {},
        )
      : null;
    if (remote) {
      const deadline = expiresAt ? Date.parse(expiresAt) : NaN;
      if (answer.mode === 'device' && answer.verificationUri && loginId && deadline > Date.now()) {
        setFlow({ loginId, authUrl: answer.verificationUri, expires, deadline });
      } else {
        setProblem(`Couldn’t start device sign-in on ${remote}. Try connecting again.`);
      }
    } else if (answer.mode === 'browser' && loginId) {
      const authUrl = answer.authUrl?.startsWith('https://') ? answer.authUrl : null;
      setFlow({ loginId, authUrl, expires });
      if (authUrl && !isOrcaPanel()) window.open(authUrl, '_blank', 'noopener,noreferrer');
    } else {
      setProblem(fallback);
    }
  }

  function connectNow() {
    if (connect.isPending) return;
    setProblem(null);
    setFlow(null);
    connect.mutate(undefined, {
      onSuccess: started,
      onError: (error) =>
        setProblem(
          onDataMac(error instanceof ApiRequestError && error.message ? error.message : fallback),
        ),
    });
  }

  const code =
    remote && flow && data?.loginId === flow.loginId && pollState === 'pending'
      ? (data.userCode ?? undefined)
      : undefined;
  const lost = !flow || pollState !== 'pending' || (!!remote && !code);
  return {
    flow,
    lost,
    code,
    poll,
    pollState,
    outcome,
    problem,
    setProblem,
    connecting: connect.isPending,
    connectNow,
    clearFlow: () => setFlow(null),
  };
}
