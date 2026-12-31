import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const DEFAULT_SUGGESTIONS = [
  'Drinking Water',
  'Fresh Towels',
  'Room Cleaning',
  'Coffee',
  'Extra Pillow',
  'AC Repair',
];

interface AnimatedSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  suggestions?: string[];
  className?: string;
  tone?: 'dark-hero' | 'light-hero' | 'surface';
}

export function AnimatedSearchBar({
  value,
  onChange,
  suggestions = DEFAULT_SUGGESTIONS,
  className = '',
  tone = 'surface',
}: AnimatedSearchBarProps) {
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState(0);

  const shouldAnimate = !focused && value.length === 0 && suggestions.length > 1;

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % suggestions.length);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [shouldAnimate, suggestions.length]);

  const activeTerm = suggestions[index % suggestions.length] ?? 'Services';

  const containerStyle =
    tone === 'dark-hero'
      ? 'border-white/20 bg-white/95 text-stone-900 shadow-lg shadow-black/20 dark:border-white/15 dark:bg-[#1A1B20]/95 dark:text-slate-100'
      : tone === 'light-hero'
        ? 'border-[#D4AF68]/50 bg-white/95 text-stone-900 shadow-md shadow-[#521526]/10 dark:border-[#2B2E38] dark:bg-[#1A1B20]/95 dark:text-slate-100'
        : 'border-[#E5DCCB] bg-white text-stone-900 shadow-xs dark:border-[#2B2E38] dark:bg-[#1A1B20] dark:text-slate-100';

  return (
    <div
      className={`relative flex items-center rounded-2xl border transition-all duration-200 ${containerStyle} ${
        focused
          ? 'ring-2 ring-[#D4AF68]/60 border-[#D4AF68] scale-[1.01]'
          : ''
      } ${className}`}
    >
      <Search className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-[#9A6B2F] dark:text-[#D4AF68]" />

      <div className="relative flex-1">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Search hotel services"
          className="w-full bg-transparent py-3 pl-2.5 pr-9 text-sm font-medium text-inherit outline-none placeholder:text-transparent"
          placeholder={`Search "${activeTerm}"`}
        />

        {value.length === 0 && (
          <div className="pointer-events-none absolute inset-y-0 left-2.5 right-9 flex items-center overflow-hidden text-sm text-stone-400 dark:text-slate-400">
            <span className="mr-1 shrink-0">Search</span>
            {shouldAnimate ? (
              <AnimatePresence mode="wait">
                <motion.span
                  key={activeTerm}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -12, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="truncate font-semibold text-stone-600 dark:text-slate-200"
                >
                  &ldquo;{activeTerm}&rdquo;
                </motion.span>
              </AnimatePresence>
            ) : (
              <span className="truncate font-semibold text-stone-600 dark:text-slate-200">
                &ldquo;{activeTerm}&rdquo;
              </span>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>
        {value.length > 0 && (
          <motion.button
            type="button"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="mr-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-800 dark:bg-[#262830] dark:text-slate-300"
          >
            <X className="h-3.5 w-3.5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
