import { useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { reviewHighlights } from '../../../../../plugins/paseo-agent-productivity/shared/work-review-provider';
import type { WorkReviewVersion } from '../../../../shared/contracts/work-review';
import { formatStarted } from '../../../lib/format';
import { EvidenceList } from './Evidence';
import { ReviewButton } from './ReviewButton';

const SECTIONS = [
  ['shipped', 'Shipped'],
  ['team', 'Team merges'],
  ['progress', 'Other progress'],
  ['open', 'Still open'],
] as const;

export function CopyReview({
  review,
  range,
  actionRef,
  feedbackContainer,
}: {
  review: WorkReviewVersion;
  range: string;
  actionRef?: Ref<HTMLButtonElement>;
  feedbackContainer?: HTMLElement | null;
}) {
  const [copy, setCopy] = useState<'ready' | 'done' | 'failed'>('ready');
  const id = useId();
  const manual = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (copy === 'failed' && feedbackContainer) manual.current?.focus();
  }, [copy, feedbackContainer]);
  const plainText = [
    `Work Review · ${range}`,
    review.headline,
    ...SECTIONS.flatMap(([kind, title]) => {
      const bullets = review.bullets.filter((bullet) => bullet.kind === kind);
      return bullets.length ? [[title, ...bullets.map(({ text }) => `- ${text}`)].join('\n')] : [];
    }),
  ].join('\n\n');

  async function copyText() {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopy('done');
    } catch {
      setCopy('failed');
    }
  }

  const feedback =
    copy === 'done' ? (
      <p role="status" className="text-caption text-ink-muted">
        Copied to clipboard.
      </p>
    ) : copy === 'failed' ? (
      <div className="flex basis-full flex-col gap-1">
        <label htmlFor={id} className="text-copy text-ink-muted">
          Clipboard access is unavailable. Copy the review from this field.
        </label>
        <textarea
          ref={manual}
          id={id}
          rows={6}
          readOnly
          value={plainText}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-sm border border-control-border bg-surface p-2 text-copy text-ink"
        />
      </div>
    ) : null;

  return (
    <>
      <ReviewButton ref={actionRef} label="Copy update" onClick={() => void copyText()} />
      {feedbackContainer ? createPortal(feedback, feedbackContainer) : feedback}
    </>
  );
}

export function ReviewEvidenceCoverage({
  coverage,
  headingLevel = 3,
  className = '',
}: {
  coverage?: string[];
  headingLevel?: 3 | 4;
  className?: string;
}) {
  if (!coverage?.length) return null;
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  return (
    <section className={`border-t border-border pt-3 [overflow-wrap:anywhere] ${className}`}>
      <Heading className="text-label font-semibold text-ink">Evidence coverage</Heading>
      <ul className="mt-1 list-disc space-y-1 ps-5 text-copy text-ink-muted">
        {coverage.map((note, index) => (
          <li key={index}>{note}</li>
        ))}
      </ul>
    </section>
  );
}

export function ReviewReport({
  review,
  timeZone,
  actions,
  presentation = 'page',
  headingLevel = 2,
}: {
  review: WorkReviewVersion;
  timeZone: string;
  actions?: ReactNode;
  presentation?: 'page' | 'dialog';
  headingLevel?: 2 | 3;
}) {
  const heading = useId();
  const inDialog = presentation === 'dialog';
  const highlights = reviewHighlights(review);
  const Headline = headingLevel === 3 ? 'h3' : 'h2';
  const SectionHeading = headingLevel === 3 ? 'h4' : 'h3';
  return (
    <article
      aria-labelledby={heading}
      className="flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere]"
    >
      <header>
        {!inDialog && (
          <p className="mb-1 text-caption text-ink-muted">
            Version {review.version} · Saved{' '}
            <time dateTime={review.createdAt}>{formatStarted(review.createdAt, timeZone)}</time>
          </p>
        )}
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <Headline
            id={heading}
            className={`min-w-0 flex-[1_1_16rem] ${inDialog ? 'text-copy text-ink' : 'font-display text-title-section text-ink'}`}
          >
            {review.headline}
          </Headline>
          {actions && (
            <div className="ml-auto flex w-fit min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
              {actions}
            </div>
          )}
        </div>
        <EvidenceList key={`headline-${review.version}`} evidence={review.headlineEvidence} />
        {highlights.length > 0 && (
          <ul
            key={`highlights-${review.version}`}
            className="mt-3 list-disc space-y-3 ps-5 text-copy text-ink"
          >
            {highlights.map((bullet) => (
              <li key={bullet.text}>
                <SectionHeading className="text-label font-semibold text-ink-muted">
                  {SECTIONS.find(([kind]) => kind === bullet.kind)?.[1]}
                </SectionHeading>
                <p>{bullet.text}</p>
                <EvidenceList evidence={bullet.evidence} />
              </li>
            ))}
          </ul>
        )}
      </header>
      {SECTIONS.map(([kind, title]) => {
        const bullets = review.bullets.filter(
          (bullet) => bullet.kind === kind && !highlights.includes(bullet),
        );
        if (bullets.length === 0) return null;
        return (
          <section
            key={`${kind}-${review.version}`}
            className={inDialog ? undefined : 'border-t border-border pt-3'}
          >
            <SectionHeading className="font-display text-title-section text-ink">
              {title}
            </SectionHeading>
            <ul className="mt-1 list-disc space-y-3 ps-5 text-copy text-ink">
              {bullets.map((bullet, index) => (
                <li key={index}>
                  <p>{bullet.text}</p>
                  <EvidenceList evidence={bullet.evidence} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {review.coverage.length > 0 && (
        <section className="border-t border-border pt-3">
          <SectionHeading
            className={inDialog ? 'sr-only' : 'font-display text-title-section text-ink'}
          >
            Source coverage
          </SectionHeading>
          <ul
            className={
              inDialog
                ? 'space-y-1 text-caption text-ink-muted'
                : 'mt-1 list-disc space-y-1 ps-5 text-copy text-ink-muted'
            }
          >
            {review.coverage.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
