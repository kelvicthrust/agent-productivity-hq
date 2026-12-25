import type {
  PluginClientContext,
  PluginOpenScreenInput,
  PluginScreenProps,
  PluginWorkspaceCommandContext,
} from '@getpaseo/plugin/client';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useState, type CSSProperties, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { delegatedRoster, idleReviewRoster } from '../../../test/fixtures/hq/scripted.ts';
import { ConfigureLauncher } from '../client/settings.tsx';
import contribute from '../index.client.tsx';

const {
  mockUseSettings,
  launch,
  handoff,
  installRuntime,
  native,
  installNativeRuntime,
  handoffs,
  usePaseo,
  useWorkspace,
  listWorkspaces,
  externalBrowser,
  copyText,
} = vi.hoisted(() => ({
  mockUseSettings: vi.fn(),
  launch: vi.fn(),
  handoff: vi.fn(),
  installRuntime: vi.fn(),
  native: vi.fn(),
  installNativeRuntime: vi.fn(),
  handoffs: vi.fn(),
  usePaseo: vi.fn(),
  useWorkspace: vi.fn(),
  listWorkspaces: vi.fn(),
  externalBrowser: { open: undefined as ((url: string) => Promise<void>) | undefined },
  copyText: vi.fn(),
}));
vi.mock('@getpaseo/plugin/client', () => ({
  useSettings: (definition: { id: string }) => {
    if (definition.id === 'display') return { status: 'ready', values: { darkMode: false } };
    return mockUseSettings();
  },
  useRpc: ({ name }: { name: string }) => {
    switch (name) {
      case 'dashboard.launch':
        return launch;
      case 'dashboard.browser-handoff':
        return handoff;
      case 'dashboard.runtime-install':
        return installRuntime;
      case 'dashboard.native':
        return native;
      case 'dashboard.native-runtime-install':
        return installNativeRuntime;
      case 'handoffs.read':
        return handoffs;
      default:
        throw new Error(`Unknown RPC ${name}`);
    }
  },
  usePaseo,
  useWorkspace,
  useWorkspaces: () => {
    throw new Error('Plugin state hooks must run inside a plugin host');
  },
  get openExternalUrl() {
    return externalBrowser.open;
  },
}));
vi.mock('@getpaseo/plugin/client/ui', () => ({
  copyText,
  ExternalLink: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  Icon: ({ name, icon }: { name?: string; icon?: unknown }) => (
    <span aria-hidden="true" data-icon={name ?? (icon ? 'custom' : undefined)} />
  ),
  ScrollView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Modal: Object.assign(
    ({
      title,
      icon,
      onOpenChange,
      children,
    }: {
      title: string;
      icon?: ReactNode;
      onOpenChange: (open: boolean) => void;
      children: ReactNode;
    }) => (
      <div role="dialog" aria-label={title}>
        {icon}
        <button onClick={() => onOpenChange(false)}>Close</button>
        {children}
      </div>
    ),
    { Content: ({ children }: { children: ReactNode }) => <div>{children}</div> },
  ),
  WorkspaceRowBadge: ({ label, tone }: { label: string; tone: string }) => (
    <span data-tone={tone}>{label}</span>
  ),
  SidebarRow: ({ onPress }: { onPress: () => void }) => <button onClick={onPress}>Agent HQ</button>,
  SettingsAction: ({
    actionLabel,
    disabled,
    error,
    onPress,
  }: {
    actionLabel: string;
    disabled?: boolean;
    error?: string;
    onPress(): void;
  }) => (
    <div>
      <button disabled={disabled} onClick={onPress}>
        {actionLabel}
      </button>
      {error && <div role="alert">{error}</div>}
    </div>
  ),
  SettingsCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SettingsRow: ({
    label,
    children,
    hint,
  }: {
    label: string;
    children?: ReactNode;
    hint?: string;
  }) => (
    <div>
      {label}
      <span>{hint}</span>
      {children}
    </div>
  ),
  SettingsSection: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SettingsSwitch: ({
    label,
    value,
    onValueChange,
  }: {
    label: string;
    value: boolean;
    onValueChange: (value: boolean) => void;
  }) => <button onClick={() => onValueChange(!value)}>{label}</button>,
}));
vi.mock('react-native', () => {
  type NativeStyle = CSSProperties & { marginStart?: CSSProperties['marginInlineStart'] };
  function layoutStyle(style: NativeStyle | NativeStyle[] | undefined): CSSProperties {
    const {
      alignItems,
      backgroundColor,
      borderColor,
      borderRadius,
      flexBasis,
      flexDirection,
      flexWrap,
      gap,
      justifyContent,
      marginStart,
      minHeight,
      paddingHorizontal,
    } = Object.assign({}, ...[style].flat(Infinity)) as NativeStyle & {
      paddingHorizontal?: number;
    };
    return {
      display: flexDirection ? 'flex' : undefined,
      alignItems,
      backgroundColor,
      borderColor,
      borderRadius,
      flexBasis,
      flexDirection,
      flexWrap,
      gap,
      justifyContent,
      marginInlineStart: marginStart,
      minHeight,
      paddingInline: paddingHorizontal,
    };
  }
  return {
    AppState: { addEventListener: () => ({ remove() {} }) },
    ScrollView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    View: ({ children, style }: { children: ReactNode; style?: NativeStyle }) => (
      <div style={layoutStyle(style)}>{children}</div>
    ),
    Text: ({
      accessibilityRole,
      children,
      selectable,
    }: {
      accessibilityRole?: string;
      children: ReactNode;
      selectable?: boolean;
    }) => (
      <span
        role={accessibilityRole === 'header' ? 'heading' : undefined}
        style={selectable ? { userSelect: 'text' } : undefined}
      >
        {children}
      </span>
    ),
    Pressable: ({
      accessibilityLabel,
      accessibilityRole,
      children,
      disabled,
      onPress,
      style,
    }: {
      accessibilityLabel?: string;
      accessibilityRole?: string;
      children: ReactNode;
      disabled?: boolean;
      onPress: () => void;
      style?: NativeStyle | ((event: { pressed: boolean }) => NativeStyle[]);
    }) => (
      <button
        role={accessibilityRole}
        aria-label={accessibilityLabel}
        disabled={disabled}
        onClick={onPress}
        style={layoutStyle(typeof style === 'function' ? style({ pressed: false }) : style)}
      >
        {children}
      </button>
    ),
    TextInput: ({
      accessibilityLabel,
      onChangeText,
      value,
    }: {
      accessibilityLabel: string;
      onChangeText?(value: string): void;
      value: string;
    }) => (
      <input
        aria-label={accessibilityLabel}
        value={value}
        onChange={(event) => onChangeText?.(event.target.value)}
        readOnly={!onChangeText}
      />
    ),
  };
});
vi.mock('../client/native-hq-scene.tsx', () => ({
  IllustratedHq: ({ quiet }: { quiet: boolean }) => (
    <div data-testid={quiet ? 'hq-afk' : 'hq-scene'} />
  ),
}));

vi.mock('../client/native-hq-crew.tsx', () => ({
  NativeBuddy: () => null,
  NativeCrewArt: () => null,
}));

const host = { id: 'srv_mini', label: 'Mac mini' };
const workspaceId = 'dashboard-service';
const privateUrl = 'https://mini.example-tailnet.ts.net:8443';
const ticket = 'A'.repeat(43);
const handoffUrl = `${privateUrl}/paseo/#ticket=${ticket}`;
const readyHandoff = () => ({ ok: true, url: privateUrl, ticket, validForMs: 120_000 });
const theme = { colors: {} } as PluginScreenProps['theme'];
const layout = { compact: false, platform: 'web' } as const;

