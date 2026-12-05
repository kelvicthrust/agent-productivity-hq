import type { PluginScreenProps } from '@getpaseo/plugin/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  useEffect,
  useImperativeHandle,
  type CSSProperties,
  type KeyboardEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { afterEach, expect, it, vi } from 'vitest';
import type { NativeRequest } from '../client/native-api.ts';
import { NativeDelivery } from '../client/native-delivery.tsx';
import { NativeOverview } from '../client/native-overview.tsx';
import {
  ReportingFilters,
  ReportingProvider,
  useReportFilters,
} from '../client/native-reporting.tsx';
import { NativeRepos } from '../client/native-repos.tsx';
import { NativePage } from '../client/native-ui.tsx';
import { NativeUsage } from '../client/native-usage.tsx';
import type { PullRequest, Session } from '../shared/report-contracts.ts';

const { openExternalUrl } = vi.hoisted(() => ({ openExternalUrl: vi.fn() }));
vi.mock('@getpaseo/plugin/client', () => ({ openExternalUrl, useRpc: vi.fn() }));
vi.mock('@getpaseo/plugin/client/ui', () => ({
  Icon: ({ icon }: { icon?: { svg?: string } }) =>
    icon?.svg ? <span data-buddy-svg={icon.svg} /> : null,
}));
vi.mock('react-native', () => {
  const Container = ({
    children,
    onKeyDown,
    ref,
    role,
    style,
    testID,
  }: {
    children: ReactNode;
    onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
    ref?: Ref<{ measureInWindow(callback: (...bounds: number[]) => void): void; scrollTo(): void }>;
    role?: string;
    style?: CSSProperties;
    testID?: string;
  }) => {
    useImperativeHandle(ref, () => ({
      measureInWindow: (callback) => callback(680, 340, 120, 44),
      scrollTo: () => {},
    }));
    return (
      <div
        data-testid={testID}
        onKeyDown={onKeyDown}
        role={role}
        style={Array.isArray(style) ? undefined : style}
      >
        {children}
      </div>
    );
  };
  function Modal({
    'aria-label': label,
    children,
    onRequestClose,
  }: {
    'aria-label': string;
    children: ReactNode;
    onRequestClose(): void;
  }) {
    useEffect(() => {
      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') onRequestClose();
      };
      document.addEventListener('keyup', handleEscape);
      return () => document.removeEventListener('keyup', handleEscape);
    }, [onRequestClose]);
    return createPortal(
      <div aria-label={label} role="dialog">
        {children}
      </div>,
      document.body,
    );
  }
  return {
    View: Container,
    ScrollView: Container,
    KeyboardAvoidingView: Container,
    StyleSheet: { absoluteFill: {} },
    Platform: { OS: 'web' },
    useWindowDimensions: () => ({ width: 1024, height: 720 }),
    Modal,
    Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
    Pressable: ({
      accessibilityLabel,
      accessibilityRole,
      accessibilityState,
      'aria-checked': ariaChecked,
      'aria-expanded': ariaExpanded,
      'aria-selected': ariaSelected,
      children,
      disabled,
      onKeyDown,
      onPress,
      ref,
      tabIndex,
    }: {
      accessibilityLabel?: string;
      accessibilityRole?: string;
      accessibilityState?: { checked?: boolean; expanded?: boolean; selected?: boolean };
      'aria-checked'?: boolean;
      'aria-expanded'?: boolean;
      'aria-selected'?: boolean;
      children: ReactNode;
      disabled?: boolean;
      onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
      onPress(): void;
      ref?: Ref<HTMLButtonElement>;
      tabIndex?: number;
    }) => (
      <button
        ref={ref}
        aria-label={accessibilityLabel}
        aria-checked={ariaChecked ?? accessibilityState?.checked}
        aria-expanded={ariaExpanded}
        aria-selected={ariaSelected ?? accessibilityState?.selected}
        disabled={disabled}
        onClick={onPress}
        onKeyDown={onKeyDown}
        role={accessibilityRole}
        tabIndex={tabIndex}
      >
        {children}
      </button>
    ),
    TextInput: ({
      accessibilityLabel,
      onChangeText,
      value,
      ref,
    }: {
      accessibilityLabel: string;
      onChangeText?(value: string): void;
      value?: string;
      ref?: Ref<HTMLInputElement>;
    }) => (
      <input
        aria-label={accessibilityLabel}
        onChange={(event) => onChangeText?.(event.currentTarget.value)}
        value={value}
        ref={ref}
      />
    ),
  };
});

