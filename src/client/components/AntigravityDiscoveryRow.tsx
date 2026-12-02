import type { ReactNode } from 'react';
import type { AntigravityDiscovery } from '../../shared/contracts/sources';
import { StatusTag } from './StatusTag';

const SURFACES = [
  ['cli', 'CLI'],
  ['app', 'App'],
  ['ide', 'IDE'],
] as const;

export function AntigravityLocations({ discovery }: { discovery: AntigravityDiscovery }) {
  return (
    <>
      <span>
        {discovery.cliOnPath ? 'CLI executable found on PATH' : 'CLI executable not found on PATH'}
      </span>
      {SURFACES.map(([id, label]) => {
        const { transcripts, incomplete } = discovery.surfaces[id];
        return (
          <span key={id}>
            {label} · {transcripts} transcript {transcripts === 1 ? 'file' : 'files'}
            {incomplete ? ' · Some locations could not be checked' : ''}
          </span>
        );
      })}
    </>
  );
}

export function AntigravityDiscoveryRow({
  discovery,
  action,
}: {
  discovery: AntigravityDiscovery;
  action: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0 max-[719px]:grid-cols-1">
      <div className="flex flex-col gap-1">
        <b className="text-copy font-bold text-ink">Antigravity</b>
        <StatusTag kind="info">Discovery only</StatusTag>
      </div>
      <div className="flex min-w-0 flex-col gap-1 text-caption text-ink-muted">
        <AntigravityLocations discovery={discovery} />
        <span>Refresh imports retained CLI activity. Token totals unavailable.</span>
        <span>Plan limits unavailable</span>
        <span>
          Checked{' '}
          <time dateTime={discovery.checkedAt}>
            {new Date(discovery.checkedAt).toLocaleString()}
          </time>
        </span>
      </div>
      <div className="flex flex-wrap justify-end gap-2 max-[719px]:justify-start">{action}</div>
    </li>
  );
}
