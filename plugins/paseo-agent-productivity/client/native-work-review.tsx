import { copyText, Icon, Modal, ScrollView } from '@getpaseo/plugin/client/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type ScrollView as NativeScrollView } from 'react-native';
import type { WorkReviewEvidence, WorkReviewVersion } from '../shared/report-contracts.ts';
import { formatRange } from '../shared/reporting-dates.ts';
import { periodOf } from '../shared/reporting-filters.ts';
import { colors } from '../shared/reporting-palette.ts';
import {
  availableReviewConnections,
  reviewEmptyMessage,
  reviewHighlights,
  reviewProgressLabel,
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
  NativeReviewActionRow,
  NativeReviewAutomation,
  NativeReviewConnection,
  nativeReviewAccountKey,
  nativeReviewKey,
  nativeReviewScope,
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

function useReview(version?: number) {
  const { hostId, request, filters, bootstrap } = useDashboard();
  const client = useQueryClient();
  const query = { ...nativeReviewScope(filters), ...(version === undefined ? {} : { version }) };
  const followWeekly =
    version === undefined &&
    periodOf(filters, bootstrap) === 'this-week' &&
    filters.author === 'mine' &&
    filters.provider === 'all' &&
    filters.repos.length === 0;
  const automation = useNativeReviewAutomation(followWeekly);
  return useQuery({
    queryKey: nativeReviewKey(hostId, query),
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
        : followWeekly &&
            !automation.isError &&
            automation.data?.enabled &&
            state.data?.locked === false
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

type CopyOutcome = 'done' | 'failed';
type CopyResult = { outcome: CopyOutcome; text: string };

function copyReviewText(review: WorkReviewVersion, range: string) {
  return [
    `Work Review · ${range}`,
    review.headline,
    ...sections.flatMap(([kind, title]) => {
      const bullets = review.bullets.filter((bullet) => bullet.kind === kind);
      return bullets.length
        ? [[title, ...bullets.map((bullet) => `- ${bullet.text}`)].join('\n')]
        : [];
    }),
  ].join('\n\n');
}

function CopyFeedback({ outcome, text }: CopyResult) {
  return outcome === 'done' ? (
    <NativeText announce>Copied to clipboard.</NativeText>
  ) : (
    <View style={{ gap: 4 }}>
      <NativeText announce>
        Clipboard access is unavailable. Select the update to copy it.
      </NativeText>
      <Text selectable style={{ color: colors.text }}>
        {text}
      </Text>
    </View>
  );
}

function CopyReview({
  review,
  range,
  onFeedback,
}: {
  review: WorkReviewVersion;
  range: string;
  onFeedback?(result: CopyResult): void;
}) {
  const [outcome, setOutcome] = useState<CopyOutcome>();
  const text = copyReviewText(review, range);
  function reportOutcome(outcome: CopyOutcome) {
    if (onFeedback) onFeedback({ outcome, text });
    else setOutcome(outcome);
  }

  async function copyUpdate() {
    try {
      await copyText(text);
      reportOutcome('done');
    } catch {
      reportOutcome('failed');
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <NativeButton label="Copy update" onPress={() => void copyUpdate()} />
      {!onFeedback && outcome && <CopyFeedback outcome={outcome} text={text} />}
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
  beforeReport,
}: {
  result: ReturnType<typeof useReview>;
  context: EvidenceContext;
  timezone?: string;
  latest?: boolean;
  showEmpty?: boolean;
  showRunning?: boolean;
  renderHeadline?(headline: ReactNode): ReactNode;
  beforeReport?: ReactNode;
}) {
  const state = result.data;
  return (
    <>
      {result.isError ? (
        <View style={{ gap: 8 }}>
          <NativeProblem
            message={
              state?.review
                ? 'Couldn’t refresh the work review. Showing the last saved update.'
                : 'Couldn’t load the work review.'
            }
          />
          <NativeButton label="Try again" onPress={() => void result.refetch()} />
        </View>
      ) : !state ? (
        <NativeText tone="foregroundMuted" announce>
          Loading the work review…
        </NativeText>
      ) : latest && state.status === 'failed' ? (
        <NativeProblem
          message={state.message ?? 'The work review couldn’t be generated. Try again.'}
        />
      ) : null}
      {beforeReport}
      {state?.coverage && state.coverage.length > 0 && (
        <NativeRow>
          <NativeText heading>Evidence coverage</NativeText>
          {state.coverage.map((note, index) => (
            <NativeText key={index} tone="foregroundMuted">
              • {note}
            </NativeText>
          ))}
        </NativeRow>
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
        <NativeText announce>{reviewProgressLabel(state.phase)}</NativeText>
      ) : showEmpty && state?.status === 'idle' ? (
        <NativeText tone="foregroundMuted">No review has been saved for this scope.</NativeText>
      ) : null}
    </>
  );
}

export function NativeWorkReviewPreview() {
  const { filters } = useDashboard();
  return <ReviewPreviewScope key={JSON.stringify(nativeReviewScope(filters))} />;
}

function ReviewPreviewScope() {
  const context = useDashboard();
  const { filters, bootstrap } = context;
  const result = useReview();
  const [open, setOpen] = useState(false);
  const opener = useRef<View>(null);
  const { web } = useDashboardLayout();
  const state = result.data;
  const review = state?.review;
  const noEvidence = state?.status === 'idle' && state.empty;
  const readyToStart = state?.status === 'idle' && !review && !result.isError && !noEvidence;
  const account = useNativeReviewAccount(readyToStart || open);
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
    (state?.status === 'running'
      ? reviewProgressLabel(state.phase)
      : result.isError || state?.status === 'failed'
        ? 'The work review couldn’t be loaded or generated.'
        : result.isPending
          ? 'Loading the work review…'
          : noEvidence
            ? (state.message ?? 'No work evidence for this period.')
            : `${startLabel} · ${range}`);
  const highlights = review ? reviewHighlights(review) : [];

  return (
    <>
      <Pressable
        ref={opener}
        accessibilityRole="button"
        accessibilityLabel={['Work Review', summary, ...highlights.map(({ text }) => text)].join(
          ', ',
        )}
        onPress={() => {
          if (web) opener.current?.focus();
          setOpen(true);
        }}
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
        <ReviewPreviewModal
          result={result}
          account={account}
          context={context}
          title={title}
          range={range}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ReviewPreviewModal({
  result,
  account,
  context,
  title,
  range,
  close,
}: {
  result: ReturnType<typeof useReview>;
  account: ReturnType<typeof useNativeReviewAccount>;
  context: ReturnType<typeof useDashboard>;
  title: string;
  range: string;
  close(): void;
}) {
  const theme = useColors();
  const layout = useDashboardLayout();
  const { filters, navigate } = context;
  const state = result.data;
  const review = state?.review;
  const noEvidence = state?.status === 'idle' && state.empty;
  const canGenerate = state && !result.isError && !noEvidence;
  const connections = account.isError ? [] : availableReviewConnections(account.data);
  const needsAccount = canGenerate && state.status !== 'running' && connections.length === 0;
  const [copyFeedback, setCopyFeedback] = useState<CopyResult & { version: number }>();
  const [sawGeneration, setSawGeneration] = useState(false);
  if (!sawGeneration && !review && state?.status === 'running') setSawGeneration(true);

  const copyAction = review && (
    <CopyReview
      key={review.version}
      review={review}
      range={range}
      onFeedback={(result) => setCopyFeedback({ version: review.version, ...result })}
    />
  );

  function renderModal(buttons: ReactNode, feedback?: ReactNode, consent?: ReactNode) {
    return (
      <>
        <ReviewPreviewBody
          consent={consent}
          feedback={copyFeedback?.version === review?.version ? copyFeedback : undefined}
        >
          <NativeText tone="foregroundMuted">{range}</NativeText>
          <ReviewContent
            result={result}
            context={context}
            showEmpty={false}
            showRunning={!canGenerate}
            beforeReport={
              <>
                {noEvidence && (
                  <NativeText announce tone="foregroundMuted">
                    {reviewEmptyMessage(Boolean(review), state.message)}
                  </NativeText>
                )}
                {!review && !result.isError && (
                  <NativeText tone="foregroundMuted">
                    PRs · {deliveryScope(filters)}
                    {'\n'}Sessions · {usageScope(filters)}
                  </NativeText>
                )}
                {needsAccount && (
                  <NativeReviewAccountGuide
                    account={account}
                    connections={connections}
                    openSources={() => {
                      close();
                      navigate('sources');
                    }}
                  />
                )}
              </>
            }
          />
        </ReviewPreviewBody>
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: theme.border,
            flexShrink: 0,
            paddingHorizontal: 16,
            paddingVertical: 12,
            gap: 4,
          }}
        >
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8 }}
          >
            <NativeButton
              label="Manage review"
              onPress={() => {
                close();
                navigate('work-review');
              }}
            />
            {buttons && (
              <View style={{ maxWidth: '100%', marginStart: 'auto' }}>
                <NativeActions trailing>{buttons}</NativeActions>
              </View>
            )}
          </View>
          {feedback}
          {sawGeneration && review && (
            <NativeText announce style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>
              Work review ready.
            </NativeText>
          )}
        </View>
      </>
    );
  }

  return (
    <Modal title={title} open onOpenChange={(open) => !open && close()}>
      <Modal.Content
        scrollable={false}
        style={{ backgroundColor: theme.surface1 }}
        contentContainerStyle={{ flex: 1, minHeight: 0, gap: 0, padding: 0 }}
      >
        <NativeAppearance colors={theme} layout={layout}>
          {state ? (
            <NativeGenerateReview
              state={state}
              connections={connections}
              enabled={Boolean(canGenerate)}
              copyAction={copyAction}
              renderActions={renderModal}
              inlineConsent
              initialConnection={
                state.status === 'idle' && !review && connections.length === 1
                  ? connections[0]
                  : undefined
              }
            />
          ) : (
            renderModal(copyAction)
          )}
        </NativeAppearance>
      </Modal.Content>
    </Modal>
  );
}

function ReviewPreviewBody({
  children,
  consent,
  feedback,
}: {
  children: ReactNode;
  consent: ReactNode;
  feedback?: CopyResult;
}) {
  const theme = useColors();
  const scroll = useRef<NativeScrollView>(null);
  const showConsent = Boolean(consent);
  useEffect(() => {
    if (showConsent || feedback) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [showConsent, feedback]);

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1, minHeight: 0 }}
        contentContainerStyle={{ gap: 12, padding: 16 }}
      >
        {consent && (
          <View
            style={{
              gap: 8,
              padding: 12,
              borderWidth: 1,
              borderRadius: 8,
              borderColor: theme.border,
              backgroundColor: theme.surface2,
            }}
          >
            {consent}
          </View>
        )}
        {feedback && <CopyFeedback {...feedback} />}
        {children}
      </ScrollView>
    </View>
  );
}

export function NativeWorkReview() {
  const { filters } = useDashboard();
  const settings = useNativeReviewSettings();
  return (
    <>
      <ReviewScope key={JSON.stringify(nativeReviewScope(filters))} settings={settings} />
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
  const latestState = version === undefined ? result.data : undefined;
  const canGenerate = latestState && !result.isError && !noEvidence;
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
          <NativeReviewActionRow buttons={buttons} feedback={feedback}>
            {scope}
          </NativeReviewActionRow>
        )}
        {firstReview && <NativeReviewConnection settings={settings} />}
        {noEvidence && (
          <NativeText announce tone="foregroundMuted">
            {reviewEmptyMessage(Boolean(review), result.data?.message)}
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
          showRunning={!canGenerate}
          renderHeadline={(headline) => (
            <NativeReviewActionRow buttons={buttons} feedback={feedback}>
              {headline}
            </NativeReviewActionRow>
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
        {latestState ? (
          <NativeGenerateReview
            state={latestState}
            connections={settings.connections}
            enabled={Boolean(canGenerate)}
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
