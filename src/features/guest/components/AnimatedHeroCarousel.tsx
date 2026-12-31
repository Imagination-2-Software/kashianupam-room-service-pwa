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
      'bg-gradient-to-b from-[#521526] via-[#681C31] to-[#3B0D1A]',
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
      'bg-gradient-to-b from-[#F3E7D0] via-[#FAF7F0] to-[#EFE1C6] dark:from-[#26211A] dark:via-[#1C1914] dark:to-[#121214]',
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
      className="relative h-[206px] w-full overflow-hidden select-none"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured Hotel Experiences"
    >
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={slide.id}
          custom={direction}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * -28 }}
          transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 flex items-center justify-between px-4 pb-8 pt-2"
        >
          {/* Parallax Background Visual Layer */}
          {slide.image && (
            <motion.img
              src={slide.image}
              alt=""
              aria-hidden="true"
              initial={shouldReduceMotion ? { opacity: 0.9 } : { scale: 1.08, x: direction * 18, opacity: 0.3 }}
              animate={{ scale: 1, x: 0, opacity: slide.isLightSurface ? 0.55 : 0.72 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
            />
          )}

          {/* Readability Scrim */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 ${
              slide.isLightSurface
                ? 'bg-gradient-to-r from-[#FAF7F0]/95 via-[#FAF7F0]/75 to-transparent dark:from-[#121214]/92 dark:via-[#121214]/75 dark:to-transparent'
                : 'bg-gradient-to-r from-black/75 via-black/45 to-transparent'
            }`}
          />

          {/* Slide-Specific Layered Floating Objects */}
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            {slide.id === 'dining' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { x: 36, rotate: 10, opacity: 0 }}
                animate={{ x: 0, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center gap-2 pr-1"
              >
                <span className="animate-steam absolute -top-4 right-8 h-6 w-6 rounded-full bg-amber-200/25 blur-md" />
                <span className="animate-float-slow drop-shadow-xl">
                  <MasalaTea3D className="h-16 w-16" />
                </span>
              </motion.div>
            )}

            {slide.id === 'housekeeping' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center gap-1 pr-1"
              >
                <span className="animate-float-slow drop-shadow-lg">
                  <FoldedTowels3D className="h-16 w-16" />
                </span>
                <span className="animate-float-reverse -ml-4 mt-4 drop-shadow-lg">
                  <LuxuryPillow3D className="h-14 w-14" />
                </span>
              </motion.div>
            )}

            {slide.id === 'beverages' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { x: 30, scale: 0.9, opacity: 0 }}
                animate={{ x: 0, scale: 1, opacity: 1 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center pr-1"
              >
                <span className="animate-steam absolute -top-5 left-6 h-8 w-8 rounded-full bg-amber-300/20 blur-md" />
                <span className="animate-float-slow drop-shadow-xl">
                  <ArtisanCoffee3D className="h-16 w-16" />
                </span>
              </motion.div>
            )}

            {slide.id === 'assistance' && (
              <motion.div
                initial={shouldReduceMotion ? {} : { scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex items-center justify-center pr-1"
              >
                <div className="absolute h-28 w-28 rounded-full border border-[#D4AF68]/25 bg-[#D4AF68]/10 blur-xs" />
                <span className="animate-float-slow relative z-10 drop-shadow-2xl">
                  <ReceptionBell3D className="h-16 w-16" />
                </span>
                <span className="animate-float-reverse relative z-10 -ml-5 mt-8 drop-shadow-xl">
                  <LuxuryKeycardIllustration className="h-12 w-18 rotate-6" />
                </span>
              </motion.div>
            )}

            {slide.id === 'banaras' && (
              <>
                <BanarasGhatSilhouette className="absolute bottom-0 right-0 h-20 w-56 text-[#2D1008]/45" />
                <span className="animate-float-slow mr-2 h-16 w-16 rounded-full bg-gradient-to-br from-[#FDE68A]/50 to-[#D4AF68]/20 blur-sm" />
              </>
            )}
          </div>

          {/* Left Typography & CTA */}
          <div className="relative z-10 max-w-[66%]">
            <motion.span
              initial={shouldReduceMotion ? {} : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05 }}
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] ${
                slide.isLightSurface
                  ? 'bg-[#521526]/10 text-[#521526] dark:bg-[#D4AF68]/20 dark:text-[#D4AF68]'
                  : 'bg-white/15 text-[#F6DFAF] backdrop-blur-xs'
              }`}
            >
              {slide.tag}
            </motion.span>

            <h2
              className={`mt-2 font-serif text-[22px] font-bold leading-[1.15] tracking-tight ${
                slide.isLightSurface
                  ? 'text-[#2B0913] dark:text-slate-50'
                  : 'text-white drop-shadow-xs'
              }`}
            >
              {slide.headlineLines.map((line, i) => (
                <motion.span
                  key={line}
                  initial={shouldReduceMotion ? {} : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.1 + i * 0.09, ease: [0.22, 1, 0.36, 1] }}
                  className="block"
                >
                  {line}
                </motion.span>
              ))}
            </h2>

            <motion.button
              type="button"
              initial={shouldReduceMotion ? {} : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.35, delay: 0.24 }}
              onClick={() => onNavigate(slide.ctaTarget)}
              className={`mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold shadow-md transition ${
                slide.isLightSurface
                  ? 'bg-[#521526] text-[#FAF7F0] hover:bg-[#6A1D32] dark:bg-[#D4AF68] dark:text-[#121214]'
                  : 'bg-[#D4AF68] text-[#1C120A] hover:bg-[#E2C282]'
              }`}
            >
              {slide.ctaLabel}
              <ChevronRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Pagination Dots & Accessible Controls */}
      <div className="absolute bottom-2.5 left-4 right-4 z-20 flex items-center justify-between">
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
                      ? 'w-5 bg-[#521526] dark:bg-[#D4AF68]'
                      : 'w-5 bg-[#D4AF68]'
                    : slide.isLightSurface
                      ? 'w-1.5 bg-[#521526]/25 dark:bg-white/25'
                      : 'w-1.5 bg-white/35'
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
                ? 'bg-[#521526]/10 text-[#521526] hover:bg-[#521526]/20 dark:bg-white/10 dark:text-slate-200'
                : 'bg-black/25 text-white/85 hover:bg-black/40'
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
                ? 'bg-[#521526]/10 text-[#521526] hover:bg-[#521526]/20 dark:bg-white/10 dark:text-slate-200'
                : 'bg-black/25 text-white/85 hover:bg-black/40'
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
                ? 'bg-[#521526]/10 text-[#521526] hover:bg-[#521526]/20 dark:bg-white/10 dark:text-slate-200'
                : 'bg-black/25 text-white/85 hover:bg-black/40'
            }`}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