afterEach(() => {
  cleanup();
  openExternalUrl.mockReset();
});

const mergedAt = '2026-11-05T01:00:00Z';
const pr: PullRequest = {
  id: 'legacy/PR+=',
  repo: 'kelvin/app',
  number: 23,
  title: 'Example change',
  url: 'https://github.com/kelvin/app/pull/23',
  mergedAt,
  author: 'kelvin',
  mergedBy: 'kelvin',
  authoredByMe: true,
  linkClass: 'suggested',
  linkedSessionCount: 0,
  suggestedCount: 1,
  providers: ['codex'],
};
const session: Session = {
  id: 1,
  provider: 'codex',
  kind: 'root',
  nameLead: 'Example session',
  named: true,
  providerSessionRef: 'session-1',
  tokens: 275,
  startedAt: mergedAt,
  startedBasis: 'source_start',
  firstEventAt: mergedAt,
  lastEventAt: mergedAt,
  linkStatus: 'linked',
  linkedPrs: [{ prId: pr.id, repo: pr.repo, number: pr.number, mergedAt, class: 'suggested' }],
};

function reporting(children: ReactNode, request: ReturnType<typeof vi.fn>) {
  const navigate = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ReportingProvider
        hostId="test"
        request={request as NativeRequest}
        navigate={navigate}
        bootstrap={{
          setupComplete: true,
          timezone: 'America/Los_Angeles',
          today: '2026-11-05',
          lookbackStart: '2025-11-05',
          issues: [],
        }}
      >
        <NativePage
          theme={{ colors: {} } as PluginScreenProps['theme']}
          layout={{ compact: true, platform: 'web' }}
        >
          {children}
        </NativePage>
      </ReportingProvider>
    </QueryClientProvider>,
  );
  return navigate;
}

function FilterDates() {
  const { start, end } = useReportFilters();
  return (
    <output>
      {start} to {end}
    </output>
  );
}

it('picks custom dates in the calendar and applies only a valid draft', () => {
  reporting(
    <>
      <ReportingFilters page="overview" />
      <FilterDates />
    </>,
    vi.fn(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
  fireEvent.click(screen.getByRole('button', { name: 'To, Nov 5, 2026' }));
  const selectedDay = screen.getByRole('radio', { name: 'Nov 5, 2026' });
  const previousDay = screen.getByRole('radio', { name: 'Nov 4, 2026' });
  expect(selectedDay.getAttribute('tabindex')).toBe('0');
  expect(previousDay.getAttribute('tabindex')).toBe('-1');
  selectedDay.focus();
  fireEvent.keyDown(selectedDay, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(previousDay);
  expect(previousDay.getAttribute('tabindex')).toBe('0');
  fireEvent.keyDown(previousDay, { key: ' ' });
  expect(screen.getByRole('button', { name: 'To, Nov 4, 2026' })).toBe(document.activeElement);
  fireEvent.click(screen.getByRole('button', { name: 'To, Nov 4, 2026' }));
  expect(screen.getByRole<HTMLButtonElement>('radio', { name: 'Nov 6, 2026' }).disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next month' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('radio', { name: 'Nov 1, 2026' }));
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.getByText('The start date must be on or before the end date.')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('2026-11-02 to 2026-11-08');

  fireEvent.click(screen.getByRole('button', { name: 'From, Nov 2, 2026' }));
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Oct 31, 2026' }));
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.getByRole('status').textContent).toBe('2026-10-31 to 2026-11-01');
  expect(screen.getByRole('button', { name: 'Custom range' }).getAttribute('aria-expanded')).toBe(
    'false',
  );
});

it('keeps repo selections when searching for other repos in the filter dropdown', async () => {
  const active = Array.from({ length: 24 }, (_, index) => ({
    id: `kelvin/repo-${index}`,
    displayName: `kelvin/repo-${index}`,
    accessState: 'ok',
  }));
  const request = vi.fn(async () => ({ active }));
  reporting(<ReportingFilters page="overview" />, request);
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'All repos' }));
  const search = await screen.findByRole('textbox', { name: 'Search repositories' });
  fireEvent.change(search, { target: { value: 'repo-23' } });
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'kelvin/repo-23' }), { key: ' ' });
  fireEvent.change(search, { target: { value: 'repo-17' } });
  expect(screen.queryByRole('checkbox', { name: 'kelvin/repo-23' })).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'kelvin/repo-17' }));
  expect(screen.getByRole('button', { name: '2 repos' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('textbox', { name: 'Search repositories' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '2 repos' }));
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'All repos' }));
  expect(screen.queryByRole('checkbox', { checked: true })).toBeNull();
});

