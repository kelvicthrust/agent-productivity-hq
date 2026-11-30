import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { useId, useRef, useState } from 'react';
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
}: {
  filters: Filters;
  state: WorkReviewState;
  connections: ReviewConnection[];
}) {
  const generate = useGenerateWorkReview(filters);
  const [selected, setSelected] = useState<ReviewConnection>();
  const confirming = useRef(false);
  const id = useId();
  const busy = generate.isPending || state.status === 'running';
  const revision = state.locked && state.review !== null;
  const canGenerate = state.review === null || state.changed || state.status === 'failed';
  const selectedConnection = connections.find(
    (candidate) =>
      candidate.provider === selected?.provider &&
      candidate.source === selected.source &&
      candidate.account === selected.account,
  );
  const label = (connection: ReviewConnection) =>
    reviewGenerationLabel(connection, Boolean(state.review), revision);
  const error =
    generate.error instanceof ApiRequestError
      ? generate.error.message
      : 'The work review couldn’t start. Check its status and try again.';

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {busy ? (
          <p className="text-copy text-ink-muted" role="status">
            {state.review
              ? 'Generating the work review…'
              : 'The review will appear here when it’s ready.'}
          </p>
        ) : (
          canGenerate &&
          connections.map((connection) => (
            <Button
              key={connection.provider}
              label={label(connection)}
              size="sm"
              variant="primary"
              className={TOUCH}
              onClick={(event) => {
                event.currentTarget.focus();
                setSelected(connection);
              }}
            />
          ))
        )}
      </div>
      {generate.isError && state.status === 'idle' && (
        <p role="alert" className="basis-full text-copy text-danger">
          {error}
        </p>
      )}
      <Dialog
        isOpen={Boolean(selectedConnection)}
        onOpenChange={(open) => !open && setSelected(undefined)}
        purpose="form"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        width={520}
      >
        {selectedConnection && (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <h2 id={`${id}-title`} className="font-display text-title-section text-ink">
              {label(selectedConnection)} for {formatRange(filters.start, filters.end)}?
            </h2>
            <p id={`${id}-description`} className="overflow-y-auto text-copy text-ink">
              {reviewDataDisclosure(selectedConnection)} HQ saves generated session notes, reviews
              and evidence links on this machine.
            </p>
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              <Button
                label="Cancel"
                size="sm"
                variant="secondary"
                className={TOUCH}
                onClick={() => setSelected(undefined)}
                data-autofocus
              />
              <Button
                label={label(selectedConnection)}
                size="sm"
                variant="primary"
                className={TOUCH}
                aria-disabled={busy || undefined}
                onClick={() => {
                  if (busy || confirming.current) return;
                  confirming.current = true;
                  setSelected(undefined);
                  generate.mutate(
                    {
                      consent: true,
                      provider: selectedConnection.provider,
                      source: selectedConnection.source,
                      ...(revision ? { revision: true } : {}),
                    },
                    {
                      onSettled: () => {
                        confirming.current = false;
                      },
                    },
                  );
                }}
              />
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
