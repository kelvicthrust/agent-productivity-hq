import type { PluginHandlerContext, PluginServerContext } from '@getpaseo/plugin/server';
import { registerActionHandoff } from './server/action-handoff.ts';
import { createHandoffWatcher } from './server/handoff-watcher.ts';
import { createDashboardLauncher } from './server/launcher.ts';
import { paseoSource } from './server/paseo-source.ts';
import { dashboardSettings } from './shared/dashboard.ts';
import { nativeDashboard, nativeRuntimeInstall } from './shared/native.ts';
import { browserHandoff, launchDashboard, runtimeInstall } from './shared/rpc.ts';
import { readWorkspaceHandoffs } from './shared/workspace-handoffs.ts';

export default function contribute(server: PluginServerContext) {
  const settings = server.registerSettings(dashboardSettings);
  const launcher = createDashboardLauncher();
  const handoffWatcher = createHandoffWatcher({ notifications: server.notifications });
  const actionHandoff = registerActionHandoff(server, handoffWatcher);
  async function readNativeInputs(paseo: PluginHandlerContext['paseo']) {
    const { config } = await paseo.config.get();
    return { directory: config.plugins?.['agent-productivity']?.path };
  }
  async function readLaunchInputs(paseo: PluginHandlerContext['paseo']) {
    const [inputs, state] = await Promise.all([readNativeInputs(paseo), settings.read()]);
    if (state.status !== 'ready') throw new Error('Invalid dashboard host settings');
    return {
      ...inputs,
      legacyUrl: state.values.privateUrl,
    };
  }
  server.handle(nativeDashboard, (request, { paseo }) => {
    handoffWatcher.attach(paseo);
    return launcher.native(() => readNativeInputs(paseo), request, paseoSource(paseo));
  });
  server.handle(nativeRuntimeInstall, ({ action }, { paseo }) =>
    action === 'start'
      ? launcher.startNativeRuntimeInstall(() => readNativeInputs(paseo), paseoSource(paseo))
      : launcher.nativeRuntimeInstallStatus(),
  );
  server.handle(launchDashboard, (_, { paseo }) =>
    launcher.launch(() => readLaunchInputs(paseo), paseoSource(paseo)),
  );
  server.handle(browserHandoff, (_, { paseo }) =>
    launcher.browserHandoff(() => readLaunchInputs(paseo), paseoSource(paseo)),
  );
  server.handle(runtimeInstall, ({ action }, { paseo }) =>
    action === 'start'
      ? launcher.startRuntimeInstall(() => readLaunchInputs(paseo), paseoSource(paseo))
      : launcher.runtimeInstallStatus(),
  );
  server.handle(readWorkspaceHandoffs, (_, { paseo }) => handoffWatcher.readHandoffs(paseo));

  const disconnect = () => {
    actionHandoff.dispose();
    handoffWatcher.stop();
    void launcher.stop();
  };
  process.once('disconnect', disconnect);
  return async () => {
    process.off('disconnect', disconnect);
    actionHandoff.dispose();
    handoffWatcher.stop();
    await launcher.stop();
  };
}
