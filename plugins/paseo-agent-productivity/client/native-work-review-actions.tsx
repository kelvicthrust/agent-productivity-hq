import { Modal } from '@getpaseo/plugin/client/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { ReportInputs, WorkReviewState } from '../shared/report-contracts.ts';
import { formatRange } from '../shared/reporting-dates.ts';
import { filtersQuery, type Filters } from '../shared/reporting-filters.ts';
import {
  availableReviewConnections,
  reviewAccountUnavailable,
  reviewDataDisclosure,
  reviewGenerationLabel,
  reviewProgressLabel,
  reviewProviderName,
  waitingReviewConnection,
  type ReviewConnection,
  type ReviewSelection,
} from '../shared/work-review-provider.ts';
import { useNativeAction } from './native-api.ts';
import { hostQueryKey, useDashboard } from './native-reporting.tsx';
import {
  NativeActions,
  NativeAppearance,
  NativeCard,
  NativeProblem,
  NativeText,
  useColors,
  useDashboardLayout,
} from './native-ui.tsx';
import { NativeReviewButton, NativeReviewLink } from './native-work-review-ui.tsx';

export const nativeReviewAccountKey = (hostId: string) =>
  [...hostQueryKey(hostId), 'workReviewAccount'] as const;

export function nativeReviewScope(filters: Filters) {
  const { start, end, repos, provider, author } = filtersQuery(filters);
  return { start, end, ...(repos ? { repos } : {}), provider, author };
}

export const nativeReviewKey = (hostId: string, query: ReportInputs['workReview']) =>
  [...hostQueryKey(hostId), 'workReview', query] as const;

const nativeReviewAutomationKey = (hostId: string) =>
  [...hostQueryKey(hostId), 'workReviewAutomation', null] as const;

export function useNativeReviewAutomation(enabled = true) {
  const { hostId, request } = useDashboard();
  return useQuery({
    queryKey: nativeReviewAutomationKey(hostId),
    queryFn: () => request('workReviewAutomation'),
    enabled,
    refetchInterval: 60_000,
    retry: false,
  });
}