it('shows explicit workflow handoffs during background work and gives pending input priority', () => {
  const removeBadge = vi.fn();
  const addWorkspaceRowBadgeItem = vi.fn<PluginClientContext['addWorkspaceRowBadgeItem']>(
    () => removeBadge,
  );
  const dispose = contribute({
    addSidebarHeaderItem: () => () => {},
    addScreen: () => () => {},
    addSettingsScreen: () => () => {},
    addWorkspaceRowBadgeItem,
  } as unknown as PluginClientContext);
  expect(addWorkspaceRowBadgeItem).toHaveBeenCalledOnce();
  const { Component: Badge } = addWorkspaceRowBadgeItem.mock.calls[0]![0];
  useWorkspace.mockImplementation((id, select) =>
    id === workspaceId ? select({ status: 'needs_input', indicator: 'running' }) : null,
  );
  const queryClient = new QueryClient();
  const row = (id: string) => (
    <QueryClientProvider client={queryClient}>
      <Badge host={host} layout={layout} theme={theme} workspaceId={id} />
    </QueryClientProvider>
  );
  const { rerender } = render(row('another-workspace'));
  expect(screen.queryByText('Needs your answer')).toBeNull();

  rerender(row(workspaceId));
  expect(screen.getByText('Needs your answer').getAttribute('data-tone')).toBe('warning');

  const handoff = { 'agent-productivity.action-needed': true };
  useWorkspace.mockImplementation((id, select) =>
    id === workspaceId
      ? select({ status: 'running', indicator: 'running', metadata: handoff })
      : null,
  );
  rerender(row(workspaceId));
  expect(screen.getByText('Action needed').getAttribute('data-tone')).toBe('warning');
  expect(screen.queryByText('Needs your answer')).toBeNull();

  rerender(row('another-workspace'));
  expect(screen.queryByText('Action needed')).toBeNull();

  useWorkspace.mockImplementation((_, select) =>
    select({ status: 'needs_input', metadata: handoff }),
  );
  rerender(row(workspaceId));
  expect(screen.getByText('Needs your answer')).toBeTruthy();
  expect(screen.queryByText('Action needed')).toBeNull();

  useWorkspace.mockImplementation((_, select) => select({ status: 'running' }));
  rerender(row(workspaceId));
  expect(screen.queryByText('Needs your answer')).toBeNull();
  expect(screen.queryByText('Action needed')).toBeNull();

  useWorkspace.mockImplementation((_, select) =>
    select({ status: 'running', metadata: { 'agent-productivity.action-needed': 'true' } }),
  );
  rerender(row(workspaceId));
  expect(screen.queryByText('Action needed')).toBeNull();

  dispose?.();
  expect(removeBadge).toHaveBeenCalledOnce();
});

it('clears only the explicit handoff on the selected host and workspace', async () => {
  const removeCommand = vi.fn();
  const addCommandCenterItem = vi.fn<PluginClientContext['addCommandCenterItem']>(({ id }) =>
    id === 'clear-action-needed' ? removeCommand : () => {},
  );
  const dispose = contribute({
    addSidebarHeaderItem: () => () => {},
    addScreen: () => () => {},
    addSettingsScreen: () => () => {},
    addCommandCenterItem,
  } as unknown as PluginClientContext);
  const command = addCommandCenterItem.mock.calls[0]![0];
  if (command.context !== 'workspace') throw new Error('Expected a workspace command');
  const setMetadata = vi.fn();
  const ref = vi.fn(() => ({ setMetadata }));
  const workspaceRef = { hostId: host.id, id: workspaceId };
  const context = {
    workspace: {
      ref: workspaceRef,
      status: 'needs_input',
      metadata: { 'agent-productivity.action-needed': true, 'another-plugin.flag': true },
    },
    paseo: { workspaces: { ref } },
  } as unknown as PluginWorkspaceCommandContext;

  await command.onSelect(context);
  expect(ref).toHaveBeenCalledWith(workspaceRef);
  expect(setMetadata).toHaveBeenCalledExactlyOnceWith({ 'agent-productivity.action-needed': null });

  dispose?.();
  expect(removeCommand).toHaveBeenCalledOnce();
});

it('shows a detected Lavish review only for its workspace', async () => {
  const addWorkspaceRowBadgeItem = vi.fn<PluginClientContext['addWorkspaceRowBadgeItem']>(
    () => () => {},
  );
  contribute({
    addSidebarHeaderItem: () => () => {},
    addScreen: () => () => {},
    addSettingsScreen: () => () => {},
    addWorkspaceRowBadgeItem,
  } as unknown as PluginClientContext);
  const { Component: Badge } = addWorkspaceRowBadgeItem.mock.calls[0]![0];
  const client = new QueryClient();
  useWorkspace.mockImplementation((_, select) => select({ status: 'running' }));
  const result = { pending: ['lavish-workspace'], suggestions: [{ workspaceId, stamp: 'turn' }] };
  handoffs.mockResolvedValue(result);
  const row = (id: string) => (
    <QueryClientProvider client={client}>
      <Badge host={host} layout={layout} theme={theme} workspaceId={id} />
    </QueryClientProvider>
  );
  const { rerender } = render(row('lavish-workspace'));
  expect((await screen.findByText('Action needed')).getAttribute('data-tone')).toBe('warning');
  rerender(row(workspaceId));
  expect(screen.queryByText('Review suggested')).toBeNull();

  expect(screen.queryByText('Action needed')).toBeNull();
});

type BrowserTarget = Parameters<
  NonNullable<NonNullable<PluginScreenProps['navigation']>['openBrowser']>
>[0];

function renderLauncher(
  openBrowser: (target: BrowserTarget) => void,
  clientLayout: PluginScreenProps['layout'] = layout,
  embeddedBrowser = clientLayout.platform === 'web',
) {
  const addSidebarHeaderItem = vi.fn<PluginClientContext['addSidebarHeaderItem']>(() => () => {});
  const addScreen = vi.fn<PluginClientContext['addScreen']>(() => () => {});
  contribute({
    addSidebarHeaderItem,
    addScreen,
    addSettingsScreen: () => () => {},
  } as unknown as PluginClientContext);
  const { Component: SidebarItem } = addSidebarHeaderItem.mock.calls[0]![0];
  const { Component: Launcher } = addScreen.mock.calls[0]![0];
  const openAgent = vi.fn();

  function HostFrame({ selectedHost }: { selectedHost: PluginScreenProps['host'] }) {
    const [route, setRoute] = useState<PluginOpenScreenInput>();
    const [launcherVisible, setLauncherVisible] = useState(false);
    return (
      <>
        <SidebarItem
          host={selectedHost}
          layout={clientLayout}
          theme={theme}
          currentScreen={
            route && launcherVisible
              ? { screenId: route.screenId, params: route.params ?? {} }
              : null
          }
          openScreen={(nextRoute) => {
            setRoute(nextRoute);
            setLauncherVisible(true);
          }}
          openPopover={() => {}}
        />
        {!launcherVisible && route && (
          <button onClick={() => setLauncherVisible(true)}>Back to launcher</button>
        )}
        {launcherVisible && route && (
          <>
            <button onClick={() => setLauncherVisible(false)}>Leave launcher</button>
            <Launcher
              host={selectedHost}
              layout={clientLayout}
              theme={theme}
              params={route.params ?? {}}
              navigation={
                embeddedBrowser
                  ? {
                      openWorkspace: () => {},
                      openAgent,
                      openBrowser: (target) => {
                        openBrowser(target);
                        setLauncherVisible(false);
                      },
                    }
                  : undefined
              }
            />
          </>
        )}
      </>
    );
  }

  const query = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
  const renderHost = (selectedHost = host) => (
    <StrictMode>
      <QueryClientProvider client={query}>
        <HostFrame selectedHost={selectedHost} />
      </QueryClientProvider>
    </StrictMode>
  );
  const { rerender } = render(renderHost());
  return {
    openAgent,
    switchHost: (selectedHost: PluginScreenProps['host']) => rerender(renderHost(selectedHost)),
  };
}

function workspacePage(ids: string[]) {
  return {
    entries: ids.map((id) => ({ id, name: id, workspaceDirectory: '/workspaces/' + id })),
    pageInfo: { nextCursor: null },
  };
}

function ok(data: unknown) {
  return {
    ok: true,
    data:
      data && typeof data === 'object' && 'setupComplete' in data
        ? { timezone: 'UTC', today: '2026-11-20', lookbackStart: '2025-11-20', issues: [], ...data }
        : data,
  };
}

function openDashboard() {
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open full dashboard' }));
}

beforeEach(() => {
  handoffs.mockReset().mockResolvedValue({ pending: [], suggestions: [] });
  copyText.mockReset().mockResolvedValue(undefined);
  native.mockReset().mockImplementation(async ({ operation }) => {
    if (operation === 'bootstrap') return ok({ setupComplete: true });
    if (operation === 'roster') return ok({ agents: [], feeds: [], truncated: false });
    if (operation === 'sources') return ok({ sources: [], accounts: [] });
    if (operation === 'repos') return ok({ active: [] });
    if (operation === 'usage') return ok({ providers: [] });
    if (operation === 'workReview') return ok({ status: 'idle', review: null, versions: [] });
    if (operation === 'workReviewAccount')
      return ok({ status: 'disconnected', account: null, message: null });
    if (operation === 'workReviewAutomation') return ok({ enabled: false });
    throw new Error(`Unexpected operation ${operation}`);
  });
  installNativeRuntime.mockReset();
  launch.mockReset().mockResolvedValue({ ok: true, url: privateUrl });
  handoff.mockReset().mockImplementation(async () => readyHandoff());
  installRuntime.mockReset();
  externalBrowser.open = undefined;
  listWorkspaces.mockReset().mockResolvedValue(workspacePage([workspaceId]));
  usePaseo.mockReset().mockReturnValue({ workspaces: { list: listWorkspaces } });
  mockUseSettings.mockReset().mockReturnValue({
    status: 'ready',
    values: { workspaceId, privateUrl: 'https://old.example.ts.net' },
  });
});

