import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

interface GuestThemeContextValue {
  theme: ResolvedTheme;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'smartstay_guest_theme';

const GuestThemeContext = createContext<GuestThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function GuestThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
      return 'system';
    } catch {
      return 'system';
    }
  });

  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const theme: ResolvedTheme = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // ignore storage errors
    }
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('guest-dark');
      root.style.colorScheme = 'dark';
      root.style.backgroundColor = '#101114';
    } else {
      root.classList.remove('guest-dark');
      root.style.colorScheme = 'light';
      root.style.backgroundColor = '#faf7f2';
    }
  }, [preference, theme]);

  const setPreference = (pref: ThemePreference) => setPreferenceState(pref);

  const toggleTheme = () => {
    setPreferenceState((prev) => {
      if (prev === 'light') return 'dark';
      if (prev === 'dark') return 'system';
      return 'light';
    });
  };

  return (
    <GuestThemeContext.Provider value={{ theme, preference, setPreference, toggleTheme }}>
      <div className={theme === 'dark' ? 'guest-dark' : ''}>{children}</div>
    </GuestThemeContext.Provider>
  );
}

export function useGuestTheme() {
  const ctx = useContext(GuestThemeContext);
  if (!ctx) throw new Error('useGuestTheme must be used within GuestThemeProvider');
  return ctx;
}
