import { BrandMark } from '../components/BrandMark';
import { cx } from '../lib/cx';
import { isOrcaBrowser } from '../lib/orcaBrowser';
import { activeDestination, isUniversal, manageConnection } from '../lib/orcaConnection';
import { remoteOrcaHost } from '../lib/orcaPanel';
import { AboutButton } from './AboutButton';
import { AppBarLinks } from './AppBarLinks';
import { MachineSwitcher } from './MachineSwitcher';
import { OpenInBrowser } from './OpenInBrowser';
import { RefreshButton } from './RefreshButton';
import { PRODUCT_NAME } from './routes';

/**
 * The 60px app bar on the canvas, no divider (design-system Layout). The dashboard shows Refresh and About.
 * During Setup the actions slot holds the step caption. An Orca panel with a selected Mac also offers to open it in
 * the browser; that browser tab names its Mac and cannot change it.
 */
export function AppBar({
  setup = false,
  actionsRef,
}: {
  setup?: boolean;
  /** Gives the actions slot to a screen that draws into it (Setup's step caption). */
  actionsRef?: (element: HTMLElement | null) => void;
}) {
  const host = remoteOrcaHost();
  const destination = isUniversal() ? activeDestination()?.destination : undefined;
  const browser = isOrcaBrowser();
  const canOpen = destination !== undefined && !browser;
  // The extra button needs room on the narrowest phones, so the dashboard's bar closes up there. Setup's bar also
  // holds its step caption, so it leaves the button out instead.
  const tight = canOpen && !setup;
  return (
    <header
      className={cx(
        'sticky top-0 z-30 col-span-full row-start-1 flex h-[var(--appbar-h)] items-center justify-between gap-4 bg-canvas pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] min-[720px]:pl-[max(1.5rem,env(safe-area-inset-left))] min-[720px]:pr-[max(1.5rem,env(safe-area-inset-right))]',
        tight &&
          'max-[359px]:gap-2 max-[359px]:pl-[max(0.75rem,env(safe-area-inset-left))] max-[359px]:pr-[max(0.75rem,env(safe-area-inset-right))]',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <BrandMark className={cx('flex-none', destination?.machines && 'max-[399px]:hidden')} />
        <span
          className={cx(
            'min-w-0 truncate font-display text-[15px] font-bold text-ink min-[720px]:text-[17px]',
            (host || isUniversal()) && 'max-[719px]:sr-only',
          )}
        >
          {PRODUCT_NAME}
        </span>
        {browser ? (
          <span title={destination?.label} className="min-w-0 truncate text-caption font-semibold">
            {destination?.label}
          </span>
        ) : destination?.id && destination.machines ? (
          <MachineSwitcher id={destination.id} machines={destination.machines} />
        ) : isUniversal() ? (
          <button
            type="button"
            className="min-h-11 min-w-0 cursor-pointer truncate rounded-md px-1 text-caption font-semibold text-ink underline underline-offset-4"
            title="Manage data Mac"
            aria-label={'Manage data Mac · ' + (host ?? 'This Mac')}
            onClick={manageConnection}
          >
            {host ?? 'This Mac'}
          </button>
        ) : host ? (
          <span
            title={host}
            className="min-w-0 text-caption text-ink-muted min-[720px]:truncate min-[720px]:rounded-full min-[720px]:bg-sunken min-[720px]:px-2.5 min-[720px]:py-0.5"
          >
            HQ host
            <span aria-hidden="true" className="max-[719px]:hidden">
              {' '}
              ·{' '}
            </span>
            <span className="font-semibold text-ink max-[719px]:block max-[719px]:truncate">
              {host.split('.')[0]}
            </span>
          </span>
        ) : (
          <span className="hidden whitespace-nowrap rounded-full bg-sunken px-2.5 py-0.5 text-caption text-ink-muted min-[1024px]:inline">
            This machine
          </span>
        )}
      </div>
      <div
        id="appbar-actions"
        className={cx('flex shrink-0 items-center gap-2', tight && 'max-[359px]:gap-1')}
      >
        {setup ? (
          <div ref={actionsRef} />
        ) : (
          <>
            <AppBarLinks />
            <RefreshButton />
          </>
        )}
        {canOpen && <OpenInBrowser className={setup ? 'max-[359px]:hidden' : undefined} />}
        <AboutButton />
      </div>
    </header>
  );
}