afterEach(cleanup);

it.each([
  { label: 'a fresh install', workspace: '' },
  { label: 'an upgrade with a saved workspace', workspace: workspaceId },
])('opens the system browser on desktop for $label', async ({ workspace }) => {
  mockUseSettings.mockReturnValue({
    status: 'ready',
    values: { workspaceId: workspace, privateUrl: '' },
  });
  listWorkspaces.mockResolvedValue(workspacePage(['first', 'second']));
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  const openBrowser = vi.fn();
  renderLauncher(openBrowser);

  openDashboard();
  await waitFor(() => expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl));
  expect(handoff).toHaveBeenCalledExactlyOnceWith({});
  expect(launch).not.toHaveBeenCalled();
  expect(openBrowser).not.toHaveBeenCalled();
  expect(mockUseSettings).not.toHaveBeenCalled();
  expect(listWorkspaces).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Choose' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Leave launcher' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to launcher' }));
  expect(handoff).toHaveBeenCalledTimes(1);
  expect(openExternal).toHaveBeenCalledTimes(1);
});

it('offers a private Node.js install only after a launch discovers it is needed', async () => {
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  handoff.mockResolvedValueOnce({
    ok: false,
    reason: 'runtime-required',
    message: 'Node.js needed.',
  });
  installRuntime
    .mockResolvedValueOnce({
      state: 'finished',
      result: {
        ok: false,
        reason: 'runtime-install-failed',
        message: 'The download could not be verified.',
      },
    })
    .mockResolvedValueOnce({ state: 'finished', result: { ok: true, url: privateUrl } });
  renderLauncher(vi.fn());

  openDashboard();
  const install = await screen.findByRole('button', { name: 'Install runtime' });
  expect(handoff.mock.calls).toEqual([[{}]]);
  expect(installRuntime).not.toHaveBeenCalled();
  expect(openExternal).not.toHaveBeenCalled();

  fireEvent.click(install);
  await screen.findByText('The download could not be verified.');
  expect(installRuntime.mock.calls).toEqual([[{ action: 'start' }]]);
  expect(openExternal).not.toHaveBeenCalled();
  expect(handoff).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: 'Install runtime' }));
  await waitFor(() => expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl));
  expect(handoff.mock.calls).toEqual([[{}], [{}]]);
  expect(installRuntime.mock.calls).toEqual([[{ action: 'start' }], [{ action: 'start' }]]);
});

it('polls an acknowledged runtime install beyond the invocation deadline without starting it again', async () => {
  vi.useFakeTimers();
  try {
    const openExternal = vi.fn(async () => {});
    externalBrowser.open = openExternal;
    handoff.mockResolvedValueOnce({
      ok: false,
      reason: 'runtime-required',
      message: 'Node.js needed.',
    });
    installRuntime.mockResolvedValue({ state: 'installing' });
    renderLauncher(vi.fn());

    fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Open full dashboard' })),
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Install runtime' })));
    fireEvent.click(screen.getByRole('button', { name: 'Installing…' }));
    await act(async () => vi.advanceTimersByTimeAsync(31_000));
    expect(installRuntime.mock.calls.filter(([input]) => input.action === 'start')).toEqual([
      [{ action: 'start' }],
    ]);
    expect(installRuntime.mock.calls.filter(([input]) => input.action === 'status')).toHaveLength(
      31,
    );
    expect(openExternal).not.toHaveBeenCalled();
    expect(handoff).toHaveBeenCalledTimes(1);

    installRuntime.mockResolvedValue({ state: 'finished', result: { ok: true, url: privateUrl } });
    await act(async () => vi.advanceTimersByTimeAsync(1_000));
    expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl);
    expect(handoff).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it('opens the private dashboard on iOS without the entity state provider', async () => {
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  const openBrowser = vi.fn();
  const phoneLayout = { platform: 'ios', compact: true } as const;
  renderLauncher(openBrowser, phoneLayout);

  openDashboard();
  await waitFor(() => expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl));
  expect(handoff).toHaveBeenCalledTimes(1);
  expect(openBrowser).not.toHaveBeenCalled();
  expect(mockUseSettings).not.toHaveBeenCalled();
  expect(usePaseo).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Leave launcher' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to launcher' }));
  expect(screen.getByRole('button', { name: 'Open full dashboard' })).toBeTruthy();
  expect(handoff).toHaveBeenCalledTimes(1);

  render(<ConfigureLauncher host={host} layout={phoneLayout} theme={theme} />);
  expect(screen.getByText('Use Paseo Desktop to repair saved launcher settings.')).toBeTruthy();
  expect(mockUseSettings).not.toHaveBeenCalled();
  expect(usePaseo).not.toHaveBeenCalled();
});

it.each([
  {
    label: 'the Android opener is missing',
    clientLayout: { platform: 'android', compact: true } as const,
    behavior: 'missing',
  },
  {
    label: 'the Android opener rejects',
    clientLayout: { platform: 'android', compact: true } as const,
    behavior: 'rejects',
  },
  { label: 'the desktop opener rejects', clientLayout: layout, behavior: 'rejects' },
])(
  'offers retry without exposing the handoff URL when $label',
  async ({ clientLayout, behavior }) => {
    if (behavior === 'rejects') {
      externalBrowser.open = vi.fn().mockRejectedValue(new Error('No browser handler'));
    }
    renderLauncher(vi.fn(), clientLayout);

    openDashboard();
    await screen.findByText('Could not open the dashboard in your browser. Try again.');
    expect(document.body.textContent).not.toContain(ticket);
    expect(screen.queryByText(privateUrl)).toBeNull();

    handoff.mockResolvedValueOnce({ ...readyHandoff(), url: 'https://invalid.example.com' });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/The host returned an invalid private address/);
    expect(screen.queryByText(privateUrl)).toBeNull();
    expect(screen.queryByText('https://invalid.example.com')).toBeNull();
    if (externalBrowser.open)
      expect(externalBrowser.open).toHaveBeenCalledExactlyOnceWith(handoffUrl);
  },
);

it('waits for a browser button press on web clients without workspace navigation', async () => {
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  renderLauncher(vi.fn(), layout, false);

  openDashboard();
  const openButton = await screen.findByRole('button', { name: 'Open in browser' });
  expect(openExternal).not.toHaveBeenCalled();
  expect(document.body.innerHTML).not.toContain(ticket);
  await act(async () => {
    fireEvent.click(openButton);
  });
  expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl);
  expect(handoff).toHaveBeenCalledExactlyOnceWith({});
  expect(screen.queryByText(privateUrl)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Open in browser' })).toBeNull();
});

it('refreshes an expired web handoff on retry and requires a fresh browser click', async () => {
  vi.useFakeTimers();
  try {
    const openExternal = vi.fn(async () => {});
    externalBrowser.open = openExternal;
    const nextTicket = 'B'.repeat(43);
    handoff.mockImplementationOnce(async () => ({
      ...readyHandoff(),
      validForMs: 500,
    }));
    handoff.mockImplementationOnce(async () => ({ ...readyHandoff(), ticket: nextTicket }));
    renderLauncher(vi.fn(), layout, false);

    fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Open full dashboard' })),
    );
    expect(screen.getByRole('button', { name: 'Open in browser' })).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(screen.queryByRole('button', { name: 'Open in browser' })).toBeNull();
    expect(openExternal).not.toHaveBeenCalled();
    expect(handoff).toHaveBeenCalledTimes(1);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Retry' })));
    expect(handoff).toHaveBeenCalledTimes(2);
    expect(openExternal).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open in browser' })));
    expect(openExternal).toHaveBeenCalledExactlyOnceWith(
      `${privateUrl}/paseo/#ticket=${nextTicket}`,
    );
  } finally {
    vi.useRealTimers();
  }
});

it('ignores a launch result from the host the phone left', async () => {
  const firstLaunch = Promise.withResolvers<ReturnType<typeof readyHandoff>>();
  handoff.mockReturnValueOnce(firstLaunch.promise);
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  const { switchHost } = renderLauncher(vi.fn(), { platform: 'ios', compact: true });

  openDashboard();
  await waitFor(() => expect(handoff).toHaveBeenCalledTimes(1));
  switchHost({ id: 'another-host', label: 'Another host' });
  await act(async () =>
    firstLaunch.resolve({ ...readyHandoff(), url: 'https://old.example-tailnet.ts.net' }),
  );
  expect(openExternal).not.toHaveBeenCalled();
  expect(handoff).toHaveBeenCalledTimes(1);

  openDashboard();
  await waitFor(() => expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl));
  expect(handoff).toHaveBeenCalledTimes(2);
});

