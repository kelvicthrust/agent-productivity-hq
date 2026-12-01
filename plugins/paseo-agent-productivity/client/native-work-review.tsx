import { copyText, Icon, Modal, ScrollView } from '@getpaseo/plugin/client/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type ScrollView as NativeScrollView } from 'react-native';
import type { WorkReviewEvidence, WorkReviewVersion } from '../shared/report-contracts.ts';
import { formatRange } from '../shared/reporting-dates.ts';
import { periodOf } from '../shared/reporting-filters.ts';
import {
  availableReviewConnections,
  reviewEmptyMessage,
  reviewHighlights,
  reviewProgressLabel,
  reviewStartLabel,
  workReviewSections,
} from '../shared/work-review-provider.ts';
import type { NativeRequest } from './native-api.ts';
import { PullRequestTitle } from './native-delivery.tsx';
import { deliveryScope, formatInstant, usageScope } from './native-report-details.tsx';
import { hostQueryKey, ReportLoading, useDashboard } from './native-reporting.tsx';
import {
  cardShadow,
  NativeActions,
  NativeAppearance,
  NativeCard,
  NativeProblem,
  NativeText,
  useColors,
  useDashboardLayout,
  usePalette,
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
import {
  NativeReviewButton,
  NativeReviewGroup,
  NativeReviewLink,
  NativeReviewListItem,
  NativeReviewVersion,
} from './native-work-review-ui.tsx';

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
  const colors = usePalette();
  const [open, setOpen] = useState(false);
  const { compact } = useDashboardLayout();
  const { hostId, request } = context;
  const pullRequest = useQuery({
    queryKey: [...hostQueryKey(hostId), 'prDetail', { prId: item.id }],
    queryFn: () => request('prDetail', { prId: item.id }),
    enabled: open && item.kind === 'pr',
    retry: false,
  });
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.label}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen((value) => !value)}
        style={{
          alignSelf: 'flex-start',
          maxWidth: '100%',
          minHeight: compact ? 44 : 26,
          paddingVertical: compact ? 12 : 4,
          borderRadius: 8,
          flexDirection: 'row',
          gap: 12,
        }}
      >
        <View
          style={{
            marginTop: 5,
            width: 0,
            height: 0,
            borderTopWidth: 4,
            borderBottomWidth: 4,
            borderLeftWidth: 7,
            borderTopColor: 'transparent',
            borderBottomColor: 'transparent',
            borderLeftColor: colors.action,
            transform: [{ rotate: open ? '90deg' : '0deg' }],
          }}
        />
        <NativeText
          tone="accent"
          size={13}
          style={{ flexShrink: 1, fontWeight: '600', lineHeight: 18 }}
        >
          {item.label}
        </NativeText>
      </Pressable>
      {open && (
        <View
          style={{
            marginStart: 16,
            marginBottom: 4,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 8,
            backgroundColor: colors['surface-sunken'],
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <NativeText tone="foregroundMuted" size={12}>
            {[
              item.kind === 'pr' ? 'Merged pull request' : 'Local session',
              item.repo,
              formatRange(item.date, item.date),
            ]
              .filter(Boolean)
              .join(' · ')}
          </NativeText>
          {item.notes && item.notes.length > 0 && (
            <View style={{ marginTop: 4, gap: 4 }}>
              {item.notes.map((note, index) => (
                <NativeReviewListItem key={index}>
                  <NativeText>{note}</NativeText>
                </NativeReviewListItem>
              ))}
            </View>
          )}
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
        </View>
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
    if (!items.length) return null;
    return (
      <View style={{ marginTop: 8, gap: 4 }}>
        {items.map((item) => (
          <EvidenceRow key={`${item.kind}-${item.id}-${item.date}`} item={item} context={context} />
        ))}
      </View>
    );
  }

  function claim(bullet: WorkReviewVersion['bullets'][number], index: number, showKind = false) {
    return (
      <NativeReviewListItem key={index}>
        {showKind && (
          <NativeText heading tone="foregroundMuted" size={13} style={{ lineHeight: 18 }}>
            {workReviewSections.find(([kind]) => kind === bullet.kind)?.[1]}
          </NativeText>
        )}
        <NativeText>{bullet.text}</NativeText>
        {evidence(bullet.evidence)}
      </NativeReviewListItem>
    );
  }

  const headline = (
    <NativeText
      heading
      size={timezone ? 16 : 14}
      style={timezone ? undefined : { fontWeight: '400' }}
    >
      {review.headline}
    </NativeText>
  );
  return (
    <View testID="work-review-report" style={{ gap: 12 }}>
      <View>
        {timezone && (
          <NativeText tone="foregroundMuted" size={12} style={{ marginBottom: 4 }}>
            Version {review.version} · Saved {formatInstant(review.createdAt, timezone)}
          </NativeText>
        )}
        {renderHeadline ? renderHeadline(headline) : headline}
        {evidence(review.headlineEvidence)}
        {highlights.length > 0 && (
          <View style={{ marginTop: 12, gap: 12 }}>
            {highlights.map((bullet, index) => claim(bullet, index, true))}
          </View>
        )}
      </View>
      {workReviewSections.map(([kind, title]) => {
        const bullets = remaining.filter((bullet) => bullet.kind === kind);
        if (!bullets.length) return null;
        return (
          <NativeReviewGroup key={kind} divided={Boolean(timezone)}>
            <NativeText heading size={16}>
              {title}
            </NativeText>
            <View style={{ gap: 12 }}>{bullets.map((bullet, index) => claim(bullet, index))}</View>
          </NativeReviewGroup>
        );
      })}
      {review.coverage.length > 0 && (
        <NativeReviewGroup>
          <NativeText
            heading
            size={16}
            style={timezone ? undefined : { position: 'absolute', width: 1, height: 1, opacity: 0 }}
          >
            Source coverage
          </NativeText>
          {review.coverage.map((note, index) =>
            timezone ? (
              <NativeReviewListItem key={index}>
                <NativeText tone="foregroundMuted">{note}</NativeText>
              </NativeReviewListItem>
            ) : (
              <NativeText key={index} size={12} tone="foregroundMuted">
                {note}
              </NativeText>
            ),
          )}
        </NativeReviewGroup>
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
    ...workReviewSections.flatMap(([kind, title]) => {
      const bullets = review.bullets.filter((bullet) => bullet.kind === kind);
      return bullets.length
        ? [[title, ...bullets.map((bullet) => `- ${bullet.text}`)].join('\n')]
        : [];
    }),
  ].join('\n\n');
}

function CopyFeedback({ outcome, text }: CopyResult) {
  const colors = usePalette();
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
      <NativeReviewButton label="Copy update" onPress={() => void copyUpdate()} />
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
          <NativeReviewButton label="Try again" onPress={() => void result.refetch()} />
        </View>
      ) : !state ? (
        <NativeText tone="foregroundMuted" announce>
          Loading work review…
        </NativeText>
      ) : latest && state.status === 'failed' ? (
        <NativeProblem
          message={state.message ?? 'The work review couldn’t be generated. Try again.'}
        />
      ) : null}
      {beforeReport}
      {state?.coverage && state.coverage.length > 0 && (
        <NativeReviewGroup>
          <NativeText heading size={13}>
            Evidence coverage
          </NativeText>
          {state.coverage.map((note, index) => (
            <NativeReviewListItem key={index}>
              <NativeText tone="foregroundMuted">{note}</NativeText>
            </NativeReviewListItem>
          ))}
        </NativeReviewGroup>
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
  const colors = usePalette();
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
          borderRadius: 14,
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
          <NativeText tone="foregroundMuted" size={12}>
            {range}
          </NativeText>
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
                  <NativeText tone="foregroundMuted" size={12}>
                    PRs · {deliveryScope(filters)}. Sessions · {usageScope(filters)}.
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
            <NativeReviewLink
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
      <View>
        <NativeText heading size={16}>
          Work Review
        </NativeText>
        <NativeText tone="foregroundMuted" size={12}>
          PRs: {deliveryScope(filters)} · Sessions: {usageScope(filters)}
        </NativeText>
      </View>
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
  const firstReview = version === undefined && result.data?.review === null && !result.isError;
  const range = formatRange(filters.start, filters.end);
  const noEvidence = version === undefined && status === 'idle' && empty;
  const copyAction = review && <CopyReview key={review.version} review={review} range={range} />;
  const latestState = version === undefined ? result.data : undefined;
  const canGenerate = latestState && !result.isError && !noEvidence;
  function renderReview(buttons: ReactNode, feedback?: ReactNode) {
    return (
      <>
        {firstReview && (
          <NativeReviewActionRow buttons={buttons} feedback={feedback}>
            <View style={{ gap: 8 }}>
              <NativeText heading size={16}>
                Generate a work review
              </NativeText>
              <NativeText tone="foregroundMuted">
                Summarize merged pull requests and local session progress for {range}.
              </NativeText>
            </View>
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
      <NativeCard style={{ gap: 12 }}>
        {(options.length > 1 || version !== undefined) && (
          <NativeReviewVersion version={version} options={options} onChange={setVersion} />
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
