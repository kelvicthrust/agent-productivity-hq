import { Button } from '@astryxdesign/core/Button';
import { Outlet } from 'react-router';
import { useBootstrap } from '../lib/bootstrap';
import { isOrcaBrowser } from '../lib/orcaBrowser';
import { isUniversal, manageConnection } from '../lib/orcaConnection';
import { isOrcaPanel, remoteOrcaHost } from '../lib/orcaPanel';
import { isPaseoBrowser } from '../lib/paseoBrowser';
import { PaseoBrowserStatus } from './PaseoBrowserStatus';
import { RouteLoading } from './RouteState';
import { useRouteFocus } from './useRouteFocus';

function OrcaDashboard() {
  const host = remoteOrcaHost();
  const bootstrap = useBootstrap();
  if (bootstrap.data) return <Outlet />;
  return (
    <main className="mx-auto flex max-w-[44.5rem] flex-col items-start gap-3 px-4 pt-6">
      {bootstrap.isFetching ? (
        <RouteLoading />
      ) : (
        <>
          <h1 className="font-display text-title-page text-ink">Couldn’t connect to HQ</h1>
          <p role="alert" className="text-copy text-ink-muted [overflow-wrap:anywhere]">
            {isUniversal()
              ? 'Check the connection to your selected data Mac and retry.'
              : host
                ? `Check Tailscale and SSH access to ${host}. Make sure the HQ helper and dashboard installed there match this plugin’s version, then retry.`
                : 'Make sure the HQ helper and dashboard installed on this Mac match this plugin’s version, then retry.'}
          </p>
          {isUniversal() && !isOrcaBrowser() && (
            <Button label="Manage data Mac" variant="secondary" onClick={manageConnection} />
          )}
          <Button label="Retry" variant="secondary" onClick={() => void bootstrap.refetch()} />
        </>
      )}
    </main>
  );
}

function PaseoDashboard() {
  const bootstrap = useBootstrap();
  if (bootstrap.isPending) return <PaseoBrowserStatus state="loading" />;
  if (!bootstrap.data) return <PaseoBrowserStatus state="error" />;
  if (!bootstrap.data.setupComplete) return <PaseoBrowserStatus state="setup" />;
  return <Outlet />;
}

/** The one place the page title and route focus are handled: above the review shell and Setup, so neither layout owns it. */
export function RootLayout() {
  useRouteFocus();
  if (isOrcaPanel()) return <OrcaDashboard />;
  return isPaseoBrowser() ? <PaseoDashboard /> : <Outlet />;
}
