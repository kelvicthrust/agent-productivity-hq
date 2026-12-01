import { Theme } from '@astryxdesign/core/theme';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { crewTheme } from './generated/crewTheme';

const Appearance = createContext<{ dark: boolean; setDark(dark: boolean): void }>({
  dark: false,
  setDark: () => {},
});

export function DashboardAppearance({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  function changeMode(next: boolean) {
    setDark(next);
    try {
      window.localStorage.setItem('agent-hq:theme', next ? 'dark' : 'light');
    } catch {
      // The choice still applies until this page is reloaded.
    }
  }

  return (
    <Appearance.Provider value={{ dark, setDark: changeMode }}>
      <Theme theme={crewTheme} mode={dark ? 'dark' : 'light'}>
        {children}
      </Theme>
    </Appearance.Provider>
  );
}

export function useDashboardAppearance() {
  return useContext(Appearance);
}
