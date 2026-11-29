import * as paseo from '@getpaseo/plugin/client';
import { Modal } from '@getpaseo/plugin/client/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { WorkReviewState } from '../shared/report-contracts.ts';
import { formatRange } from '../shared/reporting-dates.ts';
import { filtersQuery } from '../shared/reporting-filters.ts';
import { NativeRequestError, useNativeAction } from './native-api.ts';
import { hostQueryKey, useDashboard, useDashboardQuery } from './native-reporting.tsx';
import {
  NativeActions,
  NativeAppearance,
  NativeButton,
  NativeCard,
  NativeProblem,
  NativeText,
  useColors,
  useDashboardLayout,
} from './native-ui.tsx';

const AUTHORIZATION_ENDPOINT = 'https://auth.openai.com/api/accounts/authorize?';

export const nativeReviewAccountKey = (hostId: string) =>
  [...hostQueryKey(hostId), 'workReviewAccount'] as const;

export function useNativeReviewAutomation(enabled = true) {
  return useDashboardQuery('workReviewAutomation', undefined, { enabled, interval: 60_000 });
}

export function useNativeReviewAccount(enabled = true) {
  const { hostId, request } = useDashboard();
  return useQuery({
    queryKey: nativeReviewAccountKey(hostId),
    queryFn: () => request('workReviewAccount'),
    enabled,
    retry: false,
    refetchInterval: ({ state }) => (state.data?.status === 'pending' ? 2_000 : false),
  });
}

export function useNativeReviewSettings() {
  const { hostId, request } = useDashboard();
  const client = useQueryClient();
  const account = useNativeReviewAccount();
  const automation = useNativeReviewAutomation();
  const connection = useNativeAction();
  const weeklyRefresh = useNativeAction();
  const [signInUrl, setSignInUrl] = useState<string>();

  async function refreshSettings() {
    await Promise.all([account.refetch(), automation.refetch()]);
  }

  function connect(newProfile: boolean) {
    void connection.run(async (signal) => {
      setSignInUrl(undefined);
      try {
        const { url } = await request('workReviewConnect', newProfile ? { newProfile } : {});
        if (signal.aborted) return;
        if (!url.startsWith(AUTHORIZATION_ENDPOINT))
          throw new NativeRequestError('invalid_sign_in_url', 'HQ couldn’t open the sign-in link.');
        setSignInUrl(url);
      } finally {
        if (!signal.aborted) await refreshSettings();
      }
    });
  }

  function disconnect() {
    void connection.run(async (signal) => {
      await request('workReviewDisconnect');
      if (signal.aborted) return;
      setSignInUrl(undefined);
      await refreshSettings();
    });
  }

  function toggleAutomation() {
    void weeklyRefresh.run(async () => {
      try {
        await request('workReviewSetAutomation', { enabled: !automation.data?.enabled });
      } finally {
        await Promise.all([
          refreshSettings(),
          client.invalidateQueries({ queryKey: [...hostQueryKey(hostId), 'workReview'] }),
        ]);
      }
    });
  }

  function openSignIn(url: string) {
    void connection.run(async () => {
      try {
        await paseo.openExternalUrl(url);
      } catch {
        throw new NativeRequestError(
          'open_sign_in_failed',
          'Couldn’t open ChatGPT sign-in. Try again.',
        );
      }
      await account.refetch();
    });
  }

  function manageUsage() {
    void connection.run(() => paseo.openExternalUrl('https://chatgpt.com/settings/usage'));
  }

  return {
    account,
    connected: account.data?.status === 'connected' && !account.isError,
    automation,
    busy: connection.busy || weeklyRefresh.busy,
    connectionBusy: connection.busy,
    connectionProblem: connection.problem,
    weeklyProblem: weeklyRefresh.problem,
    signInUrl,
    connect,
    disconnect,
    openSignIn,
    manageUsage,
    toggleAutomation,
  };
}

export type NativeReviewSettingsState = ReturnType<typeof useNativeReviewSettings>;

