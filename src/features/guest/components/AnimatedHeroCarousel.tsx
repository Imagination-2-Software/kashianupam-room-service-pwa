import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ArtisanCoffee3D,
  BanarasGhatSilhouette,
  FoldedTowels3D,
  LuxuryKeycardIllustration,
  LuxuryPillow3D,
  MasalaTea3D,
  ReceptionBell3D,
} from '@/features/guest/components/LuxuryIllustrations';

export interface HeroSlide {
  id: string;
  tag: string;
  headlineLines: [string, string];
  ctaLabel: string;
  ctaTarget: string;
  isLightSurface: boolean;
  headerBgClass: string;
  image?: string;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'dining',
    tag: 'In-Room Dining',
    headlineLines: ['Delicious Moments,', 'Delivered to Your Room'],
    ctaLabel: 'Explore Menu',
    ctaTarget: '/g/dining',
    isLightSurface: false,
    headerBgClass:
      'bg-gradient-to-b from-[#641B30] via-[#521526] to-[#3B0D1A]',
    image: '/assets/hero-dining.jpg',
  },
  {
    id: 'housekeeping',
    tag: 'Housekeeping',
    headlineLines: ['Fresh Comfort,', 'Just a Tap Away'],
    ctaLabel: 'Request Housekeeping',
    ctaTarget: '/g/services/housekeeping-services',
    isLightSurface: true,
    headerBgClass:
      'bg-gradient-to-b from-[#F4EEE5] via-[#FAF7F2] to-[#EFE1C6] dark:from-[#23201A] dark:via-[#1A1814] dark:to-[#101114]',
    image: '/assets/hero-housekeeping.jpg',
  },
  {
    id: 'beverages',
    tag: 'Tea & Coffee',
    headlineLines: ['A Little Sip', 'of Happiness'],
    ctaLabel: 'Explore Beverages',
    ctaTarget: '/g/services/water-beverages',
    isLightSurface: false,
    headerBgClass:
      'bg-gradient-to-b from-[#2C1810] via-[#3D2216] to-[#1E100A]',
    image: '/assets/hero-beverages.jpg',
  },
  {
    id: 'assistance',
    tag: '24×7 Concierge',
    headlineLines: ['Always Here', 'For You'],
    ctaLabel: 'Contact Reception',
    ctaTarget: '/g/contact',
    isLightSurface: false,
    headerBgClass:
      'bg-gradient-to-b from-[#101D35] via-[#162848] to-[#0B1426]',
  },
  {
    id: 'banaras',
    tag: 'Heritage Varanasi',
    headlineLines: ['Experience the', 'Soul of Kashi'],
    ctaLabel: 'Explore Hotel',
    ctaTarget: '/g/info',
    isLightSurface: false,
    headerBgClass:
      'bg-gradient-to-b from-[#7B341E] via-[#9C4221] to-[#4A1D12]',
    image: '/assets/hero-banaras.jpg',
  },
];

interface AnimatedHeroCarouselProps {
  activeIndex: number;
  onSlideChange: (index: number) => void;
  onNavigate: (target: string) => void;
}

