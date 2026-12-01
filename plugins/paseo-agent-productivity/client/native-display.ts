import { defineSettings } from '@getpaseo/plugin';
import { useSettings } from '@getpaseo/plugin/client';
import { z } from 'zod';

const displaySettings = defineSettings({
  id: 'display',
  scope: 'device',
  version: 1,
  schema: z.object({ darkMode: z.boolean().default(false) }),
});

export function useNativeDisplay() {
  const settings = useSettings(displaySettings);
  return {
    ...settings,
    dark: settings.status === 'ready' && settings.values.darkMode,
  };
}

export type NativeDisplay = ReturnType<typeof useNativeDisplay>;
