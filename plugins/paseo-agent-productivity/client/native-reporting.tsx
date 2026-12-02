import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { NativeOperation } from '../shared/native.ts';
import { formatRange } from '../shared/reporting-dates.ts';
import {
  applyChange,
  defaultFilters,
  filtersQuery,
  periodOf,
  type FilterChange,
  type Filters,
  type PeriodPreset,
} from '../shared/reporting-filters.ts';
import { requestMessage, type NativeParameters, type NativeRequest } from './native-api.ts';
import { NativeFilterRange } from './native-filter-range.tsx';
import { NativeFilterRepos } from './native-filter-repos.tsx';
import type { NativeBootstrap } from './native-types.ts';
import {
  NativeActions,
  NativeButton,
  NativeProblem,
  NativeText,
  useColors,
  useDashboardLayout,
  usePalette,
} from './native-ui.tsx';

export type DashboardPage =
  'hq' | 'overview' | 'trends' | 'delivery' | 'work-review' | 'usage' | 'sources';
export interface DrillDown {
  start: string;
  end: string;
  prId?: string;
}

interface DashboardState {
  hostId: string;
  request: NativeRequest;
  bootstrap: NativeBootstrap;
  filters: Filters;
  changeFilters(change: FilterChange): void;
  navigate(page: DashboardPage, drill?: DrillDown): void;
  drill?: DrillDown;
}

const Dashboard = createContext<DashboardState | null>(null);

export function ReportingProvider({
  children,
  ...data
}: Omit<DashboardState, 'filters' | 'changeFilters'> & { children: ReactNode }) {
  const [selection, setSelection] = useState<Filters>();
  const filters = selection ?? defaultFilters(data.bootstrap);

  return (
    <Dashboard.Provider
      value={{
        ...data,
        filters,
        navigate: (page, drill) => {
          if (drill) {
            const range = { start: drill.start, end: drill.end };
            setSelection((previous) =>
              applyChange(previous ?? defaultFilters(data.bootstrap), { range }, data.bootstrap),
            );
          }
          data.navigate(page, drill);
        },
        changeFilters: (change) =>
          setSelection((previous) =>
            applyChange(previous ?? defaultFilters(data.bootstrap), change, data.bootstrap),
          ),
      }}
    >
      {children}
    </Dashboard.Provider>
  );
}

export function useDashboard() {
  const state = useContext(Dashboard);
  if (!state) throw new Error('Agent HQ reporting requires the host dashboard.');
  return state;
}

export function useReportFilters() {
  const { filters, bootstrap } = useDashboard();
  return { ...filtersQuery(filters), timezone: bootstrap.timezone };
}

export const hostQueryKey = (hostId: string) => ['agent-hq', hostId] as const;

export function useDashboardQuery<Operation extends NativeOperation>(
  operation: Operation,
  parameters?: NativeParameters<Operation>,
  options: { enabled?: boolean; interval?: number; keepPrevious?: boolean } = {},
) {
  const { hostId, request } = useDashboard();

  return useQuery({
    queryKey: [...hostQueryKey(hostId), operation, parameters ?? null],
    queryFn: () => request(operation, parameters),
    enabled: options.enabled,
    refetchInterval: options.interval,
    retry: false,
    ...(options.keepPrevious ? { placeholderData: keepPreviousData } : {}),
  });
}

export function useRefreshDashboardData() {
  const queryClient = useQueryClient();
  const { hostId } = useDashboard();
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: hostQueryKey(hostId) }),
    [queryClient, hostId],
  );
}

export function ReportLoading({
  label,
  error,
  retry,
}: {
  label: string;
  error: unknown;
  retry(): void;
}) {
  return error ? (
    <View style={{ gap: 8 }}>
      <NativeProblem message={requestMessage(error)} />
      <NativeButton label={`Retry ${label}`} onPress={retry} />
    </View>
  ) : (
    <NativeText tone="foregroundMuted" announce>
      Loading {label}…
    </NativeText>
  );
}

