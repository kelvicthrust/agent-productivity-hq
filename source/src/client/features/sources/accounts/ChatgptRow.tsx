import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef } from 'react';
import { accountTag } from '../../../components/AccountCard';
import { Icon } from '../../../components/Icon';
import { StatusTag } from '../../../components/StatusTag';
import { useChatgptDisconnect, type Account } from '../../../lib/accounts';
import {
  onDataMac,
  signInCaption,
  SignInInstructions,
  useChatgptSignIn,
} from '../../../lib/chatgptSignIn';
import { SOURCES_COPY, STATUS_TEXT } from '../../../lib/copy';
import { remoteOrcaHost } from '../../../lib/orcaPanel';
import { invalidateServerState } from '../../../lib/queryClient';
import { ACCOUNTS_COPY } from './copy';
import { messageOf } from './data';
import { ROW, BUTTON, Alert } from './parts';
import { WRAPPING_LABEL } from '../../../lib/wrapLabel';

function SignInPanel({
  flow,
  code,
  lost,
  cancelling,
  starting,
  onCancel,
  onStartAgain,
}: {
  /** The sign-in this page started, or null for one the server has going that this page did not start. */
  flow: ReturnType<typeof useChatgptSignIn>['flow'];
  code: string | undefined;
  lost: boolean;
  cancelling: boolean;
  starting: boolean;
  onCancel: () => void;
  onStartAgain: () => void;
}) {
  const copy = ACCOUNTS_COPY.chatgpt;
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // The Connect button this replaced took the focus with it: land on the heading, so what to do next is read first.
  useEffect(() => heading.current?.focus(), []);
  const href = flow?.authUrl;
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      className="col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4"
    >
      <div className="flex flex-col gap-1">
        <h3
          ref={heading}
          id={headingId}
          tabIndex={-1}
          className="text-label font-semibold text-ink"
        >
          {copy.waiting.heading}
        </h3>
        <SignInInstructions
          waiting={copy.waiting}
          id={`${headingId}-instructions`}
          code={code}
          lost={lost}
        />
      </div>
      <p role="status" className="flex items-start gap-1.5 text-caption text-ink-muted">
        <Icon name="spinner" className="mt-px" />
        <span className="min-w-0">
          {STATUS_TEXT.waitingForSignIn}
          {flow?.expires && ` ${copy.waiting.expires(flow.expires)}`}
        </span>
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          label={cancelling ? copy.cancelling : copy.cancel}
          size="sm"
          variant="secondary"
          aria-busy={cancelling || undefined}
          aria-disabled={cancelling || undefined}
          className={BUTTON}
          onClick={() => {
            if (!cancelling) onCancel();
          }}
        />
        {lost ? (
          <Button
            label={starting ? copy.connecting : copy.startAgain}
            aria-describedby={remoteOrcaHost() ? `${headingId}-instructions` : undefined}
            size="sm"
            variant="primary"
            aria-busy={starting || undefined}
            aria-disabled={starting || undefined}
            className={BUTTON}
            onClick={() => {
              if (!starting) onStartAgain();
            }}
          />
        ) : (
          href && (
            <Button
              label={copy.waiting.open}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              icon={<Icon name="external" />}
              size="sm"
              variant="primary"
              className={WRAPPING_LABEL}
            />
          )
        )}
      </div>
    </div>
  );
}