it('offers a reset for invalid saved settings and shows the ready state after a successful reset', () => {
  const reset = vi.fn(async () => true);
  mockUseSettings.mockReturnValue({ status: 'invalid', reset });
  const view = <ConfigureLauncher host={host} layout={layout} theme={theme} />;
  const { rerender } = render(view);

  fireEvent.click(screen.getByRole('button', { name: 'Reset settings' }));
  expect(reset).toHaveBeenCalledTimes(1);

  mockUseSettings.mockReturnValue({ status: 'ready', values: { workspaceId: '', privateUrl: '' } });
  rerender(<ConfigureLauncher host={host} layout={layout} theme={theme} />);
  expect(screen.getByText('Launcher settings are ready.')).toBeTruthy();
});

it('displays a reset failure and keeps the reset action available', () => {
  const reset = vi.fn(async () => false);
  mockUseSettings.mockReturnValue({ status: 'invalid', reset });
  const { rerender } = render(<ConfigureLauncher host={host} layout={layout} theme={theme} />);

  fireEvent.click(screen.getByRole('button', { name: 'Reset settings' }));
  expect(reset).toHaveBeenCalledTimes(1);

  mockUseSettings.mockReturnValue({
    status: 'invalid',
    reset,
    saveError: 'Could not reset settings.',
  });
  rerender(<ConfigureLauncher host={host} layout={layout} theme={theme} />);
  expect(screen.getByRole('alert').textContent).toBe('Could not reset settings.');
  expect(screen.getByRole('button', { name: 'Reset settings' })).toBeTruthy();
});

it('shows a host recovery message and retries the managed launch without using the old URL', async () => {
  handoff.mockResolvedValueOnce({
    ok: false,
    reason: 'route-conflict',
    message: 'Remove the previous private share.',
  });
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  renderLauncher(vi.fn());
  openDashboard();
  await screen.findByText('Remove the previous private share.');
  expect(openExternal).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(openExternal).toHaveBeenCalledExactlyOnceWith(handoffUrl));
});