const presets: ReadonlyArray<[PeriodPreset, string]> = [
  ['today', 'Today'],
  ['this-week', 'This week'],
  ['this-month', 'This month'],
  ['last-week', 'Last week'],
  ['last-month', 'Last month'],
  ['last-30', 'Last 30 days'],
  ['last-90', 'Last 90 days'],
  ['last-12m', 'Last 12 months'],
];
const granularity = { day: 'Day', week: 'Week', month: 'Month' } as const;
const providers = {
  all: 'All providers',
  codex: 'Codex',
  claude: 'Claude Code',
  antigravity: 'Antigravity',
} as const;
const primaryPresets = presets.slice(0, 3);
const quickPresets = presets.slice(3);

export function reportPeriodLabel(period: PeriodPreset | 'custom') {
  return presets.find(([key]) => key === period)?.[1] ?? 'Custom range';
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexBasis: 194, flexGrow: 1, minWidth: 0, gap: 4 }}>
      <NativeText heading size={13}>
        {label}
      </NativeText>
      {children}
    </View>
  );
}

export function ReportingFilters({
  page,
}: {
  page: 'overview' | 'trends' | 'delivery' | 'work-review' | 'usage';
}) {
  const palette = usePalette();
  const { filters, bootstrap, changeFilters } = useDashboard();
  const { compact } = useDashboardLayout();
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [reposOpen, setReposOpen] = useState(false);
  const customTrigger = useRef<View>(null);
  const reposTrigger = useRef<View>(null);
  const repos = useDashboardQuery('repos', undefined, { enabled: reposOpen });
  const period = periodOf(filters, bootstrap);
  const customActive = !primaryPresets.some(([key]) => key === period);
  const repoScope =
    filters.repos.length === 0
      ? 'All repos'
      : filters.repos.length === 1
        ? (repos.data?.active?.find((repo) => repo.id === filters.repos[0])?.displayName ??
          filters.repos[0]!)
        : `${filters.repos.length} repos`;
  const scope = [
    repoScope,
    ...(page === 'delivery' ? [] : [providers[filters.provider]]),
    ...(page === 'usage' ? [] : [filters.author === 'mine' ? 'My PRs' : 'All PRs']),
  ];
  const filterButton = (
    <NativeButton
      label={expanded ? 'Hide filters' : 'Filters'}
      expanded={expanded}
      icon="Funnel"
      style={{ borderRadius: 999 }}
      onPress={() => {
        setExpanded(!expanded);
        setCustomOpen(false);
        setReposOpen(false);
      }}
    />
  );

  function closeCustom() {
    setCustomOpen(false);
    customTrigger.current?.focus?.();
  }

  const periodTrack = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Period"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignSelf: 'flex-start',
        backgroundColor: palette['surface-sunken'],
        borderRadius: compact ? 8 : 999,
      }}
    >
      {primaryPresets.map(([key, label]) => (
        <NativeButton
          key={key}
          label={label}
          variant="pill"
          selectionRole="radio"
          selected={period === key}
          onPress={() => {
            changeFilters({ period: key });
            setCustomOpen(false);
          }}
        />
      ))}
      <NativeButton
        ref={customTrigger}
        label={customActive ? reportPeriodLabel(period) : 'Custom'}
        icon="CalendarDays"
        variant="pill"
        expanded={customOpen}
        style={
          customActive
            ? { backgroundColor: palette['selection-surface'], borderColor: colors.accent }
            : undefined
        }
        onPress={() => {
          setCustomOpen(!customOpen);
          setReposOpen(false);
          if (!compact) setExpanded(false);
        }}
      />
    </View>
  );
  const customPanel = customOpen && (
    <NativeFilterRange
      context={bootstrap}
      filters={filters}
      period={period}
      presets={quickPresets}
      onPreset={(preset) => {
        changeFilters({ period: preset });
        closeCustom();
      }}
      onApply={(range) => {
        changeFilters({ range });
        closeCustom();
      }}
      onCancel={closeCustom}
    />
  );
  const panelStyle = {
    width: '100%',
    maxWidth: 492,
    padding: 12,
    gap: 12,
    backgroundColor: colors.surface1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  } as const;

  return (
    <View style={{ gap: 8 }}>
      {compact ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: 6,
            paddingLeft: 14,
            paddingRight: 6,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 999,
            backgroundColor: palette.surface,
          }}
        >
          <NativeText size={12} tone="foregroundMuted" style={{ flex: 1 }}>
            <NativeText size={13} style={{ fontWeight: '700' }}>
              {reportPeriodLabel(period)}
            </NativeText>
            {' · '}
            {scope.join(' · ')}
          </NativeText>
          {filterButton}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {periodTrack}
          {filterButton}
          <NativeText size={13} style={{ fontWeight: '600' }}>
            {formatRange(filters.start, filters.end)}
          </NativeText>
          <NativeText size={12} tone="foregroundMuted" style={{ marginStart: 'auto' }}>
            Times in {bootstrap.timezone} (this machine)
          </NativeText>
        </View>
      )}
      {!compact && customOpen && (
        <View style={{ ...panelStyle, maxWidth: 360 }}>{customPanel}</View>
      )}
      {expanded && (
        <View style={panelStyle}>
          {compact && (
            <View style={{ gap: 8 }}>
              {periodTrack}
              <NativeText size={12} tone="foregroundMuted">
                {formatRange(filters.start, filters.end)} · {bootstrap.timezone}
              </NativeText>
              {customPanel}
            </View>
          )}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'flex-start',
              columnGap: 12,
              rowGap: 10,
            }}
          >
            {(page === 'overview' || page === 'trends') && (
              <FilterGroup label="Group by">
                <NativeActions>
                  {Object.entries(granularity).map(([key, label]) => (
                    <NativeButton
                      key={key}
                      label={label}
                      selectionRole="radio"
                      selected={filters.gran === key}
                      onPress={() => changeFilters({ gran: key as Filters['gran'] })}
                    />
                  ))}
                </NativeActions>
              </FilterGroup>
            )}
            {page !== 'delivery' && (
              <FilterGroup label="Provider">
                <NativeActions>
                  {Object.entries(providers).map(([key, label]) => (
                    <NativeButton
                      key={key}
                      label={label}
                      selectionRole="radio"
                      selected={filters.provider === key}
                      onPress={() => changeFilters({ provider: key as Filters['provider'] })}
                    />
                  ))}
                </NativeActions>
              </FilterGroup>
            )}
            {page !== 'usage' && (
              <FilterGroup label="Author">
                <NativeActions>
                  <NativeButton
                    label="Mine"
                    selectionRole="radio"
                    selected={filters.author === 'mine'}
                    onPress={() => changeFilters({ author: 'mine' })}
                  />
                  <NativeButton
                    label="All authors"
                    selectionRole="radio"
                    selected={filters.author === 'all'}
                    onPress={() => changeFilters({ author: 'all' })}
                  />
                </NativeActions>
              </FilterGroup>
            )}
            <FilterGroup label="Repos">
              <NativeButton
                ref={reposTrigger}
                label={repoScope}
                expanded={reposOpen}
                icon="ChevronDown"
                onPress={() => {
                  setReposOpen(!reposOpen);
                  setCustomOpen(false);
                }}
              />
            </FilterGroup>
          </View>
          {reposOpen && (
            <NativeFilterRepos
              repos={repos.data?.active ?? []}
              selected={filters.repos}
              pending={repos.isPending}
              failed={repos.isError}
              retry={() => void repos.refetch()}
              onChange={(ids) => changeFilters({ repos: ids })}
              onDone={() => {
                setReposOpen(false);
                reposTrigger.current?.focus?.();
              }}
            />
          )}
          <NativeActions trailing>
            <NativeButton
              label="Reset filters"
              variant="ghost"
              onPress={() => {
                changeFilters({ reset: true });
                setCustomOpen(false);
                setReposOpen(false);
              }}
            />
          </NativeActions>
        </View>
      )}
    </View>
  );
}
