import { Monitor, Moon, Sun } from 'lucide-react';
import { useGuestTheme } from '@/features/guest/context/GuestThemeContext';

export function ThemeToggleButton({ className = '' }: { className?: string }) {
  const { preference, toggleTheme } = useGuestTheme();

  const label =
    preference === 'light'
      ? 'Light theme (tap for Dark)'
      : preference === 'dark'
        ? 'Dark theme (tap for System)'
        : 'System theme (tap for Light)';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DED2] bg-white text-[#211A18] shadow-xs transition hover:bg-[#F4EEE5] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#E2BD78] dark:hover:bg-[#23242A] ${className}`}
    >
      {preference === 'dark' ? (
        <Moon className="h-4 w-4" />
      ) : preference === 'system' ? (
        <Monitor className="h-4 w-4" />
      ) : (
        <Sun className="h-4 w-4" />
      )}
    </button>
  );
}
