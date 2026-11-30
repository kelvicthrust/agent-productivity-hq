import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  reviewDataDisclosure,
  reviewGenerationLabel,
  type ReviewConnection,
} from '../../../../../plugins/paseo-agent-productivity/shared/work-review-provider';
import type { WorkReviewState } from '../../../../shared/contracts/work-review';
import { formatRange } from '../../../../shared/domain/periods';
import { ApiRequestError } from '../../../lib/api';
import type { Filters } from '../../../lib/filters';
import { useGenerateWorkReview } from './data';

const TOUCH = 'max-[719px]:min-h-11';

export function GenerateReview({
  filters,
  state,
  connections,
  inlineConsent,
}: {
  filters: Filters;
  state: WorkReviewState;
  connections: ReviewConnection[];
  inlineConsent?: HTMLElement | null;
}) {
  const generate = useGenerateWorkReview(filters);
  const [selected, setSelected] = useState<{
    connection: ReviewConnection;
    version: number | undefined;
  }>();
  const [initialConsentDismissed, setInitialConsentDismissed] = useState(false);
  const confirming = useRef(false);
  const focusAfterConsent = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const singleTrigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const id = useId();
  const busy = generate.isPending || state.status === 'running';
  const initialConnection =
    inlineConsent &&
    !state.review &&
    state.status === 'idle' &&
    !busy &&
    !initialConsentDismissed &&
    connections.length === 1
      ? connections[0]
      : undefined;
  const activeConnection = selected?.connection ?? initialConnection;
  const selectedConnection = connections.find(
    (candidate) =>
      candidate.provider === activeConnection?.provider &&
      candidate.source === activeConnection.source &&
      candidate.account === activeConnection.account,
  );
  const selectedVersion = selected?.version;
  const consentLabel = selectedConnection
    ? reviewGenerationLabel(selectedConnection, selectedVersion !== undefined)
    : '';
  const error =
    generate.error instanceof ApiRequestError
      ? generate.error.message
      : 'The work review couldn’t start. Check its status and try again.';

  useLayoutEffect(() => {
    if (!inlineConsent) return;
    if (selectedConnection) {
      cancel.current?.focus();
    } else if (focusAfterConsent.current) {
      focusAfterConsent.current = false;
      (trigger.current ?? singleTrigger.current)?.focus({ preventScroll: true });
    }
  }, [selectedConnection, inlineConsent]);

  function closeConsent(restoreFocus = false) {
    if (inlineConsent) {
      focusAfterConsent.current = restoreFocus;
      setInitialConsentDismissed(true);
    }
    setSelected(undefined);
  }

  function confirm() {
    if (!selectedConnection || busy || confirming.current) return;
    confirming.current = true;
    closeConsent(Boolean(inlineConsent));
    generate.mutate(
      {
        consent: true,
        provider: selectedConnection.provider,
        source: selectedConnection.source,
        ...(selectedVersion === undefined
          ? {}
          : {
              regenerateVersion: selectedVersion,
              ...(state.locked ? { revision: true } : {}),
            }),
      },
      {
        onSettled: () => {
          confirming.current = false;
        },
      },
    );
  }

  const consent = selectedConnection && (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <h2 id={`${id}-title`} className="font-display text-title-section text-ink">
        {consentLabel} for {formatRange(filters.start, filters.end)}?
      </h2>
      <p id={`${id}-description`} className="text-copy text-ink">
        {reviewDataDisclosure(selectedConnection)} HQ saves generated session notes, reviews and
        evidence links on this machine.
        {selectedVersion !== undefined &&
          ' Regenerating saves a new version and keeps the previous review.'}
      </p>
      <div className="flex shrink-0 flex-wrap justify-end gap-2">
        <Button
          ref={cancel}
          label="Cancel"
          size="sm"
          variant="secondary"
          className={TOUCH}
          onClick={() => closeConsent(Boolean(inlineConsent))}
          data-autofocus
        />
        <Button
          label={consentLabel}
          size="sm"
          variant="primary"
          className={TOUCH}
          aria-disabled={busy || undefined}
          onClick={confirm}
        />
      </div>
    </div>
  );

  return (
    <>
      {!initialConnection &&
        connections.map((connection) => (
          <Button
            key={connection.provider}
            ref={connections.length === 1 ? singleTrigger : undefined}
            label={reviewGenerationLabel(connection, Boolean(state.review))}
            size="sm"
            variant={state.review ? 'secondary' : 'primary'}
            className={state.review ? `min-h-10 ${TOUCH}` : TOUCH}
            aria-disabled={busy || Boolean(selectedConnection) || undefined}
            onClick={(event) => {
              if (busy || selectedConnection || confirming.current) return;
              trigger.current = event.currentTarget;
              event.currentTarget.focus();
              setSelected({ connection, version: state.review?.version });
            }}
          />
        ))}
      {busy && (
        <p className="order-last basis-full text-right text-copy text-ink-muted" role="status">
          {state.review
            ? 'Generating the work review…'
            : 'The review will appear here when it’s ready.'}
        </p>
      )}
      {generate.isError && state.status === 'idle' && (
        <p role="alert" className="order-last basis-full text-right text-copy text-danger">
          {error}
        </p>
      )}
      {inlineConsent === undefined ? (
        <Dialog
          isOpen={Boolean(selectedConnection)}
          onOpenChange={(open) => !open && closeConsent()}
          purpose="form"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-description`}
          width={520}
        >
          {consent}
        </Dialog>
      ) : inlineConsent && consent ? (
        createPortal(
          <section
            aria-labelledby={`${id}-title`}
            className="rounded-md border border-border bg-sunken p-3"
          >
            {consent}
          </section>,
          inlineConsent,
        )
      ) : null}
    </>
  );
}
