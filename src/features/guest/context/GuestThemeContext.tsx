import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';

interface GuestThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'smartstay_guest_theme';

const GuestThemeContext = createContext<GuestThemeContextValue | null>(null);

export function GuestThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  return (
    <GuestThemeContext.Provider value={{ theme, toggleTheme }}>
      <div className={theme === 'dark' ? 'guest-dark' : ''}>{children}</div>
    </GuestThemeContext.Provider>
  );
}

export function useGuestTheme() {
  const ctx = useContext(GuestThemeContext);
  if (!ctx) throw new Error('useGuestTheme must be used within GuestThemeProvider');
  return ctx;
}
