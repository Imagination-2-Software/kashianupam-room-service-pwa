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
  const activeSlide = HERO_SLIDES[activeSlideIndex] ?? HERO_SLIDES[0];

  if (!isHome) {
    return (
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E7DFD3] bg-[#FAF7F0]/95 px-4 py-3 backdrop-blur-md dark:border-[#2B2E38] dark:bg-[#121214]/95">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={logoUrl || '/logo.png'}
            alt={hotelName}
            className="h-9 w-9 shrink-0 rounded-xl border border-[#E7DFD3] bg-white object-contain p-0.5 dark:border-[#2B2E38]"
          />
          <div className="min-w-0">
            <p className="truncate font-serif text-sm font-bold tracking-tight text-[#521526] dark:text-[#D4AF68]">
              {hotelName}
            </p>
            <p className="text-[11px] tracking-wide text-stone-500 dark:text-slate-400">
              Digital Concierge
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggleButton className="h-9 w-9" />
          <span className="rounded-full border border-[#D4AF68]/50 bg-[#F3ECE1] px-3 py-1 text-xs font-semibold text-[#521526] dark:border-[#D4AF68]/35 dark:bg-[#1C1B17] dark:text-[#D4AF68]">
            Suite {roomNumber}
          </span>
        </div>
      </header>
    );
  }

  const isLight = activeSlide.isLightSurface;

  return (
    <section
      className={`relative w-full overflow-hidden transition-all duration-700 ${activeSlide.headerBgClass}`}
    >
      {/* Top Bar (Logo, Greeting, Theme, Suite Badge) */}
      <header className="relative z-20 flex items-center justify-between px-4 pb-2.5 pt-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={logoUrl || '/logo.png'}
            alt={hotelName}
            className="h-10 w-10 shrink-0 rounded-xl border border-white/25 bg-white object-contain p-0.5 shadow-sm"
          />
          <div className="min-w-0">
            <p
              className={`text-[10px] font-bold uppercase tracking-[0.18em] transition-colors duration-500 ${
                isLight
                  ? 'text-[#521526] dark:text-[#D4AF68]'
                  : 'text-[#F3D79B]'
              }`}
            >
              Namaste • {getGreeting()}
            </p>
            <h1
              className={`truncate font-serif text-[15px] font-bold tracking-tight transition-colors duration-500 ${
                isLight ? 'text-[#1C1917] dark:text-slate-50' : 'text-white'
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
                ? 'border-[#521526]/20 bg-[#521526] text-[#FAF7F0] dark:border-[#D4AF68]/40 dark:bg-[#D4AF68] dark:text-[#121214]'
                : 'border-[#D4AF68]/50 bg-black/25 text-[#F6DFAF] backdrop-blur-xs'
            }`}
          >
            Suite {roomNumber}
          </span>
        </div>
      </header>

      {/* Integrated Animated Search Bar */}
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

      {/* Edge-to-Edge Immersive Hero Carousel */}
      <AnimatedHeroCarousel
        activeIndex={activeSlideIndex}
        onSlideChange={onSlideChange}
        onNavigate={onHeroNavigate}
      />

      {/* Seamless Curved Blend into Warm Ivory / Luxury Charcoal Content */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-20 -mt-3 h-4 w-full rounded-t-[20px] bg-[#FAF7F0] dark:bg-[#121214]"
      />
    </section>
  );
}