export function ChatgptRow({ card }: { card: Account }) {
  const copy = ACCOUNTS_COPY.chatgpt;
  const toast = useToast();
  const client = useQueryClient();
  const host = remoteOrcaHost();
  const disconnect = useChatgptDisconnect();
  const captionId = useId();
  const { flow, lost, code, poll, pollState, outcome, problem, connecting, connectNow, clearFlow } =
    useChatgptSignIn(ACCOUNTS_COPY.fallback, () =>
      toast({ body: host ? `Using the existing Codex sign-in on ${host}.` : copy.toast.existing }),
    );
  /** Set when a press is about to take the focused button away: which button replaces it, so that one takes the focus. */
  const wantFocus = useRef<'connect' | 'disconnect' | null>(null);

  const endedMessage =
    outcome === 'error'
      ? messageOf(poll.error, ACCOUNTS_COPY.fallback)
      : outcome === 'failed' || outcome === 'expired' || outcome === 'cancelled'
        ? (poll.data?.message ?? ACCOUNTS_COPY.fallback)
        : null;

  // A sign-in that has ended (connected, refused, expired, cancelled) is said once: the sources are read again and "connected" is
  // said in a toast. If the focus was lost with the panel that held it, the button that replaces it (Disconnect, or Connect again)
  // takes it.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (flow === null || outcome === null || announced.current === flow.loginId) return;
    announced.current = flow.loginId;
    void invalidateServerState(client).catch(() => undefined);
    if (outcome === 'connected') toast({ body: copy.toast.connected });
    if (document.activeElement === null || document.activeElement === document.body) {
      wantFocus.current = outcome === 'connected' ? 'disconnect' : 'connect';
    }
  }, [flow, outcome, client, toast, copy.toast.connected]);

  function disconnectNow(announce: boolean) {
    if (disconnect.isPending) return;
    wantFocus.current = 'connect';
    disconnect.mutate(undefined, {
      onSuccess: () => {
        clearFlow();
        if (announce) toast({ body: onDataMac(copy.toast.disconnected) });
      },
      onError: (error) => {
        wantFocus.current = null;
        toast({
          body: copy.toast.couldNotDisconnect(messageOf(error, ACCOUNTS_COPY.fallback)),
          type: 'error',
          isAutoHide: true,
        });
      },
    });
  }

  const focusIfWanted =
    (which: 'connect' | 'disconnect') =>
    (element: HTMLButtonElement | null): void => {
      if (element && wantFocus.current === which) {
        wantFocus.current = null;
        element.focus();
      }
    };

  const tag = accountTag(card.status);
  // The tag is short words; the server's sentence goes under it when it says more (why it is unavailable, which sign-in).
  const sentence =
    card.status !== 'existing' && card.statusText && card.statusText !== tag.text
      ? card.statusText
      : null;
  const signingIn = card.status === 'connecting';
  const showPanel = signingIn || (flow !== null && pollState === 'pending');
  const usingIt =
    card.status === 'existing' || card.status === 'connected' || card.status === 'failed';
  const canConnect = card.status === 'notconnected' || card.status === 'reconnect';
  const connectLabel =
    card.status === 'reconnect'
      ? SOURCES_COPY.accounts.reconnect
      : SOURCES_COPY.accounts.connect(copy.name);

  return (
    <li className={ROW}>
      <div className="flex flex-col gap-1">
        <b className="text-copy font-bold text-ink">{card.name}</b>
        {/* Polite: "Waiting for sign-in…" turning into "Connected" is announced where it happens. */}
        <span aria-live="polite">
          <StatusTag kind={tag.kind}>{tag.text}</StatusTag>
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-1 text-caption text-ink-muted">
        <span>{SOURCES_COPY.accounts.purpose.chatgpt}</span>
        {sentence && <span>{sentence}</span>}
        {card.status === 'notconnected' && <span>{SOURCES_COPY.accounts.noReport}</span>}
      </div>
      <div className="flex flex-col items-end gap-1.5 max-[719px]:items-start">
        {usingIt && (
          <Button
            ref={focusIfWanted('disconnect')}
            label={disconnect.isPending ? copy.disconnecting : SOURCES_COPY.accounts.disconnect}
            size="sm"
            variant="secondary"
            aria-busy={disconnect.isPending || undefined}
            aria-disabled={disconnect.isPending || undefined}
            className={BUTTON}
            onClick={() => disconnectNow(true)}
          />
        )}
        {canConnect && !showPanel && (
          <>
            <Button
              ref={focusIfWanted('connect')}
              label={connecting ? copy.connecting : connectLabel}
              icon={connecting ? <Icon name="spinner" /> : undefined}
              size="sm"
              variant="primary"
              aria-describedby={captionId}
              aria-busy={connecting || undefined}
              aria-disabled={connecting || undefined}
              className={BUTTON}
              onClick={connectNow}
            />
            {/* The disclosure, beside the button that causes it and read with it. */}
            <p
              id={captionId}
              className="max-w-[26ch] wrap-anywhere text-right text-caption text-ink-muted max-[719px]:text-left"
            >
              {signInCaption(copy.signInCaption)}
            </p>
          </>
        )}
      </div>
      {problem !== null && <Alert>{problem}</Alert>}
      {endedMessage !== null && <Alert>{endedMessage}</Alert>}
      {showPanel && (
        <SignInPanel
          flow={lost ? null : flow}
          code={code}
          lost={lost}
          cancelling={disconnect.isPending}
          starting={connecting}
          onCancel={() => disconnectNow(false)}
          onStartAgain={connectNow}
        />
      )}
    </li>
  );
}
