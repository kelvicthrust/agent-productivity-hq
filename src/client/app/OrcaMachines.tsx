import { formatDay } from '../../shared/domain/periods';
import { BrandMark } from '../components/BrandMark';
import { Icon } from '../components/Icon';
import { cx } from '../lib/cx';
import { compact, formatWhen, int } from '../lib/format';
import type { HostState } from '../lib/orcaConnection';
import {
  MACHINE_PROBLEMS,
  type MachineCard,
  type MachineSummary,
  type Overview,
} from '../lib/orcaFleet';

const BUTTON =
  'min-h-11 cursor-pointer rounded-sm border border-control-border bg-surface px-3 py-2 text-copy font-semibold text-ink hover:bg-sunken aria-disabled:cursor-default aria-disabled:opacity-70';
const NOTICE = 'rounded-sm bg-warning-surface p-3 text-ink';

function Metric({ label, value }: { label: string; value: string }) {
  return (
    // Values stay on one line across a row when a neighbour's label wraps.
    <div className="flex flex-col justify-between">
      <dt className="text-label text-ink-muted">{label}</dt>
      <dd className="font-display text-title-page font-extrabold text-ink tabular-nums">
        {value === '—' ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Not available</span>
          </>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

function zoneName(timeZone: string, instant: string) {
  return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortGeneric' })
    .formatToParts(Date.parse(instant))
    .find((part) => part.type === 'timeZoneName')?.value;
}

function Today({ summary }: { summary: Extract<MachineSummary, { state: 'ready' }> }) {
  const { today, timezone, lastSync, tokens } = summary;
  return (
    <>
      {/* One row when wide, with or without the optional fifth number, so the card keeps its loading height. */}
      <dl
        className={cx(
          'grid grid-cols-2 gap-2.5',
          tokens.antigravity === undefined
            ? '@min-[30rem]:grid-cols-4'
            : '@min-[30rem]:grid-cols-5',
        )}
      >
        <Metric label="Sessions" value={int(summary.sessions)} />
        <Metric label="Codex tokens" value={compact(tokens.codex)} />
        <Metric label="Claude tokens" value={compact(tokens.claude)} />
        {tokens.antigravity !== undefined && (
          <Metric label="Antigravity tokens" value={compact(tokens.antigravity)} />
        )}
        <Metric label="Merged PRs" value={int(summary.mergedPrs)} />
      </dl>
      <p className="text-label text-ink-muted">
        {formatDay(today)} ·{' '}
        {lastSync
          ? `Last sync ${formatWhen(lastSync, { timeZone: timezone, today })} ${zoneName(timezone, lastSync) ?? timezone}`
          : 'Not synced yet'}
        {summary.partial && ' · Partial data'}
        {summary.refreshFailed && ' · Last refresh failed'}
      </p>
    </>
  );
}

function Card({
  machine,
  opening,
  onOpen,
  onRetry,
}: {
  machine: MachineCard;
  opening?: string;
  onOpen: (id: string) => void;
  onRetry: (id: string) => void;
}) {
  const { id, label, local, summary } = machine;
  // A summary that could not be read says nothing about the dashboard: opening it is checked separately.
  const openable = !summary || ['ready', 'setup', 'pending', 'error'].includes(summary.state);
  const name = (
    <>
      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
      {local && label !== 'This Mac' && (
        <span className="font-sans text-caption font-semibold text-series-codex">This Mac</span>
      )}
    </>
  );
  return (
    <li
      tabIndex={-1}
      className={cx(
        'relative flex min-h-[13.25rem] flex-col gap-3 rounded-md border border-border bg-surface p-3.5 shadow-card @min-[30rem]:min-h-[9.75rem]',
        openable && 'hover:border-action',
      )}
    >
      <h2 className="flex items-center gap-2 font-display text-title-section font-extrabold text-ink">
        {openable ? (
          // The pseudo-element makes the whole card the target, and carries its focus ring.
          <button
            type="button"
            aria-disabled={opening !== undefined || undefined}
            onClick={() => onOpen(id)}
            className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-2 text-left after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus aria-disabled:cursor-default"
          >
            {name}
            <Icon
              name={opening === id ? 'spinner' : 'chevronRight'}
              className="ml-auto text-action"
            />
          </button>
        ) : (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2">{name}</span>
        )}
      </h2>
      {opening === id && (
        <p role="status" className="sr-only">
          Opening {label}…
        </p>
      )}
      {!summary || summary.state === 'updating' ? (
        <p role="status" className="flex items-center gap-2 text-ink-muted">
          <Icon name="spinner" />
          {summary ? MACHINE_PROBLEMS.updating : 'Loading today…'}
        </p>
      ) : summary.state === 'ready' ? (
        <Today summary={summary} />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-ink-muted [overflow-wrap:anywhere]">
            {MACHINE_PROBLEMS[summary.state]}
          </p>
          <button
            type="button"
            aria-label={'Check again: ' + label}
            aria-disabled={opening !== undefined || undefined}
            onClick={(event) => {
              if (opening !== undefined) return;
              // This button goes away while the check runs, so keep the keyboard's place on the card.
              event.currentTarget.closest('li')?.focus();
              onRetry(id);
            }}
            className={cx(BUTTON, 'relative z-10')}
          >
            Check again
          </button>
        </div>
      )}
    </li>
  );
}

export function MachineOverview({
  overview,
  host,
  error,
  opening,
  onOpen,
  onRetry,
  onRelist,
  onManage,
}: {
  overview: Overview;
  host?: HostState;
  error?: string;
  opening?: string;
  onOpen: (id: string) => void;
  onRetry: (id: string) => void;
  onRelist: () => void;
  onManage: () => void;
}) {
  const urgent = host?.cleanupPending
    ? 'Access is paused. HQ could not verify that the private route was removed.'
    : host?.blocked
      ? 'Access is paused. Unlock your Keychain to manage this Mac.'
      : host?.pending && !host.remembered
        ? `${host.viewerLabel ?? 'A Mac'} is waiting for your approval.`
        : undefined;
  const busy = opening !== undefined || undefined;
  const relist = (label: string) => (
    <button
      type="button"
      aria-disabled={busy}
      onClick={() => !busy && onRelist()}
      className={BUTTON}
    >
      {label}
    </button>
  );
  return (
    <main className="@container mx-auto flex max-w-[45rem] flex-col gap-3 px-4 py-4 text-copy text-ink-muted [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BrandMark />
          <h1 className="font-display text-title-page text-ink">Machines</h1>
        </div>
        <button type="button" onClick={onManage} className={BUTTON}>
          Manage access
        </button>
      </header>
      {!urgent && (host?.active || host?.remembered) && (
        <p className="text-caption text-ink-muted">
          {host.remembered
            ? `Sharing enabled for ${host.viewerLabel ?? 'your verified Mac'}.`
            : host.automatic
              ? 'This Mac can automatically share its dashboard with one verified Mac.'
              : 'Waiting for the viewing Mac.'}
        </p>
      )}
      {urgent && (
        <p role="alert" className={NOTICE}>
          {urgent} Choose Manage access.
        </p>
      )}
      {error && (
        <p role="alert" className={NOTICE}>
          {error}
        </p>
      )}
      {overview.machines ? (
        <>
          <ul className="flex flex-col gap-3">
            {overview.machines.map((machine, index) => (
              // Ids change with each list. This key only keeps the element, and its focus, in place: a card holds no state.
              <Card key={`${index}:${machine.label}`} {...{ machine, opening, onOpen, onRetry }} />
            ))}
          </ul>
          {overview.incomplete && (
            <div className="flex flex-col items-start gap-2">
              <p role="status">Some Macs couldn’t be listed.</p>
              {relist('List Macs again')}
            </div>
          )}
        </>
      ) : overview.failed ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert">Couldn’t list your Macs. Check Orca, then try again.</p>
          {relist('Try again')}
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2">
          <Icon name="spinner" />
          Finding your Macs…
        </p>
      )}
    </main>
  );
}
