import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { openPanelLink } from './app/openPanelLink';
import { PaseoBrowserStatus } from './app/PaseoBrowserStatus';
import { createAppRouter } from './app/router';
import { openPaseoSession, postOrcaBrowser } from './lib/api';
import { openOrcaBrowser, ORCA_BROWSER_REOPEN } from './lib/orcaBrowser';
import { bindDestination, isUniversal } from './lib/orcaConnection';
import { isOrcaPanel, panelRequest } from './lib/orcaPanel';
import { isPaseoBrowser } from './lib/paseoBrowser';
import { createQueryClient, queryKeys } from './lib/queryClient';
import type { BootstrapResponse } from '../shared/contracts/bootstrap';
import type { HqResponse } from '../shared/contracts/hq';
import { DashboardAppearance } from './theme/appearance';
import './theme/globals.css';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');

const queryClient = createQueryClient();
const app = createRoot(root);

function render(content: ReactNode) {
  app.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <DashboardAppearance>{content}</DashboardAppearance>
      </QueryClientProvider>
    </StrictMode>,
  );
}

let router: ReturnType<typeof createAppRouter> | undefined;
function renderDashboard(bootstrap?: BootstrapResponse, roster?: HqResponse) {
  // Only a newly bound remote Orca session supplies this, before anything has read it.
  if (bootstrap) queryClient.setQueryData(queryKeys.bootstrap, bootstrap);
  if (roster) queryClient.setQueryData(queryKeys.hq, roster);
  router = createAppRouter();
  render(<RouterProvider router={router} />);
}

function startOrcaBrowser() {
  const reopen = (
    <main className="mx-auto max-w-[44.5rem] px-4 pt-6">
      <h1
        className="font-display text-title-page text-ink"
        tabIndex={-1}
        ref={(heading) => heading?.focus()}
      >
        {ORCA_BROWSER_REOPEN}
      </h1>
    </main>
  );
  // Some browsers reuse the root tab. A new fragment alone does not load a new document.
  window.addEventListener('hashchange', () => {
    if (window.location.hash.startsWith('#hq=')) window.location.reload();
  });
  const opening = openOrcaBrowser(window, postOrcaBrowser);
  render(
    <p role="status" className="p-4 text-copy text-ink-muted">
      Opening dashboard…
    </p>,
  );
  void opening.then((opened) => {
    if (!opened) {
      render(reopen);
      return;
    }
    const lifetime = new AbortController();
    const end = () => lifetime.abort();
    // Managing or switching Macs happens in Orca, so either one also ends this tab.
    bindDestination(
      { state: 'ready', session: 'browser', hosts: [], label: opened.label, local: opened.local },
      end,
      lifetime.signal,
      end,
    );
    // Even a static report must disappear once the tab loses access.
    let checking = false;
    async function checkAccess() {
      if (document.hidden || checking) return;
      checking = true;
      try {
        await panelRequest('GET', '/api/bootstrap', undefined, lifetime.signal);
      } catch {
        end();
      } finally {
        checking = false;
      }
    }
    const check = setInterval(() => void checkAccess(), 30000);
    document.addEventListener('visibilitychange', () => void checkAccess(), {
      signal: lifetime.signal,
    });
    lifetime.signal.addEventListener(
      'abort',
      () => {
        clearInterval(check);
        router?.dispose();
        queryClient.clear();
        render(reopen);
      },
      { once: true },
    );
    renderDashboard();
  });
}

const browserTab =
  isUniversal() &&
  window.location.protocol === 'http:' &&
  window.location.hostname === '127.0.0.1' &&
  window.location.port !== '' &&
  document.querySelector('head > meta[name="hq-orca-browser"][content="1"]') !== null;
if (isOrcaPanel() && !browserTab) document.addEventListener('click', openPanelLink);

// The tab runs the panel's build, so it is checked before the panel's own startup.
if (browserTab) {
  startOrcaBrowser();
} else if (isUniversal()) {
  void import('./app/OrcaConnection').then(({ startOrcaPanel }) =>
    startOrcaPanel(render, renderDashboard, () => {
      router?.dispose();
      queryClient.clear();
    }),
  );
} else if (isPaseoBrowser()) {
  const session = openPaseoSession(window, () => {
    queryClient.clear();
    render(<PaseoBrowserStatus state="reopen" focusHeading />);
  });
  render(<PaseoBrowserStatus state="loading" />);
  void session.then(
    (opened) => (opened ? renderDashboard() : render(<PaseoBrowserStatus state="reopen" />)),
    () => render(<PaseoBrowserStatus state="reopen" />),
  );
} else {
  renderDashboard();
}