export function NativeReviewConnection({
  settings,
  primary = false,
}: {
  settings: NativeReviewSettingsState;
  primary?: boolean;
}) {
  const { account, connected, busy, connectionProblem, signInUrl } = settings;
  const status = account.data?.status;
  const pending = status === 'pending' && !account.isError;
  const canConnect = !account.isError && (status === 'disconnected' || status === 'needs_consent');

  return (
    <>
      <NativeText announce>
        {account.isError
          ? 'Couldn’t read the Work Review connection.'
          : pending
            ? 'Waiting for ChatGPT to finish connecting to HQ.'
            : (account.data?.message ??
              (connected
                ? `Using ChatGPT plan${account.data?.account ? ` · ${account.data.account}` : ''}`
                : status === 'unavailable'
                  ? 'ChatGPT sign-in is unavailable for Work Review on this installation.'
                  : status
                    ? 'Connect ChatGPT to use your plan’s allowance for Work Review.'
                    : 'Checking the Work Review connection…'))}
      </NativeText>
      {pending ? (
        <>
          {account.data?.message && <NativeText>{account.data.message}</NativeText>}
          <NativeText tone="foregroundMuted">
            Finish sign-in in a browser on the Mac running HQ. Wait for “ChatGPT sign-in is
            complete,” then return here to generate your review.
          </NativeText>
          {!signInUrl && (
            <NativeText tone="foregroundMuted">
              Use the browser where you started sign-in, or cancel and start again here.
            </NativeText>
          )}
        </>
      ) : canConnect ? (
        <NativeText tone="foregroundMuted">
          Finish sign-in in a browser on the Mac running HQ.
        </NativeText>
      ) : null}
      <NativeActions>
        {account.isError && (
          <NativeButton
            label="Retry connection check"
            primary={primary}
            onPress={() => void account.refetch()}
          />
        )}
        {canConnect && (
          <NativeButton
            label="Continue with ChatGPT"
            onPress={() => settings.connect(false)}
            disabled={busy}
            primary={primary}
          />
        )}
        {canConnect && status === 'disconnected' && account.data?.account && (
          <NativeButton
            label="Use a different ChatGPT account"
            onPress={() => settings.connect(true)}
            disabled={busy}
          />
        )}
        {pending && signInUrl && (
          <NativeButton
            label="Open ChatGPT sign-in"
            disabled={busy}
            onPress={() => settings.openSignIn(signInUrl)}
            primary={primary}
          />
        )}
        {connected && (
          <NativeButton label="Manage usage" disabled={busy} onPress={settings.manageUsage} />
        )}
        {(pending || connected || (canConnect && status === 'needs_consent')) && (
          <NativeButton
            label={pending ? 'Cancel sign-in' : 'Disconnect ChatGPT'}
            disabled={busy}
            onPress={settings.disconnect}
          />
        )}
      </NativeActions>
      {settings.connectionBusy && (
        <NativeText announce>Updating the ChatGPT connection…</NativeText>
      )}
      <NativeProblem message={connectionProblem} />
    </>
  );
}

export function NativeReviewAutomation({ settings }: { settings: NativeReviewSettingsState }) {
  const { automation, connected, busy } = settings;
  const enabled = automation.data?.enabled;

  return (
    <NativeCard title="Keep this week up to date">
      <NativeText tone="foregroundMuted">
        Refresh the current week’s review for My PRs, all repos and both providers when evidence
        changes and HQ is running, at most once every 6 hours. This continues each week until you
        turn it off. A refresh can send selected session excerpts and pull request metadata to
        OpenAI and use your connected ChatGPT plan.
      </NativeText>
      <NativeText announce>
        {automation.isError
          ? 'Couldn’t read the automatic refresh setting.'
          : enabled
            ? connected
              ? 'On'
              : 'Paused. Connect ChatGPT to resume automatic refresh.'
            : enabled === false
              ? connected
                ? 'Off'
                : 'Off. Connect ChatGPT to turn on automatic refresh.'
              : 'Checking automatic refresh…'}
      </NativeText>
      {automation.isError ? (
        <NativeButton
          label="Retry automatic refresh check"
          onPress={() => void automation.refetch()}
        />
      ) : enabled !== undefined ? (
        <NativeButton
          label={enabled ? 'Turn off automatic refresh' : 'Turn on automatic refresh'}
          disabled={busy || (!enabled && !connected)}
          onPress={settings.toggleAutomation}
        />
      ) : null}
      <NativeProblem message={settings.weeklyProblem} />
    </NativeCard>
  );
}

export function NativeGenerateReview({
  state,
  onRequest,
}: {
  state: WorkReviewState;
  onRequest(): Promise<unknown>;
}) {
  const { filters, request } = useDashboard();
  const colors = useColors();
  const layout = useDashboardLayout();
  const action = useNativeAction();
  const [open, setOpen] = useState(false);
  const busy = action.busy || state.status === 'running';
  const revision = state.locked && state.review !== null;
  const label = revision ? 'Create revision' : state.review ? 'Update review' : 'Generate review';
  const { start, end, repos, provider, author } = filtersQuery(filters);
  return (
    <>
      {(busy || !state.review || state.changed || state.status === 'failed') && (
        <NativeButton
          label={busy ? 'Generating review…' : label}
          onPress={() => setOpen(true)}
          disabled={busy}
          primary
        />
      )}
      <NativeProblem message={action.problem} />
      {open && (
        <Modal open onOpenChange={setOpen} title={`${label} for ${formatRange(start, end)}?`}>
          <Modal.Content
            style={{ backgroundColor: colors.surface1 }}
            contentContainerStyle={{ gap: 12 }}
          >
            <NativeAppearance colors={colors} layout={layout}>
              <NativeText>
                HQ sends selected session excerpts and pull request metadata for this scope to
                OpenAI. This uses your connected ChatGPT plan. HQ saves generated session notes,
                reviews and evidence links on this Mac.
              </NativeText>
              <NativeActions>
                <NativeButton label="Cancel" onPress={() => setOpen(false)} />
                <NativeButton
                  label={label}
                  disabled={busy}
                  onPress={() =>
                    void action.run(async () => {
                      setOpen(false);
                      try {
                        await request('workReviewGenerate', {
                          start,
                          end,
                          ...(repos ? { repos } : {}),
                          provider,
                          author,
                          consent: true,
                          ...(revision ? { revision } : {}),
                        });
                      } finally {
                        await onRequest();
                      }
                    })
                  }
                  primary
                />
              </NativeActions>
            </NativeAppearance>
          </Modal.Content>
        </Modal>
      )}
    </>
  );
}
