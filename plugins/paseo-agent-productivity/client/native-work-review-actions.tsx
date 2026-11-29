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

export function useNativeReviewAccount() {
  const { hostId, request } = useDashboard();
  return useQuery({
    queryKey: nativeReviewAccountKey(hostId),
    queryFn: () => request('workReviewAccount'),
    retry: false,
    refetchInterval: ({ state }) => (state.data?.status === 'pending' ? 2_000 : false),
  });
}

export function NativeReviewSettings() {
  const { hostId, request } = useDashboard();
  const client = useQueryClient();
  const account = useNativeReviewAccount();
  const automation = useNativeReviewAutomation();
  const action = useNativeAction();
  const [signInUrl, setSignInUrl] = useState<string>();
  const status = account.data?.status;
  const pending = status === 'pending';
  const connected = status === 'connected' && !account.isError;
  const enabled = automation.data?.enabled;

  async function refreshSettings() {
    await Promise.all([account.refetch(), automation.refetch()]);
  }

  function connect(newProfile: boolean) {
    void action.run(async (signal) => {
      const { url } = await request('workReviewConnect', newProfile ? { newProfile } : {});
      if (signal.aborted) return;
      await refreshSettings();
      if (signal.aborted) return;
      if (!url.startsWith(AUTHORIZATION_ENDPOINT))
        throw new NativeRequestError('invalid_sign_in_url', 'HQ couldn’t open the sign-in link.');
      setSignInUrl(url);
    });
  }

  function disconnect() {
    void action.run(async (signal) => {
      await request('workReviewDisconnect');
      if (signal.aborted) return;
      setSignInUrl(undefined);
      await refreshSettings();
    });
  }

  function toggleAutomation() {
    void action.run(async () => {
      try {
        await request('workReviewSetAutomation', { enabled: !enabled });
      } finally {
        await Promise.all([
          refreshSettings(),
          client.invalidateQueries({ queryKey: [...hostQueryKey(hostId), 'workReview'] }),
        ]);
      }
    });
  }

  return (
    <>
      <NativeCard title="ChatGPT plan">
        <NativeText announce>
          {account.isError
            ? 'Couldn’t read the Work Review connection.'
            : (account.data?.message ??
              (status === 'connected'
                ? `Using ChatGPT plan${account.data?.account ? ` · ${account.data.account}` : ''}`
                : pending
                  ? 'Waiting for ChatGPT sign-in.'
                  : status === 'unavailable'
                    ? 'ChatGPT sign-in is unavailable for Work Review on this installation.'
                    : status
                      ? 'Connect ChatGPT to use your plan for Work Review.'
                      : 'Checking the Work Review connection…'))}
        </NativeText>
        {(status === 'disconnected' || status === 'needs_consent' || pending) && (
          <NativeText tone="foregroundMuted">
            Finish sign-in in a browser on the Mac running HQ.
          </NativeText>
        )}
        <NativeActions>
          {account.isError && (
            <NativeButton label="Retry connection check" onPress={() => void account.refetch()} />
          )}
          {!account.isError && (status === 'disconnected' || status === 'needs_consent') && (
            <NativeButton
              label="Continue with ChatGPT"
              onPress={() => connect(false)}
              disabled={action.busy}
            />
          )}
          {status === 'disconnected' && account.data?.account && (
            <NativeButton
              label="Use a different ChatGPT account"
              onPress={() => connect(true)}
              disabled={action.busy}
            />
          )}
          {pending && signInUrl && (
            <NativeButton
              label="Open ChatGPT sign-in"
              disabled={action.busy}
              onPress={() =>
                void action.run(async () => {
                  await paseo.openExternalUrl(signInUrl);
                  await account.refetch();
                })
              }
            />
          )}
          {connected && (
            <NativeButton
              label="Manage usage"
              disabled={action.busy}
              onPress={() =>
                void action.run(() => paseo.openExternalUrl('https://chatgpt.com/settings/usage'))
              }
            />
          )}
          {(pending || connected || status === 'needs_consent') && (
            <NativeButton
              label={pending ? 'Cancel sign-in' : 'Disconnect ChatGPT'}
              disabled={action.busy}
              onPress={disconnect}
            />
          )}
        </NativeActions>
        {action.busy && <NativeText announce>Updating Work Review…</NativeText>}
        <NativeProblem message={action.problem} />
      </NativeCard>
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
            disabled={action.busy || (!enabled && !connected)}
            onPress={toggleAutomation}
          />
        ) : null}
      </NativeCard>
    </>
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
  const label = revision ? 'Create revision' : state.review ? 'Update review' : 'Generate update';
  const { start, end, repos, provider, author } = filtersQuery(filters);
  return (
    <>
      {(busy || !state.review || state.changed || state.status === 'failed') && (
        <NativeButton
          label={busy ? 'Generating update…' : label}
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