it('keeps Undo available when a confirmed suggestion leaves the filtered Delivery list', async () => {
  let applied = false;
  const request = vi.fn(async (operation, parameters) => {
    if (operation === 'repos') return { active: [{ id: pr.repo, displayName: pr.repo }] };
    if (operation === 'prs') {
      return {
        counts: { all: 1, suggested: applied ? 0 : 1, owner: applied ? 1 : 0 },
        items: applied && parameters.linkClass === 'suggested' ? [] : [pr],
        linkHealth: { state: 'fresh', lastSuccessfulAt: mergedAt },
      };
    }
    if (operation === 'prDetail') {
      return {
        pr,
        evidence: [
          {
            session,
            effectiveClass: 'suggested',
            basis: 'same_branch',
            basisText: 'Same branch',
            actions: ['confirm', 'dismiss'],
          },
        ],
      };
    }
    if (operation === 'prLinkSet') applied = true;
    if (operation === 'prLinkRemove') applied = false;
    return null;
  });
  reporting(<NativeDelivery />, request);

  fireEvent.click(await screen.findByRole('tab', { name: 'Suggested only 1' }));
  fireEvent.click(
    await screen.findByRole('button', { name: 'Show link evidence for Example change' }),
  );
  fireEvent.click(await screen.findByRole('button', { name: /^Confirm link for Example session/ }));
  await screen.findByText('No PRs match these filters.');
  expect(request).toHaveBeenCalledWith('prLinkSet', {
    prId: pr.id,
    sessionId: session.id,
    decision: 'confirmed',
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await screen.findByText('Change undone.');
  expect(request).toHaveBeenCalledWith('prLinkRemove', { prId: pr.id, sessionId: session.id });
  fireEvent.click(await screen.findByRole('link', { name: 'Example change (opens GitHub)' }));
  expect(openExternalUrl).toHaveBeenCalledExactlyOnceWith(pr.url);
});

it('offers the GitHub opener only for HTTPS GitHub URLs', async () => {
  const request = vi.fn(async (operation) => {
    if (operation === 'repos') return { active: [{ id: pr.repo, displayName: pr.repo }] };
    return {
      counts: { all: 2 },
      items: [
        pr,
        {
          ...pr,
          id: 'other-id',
          number: 24,
          title: 'Other change',
          url: 'blob:https://github.com/fixture',
        },
      ],
      linkHealth: { state: 'fresh', lastSuccessfulAt: mergedAt },
    };
  });
  reporting(<NativeDelivery compact={false} />, request);
  await screen.findByRole('columnheader', { name: 'Merged by' });
  await screen.findByText('Other change');
  expect(screen.getByRole('link', { name: 'Example change (opens GitHub)' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Other change (opens GitHub)' })).toBeNull();
});

it('keeps the last filter’s pull requests out of a pending Delivery view', async () => {
  const request = vi.fn(async (operation, parameters) => {
    if (operation === 'repos') return { active: [{ id: pr.repo, displayName: pr.repo }] };
    if (parameters.linkClass === 'unlinked') return new Promise(() => undefined);
    return {
      counts: { all: 1, unlinked: 0 },
      items: [pr],
      linkHealth: { state: 'fresh', lastSuccessfulAt: mergedAt },
    };
  });
  reporting(<NativeDelivery />, request);
  await screen.findByText('Example change');
  fireEvent.click(screen.getByRole('tab', { name: 'Unlinked 0' }));
  expect(await screen.findByText('Loading pull requests…')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Show link evidence for Example change' }),
  ).toBeNull();
});

it('requires confirmation before stopping a repository in Sources', async () => {
  const repo = { id: pr.repo, displayName: pr.repo, accessState: 'ok' };
  let stopped = false;
  const request = vi.fn(async (operation) => {
    if (operation === 'repoRemove') stopped = true;
    if (operation === 'repos') return stopped ? { stopped: [repo] } : { active: [repo] };
    return null;
  });
  reporting(
    <NativeRepos account={null} mode="sources" request={request as NativeRequest} />,
    request,
  );
  fireEvent.click(await screen.findByRole('button', { name: `Stop tracking ${pr.repo}` }));
  expect(request).not.toHaveBeenCalledWith('repoRemove', expect.anything());
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('button', { name: 'Stop tracking' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: `Stop tracking ${pr.repo}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop tracking' }));
  await screen.findByText('Previously tracked');
  expect(request.mock.calls.filter(([operation]) => operation === 'repoRemove')).toEqual([
    ['repoRemove', { id: pr.repo }],
  ]);
});

it('opens the Sources repository picker in a bounded overlay and keeps setup inline', async () => {
  const account = { login: 'kelvin', via: 'gh' } as const;
  const repositories = Array.from({ length: 20 }, (_, index) => ({
    displayName: `kelvin/repo-${index}`,
    nodeId: `node-${index}`,
    trackedRepoId: null,
  }));
  const request = vi.fn(async (operation) => {
    if (operation === 'repos') return { active: [] };
    if (operation === 'repoDiscover') return { repositories, nextPage: null };
    if (operation === 'repoAdd') {
      return { id: 'kelvin/repo-19', displayName: 'kelvin/repo-19', accessState: 'ok' };
    }
    return null;
  });
  reporting(
    <NativeRepos account={account} mode="sources" request={request as NativeRequest} />,
    request,
  );
  await screen.findByText('No repositories tracked yet.');

  const trigger = screen.getByRole('button', { name: 'Add repository' });
  expect(request.mock.calls.some(([operation]) => operation === 'repoDiscover')).toBe(false);
  fireEvent.click(trigger);

  const dropdown = await screen.findByRole('dialog', { name: 'Add repository' });
  const page = screen.getByTestId('agent-hq-app');
  const results = within(dropdown).getByTestId('repository-picker-results');
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(page.contains(dropdown)).toBe(false);
  expect(results.style.maxHeight).toBe('320px');
  const search = within(dropdown).getByRole('textbox', { name: 'Find a repository' });
  expect(document.activeElement).toBe(search);
  await within(results).findByRole('button', { name: 'Track kelvin/repo-1' });
  fireEvent.change(search, { target: { value: 'repo-19' } });
  expect(within(results).queryByRole('button', { name: 'Track kelvin/repo-1' })).toBeNull();
  fireEvent.click(await within(results).findByRole('button', { name: 'Track kelvin/repo-19' }));
  expect(await within(page).findByText('kelvin/repo-19')).toBeTruthy();
  expect(within(results).getByText('Tracking')).toBeTruthy();
  expect(request).toHaveBeenCalledWith('repoAdd', {
    input: 'kelvin/repo-19',
    githubAccount: account,
    repositoryNodeId: 'node-19',
  });
  fireEvent.keyUp(search, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(trigger.getAttribute('aria-expanded')).toBe('false');

  cleanup();
  reporting(<NativeRepos account={account} request={request as NativeRequest} />, request);
  expect(
    await within(screen.getByTestId('agent-hq-app')).findByRole('textbox', {
      name: 'Find a repository',
    }),
  ).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('updates tracked repositories after dismissing the picker during an add', async () => {
  const repo = { id: pr.repo, displayName: pr.repo, accessState: 'ok' } as const;
  const addition = Promise.withResolvers<typeof repo>();
  const request = vi.fn(async (operation) => {
    if (operation === 'repos') return { active: [] };
    if (operation === 'repoDiscover') {
      return {
        repositories: [{ displayName: pr.repo, nodeId: 'repo-node', trackedRepoId: null }],
        nextPage: null,
      };
    }
    if (operation === 'repoAdd') return addition.promise;
    return null;
  });
  const onReposChange = vi.fn();
  reporting(
    <NativeRepos
      account={{ login: 'kelvin', via: 'gh' }}
      mode="sources"
      request={request as NativeRequest}
      onReposChange={onReposChange}
    />,
    request,
  );
  await screen.findByText('No repositories tracked yet.');
  const trigger = screen.getByRole('button', { name: 'Add repository' });
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole('button', { name: `Track ${pr.repo}` }));
  expect(request).toHaveBeenCalledWith('repoAdd', expect.objectContaining({ input: pr.repo }));

  fireEvent.keyUp(screen.getByRole('textbox', { name: 'Find a repository' }), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  addition.resolve(repo);
  await within(screen.getByTestId('agent-hq-app')).findByText(pr.repo);
  expect(onReposChange).toHaveBeenCalledTimes(1);

  fireEvent.click(trigger);
  const dropdown = await screen.findByRole('dialog', { name: 'Add repository' });
  expect(await within(dropdown).findByText('Tracking')).toBeTruthy();
  expect(within(dropdown).queryByRole('button', { name: `Track ${pr.repo}` })).toBeNull();
});

it('expands and pages Usage roots and drills through on the merge day in the report timezone', async () => {
  const child: Session = { ...session, id: 2, kind: 'child', nameLead: 'Child agent task' };
  const request = vi.fn(async (operation, parameters) => {
    if (operation === 'usageCategories') {
      return { codex: { coverage: 'ok', input: 200, cachedInput: 90, output: 75, total: 275 } };
    }
    if (operation === 'usageGroups') {
      return { groups: [{ key: pr.repo, roots: 2, sessions: 3, tokens: { codex: 275 } }] };
    }
    if (operation === 'usageRoots') {
      return parameters.cursor
        ? { roots: [{ ...session, id: 3, nameLead: 'Next root', linkedPrs: [] }], remaining: 0 }
        : { roots: [{ ...session, children: [child] }], nextCursor: 'next', remaining: 1 };
    }
    return null;
  });
  const navigate = reporting(<NativeUsage />, request);
  await screen.findByText('included in input');
  expect(request).not.toHaveBeenCalledWith('usageRoots', expect.anything());
  fireEvent.click(await screen.findByRole('button', { name: 'Expand kelvin/app' }));
  fireEvent.click(
    await screen.findByRole('button', { name: /^Show 1 child agent of Example session/ }),
  );
  await screen.findByText('Child agent task');
  fireEvent.click(await screen.findByRole('button', { name: 'Show 1 more root' }));
  await screen.findByText('Next root');
  expect(request).toHaveBeenCalledWith(
    'usageRoots',
    expect.objectContaining({ cursor: 'next', limit: 15 }),
  );
  const [openPr] = screen.getAllByRole('link', {
    name: '#23 Suggested, view kelvin/app in Delivery',
  });
  fireEvent.click(openPr!);
  expect(navigate).toHaveBeenCalledExactlyOnceWith('delivery', {
    start: '2026-11-04',
    end: '2026-11-04',
    prId: pr.id,
  });
});

it('labels each orphan row by the location of its immediate parent', async () => {
  const base: Session = {
    ...session,
    provider: 'antigravity',
    linkedPrs: [],
    linkStatus: 'repo_unknown',
  };
  const parent: Session = { ...base, id: 10, kind: 'unknown', nameLead: 'Parent conversation' };
  const listed: Session = { ...base, id: 11, kind: 'child', parentId: 10, nameLead: 'Listed' };
  const away: Session = { ...base, id: 12, kind: 'child', parentId: 99, nameLead: 'Away' };
  const nested: Session = { ...base, id: 13, kind: 'child', parentId: 12, nameLead: 'Nested' };
  const request = vi.fn(async (operation) => {
    if (operation === 'usageCategories') return {};
    if (operation === 'usageGroups') {
      return { groups: [{ key: pr.repo, roots: 0, sessions: 4, tokens: {} }] };
    }
    if (operation === 'usageRoots') {
      return {
        roots: [],
        orphans: [listed, away, nested],
        unknownRelationship: [parent],
        remaining: 0,
      };
    }
    return null;
  });
  reporting(<NativeUsage compact={false} />, request);
  fireEvent.click(await screen.findByRole('button', { name: 'Expand kelvin/app' }));
  expect(
    await screen.findByRole('row', { name: /Listed.*parent under Unknown relationship/ }),
  ).toBeTruthy();
  expect(screen.getByRole('row', { name: /Away.*parent outside current filters/ })).toBeTruthy();
  expect(screen.getByRole('row', { name: /Nested.*parent listed in this group/ })).toBeTruthy();
  expect(screen.getAllByText(/parent under Unknown relationship/)).toHaveLength(1);
  expect(screen.getAllByText(/parent outside current filters/)).toHaveLength(1);
  expect(screen.getAllByText(/parent listed in this group/)).toHaveLength(1);
});

it('shows Antigravity Overview session counts, rabbit crew icons, and partial/stale qualifiers', async () => {
  const overviewFor = (
    note: 'From retained Antigravity CLI records' | 'From the last verified read',
  ) => ({
    scope: {
      start: '2026-11-02',
      end: '2026-11-08',
      gran: 'day',
      repos: [],
      provider: 'antigravity',
      author: 'mine',
      timezone: 'America/Los_Angeles',
    },
    linkHealth: { state: 'fresh', lastSuccessfulAt: mergedAt },
    kpis: {
      mergedPrs: { value: 0, delivery: 'ok' },
      linkedPrs: { value: 0, of: 0, suggestedOnly: 0 },
      localTokens: {
        antigravity: {
          coverage: note === 'From the last verified read' ? 'stale' : 'partial',
          value: 122,
          ...(note === 'From the last verified read' ? { note } : {}),
        },
      },
      rootSessions: { value: 0, unknownRelationship: 2, crew: [], note },
      childAgents: {
        value: 4,
        paseo: 1,
        native: 3,
        crew: ['antigravity', 'antigravity', 'antigravity', 'antigravity'],
        note,
      },
    },
    coverage: { sources: [], github: { tracked: 0, inaccessible: 0 }, accounts: [] },
    accounts: [],
    repoRows: [],
    recentPrs: [],
    periodMergedCount: 0,
    trueZero: false,
  });

  let current = overviewFor('From retained Antigravity CLI records');
  const request = vi.fn(async (operation) => {
    if (operation === 'overview') return current;
    if (operation === 'series') return { buckets: [] };
    if (operation === 'paseoQuota') return { available: false, reports: [] };
    return null;
  });

  reporting(<NativeOverview workReview={null} />, request);
  await screen.findByText('2 with unknown relationship');
  expect(screen.getByText('Paseo 1 · native 3')).toBeTruthy();
  expect(screen.getAllByText('From retained Antigravity CLI records')).toHaveLength(2);
  expect(screen.getByText('+1')).toBeTruthy();
  // 3 rabbit buddies in Child agents CrewRow + 1 rabbit buddy in Recorded local tokens ledger.
  const svgs = [...document.querySelectorAll('[data-buddy-svg]')];
  expect(svgs.length).toBeGreaterThanOrEqual(4);

  cleanup();
  current = overviewFor('From the last verified read');
  reporting(<NativeOverview workReview={null} />, request);
  await screen.findByText('2 with unknown relationship');
  expect(screen.getAllByText('From the last verified read')).toHaveLength(2);

  cleanup();
  current = {
    ...overviewFor('From retained Antigravity CLI records'),
    scope: { ...overviewFor('From retained Antigravity CLI records').scope, provider: 'all' },
    kpis: {
      ...overviewFor('From retained Antigravity CLI records').kpis,
      localTokens: {
        codex: { coverage: 'ok', value: 100 },
        claude: { coverage: 'ok', value: 200 },
      },
      childAgents: {
        value: 4,
        paseo: 2,
        native: 2,
        crew: ['codex', 'claude', 'codex', 'antigravity'],
      },
    },
  };
  reporting(<NativeOverview workReview={null} />, request);
  await screen.findByText('Paseo 2 · native 2');
  expect(screen.getByText('+1')).toBeTruthy();
  // The Antigravity rabbit SVG uses its distinct ear/head silhouette path (M5.4 10.7...).
  const mixedSvgs = [...document.querySelectorAll('[data-buddy-svg]')].map(
    (el) => el.getAttribute('data-buddy-svg') ?? '',
  );
  expect(mixedSvgs.some((svg) => svg.includes('M5.4 10.7'))).toBe(true);
});
