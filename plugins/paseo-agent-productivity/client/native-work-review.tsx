import { copyText, Icon, Modal } from '@getpaseo/plugin/client/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { WorkReviewEvidence, WorkReviewVersion } from '../shared/report-contracts.ts';
import { formatRange } from '../shared/reporting-dates.ts';
import { filtersQuery, periodOf, type Filters } from '../shared/reporting-filters.ts';
import { colors } from '../shared/reporting-palette.ts';
import {
  availableReviewConnections,
  reviewEmptyMessage,
  reviewHighlights,
  reviewStartLabel,
} from '../shared/work-review-provider.ts';
import type { NativeRequest } from './native-api.ts';
import { PullRequestTitle } from './native-delivery.tsx';
import {
  deliveryScope,
  formatInstant,
  ReportSegments,
  usageScope,
} from './native-report-details.tsx';
import { hostQueryKey, ReportLoading, useDashboard } from './native-reporting.tsx';
import {
  cardShadow,
  NativeActions,
  NativeAppearance,
  NativeButton,
  NativeCard,
  NativeProblem,
  NativeRow,
  NativeText,
  useColors,
  useDashboardLayout,
} from './native-ui.tsx';
import {
  NativeGenerateReview,
  NativeReviewAccountGuide,
  NativeReviewAutomation,
  NativeReviewConnection,
  nativeReviewAccountKey,
  useNativeReviewAccount,
  useNativeReviewAutomation,
  useNativeReviewSettings,
  type NativeReviewSettingsState,
} from './native-work-review-actions.tsx';

const sections = [
  ['shipped', 'Shipped'],
  ['team', 'Team merges'],
  ['progress', 'Other progress'],
  ['open', 'Still open'],
] as const;

type EvidenceContext = { hostId: string; request: NativeRequest };

function reviewScope(filters: Filters) {
  const { start, end, repos, provider, author } = filtersQuery(filters);
  return { start, end, ...(repos ? { repos } : {}), provider, author };
}

function useReview(version?: number) {
  const { hostId, request, filters, bootstrap } = useDashboard();
  const client = useQueryClient();
  const query = { ...reviewScope(filters), ...(version === undefined ? {} : { version }) };
  const followWeekly =
    version === undefined &&
    periodOf(filters, bootstrap) === 'this-week' &&
    filters.author === 'mine' &&
    filters.provider === 'all' &&
    filters.repos.length === 0;
  const automation = useNativeReviewAutomation(followWeekly);
  return useQuery({
    queryKey: [...hostQueryKey(hostId), 'workReview', query],
    queryFn: async () => {
      const state = await request('workReview', query);
      if (version === undefined && state.status === 'failed')
        void client.invalidateQueries({ queryKey: nativeReviewAccountKey(hostId), exact: true });
      return state;
    },
    retry: false,
    refetchInterval: ({ state }) =>
      version === undefined && state.data?.status === 'running'
        ? 1_500
        : followWeekly && automation.data?.enabled && state.data
          ? state.data.status === 'idle' && !state.data.review
            ? 15_000
            : 5 * 60_000
          : false,
  });
}

function EvidenceRow({ item, context }: { item: WorkReviewEvidence; context: EvidenceContext }) {
  const [open, setOpen] = useState(false);
  const { hostId, request } = context;
  const pullRequest = useQuery({
    queryKey: [...hostQueryKey(hostId), 'prDetail', { prId: item.id }],
    queryFn: () => request('prDetail', { prId: item.id }),
    enabled: open && item.kind === 'pr',
    retry: false,
  });
  return (
    <View style={{ gap: 4 }}>
      <NativeButton label={item.label} expanded={open} onPress={() => setOpen(!open)} />
      {open && (
        <NativeRow>
          <NativeText tone="foregroundMuted">
            {[
              item.kind === 'pr' ? 'Merged pull request' : 'Local session',
              item.repo,
              formatRange(item.date, item.date),
            ]
              .filter(Boolean)
              .join(' · ')}
          </NativeText>
          {item.notes?.map((note, index) => (
            <NativeText key={index}>• {note}</NativeText>
          ))}
          {item.kind === 'pr' &&
            (pullRequest.data?.pr ? (
              <PullRequestTitle pr={pullRequest.data.pr} />
            ) : (
              <ReportLoading
                label="pull request"
                error={pullRequest.error}
                retry={() => void pullRequest.refetch()}
              />
            ))}
        </NativeRow>
      )}
    </View>
  );
}

