import { useLayoutEffect, useRef, useState } from 'react';
import {
  availableReviewConnections,
  reviewEmptyMessage,
} from '../../../../../plugins/paseo-agent-productivity/shared/work-review-provider';
import { formatRange } from '../../../../shared/domain/periods';
import { deliveryScopeLabel, usageScopeLabel } from '../../../../shared/domain/scope';
import { ScopeLine } from '../../../components/ScopeLine';
import { useBootstrap } from '../../../lib/bootstrap';
import { useFilters, type Filters } from '../../../lib/filters';
import { GenerateReview } from './GenerateReview';
import { ReviewButton } from './ReviewButton';
import { ReviewAccount } from './ReviewAccount';
import { ReviewAutomation } from './ReviewAutomation';
import { CopyReview, ReviewEvidenceCoverage, ReviewReport } from './ReviewReport';
import { reviewScopeKey, useReviewAccount, useWorkReview } from './data';

export function WorkReviewSection() {
  const { filters } = useFilters();
  const timeZone = useBootstrap().data?.timezone;
  return (
    <section aria-labelledby="delivery-review-title" className="flex min-w-0 flex-col gap-4">
      <div className="min-w-0">
        <h2 id="delivery-review-title" className="font-display text-title-section text-ink">
          Work Review
        </h2>
        {filters && (
          <ScopeLine className="[overflow-wrap:anywhere]">
            PRs: {deliveryScopeLabel(filters)} · Sessions: {usageScopeLabel(filters)}
          </ScopeLine>
        )}
      </div>
      {!filters || !timeZone ? (
        <p role="status" className="text-copy text-ink-muted">
          Loading work review…
        </p>
      ) : (
        <ReviewScope filters={filters} timeZone={timeZone} />
      )}
    </section>
  );
}

function ReviewScope({ filters, timeZone }: { filters: Filters; timeZone: string }) {
  const scope = reviewScopeKey(filters);
  const [selection, setSelection] = useState<{ scope: string; version?: number }>({ scope });
  if (selection.scope !== scope) setSelection({ scope });
  const version = selection.scope === scope ? selection.version : undefined;
  const result = useWorkReview(filters, version);
  const account = useReviewAccount();
  const state = result.data;
  const range = formatRange(filters.start, filters.end);
  const connections = account.isError ? [] : availableReviewConnections(account.data);
  const activation = state?.review === null && version === undefined && !result.isError;
  const noEvidence = version === undefined && state?.status === 'idle' && state.empty;
  const evidenceChanged = version === undefined && state?.status === 'idle' && state.changed;
  const copyButton = useRef<HTMLButtonElement>(null);
  const [copyFeedback, setCopyFeedback] = useState<HTMLDivElement | null>(null);
  const [startedScope, setStartedScope] = useState<string>();
  if (state?.status === 'running' && !state.review && startedScope !== scope)
    setStartedScope(scope);
  const firstReviewReady =
    startedScope === scope && Boolean(state?.review) && version === undefined;
  useLayoutEffect(() => {
    const button = copyButton.current;
    if (!firstReviewReady || !button) return;
    const doc = button.ownerDocument;
    if (doc.activeElement === doc.body && doc.hasFocus()) button.focus({ preventScroll: true });
  }, [firstReviewReady]);

  return (
    <>
      {!activation && (
        <div
          key={scope}
          className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card"
        >
          <div className="flex flex-wrap items-center gap-3 empty:hidden">
            {(version !== undefined || (state?.versions.length ?? 0) > 1) && (
              <label className="inline-flex flex-wrap items-center gap-2 text-label font-semibold text-ink">
                Review version
                <select
                  value={version ?? ''}
                  onChange={(event) =>
                    setSelection(
                      event.target.value
                        ? { scope, version: Number(event.target.value) }
                        : { scope },
                    )
                  }
                  className="rounded-sm border border-control-border bg-surface px-2 py-1 text-copy text-ink max-[719px]:min-h-11"
                >
                  <option value="">Latest version</option>
                  {(state?.versions ?? (version === undefined ? [] : [version]))
                    .toSorted((a, b) => b - a)
                    .map((number) => (
                      <option key={number} value={number}>
                        Version {number}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          <div ref={setCopyFeedback} className="empty:hidden" />
          {state?.status === 'failed' && version === undefined && (
            <p role="alert" className="text-copy text-danger">
              {state.message ?? 'The work review couldn’t be generated. Try again.'}
            </p>
          )}
          {state?.review && (noEvidence || evidenceChanged) && (
            <p role="status" className="text-copy text-ink-muted">
              {noEvidence
                ? reviewEmptyMessage(true, state.message)
                : state.locked
                  ? 'New evidence is available for this closed period.'
                  : 'New evidence is available for this period.'}
            </p>
          )}
          {result.isPending && (
            <p role="status" className="text-copy text-ink-muted">
              Loading work review…
            </p>
          )}
          {result.isError && (
            <div className="flex flex-wrap items-center gap-3" role="alert">
              <p className="text-copy text-danger">
                {state?.review
                  ? 'Couldn’t refresh the work review. Showing the last saved update.'
                  : 'Couldn’t load the work review.'}
              </p>
              <ReviewButton
                label="Try again"
                className="ml-auto"
                onClick={() => void result.refetch()}
              />
            </div>
          )}
          <ReviewEvidenceCoverage coverage={state?.coverage} />
          {state?.review ? (
            <ReviewReport
              review={state.review}
              timeZone={timeZone}
              headingLevel={3}
              actions={
                <>
                  {version === undefined && !result.isError && !noEvidence && (
                    <GenerateReview filters={filters} state={state} connections={connections} />
                  )}
                  <CopyReview
                    key={state.review.version}
                    review={state.review}
                    range={range}
                    actionRef={copyButton}
                    feedbackContainer={copyFeedback}
                  />
                </>
              }
            />
          ) : null}
        </div>
      )}
      <section
        aria-label={activation ? 'Generate a work review' : 'Work Review accounts'}
        className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card"
      >
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <div className="min-w-0 flex-[1_1_16rem] space-y-2">
            <h3 className="font-display text-title-section text-ink">
              {activation ? 'Generate a work review' : 'Work Review accounts'}
            </h3>
            {activation && (
              <p className="text-copy text-ink-muted">
                Summarize merged pull requests and local session progress for {range}.
              </p>
            )}
          </div>
          {activation && state && !noEvidence && (
            <div className="ml-auto flex w-fit min-w-0 max-w-full flex-wrap justify-end gap-2 empty:hidden">
              <GenerateReview filters={filters} state={state} connections={connections} />
            </div>
          )}
        </div>
        <ReviewAccount result={account} />
        {activation && noEvidence && (
          <p className="text-copy text-ink-muted" role="status">
            {reviewEmptyMessage(false, state?.message)}
          </p>
        )}
        {activation && state?.status === 'failed' && (
          <p className="text-copy text-danger" role="alert">
            {state.message ?? 'The work review couldn’t be generated. Try again.'}
          </p>
        )}
        {activation && <ReviewEvidenceCoverage coverage={state?.coverage} headingLevel={4} />}
      </section>
      <ReviewAutomation account={account} connections={connections} />
      <p role="status" className="sr-only">
        {firstReviewReady ? 'Work Review ready.' : ''}
      </p>
    </>
  );
}
