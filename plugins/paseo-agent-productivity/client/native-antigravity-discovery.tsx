import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { AntigravityDiscovery } from '../shared/report-contracts.ts';
import { ReportIcon } from './native-session.tsx';
import { NativeRow, NativeText, useDashboardLayout } from './native-ui.tsx';

const surfaces = [
  ['cli', 'CLI'],
  ['app', 'App'],
  ['ide', 'IDE'],
] as const;

export function NativeAntigravityLocations({ discovery }: { discovery: AntigravityDiscovery }) {
  return (
    <>
      <NativeText tone="foregroundMuted" size={12}>
        {discovery.cliOnPath ? 'CLI executable found on PATH' : 'CLI executable not found on PATH'}
      </NativeText>
      {surfaces.map(([id, label]) => {
        const { transcripts, incomplete } = discovery.surfaces[id];
        return (
          <NativeText key={id} tone="foregroundMuted" size={12}>
            {label} · {transcripts} transcript {transcripts === 1 ? 'file' : 'files'}
            {incomplete ? ' · Some locations could not be checked' : ''}
          </NativeText>
        );
      })}
    </>
  );
}

export function NativeAntigravityDiscovery({
  discovery,
  action,
}: {
  discovery: AntigravityDiscovery;
  action: ReactNode;
}) {
  const { compact } = useDashboardLayout();
  return (
    <NativeRow>
      <View
        style={{
          alignItems: 'flex-start',
          flexDirection: compact ? 'column' : 'row',
          columnGap: 24,
          rowGap: 8,
        }}
      >
        <View style={{ width: compact ? undefined : 220, gap: 4 }}>
          <NativeText size={14} style={{ fontWeight: '700' }}>
            Antigravity
          </NativeText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <ReportIcon name="info" size={14} />
            <NativeText tone="foregroundMuted" size={12} style={{ fontWeight: '600' }}>
              Discovery only
            </NativeText>
          </View>
        </View>
        <View style={{ flex: compact ? undefined : 1, minWidth: 0, gap: 4 }}>
          <NativeAntigravityLocations discovery={discovery} />
          <NativeText tone="foregroundMuted" size={12}>
            Refresh imports retained CLI activity. Token totals unavailable.
          </NativeText>
          <NativeText tone="foregroundMuted" size={12}>
            Plan limits unavailable
          </NativeText>
          <NativeText tone="foregroundMuted" size={12}>
            Checked {new Date(discovery.checkedAt).toLocaleString()}
          </NativeText>
        </View>
        {action}
      </View>
    </NativeRow>
  );
}