function ReviewActionRow({
  children,
  buttons,
  feedback,
}: {
  children: ReactNode;
  buttons: ReactNode;
  feedback: ReactNode;
}) {
  return (
    <>
      {buttons ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flexBasis: 220, flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
            {children}
          </View>
          <View style={{ marginStart: 'auto', maxWidth: '100%' }}>
            <NativeActions trailing>{buttons}</NativeActions>
          </View>
        </View>
      ) : (
        children
      )}
      {feedback}
    </>
  );
}

function ReviewReport({
  review,
  context,
  timezone,
  renderHeadline,
}: {
  review: WorkReviewVersion;
  context: EvidenceContext;
  timezone?: string;
  renderHeadline?(headline: ReactNode): ReactNode;
}) {
  const highlights = reviewHighlights(review);
  const remaining = review.bullets.filter((bullet) => !highlights.includes(bullet));

  function evidence(items: WorkReviewEvidence[]) {
    return items.map((item) => (
      <EvidenceRow key={`${item.kind}-${item.id}-${item.date}`} item={item} context={context} />
    ));
  }

  function claim(bullet: WorkReviewVersion['bullets'][number], index: number, showKind = false) {
    return (
      <View key={index} style={{ gap: 4 }}>
        {showKind && (
          <NativeText tone="foregroundMuted">
            {sections.find(([kind]) => kind === bullet.kind)?.[1]}
          </NativeText>
        )}
        <NativeText>• {bullet.text}</NativeText>
        {evidence(bullet.evidence)}
      </View>
    );
  }

  const headline = <NativeText heading>{review.headline}</NativeText>;
  return (
    <View style={{ gap: 12 }}>
      {timezone && (
        <NativeText tone="foregroundMuted">
          Version {review.version} · Saved {formatInstant(review.createdAt, timezone)}
        </NativeText>
      )}
      {renderHeadline ? renderHeadline(headline) : headline}
      {evidence(review.headlineEvidence)}
      {highlights.map((bullet, index) => claim(bullet, index, true))}
      {sections.map(([kind, title]) => {
        const bullets = remaining.filter((bullet) => bullet.kind === kind);
        if (!bullets.length) return null;
        return (
          <NativeRow key={kind}>
            <NativeText heading>{title}</NativeText>
            {bullets.map((bullet, index) => claim(bullet, index))}
          </NativeRow>
        );
      })}
      {review.coverage.length > 0 && (
        <NativeRow>
          <NativeText heading>Source coverage</NativeText>
          {review.coverage.map((note, index) => (
            <NativeText key={index}>• {note}</NativeText>
          ))}
        </NativeRow>
      )}
    </View>
  );
}