export function useNativeReviewAccount(enabled = true) {
  const { hostId, request } = useDashboard();
  return useQuery({
    queryKey: nativeReviewAccountKey(hostId),
    queryFn: () => request('workReviewAccount'),
    enabled,
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useNativeReviewSettings() {
  const { hostId, request } = useDashboard();
  const client = useQueryClient();
  const account = useNativeReviewAccount();
  const automation = useNativeReviewAutomation();
  const legacyDisconnect = useNativeAction();
  const [disconnectMessage, setDisconnectMessage] = useState<string | null>(null);
  const weeklyRefresh = useNativeAction();
  const [requestedEnabled, setRequestedEnabled] = useState<boolean>();

  async function refreshSettings() {
    await Promise.all([account.refetch(), automation.refetch()]);
  }

  function disconnect() {
    void legacyDisconnect.run(async (signal) => {
      setDisconnectMessage(null);
      try {
        const outcome = await request('workReviewDisconnect');
        if (!signal.aborted) setDisconnectMessage(outcome.message);
      } finally {
        await refreshSettings();
      }
    });
  }

  function toggleAutomation(
    enabled: boolean,
    connection: ReviewSelection = waitingReviewConnection,
  ) {
    void weeklyRefresh.run(async () => {
      setRequestedEnabled(enabled);
      try {
        const setting = await request(
          'workReviewSetAutomation',
          enabled
            ? { enabled: true, provider: connection.provider, source: connection.source }
            : { enabled: false },
        );
        const queryKey = nativeReviewAutomationKey(hostId);
        await client.cancelQueries({ queryKey, exact: true });
        client.setQueryData(queryKey, setting);
      } catch (error) {
        // Reconcile a lost response before the owner can retry.
        await refreshSettings();
        throw error;
      } finally {
        void client.invalidateQueries({ queryKey: [...hostQueryKey(hostId), 'workReview'] });
      }
    });
  }

  return {
    account,
    connections: account.isError ? [] : availableReviewConnections(account.data),
    automation,
    disconnectBusy: legacyDisconnect.busy,
    disconnectMessage,
    disconnectProblem: legacyDisconnect.problem,
    weeklyBusy: weeklyRefresh.busy,
    weeklyProblem:
      automation.data?.enabled === requestedEnabled ? undefined : weeklyRefresh.problem,
    disconnect,
    toggleAutomation,
  };
}

export type NativeReviewSettingsState = ReturnType<typeof useNativeReviewSettings>;

export function NativeReviewAccountGuide({
  account,
  connections,
  openSources,
  actions,
}: {
  account: ReturnType<typeof useNativeReviewAccount>;
  connections: readonly ReviewConnection[];
  openSources(): void;
  actions?: ReactNode;
}) {
  const retryAccount =
    account.isError || (connections.length === 0 && reviewAccountUnavailable(account.data));
  const sourceMessage = account.data?.providers?.find(
    (candidate) => candidate.source === 'sources',
  )?.message;

  return (
    <NativeReviewActionRow
      buttons={
        !account.isPending && (
          <>
            {retryAccount && (
              <NativeReviewButton
                label={account.isFetching ? 'Checking accounts…' : 'Retry account check'}
                disabled={account.isFetching}
                onPress={() => void account.refetch()}
              />
            )}
            <NativeReviewLink
              label={
                connections.length ? 'Manage accounts in Sources & repos' : 'Open Sources & repos'
              }
              onPress={openSources}
            />
            {actions}
          </>
        )
      }
    >
      <View style={{ gap: 4 }}>
        {account.isError ? (
          <NativeProblem message="Couldn’t check which accounts can generate a Work Review." />
        ) : account.isPending ? (
          <NativeText announce tone="foregroundMuted">
            Checking which accounts can generate a Work Review…
          </NativeText>
        ) : connections.length === 0 ? (
          <NativeText announce tone="foregroundMuted">
            {sourceMessage ??
              'Connect an eligible account in Sources & repos to generate a review.'}
          </NativeText>
        ) : (
          connections.map(({ provider, source, account: name }) => (
            <NativeText key={provider} tone="foregroundMuted">
              {reviewProviderName(provider)} plan{name ? ` · ${name}` : ''}
              {source === 'sources' ? ' · Existing sign-in' : ' · Work Review connection'}
            </NativeText>
          ))
        )}
      </View>
    </NativeReviewActionRow>
  );
}

export function NativeReviewConnection({ settings }: { settings: NativeReviewSettingsState }) {
  const { navigate } = useDashboard();
  const { account, connections, disconnectBusy, disconnectMessage, disconnectProblem } = settings;

  return (
    <>
      <NativeReviewAccountGuide
        account={account}
        connections={connections}
        openSources={() => navigate('sources')}
        actions={
          !account.isError &&
          account.data?.legacyGrant && (
            <NativeReviewButton
              label={disconnectBusy ? 'Disconnecting…' : 'Disconnect old Work Review sign-in'}
              disabled={disconnectBusy}
              onPress={settings.disconnect}
            />
          )
        }
      />
      {disconnectMessage && <NativeText announce>{disconnectMessage}</NativeText>}
      <NativeProblem message={disconnectProblem} />
    </>
  );
}

export function NativeReviewActionRow({
  children,
  buttons,
  feedback,
}: {
  children: ReactNode;
  buttons: ReactNode;
  feedback?: ReactNode;
}) {
  return (
    <>
      {buttons ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            columnGap: 16,
            rowGap: 8,
          }}
        >
          <View style={{ flexBasis: 256, flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
            {children}
          </View>
          <View style={{ marginStart: 'auto', maxWidth: '100%' }}>
            <NativeActions trailing>{buttons}</NativeActions>
          </View>
        </View>
      ) : (
        children
      )}
      {feedback && <View style={{ alignItems: 'flex-end' }}>{feedback}</View>}
    </>
  );
}

export function NativeReviewAutomation({ settings }: { settings: NativeReviewSettingsState }) {
  const { account, automation, connections, disconnectBusy, weeklyBusy } = settings;
  const enabled = automation.data?.enabled;
  const canEnable =
    enabled === false && !automation.isError && !account.isPending && !account.isError;
  const savedProvider = automation.data?.provider;
  const currentSelection =
    savedProvider && automation.data?.source
      ? { provider: savedProvider, source: automation.data.source }
      : connections[0];
  const ready =
    automation.data?.ready ??
    connections.some((connection) => !savedProvider || connection.provider === savedProvider);
  const status = weeklyBusy
    ? 'Saving automatic refresh setting…'
    : automation.isPending
      ? 'Checking automatic refresh…'
      : automation.isError
        ? 'Couldn’t read the automatic refresh setting.'
        : enabled
          ? ready
            ? savedProvider
              ? `On · ${reviewProviderName(savedProvider)}`
              : 'On'
            : 'On. Waiting for a Work Review connection.'
          : 'Off';

  const choices = canEnable ? (connections.length ? connections : [undefined]) : [];
  const controls = (
    <View style={{ alignItems: 'flex-end', gap: 4, maxWidth: '100%' }}>
      {choices.map((connection) => (
        <NativeReviewButton
          key={connection?.provider ?? 'waiting'}
          label={
            choices.length > 1 && connection
              ? `Turn on with ${reviewProviderName(connection.provider)}`
              : 'Turn on automatic refresh'
          }
          disabled={weeklyBusy || disconnectBusy}
          onPress={() => settings.toggleAutomation(true, connection)}
          style={{ alignSelf: 'flex-end' }}
        />
      ))}
      {enabled && (
        <NativeReviewButton
          label="Turn off automatic refresh"
          disabled={weeklyBusy}
          onPress={() => settings.toggleAutomation(false)}
          style={{ alignSelf: 'flex-end' }}
        />
      )}
      <NativeText announce style={{ textAlign: 'right', flexShrink: 1 }}>
        {status}
      </NativeText>
    </View>
  );

  return (
    <NativeCard style={{ gap: 12 }}>
      <NativeReviewActionRow buttons={controls}>
        <View style={{ gap: 8 }}>
          <NativeText heading size={16}>
            Keep this week up to date
          </NativeText>
          <NativeText tone="foregroundMuted">
            HQ can refresh the current week’s review when evidence changes and HQ is running, at
            most once every 6 hours. The review covers My PRs, all repos and both agent providers.
            This continues each week until you turn it off.
          </NativeText>
          {enabled && currentSelection && (
            <NativeText tone="foregroundMuted">{reviewDataDisclosure(currentSelection)}</NativeText>
          )}
          {enabled && !ready && connections.length > 0 && (
            <NativeText tone="foregroundMuted">
              To use a different connection, turn off automatic refresh and then turn it on again.
            </NativeText>
          )}
          {choices.map((connection) => (
            <NativeText key={connection?.provider ?? 'waiting'} tone="foregroundMuted">
              {!connection && 'HQ waits for an eligible Sources connection before sending data. '}
              {reviewDataDisclosure(connection ?? waitingReviewConnection)}
            </NativeText>
          ))}
        </View>
      </NativeReviewActionRow>
      <NativeProblem message={settings.weeklyProblem} />
      {automation.isError && (
        <NativeActions trailing>
          <NativeReviewButton
            label="Retry automatic refresh check"
            onPress={() => void automation.refetch()}
          />
        </NativeActions>
      )}
    </NativeCard>
  );
}

type PendingReview = {
  connection: ReviewConnection;
  regenerateVersion?: number;
  revision: boolean;
};

export function NativeGenerateReview({
  state,
  connections,
  enabled = true,
  copyAction,
  renderActions,
  inlineConsent,
  initialConnection,
}: {
  state: WorkReviewState;
  connections: ReviewConnection[];
  enabled?: boolean;
  copyAction?: ReactNode;
  renderActions(buttons: ReactNode, feedback: ReactNode, consent: ReactNode): ReactNode;
  inlineConsent?: boolean;
  initialConnection?: ReviewConnection;
}) {
  const { filters, hostId, request } = useDashboard();
  const client = useQueryClient();
  const colors = useColors();
  const layout = useDashboardLayout();
  const action = useNativeAction();
  const displayedVersion = state.review?.version;
  const busy = enabled && (action.busy || state.status === 'running');
  const scope = nativeReviewScope(filters);

  function confirmation(connection: ReviewConnection): PendingReview {
    return {
      connection,
      ...(displayedVersion === undefined ? {} : { regenerateVersion: displayedVersion }),
      revision: state.locked === true && displayedVersion !== undefined,
    };
  }

  const [selected, setSelected] = useState<PendingReview | null>();
  if (!enabled && selected) setSelected(null);
  const choice =
    selected === undefined && initialConnection && !busy && !state.empty
      ? confirmation(initialConnection)
      : selected;
  const connectionAvailable =
    choice &&
    connections.some(
      (candidate) =>
        candidate.provider === choice.connection.provider &&
        candidate.source === choice.connection.source &&
        candidate.account === choice.connection.account,
    );
  const pending = enabled && connectionAvailable ? choice : undefined;
  const showProviderActions =
    enabled && !(state.status === 'idle' && state.empty) && !(inlineConsent && pending);

  function confirm(selection: PendingReview) {
    void action.run(async () => {
      setSelected(null);
      const queryKey = nativeReviewKey(hostId, scope);
      try {
        const nextState = await request('workReviewGenerate', {
          ...scope,
          generationProvider: selection.connection.provider,
          source: selection.connection.source,
          consent: true,
          ...(selection.revision ? { revision: true } : {}),
          ...(selection.regenerateVersion === undefined
            ? {}
            : {
                regenerateVersion: selection.regenerateVersion,
              }),
        });
        await client.cancelQueries({ queryKey, exact: true });
        client.setQueryData(queryKey, nextState);
      } catch (error) {
        void client.invalidateQueries({ queryKey: nativeReviewAccountKey(hostId), exact: true });
        throw error;
      } finally {
        // Reconcile a lost response by reading the original scope without repeating the write.
        await client.invalidateQueries({ queryKey, exact: true });
      }
    });
  }

  const consentLabel =
    pending && reviewGenerationLabel(pending.connection, pending.regenerateVersion !== undefined);
  const consentTitle =
    consentLabel && `${consentLabel} for ${formatRange(scope.start, scope.end)}?`;
  const consent = pending && consentLabel && (
    <>
      <NativeText>
        {reviewDataDisclosure(pending.connection)} HQ saves generated session notes, reviews and
        evidence links on this machine.
        {pending.regenerateVersion !== undefined &&
          ' Regenerating saves a new version and keeps the previous review.'}
      </NativeText>
      <NativeActions trailing>
        <NativeReviewButton label="Cancel" onPress={() => setSelected(null)} />
        <NativeReviewButton
          label={consentLabel}
          disabled={busy || state.empty}
          onPress={() => confirm(pending)}
        />
      </NativeActions>
    </>
  );

  const buttons = (copyAction || (showProviderActions && connections.length > 0)) && (
    <>
      {showProviderActions &&
        connections.map((connection) => (
          <NativeReviewButton
            key={connection.provider}
            label={reviewGenerationLabel(connection, displayedVersion !== undefined)}
            disabled={busy || Boolean(pending)}
            onPress={() => setSelected(confirmation(connection))}
          />
        ))}
      {copyAction}
    </>
  );
  const feedback = busy ? (
    <NativeText announce tone="foregroundMuted" style={{ textAlign: 'right' }}>
      {reviewProgressLabel(
        state.phase,
        state.review ? undefined : 'The review will appear here when it’s ready.',
      )}
      {state.status === 'running' && state.message && `\n${state.message}`}
    </NativeText>
  ) : enabled && state.status === 'idle' && action.problem ? (
    <NativeProblem message={action.problem} />
  ) : null;

  return (
    <>
      {renderActions(
        buttons,
        feedback,
        inlineConsent && consentTitle && (
          <>
            <NativeText heading>{consentTitle}</NativeText>
            {consent}
          </>
        ),
      )}
      {!inlineConsent && consentTitle && (
        <Modal open onOpenChange={(open) => !open && setSelected(null)} title={consentTitle}>
          <Modal.Content
            style={{ backgroundColor: colors.surface1 }}
            contentContainerStyle={{ gap: 12 }}
          >
            <NativeAppearance colors={colors} layout={layout}>
              {consent}
            </NativeAppearance>
          </Modal.Content>
        </Modal>
      )}
    </>
  );
}
