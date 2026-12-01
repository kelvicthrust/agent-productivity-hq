import { useSettings, type PluginSurfaceProps } from '@getpaseo/plugin/client';
import {
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSwitch,
} from '@getpaseo/plugin/client/ui';
import { dashboardSettings } from '../shared/dashboard.ts';
import { handoffSettings } from '../shared/workspace-handoffs.ts';

function DesktopSettings({ host }: Pick<PluginSurfaceProps, 'host'>) {
  const settings = useSettings(dashboardSettings);
  return (
    <SettingsSection title="Launcher settings">
      <SettingsCard>
        <SettingsRow label="Host" hint={host.label} />
        {settings.status === 'loading' && <SettingsRow label="Loading launcher settings…" />}
        {settings.status === 'error' && (
          <SettingsAction
            label="Launcher settings are unavailable"
            actionLabel="Retry"
            onPress={() => void settings.reload()}
          />
        )}
        {settings.status === 'invalid' && (
          <SettingsAction
            label="Saved launcher settings need repair"
            actionLabel="Reset settings"
            disabled={settings.saving}
            error={settings.saveError}
            onPress={() => void settings.reset()}
          />
        )}
        {settings.status === 'ready' && <SettingsRow label="Launcher settings are ready." />}
      </SettingsCard>
    </SettingsSection>
  );
}

function HandoffSettings() {
  const handoffs = useSettings(handoffSettings);
  return (
    <SettingsSection title="Workspace badges">
      <SettingsCard>
        <SettingsSwitch
          label="Suggest review from chat replies"
          hint="Checks the latest completed replies on this host for a Your actions section. Reply text is processed locally in memory."
          value={handoffs.status === 'ready' && handoffs.values.suggestFromReplies === true}
          disabled={handoffs.status !== 'ready' || handoffs.saving}
          error={handoffs.saveError}
          onValueChange={(suggestFromReplies) => {
            if (handoffs.status === 'ready') {
              void handoffs.save({ suggestFromReplies }, handoffs.revision);
            }
          }}
        />
        {(handoffs.status === 'error' || handoffs.status === 'invalid') && (
          <SettingsAction
            label="Workspace badge settings are unavailable"
            actionLabel={handoffs.status === 'invalid' ? 'Reset settings' : 'Retry'}
            disabled={handoffs.saving}
            onPress={() =>
              void (handoffs.status === 'invalid' ? handoffs.reset() : handoffs.reload())
            }
          />
        )}
      </SettingsCard>
    </SettingsSection>
  );
}

export function ConfigureLauncher({ host, layout }: PluginSurfaceProps) {
  return (
    <>
      {layout.platform === 'web' ? (
        <DesktopSettings key={host.id} host={host} />
      ) : (
        <SettingsSection title="Launcher settings">
          <SettingsCard>
            <SettingsRow label="Host" hint={host.label} />
            <SettingsRow label="Use Paseo Desktop to repair saved launcher settings." />
          </SettingsCard>
        </SettingsSection>
      )}
      <HandoffSettings key={host.id} />
    </>
  );
}