function CopyReview({ review, range }: { review: WorkReviewVersion; range: string }) {
  const [copy, setCopy] = useState<'ready' | 'done' | 'failed'>('ready');
  const text = [
    `Work Review · ${range}`,
    review.headline,
    ...sections.flatMap(([kind, title]) => {
      const bullets = review.bullets.filter((bullet) => bullet.kind === kind);
      return bullets.length
        ? [[title, ...bullets.map((bullet) => `- ${bullet.text}`)].join('\n')]
        : [];
    }),
  ].join('\n\n');

  async function copyUpdate() {
    try {
      await copyText(text);
      setCopy('done');
    } catch {
      setCopy('failed');
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <NativeButton label="Copy update" onPress={() => void copyUpdate()} />
      {copy === 'done' && <NativeText announce>Copied to clipboard.</NativeText>}
      {copy === 'failed' && (
        <View style={{ gap: 4 }}>
          <NativeText announce>
            Clipboard access is unavailable. Select the update to copy it.
          </NativeText>
          <Text selectable style={{ color: colors.text }}>
            {text}
          </Text>
        </View>
      )}
    </View>
  );
}

function ReviewContent({
  result,
  context,
  timezone,
  latest = true,
  showEmpty = true,
  showRunning = true,
  renderHeadline,
}: {
  result: ReturnType<typeof useReview>;
  context: EvidenceContext;
  timezone?: string;
  latest?: boolean;
  showEmpty?: boolean;
  showRunning?: boolean;
  renderHeadline?(headline: ReactNode): ReactNode;
}) {
  const state = result.data;
  return (
    <>
      {(!state || result.isError) && (
        <ReportLoading
          label="work review"
          error={result.error}
          retry={() => void result.refetch()}
        />
      )}
      {latest && state?.status === 'failed' && (
        <NativeProblem message={state.message ?? 'The work review couldn’t be generated.'} />
      )}
      {state?.review ? (
        <ReviewReport
          key={state.review.version}
          review={state.review}
          context={context}
          timezone={timezone}
          renderHeadline={renderHeadline}
        />
      ) : showRunning && state?.status === 'running' ? (
        <NativeText announce>Generating the work review…</NativeText>
      ) : showEmpty && state?.status === 'idle' ? (
        <NativeText tone="foregroundMuted">No review has been saved for this scope.</NativeText>
      ) : null}
    </>
  );
}

export function NativeWorkReviewPreview() {
  const { filters } = useDashboard();
  return <ReviewPreviewScope key={JSON.stringify(reviewScope(filters))} />;
}

function ReviewPreviewScope() {
  const context = useDashboard();
  const { filters, bootstrap, navigate } = context;
  const result = useReview();
  const [open, setOpen] = useState(false);
  const theme = useColors();
  const layout = useDashboardLayout();
  const state = result.data;
  const review = state?.review;
  const readyToStart = state?.status === 'idle' && !review && !result.isError;
  const account = useNativeReviewAccount((readyToStart && !state.empty) || open);
  const connections = account.isError ? [] : availableReviewConnections(account.data);
  const startLabel = reviewStartLabel(connections, account.isPending);
  const range = formatRange(filters.start, filters.end);
  const period = periodOf(filters, bootstrap);
  const title =
    period === 'today'
      ? 'Daily work review'
      : period.endsWith('week')
        ? 'Weekly work review'
        : period.endsWith('month')
          ? 'Monthly work review'
          : 'Work review';
  const summary =
    review?.headline ??
    (result.isError || state?.status === 'failed'
      ? 'The work review couldn’t be loaded or generated.'
      : result.isPending
        ? 'Loading the work review…'
        : state?.status === 'running'
          ? 'Generating the work review…'
          : state?.empty
            ? 'No work evidence for this period.'
            : `${startLabel} · ${range}`);
  const highlights = review ? reviewHighlights(review) : [];
  const copyAction = review && <CopyReview key={review.version} review={review} range={range} />;
  const canManageInPlace = state && !result.isError && !state.empty;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={['Work Review', summary, ...highlights.map(({ text }) => text)].join(
          ', ',
        )}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          ...cardShadow,
          backgroundColor: pressed ? colors['surface-sunken'] : colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 8,
          padding: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        })}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <NativeText heading size={16}>
            Work Review
          </NativeText>
          <Text numberOfLines={2} style={{ color: colors['text-muted'] }}>
            {summary}
          </Text>
          {highlights.map(({ text }) => (
            <Text key={text} numberOfLines={2} style={{ color: colors['text-muted'] }}>
              • {text}
            </Text>
          ))}
        </View>
        <Icon name="ChevronRight" size={19} color={colors.action} />
      </Pressable>
      {open && (
        <Modal title={title} open onOpenChange={setOpen}>
          <Modal.Content
            style={{ backgroundColor: theme.surface1 }}
            contentContainerStyle={{ gap: 12 }}
          >
            <NativeAppearance colors={theme} layout={layout}>
              <NativeText tone="foregroundMuted">{range}</NativeText>
              {state?.status === 'idle' && state.empty && (
                <NativeText announce tone="foregroundMuted">
                  {reviewEmptyMessage(Boolean(review))}
                </NativeText>
              )}
              <ReviewContent
                result={result}
                context={context}
                showEmpty={!canManageInPlace && !state?.empty}
                showRunning={!canManageInPlace}
              />
              {canManageInPlace && !review && (
                <NativeText tone="foregroundMuted">
                  PRs · {deliveryScope(filters)}
                  {'\n'}Sessions · {usageScope(filters)}
                </NativeText>
              )}
              {canManageInPlace && state.status !== 'running' && connections.length === 0 && (
                <NativeReviewAccountGuide
                  account={account}
                  connections={connections}
                  openSources={() => {
                    setOpen(false);
                    navigate('sources');
                  }}
                />
              )}
              <NativeButton
                label="Manage review"
                onPress={() => {
                  setOpen(false);
                  navigate('work-review');
                }}
              />
              {canManageInPlace ? (
                <NativeGenerateReview
                  state={state}
                  connections={connections}
                  onRequest={() => result.refetch()}
                  copyAction={copyAction}
                  inlineConsent
                  initialConnection={
                    readyToStart && connections.length === 1 ? connections[0] : undefined
                  }
                />
              ) : copyAction ? (
                <NativeActions trailing>{copyAction}</NativeActions>
              ) : null}
            </NativeAppearance>
          </Modal.Content>
        </Modal>
      )}
    </>
  );
}

