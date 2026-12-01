import type { PluginScreenProps } from '@getpaseo/plugin/client';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { NativeAbout } from '../client/native-about.tsx';
import { useNativeDisplay } from '../client/native-display.ts';
import { NativeAppearance } from '../client/native-ui.tsx';
import { darkPalette, lightPalette } from '../shared/reporting-palette.ts';

const store = vi.hoisted(() => ({ darkMode: false, fail: false, save: vi.fn() }));

vi.mock('@getpaseo/plugin/client', () => ({
  useSettings: (definition: { scope: string }) => {
    const [darkMode, setDarkMode] = useState(() => store.darkMode);
    const [saveError, setSaveError] = useState<string | null>(null);
    return {
      status: 'ready',
      values: { darkMode },
      revision: 'loaded revision',
      saving: false,
      saveError,
      reload: async () => {
        setDarkMode(store.darkMode);
        setSaveError(null);
      },
      save: async (values: { darkMode: boolean }, revision: string) => {
        store.save(definition.scope, values, revision);
        if (store.fail) {
          setSaveError('storage unavailable');
          return false;
        }
        store.darkMode = values.darkMode;
        setDarkMode(values.darkMode);
        setSaveError(null);
        return true;
      },
    };
  },
}));

vi.mock('@getpaseo/plugin/client/ui', () => ({
  Icon: () => null,
  Modal: Object.assign(
    ({ title, children }: { title: string; children: ReactNode }) => (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ),
    {
      Content: ({ children, style }: { children: ReactNode; style: CSSProperties }) => (
        <div data-testid="about-content" style={style}>
          {children}
        </div>
      ),
    },
  ),
}));

vi.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Pressable: ({
    accessibilityLabel,
    accessibilityRole,
    accessibilityState,
    children,
    onPress,
  }: {
    accessibilityLabel?: string;
    accessibilityRole?: string;
    accessibilityState?: { checked?: boolean; disabled?: boolean };
    children: ReactNode;
    onPress(): void;
  }) => (
    <button
      role={accessibilityRole}
      aria-label={accessibilityLabel}
      aria-checked={accessibilityState?.checked}
      aria-disabled={accessibilityState?.disabled}
      onClick={onPress}
    >
      {children}
    </button>
  ),
}));

function About() {
  const display = useNativeDisplay();
  const palette = display.dark ? darkPalette : lightPalette;
  const colors = { surface1: palette.surface, palette } as PluginScreenProps['theme']['colors'];
  return (
    <NativeAppearance
      colors={colors}
      layout={{ width: 390, compact: true, rail: false, web: true }}
    >
      <NativeAbout version="1.3.1" display={display} />
    </NativeAppearance>
  );
}

function openAbout() {
  fireEvent.click(screen.getByRole('button', { name: 'About Agent Productivity HQ' }));
  return within(screen.getByRole('dialog')).getByRole('switch', { name: 'Dark mode' });
}

afterEach(() => {
  cleanup();
  store.darkMode = false;
  store.fail = false;
  store.save.mockClear();
});

it('saves device settings and updates the open dialog, including after remount', () => {
  const view = render(<About />);
  const toggle = openAbout();
  toggle.focus();
  fireEvent.click(toggle);
  expect(store.save).toHaveBeenCalledWith('device', { darkMode: true }, 'loaded revision');
  expect(toggle.getAttribute('aria-checked')).toBe('true');
  expect(document.activeElement).toBe(toggle);
  expect(screen.getByTestId('about-content').style.backgroundColor).toBe('rgb(38, 33, 30)');
  view.unmount();

  render(<About />);
  const reopened = openAbout();
  expect(reopened.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(reopened);
  expect(reopened.getAttribute('aria-checked')).toBe('false');
});

it('preserves the last saved colors when device storage rejects a change', () => {
  store.darkMode = true;
  store.fail = true;
  render(<About />);
  const toggle = openAbout();
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-checked')).toBe('true');
  expect(screen.getByText('Couldn’t save dark mode. Try again.')).toBeTruthy();
  store.darkMode = false;
  fireEvent.click(screen.getByRole('button', { name: 'Reload appearance preference' }));
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  expect(screen.queryByText('Couldn’t save dark mode. Try again.')).toBeNull();
});