it('opens live HQ in Paseo, navigates only matched agents, and uses the explicit quota fallback', async () => {
  const date = '2026-11-20T12:00:00.000Z';
  const quota = {
    provider: 'codex',
    source: 'paseo',
    usedPercent: 25,
    resetsAt: date,
    refreshedAt: date,
    stale: false,
    canCheck: false,
    windows: [
      {
        id: 'fable:weekly',
        label: 'Weekly · Fable',
        source: 'paseo',
        usedPercent: 23,
        resetsAt: date,
        refreshedAt: date,
        stale: false,
      },
    ],
  };
  native.mockImplementation(async ({ operation }) => {
    switch (operation) {
      case 'bootstrap':
        return ok({ setupComplete: true });
      case 'roster':
        return ok({
          feeds: [{ id: 'paseo', status: 'live' }],
          agents: [
            {
              id: 'child',
              title: 'Child task',
              provider: 'codex',
              state: 'working',
              kind: 'child',
              parentId: 'a',
              seenBy: { paseo: true },
            },
            {
              id: 'a123456789abc',
              title: null,
              provider: 'claude',
              state: 'working',
              kind: 'child',
              parentId: 'a',
              seenBy: { paseo: false, transcript: true },
            },
            {
              id: 'a',
              title: 'Paseo task',
              provider: 'codex',
              state: 'working',
              seenBy: { paseo: true },
              paseoAgentId: 'agent-1',
            },
            {
              id: 'b',
              title: 'Local task',
              provider: 'claude',
              state: 'waiting',
              waitReason: 'permission',
              seenBy: { paseo: false },
            },
          ],
          truncated: false,
        });
      case 'usage':
        return ok({
          providers: [
            quota,
            {
              provider: 'claude',
              source: null,
              usedPercent: null,
              resetsAt: null,
              refreshedAt: null,
              stale: false,
              canCheck: true,
            },
            {
              ...quota,
              provider: 'antigravity',
              label: 'Gemini Pro · Weekly',
              usedPercent: 37.2,
              windows: [
                { ...quota.windows[0], id: 'gemini', label: 'Gemini · Weekly', usedPercent: 22.4 },
              ],
            },
          ],
        });
      case 'sources':
        return ok({ sources: [], accounts: [] });
      case 'repos':
        return ok({ active: [] });
      case 'usageFallback':
        return ok({
          providers: [{ ...quota, provider: 'claude', source: 'direct', usedPercent: 5 }],
        });
    }
  });
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  const { openAgent } = renderLauncher(vi.fn());

  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  await screen.findByText('Paseo task');
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(
    expect.arrayContaining(['Paseo task', 'Child task', 'Subagent · 789abc', 'Local task']),
  );
  expect(
    screen.getByText('Paseo task').compareDocumentPosition(screen.getByText('Child task')) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText('Local task')).toBeTruthy();
  expect(screen.getByText('Needs you: permission')).toBeTruthy();
  expect(screen.getAllByText('Claude Code')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Open Paseo agent Local task' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Open Paseo agent Paseo task' }));
  expect(openAgent).toHaveBeenCalledExactlyOnceWith({ agentId: 'agent-1', serverId: host.id });
  expect(native.mock.calls.map(([input]) => input.operation)).not.toContain('usage');
  fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
  await screen.findByText('25%');
  expect(screen.getAllByText('used this week')).toHaveLength(2);
  expect(screen.getByText('Weekly · Fable · 23% used')).toBeTruthy();
  expect(screen.getAllByText('Source · Paseo')).toHaveLength(2);
  expect(screen.getByText('Weekly quota unavailable')).toBeTruthy();
  expect(native.mock.calls.map(([input]) => input.operation)).not.toContain('usageFallback');
  expect(launch).not.toHaveBeenCalled();
  expect(openExternal).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Check Claude Code directly' }));
  await screen.findByText('5%');
  expect(screen.getByText('Source · Claude Code')).toBeTruthy();
  expect(screen.getByText('25%')).toBeTruthy();
  expect(native).toHaveBeenLastCalledWith({
    operation: 'usageFallback',
    parameters: { provider: 'claude' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Antigravity' }));
  expect(screen.getByRole('heading', { name: 'Weekly subscription quota' })).toBeTruthy();
  expect(screen.getByText('38%')).toBeTruthy();
  expect(screen.getByText('Gemini Pro · Weekly')).toBeTruthy();
  expect(screen.getByText('Gemini · Weekly · 23% used')).toBeTruthy();
  expect(screen.queryByText('25%')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Check Antigravity directly' })).toBeNull();
  expect(native.mock.calls.filter(([input]) => input.operation === 'usageFallback')).toHaveLength(
    1,
  );
});

it('shows unreviewed results and background work, then reveals recent idle on demand', async () => {
  const roster = idleReviewRoster(Date.parse('2026-11-20T12:00:00.000Z'));
  native.mockImplementation(async ({ operation }) => {
    if (operation === 'bootstrap') return ok({ setupComplete: true });
    if (operation === 'roster') return ok(roster);
  });
  renderLauncher(vi.fn());

  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  const disclosure = await screen.findByRole('button', { name: 'Recent idle (2)' });
  expect(screen.getByText('Ready to review')).toBeTruthy();
  expect(screen.getByText('Background work running')).toBeTruthy();
  expect(screen.queryByText('Recently acknowledged')).toBeNull();
  expect(screen.queryByText('Older imported thread')).toBeNull();

  fireEvent.click(disclosure);
  const recent = screen.getByText('Recently acknowledged');
  const older = screen.getByText('Older imported thread');
  expect(recent.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText('Opened by accident')).toBeNull();
});

it('nests a delegated verification run under the agent that launched it, as the browser does', async () => {
  const roster = delegatedRoster(Date.parse('2026-11-20T12:00:00.000Z'));
  native.mockImplementation(async ({ operation }) => {
    if (operation === 'bootstrap') return ok({ setupComplete: true });
    if (operation === 'roster') return ok(roster);
  });
  renderLauncher(vi.fn());

  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  // The plugin nests a child's row in its parent's row, as the browser nests it in the parent's room: the smallest container that
  // holds a worker's line and its launcher's title holds no other session.
  const groupOf = (line: HTMLElement, title: string) => {
    let at: HTMLElement | null = line;
    while (at !== null && !within(at).queryByText(title)) at = at.parentElement;
    return at!;
  };
  const leadWorker = await screen.findByText(
    'Codex · gpt-6.2-sol (high) · kelvin/agent-productivity',
  );
  const lead = groupOf(leadWorker, 'Track delegated workers');
  expect(within(lead).getAllByText('Verification')).toHaveLength(1);
  expect(within(lead).getByText('Thinking')).toBeTruthy();
  expect(within(lead).queryByText('Fix the flaky checkout test')).toBeNull();
  const claudeWorker = screen.getByText('Codex · gpt-6.2-sol (high) · kelvin/atlas-api');
  const claude = groupOf(claudeWorker, 'Fix the flaky checkout test');
  expect(within(claude).getAllByText('Verification')).toHaveLength(1);
  expect(within(claude).getByText('Finished')).toBeTruthy();
  expect(within(claude).queryByText('Track delegated workers')).toBeNull();
});

it('discovers sources, connects both providers, tracks and removes a repo, then finishes in native HQ', async () => {
  const github = { id: 'github', name: 'GitHub', status: 'needsapp' };
  const githubConnected = { ...github, status: 'connected', login: 'owner', via: 'app' };
  const chatgpt = { id: 'chatgpt', name: 'ChatGPT', status: 'notconnected' };
  const repo = { id: 'owner/project', displayName: 'owner/project', accessState: 'ok' };
  const githubPoll = Promise.withResolvers<ReturnType<typeof ok>>();
  const chatgptPoll = Promise.withResolvers<ReturnType<typeof ok>>();
  let setupComplete = false;
  let transcriptCount = 0;
  const antigravityDiscovery = () => ({
    cliOnPath: true,
    checkedAt: '2026-12-01T00:00:00.000Z',
    surfaces: {
      cli: { transcripts: transcriptCount, incomplete: false },
      app: { transcripts: 0, incomplete: false },
      ide: { transcripts: 0, incomplete: true },
    },
  });
  native.mockImplementation(async ({ operation, parameters }) => {
    switch (operation) {
      case 'bootstrap':
        return ok({ setupComplete });
      case 'discover':
        transcriptCount += 1;
        return ok({
          sources: [
            { id: 'codex', name: 'Codex', status: 'ok', location: '~/.codex/sessions' },
            { id: 'paseo', name: 'Paseo', status: 'ok' },
          ],
          accounts: [github, chatgpt],
          antigravityDiscovery: antigravityDiscovery(),
        });
      case 'sources':
        return ok({ accounts: [github, chatgpt], antigravityDiscovery: antigravityDiscovery() });
      case 'githubApp':
        return ok({ ...github, status: 'notconnected', appClientIdSaved: true });
      case 'githubConnect':
        return ok({
          mode: 'device',
          loginId: 'github-flow',
          userCode: 'ABCD-EFGH',
          verificationUri: 'https://github.com/login/device',
        });
      case 'githubPoll':
        return githubPoll.promise;
      case 'chatgptConnect':
        return ok({
          mode: 'browser',
          loginId: 'chatgpt-flow',
          authUrl: 'https://auth.openai.com/test',
        });
      case 'chatgptPoll':
        return chatgptPoll.promise;
      case 'repos':
        return ok({ active: [] });
      case 'repoDiscover':
        return ok(
          parameters.page === 1
            ? {
                repositories: [{ displayName: 'owner/another-repo', nodeId: 'repo-a' }],
                nextPage: 2,
              }
            : {
                repositories: [{ displayName: 'owner/project', nodeId: 'repo-b' }],
                nextPage: null,
              },
        );
      case 'repoAdd':
        return ok(repo);
      case 'repoRecheck':
        return ok({ ...repo, accessState: 'inaccessible', accessError: 'Removed on GitHub' });
      case 'repoRemove':
        return ok(null);
      case 'finish':
        setupComplete = true;
        return ok({ state: 'running' });
      case 'roster':
        return ok({ feeds: [{ id: 'codex', status: 'live' }], agents: [], truncated: false });
      case 'usage':
        return ok({
          providers: [
            { provider: 'codex', source: 'paseo', usedPercent: 21, canCheck: false, windows: [] },
          ],
        });
    }
  });
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  renderLauncher(vi.fn());

  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  await screen.findByText('~/.codex/sessions');
  await screen.findByText('CLI · 1 transcript file');
  expect(screen.getByText('Paseo')).toBeTruthy();
  expect(screen.getByText('Plan limits unavailable')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Check again for Antigravity records' }));
  await screen.findByText('CLI · 2 transcript files');
  expect(screen.getByText('Local sources')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByText(/Paseo already reports Codex weekly quota/);
  expect(native.mock.calls.some(([input]) => input.operation === 'usageFallback')).toBe(false);
  fireEvent.click(await screen.findByRole('button', { name: 'Set up GitHub App' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'GitHub App client ID' }), {
    target: { value: 'Iv.123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save client ID' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Connect GitHub' }));
  await screen.findByText('ABCD-EFGH');
  fireEvent.click(screen.getByRole('button', { name: 'Open GitHub sign-in' }));
  fireEvent.click(screen.getByRole('button', { name: 'Connect ChatGPT' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Open ChatGPT sign-in' }));
  expect(openExternal.mock.calls).toEqual([
    ['https://github.com/login/device'],
    ['https://auth.openai.com/test'],
  ]);
  await act(async () => githubPoll.resolve(ok({ state: 'connected', account: githubConnected })));
  await act(async () =>
    chatgptPoll.resolve(ok({ state: 'connected', account: { ...chatgpt, status: 'connected' } })),
  );
  await waitFor(() => expect(screen.getAllByText('Connected')).toHaveLength(2));

  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  const search = await screen.findByRole('textbox', { name: 'Find a repository' });
  fireEvent.change(search, { target: { value: 'project' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Track owner/project' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Recheck access for owner/project' }));
  await screen.findByText('Removed on GitHub');
  fireEvent.click(screen.getByRole('button', { name: 'Stop tracking owner/project' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Stop tracking owner/project' })).toBeNull(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Finish setup' }));
  await screen.findByText('A quiet one. No agents are running right now.');
  fireEvent.click(screen.getByRole('tab', { name: /^Sources & repos/ }));
  await screen.findByText('CLI · 2 transcript files');
  fireEvent.click(screen.getByRole('button', { name: 'Check again for Antigravity records' }));
  await screen.findByText('CLI · 3 transcript files');
  expect(native).toHaveBeenCalledWith({
    operation: 'githubApp',
    parameters: { clientId: 'Iv.123' },
  });
  expect(native).toHaveBeenCalledWith({
    operation: 'githubPoll',
    parameters: { loginId: 'github-flow' },
  });
  expect(native).toHaveBeenCalledWith({
    operation: 'chatgptPoll',
    parameters: { loginId: 'chatgpt-flow' },
  });
  expect(native).toHaveBeenCalledWith({
    operation: 'repoDiscover',
    parameters: { login: 'owner', via: 'app', page: 2 },
  });
  expect(native).toHaveBeenCalledWith({
    operation: 'repoAdd',
    parameters: {
      input: repo.id,
      githubAccount: { login: 'owner', via: 'app' },
      repositoryNodeId: 'repo-b',
    },
  });
  expect(native).toHaveBeenCalledWith({ operation: 'repoRecheck', parameters: { id: repo.id } });
  expect(native).toHaveBeenCalledWith({ operation: 'repoRemove', parameters: { id: repo.id } });
  expect(launch).not.toHaveBeenCalled();
});

it('starts a native runtime install only after explicit consent and resumes bootstrap in Paseo', async () => {
  native.mockImplementationOnce(async () => ({
    ok: false,
    reason: 'runtime-required',
    message: 'Runtime required.',
  }));
  installNativeRuntime
    .mockResolvedValueOnce({ state: 'installing' })
    .mockResolvedValueOnce({ state: 'finished', result: { ok: true } });
  renderLauncher(vi.fn());

  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  const install = await screen.findByRole('button', { name: 'Install runtime' });
  expect(installNativeRuntime).not.toHaveBeenCalled();
  fireEvent.click(install);
  await screen.findByText('Live agents aren’t available in this session.');
  expect(installNativeRuntime.mock.calls).toEqual([[{ action: 'start' }], [{ action: 'status' }]]);
  expect(launch).not.toHaveBeenCalled();
});

it('returns to native setup when the shared dashboard has been reset', async () => {
  native.mockImplementation(async ({ operation }) => {
    if (operation === 'bootstrap') return ok({ setupComplete: true });
    if (operation === 'roster') {
      return ok({
        agents: [],
        feeds: [{ id: 'paseo', status: 'setup_incomplete' }],
        truncated: false,
      });
    }
    if (operation === 'discover') return ok({ sources: [], accounts: [] });
    return ok({ providers: [] });
  });
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  await screen.findByText('Finding agent records on this machine');
  expect(launch).not.toHaveBeenCalled();
});

it('discards prior-host requests and keeps quota available when the new host roster fails', async () => {
  const oldQuota = Promise.withResolvers<ReturnType<typeof ok>>();
  let firstHost = true;
  native.mockImplementation(async ({ operation }) => {
    if (operation === 'bootstrap') return ok({ setupComplete: true });
    if (operation === 'roster') {
      if (!firstHost)
        return { ok: false, reason: 'unavailable', message: 'Roster unavailable here.' };
      return ok({
        agents: [
          {
            id: 'old',
            title: 'Previous host task',
            provider: 'codex',
            state: 'working',
            seenBy: {},
          },
        ],
        feeds: [],
        truncated: false,
      });
    }
    if (operation === 'usage') {
      if (firstHost) return oldQuota.promise;
      return ok({
        providers: [{ provider: 'codex', source: 'paseo', usedPercent: 14, canCheck: false }],
      });
    }
    if (operation === 'sources') return ok({ sources: [], accounts: [] });
    if (operation === 'repos') return ok({ active: [] });
  });
  const { switchHost } = renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  await screen.findByText('Previous host task');
  fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
  await waitFor(() =>
    expect(native).toHaveBeenCalledWith(expect.objectContaining({ operation: 'usage' })),
  );
  firstHost = false;
  switchHost({ id: 'srv_second', label: 'New host' });
  expect(screen.queryByText('Previous host task')).toBeNull();
  await screen.findByText('Roster unavailable here.');
  fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
  await screen.findByText('14%');
  await act(async () =>
    oldQuota.resolve(ok({ providers: [{ provider: 'codex', source: 'paseo', usedPercent: 90 }] })),
  );
  expect(screen.queryByText('90%')).toBeNull();
  expect(screen.getByText('14%')).toBeTruthy();
});

it('opens owner settings at the protected Sources destination after an explicit action', async () => {
  const openExternal = vi.fn(async () => {});
  externalBrowser.open = openExternal;
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  await screen.findByText('Live agents aren’t available in this session.');
  fireEvent.click(screen.getByRole('tab', { name: /^Sources & repos/ }));
  const settings = await screen.findByRole('button', { name: 'Open owner settings' });
  expect(launch).not.toHaveBeenCalled();
  expect(openExternal).not.toHaveBeenCalled();
  fireEvent.click(settings);
  await waitFor(() =>
    expect(openExternal).toHaveBeenCalledExactlyOnceWith(privateUrl + '/sources'),
  );
  expect(launch).toHaveBeenCalledExactlyOnceWith({});
  expect(handoff).not.toHaveBeenCalled();
});

it('shows the saved review on launch, with evidence and versions accessible in Paseo', async () => {
  const fallback = native.getMockImplementation()!;
  native.mockImplementation(async (input) => {
    if (input.operation !== 'workReview') return fallback(input);
    const version = input.parameters?.version ?? 2;
    return ok({
      status: 'idle',
      ...(input.parameters?.version === undefined ? { empty: true, changed: true } : {}),
      review: {
        version,
        createdAt: '2026-11-20T12:00:00Z',
        headline:
          version === 2
            ? 'Shipped the dashboard improvements.'
            : 'Started the dashboard improvements.',
        headlineEvidence: [
          {
            kind: 'session',
            id: '1',
            label: 'Agent session',
            date: '2026-11-20',
            repo: null,
            notes: ['Updated the main dashboard.'],
          },
        ],
        bullets: [],
        coverage: [],
      },
      versions: [2, 1],
    });
  });
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  const card = await screen.findByRole('button', { name: /Work Review.*Shipped the dashboard/ });
  expect(native).toHaveBeenCalledWith({
    operation: 'workReview',
    parameters: { start: '2026-11-16', end: '2026-11-22', provider: 'all', author: 'mine' },
  });
  fireEvent.click(card);
  expect(screen.getByRole('dialog', { name: 'Weekly work review' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Agent session' }));
  expect(screen.getByText(/Updated the main dashboard/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Copy update' }));
  await screen.findByText('Copied to clipboard.');
  expect(copyText).toHaveBeenCalledWith(
    expect.stringContaining('Shipped the dashboard improvements.'),
  );
  fireEvent.click(screen.getByRole('link', { name: 'Manage review' }));
  await screen.findByText(
    'There’s no usable work evidence for an update. Showing your last saved review.',
  );
  expect(screen.queryByText(/New evidence is available/)).toBeNull();
  fireEvent.change(await screen.findByRole('combobox', { name: 'Review version' }), {
    target: { value: '1' },
  });
  await screen.findByRole('heading', { name: 'Started the dashboard improvements.' });
  expect(launch).not.toHaveBeenCalled();
  expect(handoff).not.toHaveBeenCalled();
});

it('reuses a Sources sign-in for automatic and on-demand reviews in native Delivery', async () => {
  const fallback = native.getMockImplementation()!;
  let status = 'disconnected';
  let enabled = false;
  let reviewStatus = 'idle';
  let releaseRead!: () => void;
  const followUpRead = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  native.mockImplementation(async (input) => {
    switch (input.operation) {
      case 'workReviewAccount':
        return ok({
          status,
          message: null,
          account: null,
          providers: [
            { provider: 'chatgpt', status, source: 'sources', message: null, account: null },
          ],
        });
      case 'workReviewAutomation':
        if (enabled) await followUpRead;
        return ok({ enabled });
      case 'workReviewSetAutomation':
        enabled = input.parameters?.enabled === true;
        return ok({ enabled });
      case 'workReview':
        return ok({
          status: reviewStatus,
          review: null,
          versions: [],
          ...(reviewStatus === 'failed' ? { message: 'The review couldn’t be generated.' } : {}),
        });
      case 'workReviewGenerate':
        reviewStatus = 'running';
        return ok({ status: 'running' });
      default:
        return fallback(input);
    }
  });

  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  fireEvent.click(await screen.findByRole('button', { name: /Work Review.*Set up Work Review/ }));
  const preview = within(await screen.findByRole('dialog', { name: 'Weekly work review' }));
  expect(await preview.findByRole('link', { name: 'Open Sources & repos' })).toBeTruthy();
  fireEvent.click(preview.getByRole('link', { name: 'Manage review' }));
  await screen.findByRole('heading', { name: 'Generate a work review' });
  expect(
    await screen.findByText(/Summarize merged pull requests.*Nov 16 – Nov 22, 2026/),
  ).toBeTruthy();
  const sources = await screen.findByRole('link', { name: 'Open Sources & repos' });
  await screen.findByText('Off');
  const turnOn = await screen.findByRole('button', { name: 'Turn on automatic refresh' });
  expect(turnOn).toHaveProperty('disabled', false);
  try {
    fireEvent.click(turnOn);
    await screen.findByText('On. Waiting for a Work Review connection.');
    const turnOff = await screen.findByRole('button', { name: 'Turn off automatic refresh' });
    expect(turnOff).toHaveProperty('disabled', false);
  } finally {
    releaseRead();
  }
  expect(native).toHaveBeenCalledWith({
    operation: 'workReviewSetAutomation',
    parameters: { enabled: true, provider: 'chatgpt', source: 'sources' },
  });
  expect(screen.queryByRole('button', { name: 'Continue with ChatGPT' })).toBeNull();
  fireEvent.click(sources);
  expect(await screen.findByRole('heading', { name: 'Sources & repos' })).toBeTruthy();
  status = 'connected';
  fireEvent.click(await screen.findByRole('tab', { name: 'Delivery' }));
  fireEvent.click(await screen.findByRole('radio', { name: 'Work Review' }));
  await screen.findByRole('button', { name: 'Generate with ChatGPT' });
  expect(screen.getByText('ChatGPT plan · Existing sign-in')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Today' }));
  expect(await screen.findByText(/Summarize merged pull requests.*Nov 20, 2026/)).toBeTruthy();
  await screen.findByText('On', { exact: true });
  await screen.findByRole('button', { name: 'Turn off automatic refresh' });

  fireEvent.click(screen.getByRole('button', { name: 'Generate with ChatGPT' }));
  const consent = screen.getByRole('dialog', { name: 'Generate with ChatGPT for Nov 20, 2026?' });
  expect(consent.textContent).toContain('HQ sends selected session excerpts');
  expect(consent.textContent).toContain('ChatGPT account signed into Codex at send time');
  expect(consent.textContent).toContain(
    'global Codex instructions and the path of an empty working folder',
  );
  expect(native.mock.calls.some(([input]) => input.operation === 'workReviewGenerate')).toBe(false);
  fireEvent.click(within(consent).getByRole('button', { name: 'Cancel' }));
  expect(native.mock.calls.some(([input]) => input.operation === 'workReviewGenerate')).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Generate with ChatGPT' }));
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Generate with ChatGPT' }),
  );
  await waitFor(() =>
    expect(native).toHaveBeenCalledWith({
      operation: 'workReviewGenerate',
      parameters: {
        start: '2026-11-20',
        end: '2026-11-20',
        provider: 'all',
        author: 'mine',
        consent: true,
        generationProvider: 'chatgpt',
        source: 'sources',
      },
    }),
  );
  expect(await screen.findByText('The review will appear here when it’s ready.')).toBeTruthy();
  reviewStatus = 'failed';
  await screen.findByText('The review couldn’t be generated.', undefined, { timeout: 3_000 });
  expect(screen.getByRole('button', { name: 'Generate with ChatGPT' })).toBeTruthy();
  expect(handoff).not.toHaveBeenCalled();
  expect(launch).not.toHaveBeenCalled();
});

it('starts an Overview review in place with its current filters, consent, progress and result', async () => {
  const fallback = native.getMockImplementation()!;
  let releaseAccount!: () => void;
  let reviewState: 'idle' | 'running' | 'saved' = 'idle';
  const accountRead = new Promise<void>((resolve) => {
    releaseAccount = resolve;
  });
  native.mockImplementation(async (input) => {
    if (input.operation === 'workReviewGenerate') {
      reviewState = 'running';
      return ok({ status: 'running', review: null, versions: [] });
    }
    if (input.operation === 'workReview') {
      return ok({
        status: reviewState === 'saved' ? 'idle' : reviewState,
        review:
          reviewState === 'saved'
            ? {
                version: 1,
                createdAt: '2026-11-20T12:00:00Z',
                headline: 'I finished the native dashboard.',
                headlineEvidence: [],
                bullets: [
                  { kind: 'shipped', text: 'I shipped the report summary.', evidence: [] },
                  { kind: 'progress', text: 'I finished the focused checks.', evidence: [] },
                ],
                coverage: [],
              }
            : null,
        versions: reviewState === 'saved' ? [1] : [],
      });
    }
    if (input.operation !== 'workReviewAccount') return fallback(input);
    await accountRead;
    return ok({
      status: 'connected',
      message: null,
      account: null,
      providers: [
        {
          provider: 'chatgpt',
          source: 'sources',
          status: 'connected',
          message: null,
          account: null,
        },
      ],
    });
  });
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  fireEvent.click(await screen.findByRole('tab', { name: 'Overview' }));
  fireEvent.click(await screen.findByRole('radio', { name: 'Today' }));
  fireEvent.click(
    await screen.findByRole('button', { name: /Work Review.*Checking Work Review accounts/ }),
  );
  const dialog = within(screen.getByRole('dialog', { name: 'Daily work review' }));
  try {
    expect(dialog.getByText('Checking which accounts can generate a Work Review…')).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'Generate with ChatGPT' })).toBeNull();
  } finally {
    releaseAccount();
  }
  expect(
    await dialog.findByRole('heading', { name: 'Generate with ChatGPT for Nov 20, 2026?' }),
  ).toBeTruthy();
  expect(dialog.getByText(/HQ sends selected session excerpts/)).toBeTruthy();
  expect(native.mock.calls.some(([input]) => input.operation === 'workReviewGenerate')).toBe(false);

  fireEvent.click(dialog.getByRole('button', { name: 'Generate with ChatGPT' }));
  await waitFor(() =>
    expect(native).toHaveBeenCalledWith({
      operation: 'workReviewGenerate',
      parameters: {
        start: '2026-11-20',
        end: '2026-11-20',
        provider: 'all',
        author: 'mine',
        consent: true,
        generationProvider: 'chatgpt',
        source: 'sources',
      },
    }),
  );
  expect(await dialog.findByText('The review will appear here when it’s ready.')).toBeTruthy();
  reviewState = 'saved';
  expect(
    await dialog.findByRole(
      'heading',
      { name: 'I finished the native dashboard.' },
      { timeout: 3_000 },
    ),
  ).toBeTruthy();
  expect(dialog.getByText(/I shipped the report summary/)).toBeTruthy();
  expect(dialog.getByRole('button', { name: 'Regenerate with ChatGPT' })).toBeTruthy();
  expect(screen.queryByRole('radio', { name: 'Work Review' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Generate a work review' })).toBeNull();
});

it('keeps the saved report and rechecks the account after failed regeneration', async () => {
  const fallback = native.getMockImplementation()!;
  let rejected = false;
  let rechecking = false;
  let finishAccountCheck!: () => void;
  const accountCheck = new Promise<void>((resolve) => {
    finishAccountCheck = resolve;
  });
  native.mockImplementation(async (input) => {
    if (input.operation === 'workReviewGenerate') {
      rejected = true;
      return { ok: false, reason: 'unavailable', message: 'The Codex sign-in changed.' };
    }
    if (input.operation === 'workReview')
      return ok({
        status: 'idle',
        versions: [1],
        review: {
          version: 1,
          createdAt: '2026-11-20T12:00:00Z',
          headline: 'I finished the native dashboard.',
          headlineEvidence: [],
          bullets: [],
          coverage: [],
        },
      });
    if (input.operation !== 'workReviewAccount') return fallback(input);
    if (rejected) {
      rechecking = true;
      await accountCheck;
    }
    const status = rejected ? 'disconnected' : 'connected';
    return ok({
      status,
      message: null,
      account: null,
      providers: [{ provider: 'chatgpt', status, source: 'sources', message: null, account: null }],
    });
  });
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  fireEvent.click(
    await screen.findByRole('button', { name: /Work Review.*I finished the native dashboard/ }),
  );
  const dialog = within(await screen.findByRole('dialog', { name: 'Weekly work review' }));
  fireEvent.click(await dialog.findByRole('button', { name: 'Regenerate with ChatGPT' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Regenerate with ChatGPT' }));
  try {
    expect(await dialog.findByText('The Codex sign-in changed.')).toBeTruthy();
    expect(rechecking).toBe(true);
  } finally {
    finishAccountCheck();
  }
  expect(await dialog.findByRole('link', { name: 'Open Sources & repos' })).toBeTruthy();
  expect(dialog.queryByRole('button', { name: 'Regenerate with ChatGPT' })).toBeNull();
  expect(dialog.getByRole('heading', { name: 'I finished the native dashboard.' })).toBeTruthy();
  expect(dialog.getByRole('button', { name: 'Copy update' })).toBeTruthy();
  expect(dialog.getByRole('link', { name: 'Manage review' })).toBeTruthy();
});

it.each([layout, { platform: 'ios', compact: true } as const])(
  'groups native saved review actions and regenerates the displayed latest closed version ($platform)',
  async (reviewLayout) => {
    const fallback = native.getMockImplementation()!;
    let finishRegeneration!: () => void;
    const regenerateReport = new Promise<void>((resolve) => {
      finishRegeneration = resolve;
    });
    native.mockImplementation(async (input) => {
      if (input.operation === 'workReviewAccount')
        return ok({
          status: 'connected',
          message: null,
          account: null,
          providers: [
            {
              provider: 'chatgpt',
              source: 'sources',
              status: 'connected',
              message: null,
              account: null,
            },
          ],
        });
      if (input.operation === 'workReviewGenerate') {
        await regenerateReport;
        return { ok: false, reason: 'unavailable', message: 'The Codex sign-in changed.' };
      }
      if (input.operation !== 'workReview') return fallback(input);
      const version = input.parameters?.version ?? 2;
      const citation = (id: string, label: string) => ({
        kind: 'session',
        id,
        label,
        date: '2026-11-20',
        repo: null,
        notes: ['Evidence from the native report.'],
      });

      return ok({
        status: 'idle',
        locked: true,
        review: {
          version,
          createdAt: '2026-11-20T12:00:00Z',
          headline: version === 1 ? 'I started the feature.' : 'I finished the feature.',
          headlineEvidence: [citation('1', 'Headline source')],
          bullets: [
            ...(version === 1
              ? []
              : [
                  {
                    kind: 'progress',
                    text: 'I finished the feature',
                    evidence: [citation('2', 'Matching headline source')],
                  },
                  {
                    kind: 'shipped',
                    text: 'I shipped the native controls.',
                    evidence: [citation('3', 'Controls source')],
                  },
                  {
                    kind: 'progress',
                    text: 'I verified the focused tests.',
                    evidence: [citation('4', 'Checks source')],
                  },
                  {
                    kind: 'open',
                    text: 'I still need to review the layout.',
                    evidence: [citation('5', 'Layout source')],
                  },
                ]),
          ],
          coverage: [],
        },
        versions: [2, 1],
      });
    });
    renderLauncher(vi.fn(), reviewLayout);
    fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
    const card = await screen.findByRole('button', { name: /Work Review.*I finished the feature/ });
    expect(card.textContent).toContain('I shipped the native controls.');
    expect(card.textContent).toContain('I verified the focused tests.');
    expect(card.textContent).not.toContain('I still need to review the layout.');
    fireEvent.click(card);
    const dialog = within(screen.getByRole('dialog', { name: 'Weekly work review' }));
    const regenerate = await dialog.findByRole('button', { name: 'Regenerate with ChatGPT' });
    const copy = dialog.getByRole('button', { name: 'Copy update' });
    const actionGroup = regenerate.parentElement!;
    expect(copy.parentElement?.parentElement).toBe(actionGroup);
    expect(actionGroup.style.justifyContent).toBe('flex-end');
    const lastEvidence = dialog.getByRole('button', { name: 'Layout source' });
    expect(
      lastEvidence.compareDocumentPosition(actionGroup) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(regenerate.style.minHeight).toBe(reviewLayout.compact ? '44px' : '28px');
    expect(dialog.getByRole('link', { name: 'Manage review' }).style.borderColor).toBe('');
    expect(dialog.getByRole('button', { name: 'Headline source' }).style.borderColor).toBe('');
    for (const label of [
      'Headline source',
      'Matching headline source',
      'Controls source',
      'Checks source',
      'Layout source',
    ]) {
      expect(dialog.getByRole('button', { name: label })).toBeTruthy();
    }
    expect(dialog.getAllByText(/I shipped the native controls/)).toHaveLength(1);
    expect(dialog.getAllByRole('heading', { name: 'I finished the feature.' })).toHaveLength(1);
    fireEvent.click(copy);
    await dialog.findByText('Copied to clipboard.');
    expect(copyText).toHaveBeenCalledWith(
      expect.stringContaining('I still need to review the layout.'),
    );
    fireEvent.click(dialog.getByRole('link', { name: 'Manage review' }));
    const weekly = await screen.findByRole('button', { name: 'Turn on automatic refresh' });
    for (const button of [regenerate, copy])
      expect(button.style.cssText).toBe(weekly.style.cssText);

    if (reviewLayout.platform === 'web') {
      fireEvent.change(await screen.findByRole('combobox', { name: 'Review version' }), {
        target: { value: '1' },
      });
    } else {
      fireEvent.click(
        await screen.findByRole('button', { name: 'Review version: Latest version' }),
      );
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Review version' })).getByRole('radio', {
          name: 'Version 1',
        }),
      );
    }
    expect(await screen.findByRole('heading', { name: 'I started the feature.' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Regenerate with ChatGPT' })).toBeNull();
    expect(native.mock.calls.some(([input]) => input.operation === 'workReviewGenerate')).toBe(
      false,
    );

    if (reviewLayout.platform === 'web') {
      fireEvent.change(screen.getByRole('combobox', { name: 'Review version' }), {
        target: { value: '' },
      });
    } else {
      fireEvent.click(screen.getByRole('button', { name: 'Review version: Version 1' }));
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Review version' })).getByRole('radio', {
          name: 'Latest version',
        }),
      );
    }
    const headline = await screen.findByRole('heading', { name: 'I finished the feature.' });
    expect(screen.getAllByText(/I shipped the native controls/)).toHaveLength(1);
    const trigger = await screen.findByRole('button', { name: 'Regenerate with ChatGPT' });
    const deliveryActions = trigger.parentElement!;
    const summaryRow = headline.parentElement?.parentElement;
    expect(deliveryActions.parentElement?.parentElement).toBe(summaryRow);
    expect(deliveryActions.style.justifyContent).toBe('flex-end');
    expect(deliveryActions.parentElement?.style.marginInlineStart).toBe('auto');
    expect(summaryRow?.style.flexWrap).toBe('wrap');
    fireEvent.click(trigger);
    const consent = within(screen.getByRole('dialog', { name: /Regenerate with ChatGPT for/ }));
    expect(
      consent.getByText(/Regenerating saves a new version and keeps the previous review/),
    ).toBeTruthy();
    for (const name of ['Cancel', 'Regenerate with ChatGPT'])
      expect(consent.getByRole('button', { name }).style.cssText).toBe(weekly.style.cssText);
    fireEvent.click(consent.getByRole('button', { name: 'Regenerate with ChatGPT' }));
    const firstEvidence = screen.getByRole('button', { name: 'Headline source' });
    try {
      await waitFor(() =>
        expect(native).toHaveBeenCalledWith({
          operation: 'workReviewGenerate',
          parameters: {
            start: '2026-11-16',
            end: '2026-11-22',
            provider: 'all',
            author: 'mine',
            consent: true,
            generationProvider: 'chatgpt',
            source: 'sources',
            regenerateVersion: 2,
            revision: true,
          },
        }),
      );
      const progress = await screen.findByText('Generating the work review…');
      expect(
        progress.compareDocumentPosition(firstEvidence) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    } finally {
      finishRegeneration();
    }
    const failure = await screen.findByText('The Codex sign-in changed.');
    expect(
      failure.compareDocumentPosition(firstEvidence) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  },
);

it('retries a failed account check and removes only an existing legacy Work Review sign-in', async () => {
  const fallback = native.getMockImplementation()!;
  let outcome: 'error' | 'unavailable' | 'connected' = 'error';
  let legacyGrant = true;
  const revocationMessage = 'Work Review signed out locally. ChatGPT did not confirm revocation.';
  native.mockImplementation(async (input) => {
    if (input.operation === 'workReviewDisconnect') legacyGrant = false;
    if (input.operation === 'workReviewAccount' || input.operation === 'workReviewDisconnect') {
      if (outcome === 'error') throw new Error('Account check failed');
      if (outcome === 'unavailable') {
        return ok({
          status: 'unavailable',
          account: null,
          message: null,
          providers: [
            {
              provider: 'chatgpt',
              source: 'sources',
              status: 'unavailable',
              message: 'Could not check the Codex sign-in.',
              account: null,
            },
          ],
        });
      }
      return ok({
        status: 'connected',
        account: null,
        message: input.operation === 'workReviewDisconnect' ? revocationMessage : null,
        legacyGrant,
        providers: [
          {
            provider: 'chatgpt',
            source: 'sources',
            status: 'connected',
            message: null,
            account: null,
          },
        ],
      });
    }
    return fallback(input);
  });
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  fireEvent.click(await screen.findByRole('button', { name: /Work Review.*Set up Work Review/ }));
  const preview = within(await screen.findByRole('dialog', { name: 'Weekly work review' }));
  const retry = await preview.findByRole('button', { name: 'Retry account check' });
  outcome = 'unavailable';
  fireEvent.click(retry);
  await preview.findByText('Could not check the Codex sign-in.');
  fireEvent.click(preview.getByRole('link', { name: 'Open Sources & repos' }));
  expect(await screen.findByRole('heading', { name: 'Sources & repos' })).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: 'Weekly work review' })).toBeNull();

  fireEvent.click(await screen.findByRole('tab', { name: 'Delivery' }));
  fireEvent.click(await screen.findByRole('radio', { name: 'Work Review' }));
  outcome = 'connected';
  fireEvent.click(await screen.findByRole('button', { name: 'Retry account check' }));
  const disconnect = await screen.findByRole('button', {
    name: 'Disconnect old Work Review sign-in',
  });
  fireEvent.click(disconnect);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Disconnect old Work Review sign-in' })).toBeNull(),
  );
  expect(await screen.findByText(revocationMessage)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Generate with ChatGPT' })).toBeTruthy();
  expect(native).toHaveBeenCalledWith({ operation: 'workReviewDisconnect', parameters: undefined });
  expect(native.mock.calls.some(([input]) => input.operation === 'workReviewConnect')).toBe(false);
});

it('puts the full dashboard and About actions beside Refresh', async () => {
  const openExternal = vi.fn().mockResolvedValue(undefined);
  externalBrowser.open = openExternal;
  native.mockResolvedValueOnce(ok({ setupComplete: true, version: '9.8.7' }));
  renderLauncher(vi.fn());
  fireEvent.click(screen.getByRole('button', { name: 'Agent HQ' }));
  const refresh = await screen.findByRole('button', { name: 'Refresh' });
  const launchButton = screen.getByRole('button', { name: 'Open full dashboard' });
  expect(refresh.nextElementSibling).toBe(launchButton);
  fireEvent.click(screen.getByRole('button', { name: 'About Agent Productivity HQ' }));
  const about = screen.getByRole('dialog', { name: 'About Agent Productivity HQ' });
  expect(within(about).getByText('App version')).toBeTruthy();
  expect(within(about).getByText('9.8.7')).toBeTruthy();
  expect(about.querySelector('[data-icon="custom"]')).toBeTruthy();
  const aboutLinks = within(about).getAllByRole('link');
  expect(aboutLinks.map((link) => link.textContent)).toEqual([
    'GitHub repository',
    'Release notes',
    'Setup and troubleshooting',
    'kelvicthrust',
  ]);
  fireEvent.click(within(about).getByRole('link', { name: 'Release notes' }));
  expect(openExternal).toHaveBeenCalledWith(
    'https://github.com/kelvicthrust/agent-productivity-hq/releases',
  );
  expect(about.querySelectorAll('[data-icon="ExternalLink"]')).toHaveLength(3);
  fireEvent.click(within(about).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog', { name: 'About Agent Productivity HQ' })).toBeNull();
});
