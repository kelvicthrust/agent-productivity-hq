import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useRef, useState } from 'react';
import { StatusTag } from '../../../components/StatusTag';
import { useCaptureChange, type Account, type CaptureAction } from '../../../lib/accounts';
import { useBootstrap } from '../../../lib/bootstrap';
import {
  CLAUDE_PLAN_COPY,
  claudePlanPresentation,
  limitHasReset,
  limitPercent,
} from '../../../lib/claudePlanLimits';
import { SOURCES_COPY } from '../../../lib/copy';
import { formatWhen } from '../../../lib/format';
import { useNow } from '../../../lib/useNow';
import { CapturePanel, refusalOf } from './CapturePanel';
import { ACCOUNTS_COPY } from './copy';
import { Alert, BUTTON, ROW } from './parts';

const COPY = ACCOUNTS_COPY.claude;

/**
 * Claude plan limits: a switch that has Claude Code's status line report its 5-hour and weekly limits to HQ. No credential is read.
 * In a Paseo session Paseo reports Claude's limits itself, so the row is shown there only to turn an existing switch off.
 */
export function ClaudeRow({ card, removalOnly = false }: { card: Account; removalOnly?: boolean }) {
  const toast = useToast();
  const bootstrap = useBootstrap().data;
  const change = useCaptureChange();
  const [open, setOpen] = useState<CaptureAction | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const now = useNow(null);
  const report = card.planLimits?.report;
  const status = claudePlanPresentation(card);
  const health = card.captureHealth;
  // On, or a record HQ still has to clean up (an earlier version paused it): the switch offers Turn off.
  const isOn = card.via === 'statusline' || (health?.recorded ?? false);

  const when = (instant: string): string =>
    formatWhen(instant, bootstrap ? { timeZone: bootstrap.timezone, today: bootstrap.today } : {});

  function close() {
    setOpen(null);
    change.reset();
    button.current?.focus();
  }

  return (
    <li className={ROW}>
      <div className="flex flex-col gap-1">
        <b className="text-copy font-bold text-ink">{COPY.title}</b>
        {!removalOnly && (
          <span role="status">
            <StatusTag kind={status.kind}>{status.text}</StatusTag>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1 text-caption text-ink-muted">
        {!removalOnly && <p id="claude-plan-description">{SOURCES_COPY.accounts.purpose.claude}</p>}
        {!removalOnly && report && (
          <>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {report.rateLimits?.map((limit) => (
                <li key={limit.limitId}>
                  <span className="font-semibold text-ink">{limit.label ?? COPY.window}</span>
                  {' · '}
                  {limitHasReset(limit, now) ? (
                    CLAUDE_PLAN_COPY.hasReset
                  ) : (
                    <>
                      {limitPercent(limit)}% used
                      {limit.resetsAt && ` · resets ${when(limit.resetsAt)}`}
                    </>
                  )}
                </li>
              ))}
            </ul>
            <p>
              {report.stale
                ? CLAUDE_PLAN_COPY.staleReport(when(report.refreshedAt))
                : CLAUDE_PLAN_COPY.reported(when(report.refreshedAt))}
            </p>
          </>
        )}
        {!removalOnly && status.guidance && <Alert>{status.guidance}</Alert>}
        <a
          href="https://claude.ai/settings/usage"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center text-action underline max-[719px]:min-h-11"
        >
          View usage on Claude.ai
        </a>
      </div>
      <div className="flex flex-wrap justify-end gap-2 max-[719px]:justify-start">
        {(isOn || !removalOnly) && (
          <Button
            ref={button}
            label={isOn ? COPY.turnOff : COPY.turnOn}
            size="sm"
            variant="secondary"
            className={BUTTON}
            aria-describedby={removalOnly ? undefined : 'claude-plan-description'}
            aria-expanded={open !== null}
            aria-disabled={change.isPending || undefined}
            onClick={() => {
              if (change.isPending) return;
              change.reset();
              setOpen(isOn ? 'remove' : 'install');
            }}
          />
        )}
      </div>

      {open && (
        <CapturePanel
          key={open}
          action={open}
          pending={change.isPending}
          refusal={change.isError ? refusalOf(change.error, ACCOUNTS_COPY.fallback) : null}
          onClose={() => {
            if (!change.isPending) close();
          }}
          onSubmit={(digest) => {
            if (change.isPending) return;
            change.mutate(
              open === 'install' && digest !== null
                ? { action: 'turn_on', confirm: digest }
                : { action: 'turn_off' },
              {
                onSuccess: () => {
                  toast({ body: open === 'install' ? COPY.on : COPY.off });
                  close();
                },
              },
            );
          }}
        />
      )}
    </li>
  );
}
