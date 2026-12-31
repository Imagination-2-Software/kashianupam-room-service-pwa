import { Moon, Sun } from 'lucide-react';
import { useGuestTheme } from '@/features/guest/context/GuestThemeContext';

export function ThemeToggleButton({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useGuestTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2D9CC] bg-white text-stone-700 shadow-xs transition hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-200 dark:hover:bg-[#242730] ${className}`}
    >
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
