import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  availableReviewConnections,
  reviewEmptyMessage,
  reviewHighlights,
  reviewStartLabel,
} from '../../../../../plugins/paseo-agent-productivity/shared/work-review-provider';
import type { WorkReviewState } from '../../../../shared/contracts/work-review';
import { formatRange } from '../../../../shared/domain/periods';
import { deliveryScopeLabel, usageScopeLabel } from '../../../../shared/domain/scope';
import { Icon } from '../../../components/Icon';
import {
  periodOf,
  searchFor,
  type FilterContext,
  type Filters,
  type Period,
} from '../../../lib/filters';
import { GenerateReview } from './GenerateReview';
import { REVIEW_LINK, ReviewAccount } from './ReviewAccount';
import { CopyReview, ReviewReport } from './ReviewReport';
import { reviewScopeKey, useReviewAccount, useWorkReview } from './data';

const CARD =
  'flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md border border-border bg-surface p-4 text-left text-ink no-underline shadow-card hover:bg-sunken focus-visible:rounded-md focus-visible:bg-sunken';

export function WorkReviewPreview({
  filters,
  ctx,
  timeZone,
}: {
  filters: Filters;
  ctx: FilterContext;
  timeZone: string;
}) {
  return (
    <section aria-label="Work Review">
      <PreviewContent
        key={reviewScopeKey(filters)}
        filters={filters}
        href={`/delivery${searchFor('section=work-review', filters, ctx)}`}
        timeZone={timeZone}
        period={periodOf(filters, ctx)}
      />
    </section>
  );
}