export function NativeWorkReview() {
  const { filters } = useDashboard();
  const settings = useNativeReviewSettings();
  return (
    <>
      <ReviewScope key={JSON.stringify(reviewScope(filters))} settings={settings} />
      <NativeReviewAutomation settings={settings} />
    </>
  );
}

function ReviewScope({ settings }: { settings: NativeReviewSettingsState }) {
  const context = useDashboard();
  const { filters, bootstrap } = context;
  const [version, setVersion] = useState<number>();
  const result = useReview(version);
  const { review, versions = [], changed, status, locked, empty } = result.data ?? {};
  const options = versions.length ? versions : version === undefined ? [] : [version];
  const firstReview = version === undefined && !review;
  const range = formatRange(filters.start, filters.end);
  const noEvidence = version === undefined && status === 'idle' && empty;
  const copyAction = review && <CopyReview key={review.version} review={review} range={range} />;
  const generation =
    version === undefined && !result.isError && !noEvidence ? result.data : undefined;
  const scope = (
    <NativeText tone="foregroundMuted">
      PRs · {deliveryScope(filters)}
      {'\n'}Sessions · {usageScope(filters)}
    </NativeText>
  );

  function renderReview(buttons: ReactNode, feedback?: ReactNode) {
    return (
      <>
        {review ? (
          scope
        ) : (
          <ReviewActionRow buttons={buttons} feedback={feedback}>
            {scope}
          </ReviewActionRow>
        )}
        {firstReview && <NativeReviewConnection settings={settings} />}
        {noEvidence && (
          <NativeText announce tone="foregroundMuted">
            {reviewEmptyMessage(Boolean(review))}
          </NativeText>
        )}
        {review && changed && status === 'idle' && version === undefined && !noEvidence && (
          <NativeText announce tone="foregroundMuted">
            {locked
              ? 'New evidence is available for this closed period.'
              : 'New evidence is available for this period.'}
          </NativeText>
        )}
        <ReviewContent
          result={result}
          context={context}
          timezone={bootstrap.timezone}
          latest={version === undefined}
          showEmpty={!firstReview}
          showRunning={!generation}
          renderHeadline={(headline) => (
            <ReviewActionRow buttons={buttons} feedback={feedback}>
              {headline}
            </ReviewActionRow>
          )}
        />
      </>
    );
  }

  return (
    <>
      <NativeCard title={firstReview ? 'Generate a work review' : 'Work Review'}>
        {firstReview && (
          <>
            <NativeText heading>{range}</NativeText>
            <NativeText>
              Summarize what shipped, what progressed, and what’s still open using merged PRs and
              local agent sessions.
            </NativeText>
          </>
        )}
        {(options.length > 1 || version !== undefined) && (
          <ReportSegments
            label="Review version"
            value={version === undefined ? 'latest' : String(version)}
            options={[
              { value: 'latest', label: 'Latest version' },
              ...options.map((value) => ({ value: String(value), label: `Version ${value}` })),
            ]}
            onChange={(value) => setVersion(value === 'latest' ? undefined : Number(value))}
          />
        )}
        {generation ? (
          <NativeGenerateReview
            state={generation}
            connections={settings.connections}
            onRequest={() => result.refetch()}
            copyAction={copyAction}
            renderActions={renderReview}
          />
        ) : (
          renderReview(copyAction)
        )}
      </NativeCard>
      {!firstReview && (
        <NativeCard title="Work Review accounts">
          <NativeReviewConnection settings={settings} />
        </NativeCard>
      )}
    </>
  );
}
