import { useEffect, useState } from 'react';
import { HERO_SLIDES, AnimatedHeroCarousel } from '@/features/guest/components/AnimatedHeroCarousel';
import { AnimatedSearchBar } from '@/features/guest/components/AnimatedSearchBar';
import { ThemeToggleButton } from '@/features/guest/components/ThemeToggleButton';

interface AdaptiveHeaderProps {
  hotelName: string;
  logoUrl?: string | null;
  roomNumber: string;
  isHome: boolean;
  activeSlideIndex: number;
  onSlideChange: (index: number) => void;
  onHeroNavigate: (target: string) => void;
  homeSearch?: string;
  onHomeSearchChange?: (val: string) => void;
  searchSuggestions?: string[];
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function AdaptiveHeader({
  hotelName,
  logoUrl,
  roomNumber,
  isHome,
  activeSlideIndex,
  onSlideChange,
  onHeroNavigate,
  homeSearch = '',
  onHomeSearchChange,
  searchSuggestions,
}: AdaptiveHeaderProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => {
      setCollapsed(window.scrollY > 48);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  const activeSlide = HERO_SLIDES[activeSlideIndex] ?? HERO_SLIDES[0];

  if (!isHome) {
    return (
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E8DED2] bg-[#FAF7F2]/95 px-4 py-3 backdrop-blur-md dark:border-[#34353D] dark:bg-[#101114]/95">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={logoUrl || '/logo.png'}
            alt={hotelName}
            className="h-9 w-9 shrink-0 rounded-xl border border-[#E8DED2] bg-white object-contain p-0.5 dark:border-[#34353D]"
          />
          <div className="min-w-0">
            <p className="truncate font-serif text-sm font-bold tracking-tight text-[#641B30] dark:text-[#E2BD78]">
              {hotelName}
            </p>
            <p className="text-[11px] tracking-wide text-[#665E59] dark:text-[#B9BBC5]">
              Digital Concierge
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggleButton className="h-9 w-9" />
          <span className="rounded-full border border-[#B18A48]/50 bg-[#F4EEE5] px-3 py-1 text-xs font-semibold text-[#641B30] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#E2BD78]">
            Suite {roomNumber}
          </span>
        </div>
      </header>
    );
  }

  const isLight = activeSlide.isLightSurface;

  return (
    <>
      {/* Smart Compact Sticky Header when scrolled down */}
      <div
        className={`fixed left-1/2 top-0 z-30 w-full max-w-lg -translate-x-1/2 border-b border-[#E8DED2] bg-[#FAF7F2]/95 px-4 py-2.5 shadow-sm backdrop-blur-md transition-all duration-200 dark:border-[#34353D] dark:bg-[#101114]/95 ${
          collapsed
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={logoUrl || '/logo.png'}
              alt={hotelName}
              className="h-8 w-8 shrink-0 rounded-lg border border-[#E8DED2] bg-white object-contain p-0.5 dark:border-[#34353D]"
            />
            <p className="truncate font-serif text-sm font-bold text-[#641B30] dark:text-[#E2BD78]">
              {hotelName}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggleButton className="h-8 w-8" />
            <span className="rounded-full border border-[#B18A48]/50 bg-[#F4EEE5] px-2.5 py-0.5 text-xs font-bold text-[#641B30] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#E2BD78]">
              Room {roomNumber}
            </span>
          </div>
        </div>
        {onHomeSearchChange && (
          <AnimatedSearchBar
            value={homeSearch}
            onChange={onHomeSearchChange}
            suggestions={searchSuggestions}
            tone="surface"
          />
        )}
      </div>

      {/* Expanded Edge-to-Edge Adaptive Hero Header */}
      <section
        className={`relative w-full overflow-hidden transition-all duration-600 ${activeSlide.headerBgClass}`}
      >
        <header className="relative z-20 flex items-center justify-between px-4 pb-2.5 pt-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={logoUrl || '/logo.png'}
              alt={hotelName}
              className="h-10 w-10 shrink-0 rounded-xl border border-white/25 bg-white object-contain p-0.5 shadow-sm"
            />
            <div className="min-w-0">
              <p
                className={`text-[11px] font-bold uppercase tracking-[0.16em] transition-colors duration-500 ${
                  isLight ? 'text-[#641B30] dark:text-[#E2BD78]' : 'text-[#F3D79B]'
                }`}
              >
                Namaste • {getGreeting()}
              </p>
              <h1
                className={`truncate font-serif text-[15px] font-bold tracking-tight transition-colors duration-500 ${
                  isLight ? 'text-[#211A18] dark:text-[#F7F4EE]' : 'text-white'
                }`}
              >
                {hotelName}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggleButton className="h-9 w-9" />
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors duration-500 ${
                isLight
                  ? 'border-[#641B30]/20 bg-[#641B30] text-white dark:border-[#E2BD78]/40 dark:bg-[#E2BD78] dark:text-[#101114]'
                  : 'border-[#E2BD78]/50 bg-black/30 text-[#F6DFAF] backdrop-blur-xs'
              }`}
            >
              Room {roomNumber}
            </span>
          </div>
        </header>

        {onHomeSearchChange && (
          <div className="relative z-20 px-4 pb-2">
            <AnimatedSearchBar
              value={homeSearch}
              onChange={onHomeSearchChange}
              suggestions={searchSuggestions}
              tone={isLight ? 'light-hero' : 'dark-hero'}
            />
          </div>
        )}

        <AnimatedHeroCarousel
          activeIndex={activeSlideIndex}
          onSlideChange={onSlideChange}
          onNavigate={onHeroNavigate}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none relative z-20 -mt-3 h-4 w-full rounded-t-[20px] bg-[#FAF7F2] dark:bg-[#101114]"
        />
      </section>
    </>
  );
}
