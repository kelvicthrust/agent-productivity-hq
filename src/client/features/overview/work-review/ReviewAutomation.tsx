import { Button } from '@astryxdesign/core/Button';
import { useEffect, useId, useRef } from 'react';
import {
  reviewDataDisclosure,
  reviewProviderName,
  waitingReviewConnection,
  type ReviewConnection,
  type ReviewSelection,
} from '../../../../../plugins/paseo-agent-productivity/shared/work-review-provider';
import { ApiRequestError } from '../../../lib/api';
import { useChangeReviewAutomation, useReviewAccount, useReviewAutomation } from './data';

const TOUCH = 'max-[719px]:min-h-11';

export function ReviewAutomation({
  connections,
  account,
}: {
  account: ReturnType<typeof useReviewAccount>;
  connections: ReviewConnection[];
}) {
  const id = useId();
  const submitting = useRef(false);
  const control = useRef<HTMLButtonElement>(null);
  const statusElement = useRef<HTMLParagraphElement>(null);
  const actionWasFocused = useRef(false);
  const result = useReviewAutomation();
  const change = useChangeReviewAutomation();
  const enabled = result.data?.enabled;
  const canEnable = enabled === false && !result.isError && !account.isPending && !account.isError;
  const choices = canEnable ? (connections.length ? connections : [undefined]) : [];
  const savedProvider = result.data?.provider;
  const ready =
    result.data?.ready ??
    connections.some((connection) => !savedProvider || connection.provider === savedProvider);
  const currentSelection =
    result.data?.provider && result.data.source
      ? { provider: result.data.provider, source: result.data.source }
      : connections[0];
  const waiting = 'On. Waiting for a Work Review connection.';
  const status = change.isPending
    ? 'Saving automatic refresh setting…'
    : result.isPending
      ? 'Checking automatic refresh…'
      : result.isError
        ? 'Couldn’t read the automatic refresh setting.'
        : enabled
          ? ready
            ? savedProvider
              ? `On · ${reviewProviderName(savedProvider)}`
              : 'On'
            : waiting
          : 'Off';

  useEffect(() => {
    if (change.isPending || !actionWasFocused.current) return;
    actionWasFocused.current = false;
    const element = control.current ?? statusElement.current;
    if (element?.ownerDocument.activeElement === element?.ownerDocument.body) element?.focus();
  }, [change.isPending]);

  function save(enable: boolean, button: HTMLButtonElement, connection?: ReviewSelection) {
    if (submitting.current) return;
    actionWasFocused.current = button === button.ownerDocument.activeElement;
    submitting.current = true;
    change.mutate(
      !enable
        ? { enabled: false }
        : connection
          ? { enabled: true, provider: connection.provider, source: connection.source }
          : { enabled: true, ...waitingReviewConnection },
      {
        onSettled: () => {
          submitting.current = false;
        },
      },
    );
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card"
    >
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,auto)]">
        <div className="min-w-0 space-y-2">
          <h3 id={`${id}-title`} className="font-display text-title-section text-ink">
            Keep this week up to date
          </h3>
          <p id={`${id}-description`} className="max-w-[75ch] text-copy text-ink-muted">
            HQ can refresh the current week’s review when evidence changes and HQ is running, at
            most once every 6 hours. The review covers My PRs, all repos and both agent providers.
            This continues each week until you turn it off.
          </p>
          {enabled && currentSelection && (
            <p className="max-w-[75ch] text-copy text-ink-muted">
              {reviewDataDisclosure(currentSelection)}
            </p>
          )}
          {enabled && !ready && connections.length > 0 && (
            <p className="text-copy text-ink-muted">
              To use a different connection, turn off automatic refresh and then turn it on again.
            </p>
          )}
          {choices.map((connection) => {
            const key = connection?.provider ?? 'waiting';
            return (
              <p key={key} id={`${id}-${key}`} className="max-w-[75ch] text-copy text-ink-muted">
                {!connection && 'HQ waits for an eligible Sources connection before sending data. '}
                {reviewDataDisclosure(connection ?? waitingReviewConnection)}
              </p>
            );
          })}
        </div>
        <div className="flex w-fit min-w-0 max-w-full flex-col items-end gap-1 justify-self-end">
          {enabled && (
            <Button
              ref={control}
              label="Turn off automatic refresh"
              size="sm"
              variant="secondary"
              className={TOUCH}
              aria-describedby={`${id}-description ${id}-status`}
              aria-disabled={change.isPending || undefined}
              onClick={(event) => save(false, event.currentTarget)}
            />
          )}
          {choices.map((connection) => {
            const key = connection?.provider ?? 'waiting';
            return (
              <Button
                key={key}
                ref={choices.length === 1 ? control : undefined}
                label={
                  choices.length > 1 && connection
                    ? `Turn on with ${reviewProviderName(connection.provider)}`
                    : 'Turn on automatic refresh'
                }
                size="sm"
                variant="secondary"
                className={TOUCH}
                aria-describedby={`${id}-description ${id}-${key} ${id}-status`}
                aria-disabled={change.isPending || undefined}
                onClick={(event) => save(true, event.currentTarget, connection)}
              />
            );
          })}
          <p
            ref={statusElement}
            id={`${id}-status`}
            role={result.isError ? 'alert' : 'status'}
            tabIndex={-1}
            className="max-w-56 text-right text-copy text-ink"
          >
            {status}
          </p>
        </div>
      </div>
      {change.isError && enabled !== change.variables?.enabled && (
        <p role="alert" className="text-copy text-danger">
          {change.error instanceof ApiRequestError &&
          (change.error.code === 'refresh_running' || change.error.code === 'invalid_input')
            ? change.error.message
            : 'Couldn’t confirm the automatic refresh setting. Check its status and try again.'}
        </p>
      )}
      {result.isError && (
        <Button
          label="Try again"
          size="sm"
          variant="secondary"
          className={`self-start ${TOUCH}`}
          onClick={() => void result.refetch()}
        />
      )}
    </section>
  );
}