export function AnimatedHeroCarousel({
  activeIndex,
  onSlideChange,
  onNavigate,
}: AnimatedHeroCarouselProps) {
  const shouldReduceMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [direction, setDirection] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const slide = HERO_SLIDES[activeIndex] ?? HERO_SLIDES[0];

  // Preload & decode the next slide image so crossfades never show a blank frame
  useEffect(() => {
    const nextIdx = (activeIndex + 1) % HERO_SLIDES.length;
    const nextImg = HERO_SLIDES[nextIdx]?.image;
    if (!nextImg || typeof Image === 'undefined') return;
    const img = new Image();
    img.src = nextImg;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  }, [activeIndex]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (paused || interacting || !isVisible) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      onSlideChange((activeIndex + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeIndex, paused, interacting, isVisible, onSlideChange]);

  const goTo = (nextIdx: number) => {
    const normalized = (nextIdx + HERO_SLIDES.length) % HERO_SLIDES.length;
    setDirection(normalized >= activeIndex ? 1 : -1);
    onSlideChange(normalized);
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onTouchStart={(e) => {
        setInteracting(true);
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const startX = touchStartX.current;
        const endX = e.changedTouches[0]?.clientX ?? null;
        if (startX !== null && endX !== null) {
          const diff = startX - endX;
          if (diff > 40) goTo(activeIndex + 1);
          else if (diff < -40) goTo(activeIndex - 1);
        }
        touchStartX.current = null;
        setInteracting(false);
      }}
      className="relative h-[212px] w-full overflow-hidden select-none"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured Hotel Experiences"
    >
      {/* Layered Crossfade (outgoing slide stays visible while incoming fades in) */}
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={slide.id}
          custom={direction}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * -16 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 flex items-center justify-between px-4 pb-8 pt-2"
        >
          {/* Parallax Background Visual Layer */}
          {slide.image && (
            <motion.img
              src={slide.image}
              alt=""
              aria-hidden="true"
              initial={shouldReduceMotion ? { opacity: 0.85 } : { scale: 1.06, x: direction * 14, opacity: 0.45 }}
              animate={{ scale: 1, x: 0, opacity: slide.isLightSurface ? 0.6 : 0.78 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
            />
          )}

          {/* High-Contrast Readability Scrim */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 ${
              slide.isLightSurface
                ? 'bg-gradient-to-r from-[#FAF7F2]/96 via-[#FAF7F2]/80 to-transparent dark:from-[#101114]/94 dark:via-[#101114]/78 dark:to-transparent'
                : 'bg-gradient-to-r from-black/80 via-black/48 to-transparent'
            }`}
          />

          {/* Larger Realistic Foreground Artwork */}
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            {slide.id === 'dining' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { x: 24, rotate: 6, opacity: 0 }}
                animate={{ x: 0, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center pr-1"
              >
                <span className="animate-steam absolute -top-4 right-8 h-7 w-7 rounded-full bg-amber-200/30 blur-md" />
                <span className="animate-float-slow drop-shadow-2xl">
                  <MasalaTea3D className="h-20 w-20" />
                </span>
              </motion.div>
            )}

            {slide.id === 'housekeeping' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center pr-1"
              >
                <span className="animate-float-slow drop-shadow-xl">
                  <FoldedTowels3D className="h-20 w-20" />
                </span>
                <span className="animate-float-reverse -ml-5 mt-5 drop-shadow-xl">
                  <LuxuryPillow3D className="h-16 w-16" />
                </span>
              </motion.div>
            )}

            {slide.id === 'beverages' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { x: 22, scale: 0.92, opacity: 0 }}
                animate={{ x: 0, scale: 1, opacity: 1 }}
                transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center pr-1"
              >
                <span className="animate-steam absolute -top-5 left-6 h-8 w-8 rounded-full bg-amber-300/25 blur-md" />
                <span className="animate-float-slow drop-shadow-2xl">
                  <ArtisanCoffee3D className="h-20 w-20" />
                </span>
              </motion.div>
            )}

            {slide.id === 'assistance' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { scale: 0.88, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center justify-center pr-1"
              >
                <div className="absolute h-32 w-32 rounded-full border border-[#E2BD78]/25 bg-[#E2BD78]/10 blur-xs" />
                <span className="animate-float-slow relative z-10 drop-shadow-2xl">
                  <ReceptionBell3D className="h-20 w-20" />
                </span>
                <span className="animate-float-reverse relative z-10 -ml-6 mt-9 drop-shadow-xl">
                  <LuxuryKeycardIllustration className="h-14 w-20 rotate-6" />
                </span>
              </motion.div>
            )}

            {slide.id === 'banaras' && (
              <>
                <BanarasGhatSilhouette className="absolute bottom-0 right-0 h-24 w-60 text-[#2D1008]/50" />
                <span className="animate-float-slow mr-2 h-18 w-18 rounded-full bg-gradient-to-br from-[#FDE68A]/55 to-[#D4AF68]/20 blur-sm" />
              </>
            )}
          </div>

          {/* Left Typography & CTA */}
          <div className="relative z-10 max-w-[66%]">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] ${
                slide.isLightSurface
                  ? 'bg-[#641B30]/10 text-[#641B30] dark:bg-[#E2BD78]/20 dark:text-[#E2BD78]'
                  : 'bg-black/35 text-[#F6DFAF] backdrop-blur-xs'
              }`}
            >
              {slide.tag}
            </span>

            <h2
              className={`mt-2 font-serif text-[22px] font-bold leading-[1.15] tracking-tight ${
                slide.isLightSurface
                  ? 'text-[#211A18] dark:text-[#F7F4EE]'
                  : 'text-white drop-shadow-xs'
              }`}
            >
              {slide.headlineLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h2>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate(slide.ctaTarget)}
              className={`mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold shadow-md transition ${
                slide.isLightSurface
                  ? 'bg-[#641B30] text-white hover:bg-[#521526] dark:bg-[#E2BD78] dark:text-[#101114]'
                  : 'bg-[#E2BD78] text-[#211A18] hover:bg-[#CBA35F]'
              }`}
            >
              {slide.ctaLabel}
              <ChevronRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Pagination Dots & Accessible Controls */}
      <div className="absolute bottom-3 left-4 right-4 z-20 flex items-center justify-between">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide pagination">
          {HERO_SLIDES.map((s, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Slide ${idx + 1}: ${s.tag}`}
                onClick={() => goTo(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  active
                    ? slide.isLightSurface
                      ? 'w-5 bg-[#641B30] dark:bg-[#E2BD78]'
                      : 'w-5 bg-[#E2BD78]'
                    : slide.isLightSurface
                      ? 'w-1.5 bg-[#641B30]/30 dark:bg-white/25'
                      : 'w-1.5 bg-white/40'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goTo(activeIndex - 1)}
            aria-label="Previous banner"
            className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
              slide.isLightSurface
                ? 'bg-[#641B30]/12 text-[#641B30] hover:bg-[#641B30]/20 dark:bg-white/10 dark:text-[#F7F4EE]'
                : 'bg-black/30 text-white hover:bg-black/45'
            }`}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play banner rotation' : 'Pause banner rotation'}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
              slide.isLightSurface
                ? 'bg-[#641B30]/12 text-[#641B30] hover:bg-[#641B30]/20 dark:bg-white/10 dark:text-[#F7F4EE]'
                : 'bg-black/30 text-white hover:bg-black/45'
            }`}
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => goTo(activeIndex + 1)}
            aria-label="Next banner"
            className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
              slide.isLightSurface
                ? 'bg-[#641B30]/12 text-[#641B30] hover:bg-[#641B30]/20 dark:bg-white/10 dark:text-[#F7F4EE]'
                : 'bg-black/30 text-white hover:bg-black/45'
            }`}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
