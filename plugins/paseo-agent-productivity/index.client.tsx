import type { PluginWorkspaceSnapshot } from '@getpaseo/plugin';
import type {
  PluginClientContext,
  PluginScreenProps,
  PluginSidebarItemProps,
  PluginWorkspaceRowBadgeItemProps,
} from '@getpaseo/plugin/client';
import { useRpc, useSettings, useWorkspace } from '@getpaseo/plugin/client';
import { SettingsAction, SidebarRow, WorkspaceRowBadge } from '@getpaseo/plugin/client/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  createLaunchRequests,
  type DashboardDestination,
  type LaunchRequests,
} from './client/launch.ts';
import { LauncherScreen } from './client/launcher-screen.tsx';
import { logbookIcon } from './client/logbook-icon.ts';
import type { DashboardPage, DrillDown } from './client/native-reporting.tsx';
import { NativeScreen } from './client/native-screen.tsx';
import { ConfigureLauncher } from './client/settings.tsx';
import {
  dismissedReviewKey,
  handoffSettings,
  readWorkspaceHandoffs,
  workflowActionKey,
} from './shared/workspace-handoffs.ts';

const launcherId = 'dashboard';
const title = 'Agent HQ';
const needsAnswer = 'Needs your answer';
const actionNeeded = 'Action needed';

function workspaceMetadata(workspace: PluginWorkspaceSnapshot, key: string) {
  // Workspace metadata is absent from snapshots on older Paseo clients.
  const metadata = 'metadata' in workspace ? workspace.metadata : undefined;
  return typeof metadata === 'object' && metadata !== null && key in metadata
    ? (metadata as Record<string, unknown>)[key]
    : undefined;
}

function WorkspaceAnswerBadge(props: PluginWorkspaceRowBadgeItemProps) {
  const { workspaceId } = props;
  const label = useWorkspace(workspaceId, (workspace) => {
    if (workspace.status === 'needs_input') return needsAnswer;
    return workspaceMetadata(workspace, workflowActionKey) === true ? actionNeeded : '';
  });
  if (label === null) return null;
  return label ? (
    <WorkspaceRowBadge label={label} tone="warning" />
  ) : (
    <WorkflowAnswerBadge {...props} />
  );
}

function WorkflowAnswerBadge({ host, workspaceId }: PluginWorkspaceRowBadgeItemProps) {
  const read = useRpc(readWorkspaceHandoffs);
  const settings = useSettings(handoffSettings);
  const suggest = settings.status === 'ready' && settings.values.suggestFromReplies === true;
  const dismissed = useWorkspace(workspaceId, (workspace) =>
    workspaceMetadata(workspace, dismissedReviewKey),
  );
  const { data, isError } = useQuery({
    queryKey: ['workspace-handoffs', host.id, suggest],
    queryFn: () => read({}),
    refetchInterval: 15_000,
    staleTime: 15_000,
  });
  if (!data || isError) return null;
  if (data.pending.includes(workspaceId)) {
    return <WorkspaceRowBadge label={actionNeeded} tone="warning" />;
  }
  const suggestion = suggest && data.suggestions.find((entry) => entry.workspaceId === workspaceId);
  return suggestion && suggestion.stamp !== dismissed ? (
    <WorkspaceRowBadge label="Review suggested" tone="info" />
  ) : null;
}

function ProductivityScreen({
  requests,
  ...props
}: PluginScreenProps & { requests: LaunchRequests }) {
  const [launch, setLaunch] = useState<{
    id: string;
    destination?: DashboardDestination;
  }>();
  const [view, setView] = useState<{ page: DashboardPage; drill?: DrillDown }>({ page: 'hq' });

  function openDashboard(destination?: DashboardDestination) {
    setLaunch({ id: requests.issue(props.host.id, destination), destination });
  }

  return launch === undefined ? (
    <NativeScreen
      {...props}
      {...view}
      navigate={(page, drill) => setView({ page, drill })}
      onOpenDashboard={() => openDashboard()}
      onOpenOwnerSettings={() => openDashboard('sources')}
    />
  ) : (
    <>
      <SettingsAction
        label="Agent HQ"
        actionLabel="Back to Agent HQ"
        onPress={() => setLaunch(undefined)}
      />
      <LauncherScreen
        {...props}
        params={{ launch: launch.id }}
        destination={launch.destination}
        requests={requests}
      />
    </>
  );
}

export default function contribute(client: PluginClientContext) {
  const requests = createLaunchRequests();
  let visit = 0;

  function ProductivitySidebarItem({ currentScreen, openScreen }: PluginSidebarItemProps) {
    return (
      <SidebarRow
        icon={logbookIcon}
        active={currentScreen?.screenId === launcherId}
        onPress={() => openScreen({ screenId: launcherId, params: { visit: String(++visit) } })}
      />
    );
  }

  function Screen(props: PluginScreenProps) {
    return (
      <ProductivityScreen
        key={JSON.stringify([props.host.id, props.params.visit])}
        {...props}
        requests={requests}
      />
    );
  }

  const removeSettings = client.addSettingsScreen({
    id: launcherId,
    title: 'Launcher settings',
    icon: 'Settings',
    Component: ConfigureLauncher,
  });
  const removeScreen = client.addScreen({ id: launcherId, title, Component: Screen });
  const removeRow = client.addSidebarHeaderItem({
    id: launcherId,
    title,
    Component: ProductivitySidebarItem,
  });
  const removeBadge = client.addWorkspaceRowBadgeItem?.({
    id: 'needs-your-answer',
    title: needsAnswer,
    icon: 'MessageCircleQuestion',
    Component: WorkspaceAnswerBadge,
  });
  const removeClearAction = client.addCommandCenterItem?.({
    id: 'clear-action-needed',
    title: 'Clear workflow handoff',
    icon: 'Check',
    context: 'workspace',
    async onSelect({ workspace, paseo }) {
      if (workspaceMetadata(workspace, workflowActionKey) === true) {
        await paseo.workspaces.ref(workspace.ref).setMetadata({ [workflowActionKey]: null });
      }
    },
  });
  const removeDismiss = client.addCommandCenterItem?.({
    id: 'dismiss-review-suggestion',
    title: 'Dismiss review suggestion',
    icon: 'Check',
    context: 'workspace',
    async onSelect({ workspace, paseo, rpc }) {
      const { suggestions } = await rpc(readWorkspaceHandoffs, {});
      const suggestion = suggestions.find((entry) => entry.workspaceId === workspace.id);
      if (suggestion) {
        await paseo.workspaces
          .ref(workspace.ref)
          .setMetadata({ [dismissedReviewKey]: suggestion.stamp });
      }
    },
  });
  return () => {
    removeDismiss?.();
    removeClearAction?.();
    removeBadge?.();
    removeRow();
    removeScreen();
    removeSettings();
  };
}