function CardContent({
  children,
  highlights,
}: {
  children: ReactNode;
  highlights: ReturnType<typeof reviewHighlights>;
}) {
  return (
    <>
      <span className="min-w-0">
        <span className="block font-display text-title-section text-ink">Work Review</span>
        <span className="mt-0.5 line-clamp-2 text-copy text-ink-muted [overflow-wrap:anywhere]">
          {children}
        </span>
        {highlights.length > 0 && (
          <span className="mt-1.5 flex flex-col gap-1">
            {highlights.map((highlight) => (
              <span key={highlight.text} className="flex min-w-0 gap-2 text-copy text-ink-muted">
                <span aria-hidden="true">•</span>
                <span className="line-clamp-2 [overflow-wrap:anywhere]">{highlight.text}</span>
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="shrink-0 text-action">
        <Icon name="chevronRight" size={19} />
      </span>
    </>
  );
}

const PERIOD_TITLE: Partial<Record<Period, string>> = {
  today: 'Daily work review',
  'this-week': 'Weekly work review',
  'last-week': 'Weekly work review',
  'this-month': 'Monthly work review',
  'last-month': 'Monthly work review',
};

function PreviewContent({
  filters,
  href,
  timeZone,
  period,
}: {
  filters: Filters;
  href: string;
  timeZone: string;
  period: Period;
}) {
  const result = useWorkReview(filters);
  const [open, setOpen] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<HTMLDivElement | null>(null);
  const [inlineConsent, setInlineConsent] = useState<HTMLDivElement | null>(null);
  const id = useId();
  const state = result.data;
  const review = state?.review;
  const range = formatRange(filters.start, filters.end);
  const noEvidence = state?.status === 'idle' && state.empty;
  const readyToStart = state?.status === 'idle' && !review && !result.isError && !noEvidence;
  const account = useReviewAccount(readyToStart || open);
  const connections = account.isError ? [] : availableReviewConnections(account.data);
  const needsAccount =
    state &&
    state.status !== 'running' &&
    !result.isError &&
    !noEvidence &&
    connections.length === 0;
  const startLabel = reviewStartLabel(connections, account.isPending);
  const highlights = review ? reviewHighlights(review) : [];
  const title = PERIOD_TITLE[period] ?? 'Work review';
  const summary =
    review?.headline ??
    (state?.status === 'running'
      ? 'Generating the work review…'
      : state?.status === 'failed' || result.isError
        ? 'The work review couldn’t be loaded or generated.'
        : result.isPending
          ? 'Loading the work review…'
          : noEvidence
            ? 'No work evidence for this period.'
            : `${startLabel} · ${range}`);

  return (
    <>
      <button
        type="button"
        className={CARD}
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <CardContent highlights={highlights}>{summary}</CardContent>
      </button>
      <Dialog
        id={id}
        isOpen={open}
        onOpenChange={setOpen}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-period`}
        width={640}
        maxHeight="min(82dvh, 760px)"
        padding={0}
        className="overflow-hidden rounded-lg border border-border bg-surface text-ink shadow-overlay backdrop:bg-(--scrim) max-[550px]:max-h-[90dvh] max-[550px]:max-w-[calc(100dvw-1rem)]"
      >
        {open && (
          <>
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 min-[551px]:px-[22px] min-[551px]:py-[15px]">
              <div className="min-w-0">
                <h2 id={`${id}-title`} className="font-display text-title-section text-ink">
                  {title}
                </h2>
                <p id={`${id}-period`} className="mt-0.5 text-caption text-ink-muted">
                  {range}
                </p>
              </div>
              <Button
                label="Close"
                size="sm"
                variant="secondary"
                className="min-h-10 shrink-0 max-[719px]:min-h-11"
                data-autofocus
                onClick={() => setOpen(false)}
              />
            </header>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 min-[551px]:px-[22px]">
              <div ref={setInlineConsent} className="mb-3 empty:hidden" />
              {result.isError ? (
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <p role="alert" className="text-copy text-danger">
                    {review
                      ? 'Couldn’t refresh the work review. Showing the last saved update.'
                      : 'Couldn’t load the work review.'}
                  </p>
                  <Button
                    label="Try again"
                    variant="secondary"
                    size="sm"
                    className="max-[719px]:min-h-11"
                    onClick={() => void result.refetch()}
                  />
                </div>
              ) : state?.status === 'failed' ? (
                <p role="alert" className="mb-3 text-copy text-danger">
                  {state.message ?? 'The work review couldn’t be generated. Try again.'}
                </p>
              ) : null}
              {noEvidence && (
                <p role="status" className="mb-3 text-copy text-ink-muted">
                  {reviewEmptyMessage(Boolean(review))}
                </p>
              )}
              {!review && !result.isError && (
                <div className="space-y-2">
                  <p className="text-caption text-ink-muted [overflow-wrap:anywhere]">
                    PRs · {deliveryScopeLabel(filters)}. Sessions · {usageScopeLabel(filters)}.
                  </p>
                  {result.isPending && (
                    <p role="status" className="text-copy text-ink-muted">
                      {summary}
                    </p>
                  )}
                </div>
              )}
              {needsAccount && (
                <div className={review ? 'mb-3' : 'mt-2'}>
                  <ReviewAccount result={account} readOnly />
                </div>
              )}
              {review && (
                <ReviewReport
                  review={review}
                  timeZone={timeZone}
                  presentation="dialog"
                  headingLevel={3}
                />
              )}
            </div>
            <div
              ref={setCopyFeedback}
              className="max-h-[28dvh] shrink-0 overflow-y-auto px-4 py-2 empty:hidden min-[551px]:px-[22px]"
            />
            <ReviewFooter
              state={state}
              range={range}
              href={href}
              copyFeedback={copyFeedback}
              action={
                state &&
                !result.isError &&
                !noEvidence && (
                  <GenerateReview
                    filters={filters}
                    state={state}
                    connections={connections}
                    inlineConsent={inlineConsent}
                  />
                )
              }
            />
          </>
        )}
      </Dialog>
    </>
  );
}

function ReviewFooter({
  state,
  range,
  href,
  copyFeedback,
  action,
}: {
  state: WorkReviewState | undefined;
  range: string;
  href: string;
  copyFeedback: HTMLDivElement | null;
  action: ReactNode;
}) {
  const review = state?.review;
  const [sawGeneration, setSawGeneration] = useState(false);
  if (!sawGeneration && !review && state?.status === 'running') setSawGeneration(true);
  return (
    <footer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-border px-4 py-3 min-[551px]:px-[22px] min-[551px]:py-[15px]">
      <Link to={href} className={`${REVIEW_LINK} mr-auto max-w-full [overflow-wrap:anywhere]`}>
        Manage review
      </Link>
      <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
        {action}
        {review && (
          <CopyReview
            key={review.version}
            review={review}
            range={range}
            variant="primary"
            feedbackContainer={copyFeedback}
          />
        )}
      </div>
      <p role="status" className="sr-only">
        {sawGeneration && review ? 'Work review ready.' : ''}
      </p>
    </footer>
  );
}
