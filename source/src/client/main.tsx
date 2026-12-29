import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { openPanelLink } from './app/openPanelLink';
import { PaseoBrowserStatus } from './app/PaseoBrowserStatus';
import { createAppRouter } from './app/router';
import { openPaseoSession } from './lib/api';
import { isUniversal } from './lib/orcaConnection';
import { isOrcaPanel } from './lib/orcaPanel';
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

if (isOrcaPanel()) document.addEventListener('click', openPanelLink);

if (isUniversal()) {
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
