import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BedDouble } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BanarasGhatSilhouette,
  LuxuryKeycardIllustration,
} from '@/features/guest/components/LuxuryIllustrations';
import { PwaInstallBanner } from '@/features/guest/components/PwaInstallBanner';
import { ThemeToggleButton } from '@/features/guest/components/ThemeToggleButton';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import type { Hotel } from '@/shared/types/domain';

const INTRO_SEEN_KEY = 'smartstay_intro_seen_v1';

export function GuestWelcomePage() {
  const { hotelToken, qrToken } = useParams<{ hotelToken?: string; qrToken?: string }>();
  const navigate = useNavigate();
  const { setSession } = useGuestSession();
  const shouldReduceMotion = useReducedMotion();

  const [hotelInfo, setHotelInfo] = useState<{ hotel: Hotel; welcomeMessage: string } | null>(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !sessionStorage.getItem(INTRO_SEEN_KEY);
    } catch {
      return false;
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

  useEffect(() => {
    if (!showSplash) return;
    const timer = window.setTimeout(() => {
      setShowSplash(false);
      try {
        sessionStorage.setItem(INTRO_SEEN_KEY, '1');
      } catch {
        // ignore
      }
    }, shouldReduceMotion ? 350 : 1450);
    return () => window.clearTimeout(timer);
  }, [showSplash, shouldReduceMotion]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      setLoading(true);
      setError(null);

      // Direct Room QR Flow (/r/:qrToken)
      if (qrToken) {
        try {
          const res = await fetch(`${supabaseUrl}/functions/v1/guest-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: anonKey },
            body: JSON.stringify({ qrToken }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Invalid QR code');
          if (!active) return;
          setSession(data);
          navigate('/g/home', { replace: true });
        } catch {
          if (active) navigate('/qr-invalid', { replace: true });
        }
        return;
      }

      // Hotel QR Flow (/h/:hotelToken) or Root Entry (/) -> Load Hotel Welcome Screen
      try {
        const query = hotelToken
          ? `hotelToken=${encodeURIComponent(hotelToken)}`
          : 'default=true';
        const res = await fetch(`${supabaseUrl}/functions/v1/guest-session?${query}`, {
          headers: { apikey: anonKey },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Invalid hotel QR');
        if (active) {
          setHotelInfo(data);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          if (hotelToken) {
            navigate('/qr-invalid', { replace: true });
          } else {
            setError((err as Error).message || 'Unable to connect to hotel service.');
            setLoading(false);
          }
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [hotelToken, qrToken, supabaseUrl, anonKey, navigate, setSession]);

  const handleContinue = async (e: FormEvent) => {
    e.preventDefault();
    if (!roomNumber.trim()) return;
    if (!hotelToken && !hotelInfo?.hotel.id) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/guest-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: anonKey },
        body: JSON.stringify({
          ...(hotelToken ? { hotelToken } : { hotelId: hotelInfo?.hotel.id }),
          roomNumber: roomNumber.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to verify room number.');
        return;
      }
      setSession(data);
      navigate('/g/home', { replace: true });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || showSplash) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#2E0B15] via-[#521526] to-[#1C070D] px-6 text-center text-[#FAF7F0]">
        {/* Warm Ambient Golden Light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/3 h-72 w-72 -translate-y-1/2 rounded-full bg-[#D4AF68]/20 blur-3xl"
        />

        {/* Subtle Banaras Ghat Silhouette */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 0.25 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 0.24, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute bottom-0 left-0 right-0 text-[#D4AF68]"
        >
          <BanarasGhatSilhouette className="h-28 w-full" />
        </motion.div>

        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl border border-[#D4AF68]/50 bg-white p-2 shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
        >
          <img
            src="/logo.png"
            alt="Hotel Kashi Anupam"
            className="h-full w-full rounded-2xl object-contain"
          />
        </motion.div>

        {/* Delicate Golden Line Reveal */}
        <motion.div
          initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mt-6 h-[1.5px] w-24 origin-center bg-gradient-to-r from-transparent via-[#D4AF68] to-transparent"
        />

        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mt-4"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#D4AF68]">
            Varanasi • Heritage Hospitality
          </p>
          <h1 className="mt-2 font-serif text-2xl font-bold tracking-tight text-[#FAF7F0] sm:text-3xl">
            Namaste, Welcome to Kashi Anupam
          </h1>
          <p className="mx-auto mt-2 max-w-xs text-xs text-[#F3E7D0]/80">
            Scan, relax, and let us take care of everything for your stay.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#FAF7F0] text-stone-900 transition-colors dark:bg-[#121214] dark:text-slate-100">
      <PwaInstallBanner />

      <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-8">
        <div className="fixed right-4 top-14 z-20">
          <ThemeToggleButton />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key="room-entry-card"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E7DFD3] bg-white shadow-[0_24px_60px_rgba(82,21,38,0.1)] dark:border-[#2B2E38] dark:bg-[#1A1B20] dark:shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
          >
            {/* Luxury Keycard & Royal Burgundy Header */}
            <div className="relative flex items-center justify-between overflow-hidden bg-gradient-to-br from-[#521526] via-[#681C31] to-[#2B0913] px-6 py-5 text-[#FAF7F0]">
              <div className="min-w-0 pr-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D4AF68]">
                  Digital Suite Key
                </p>
                <h1 className="mt-1 truncate font-serif text-xl font-bold text-white">
                  {hotelInfo?.hotel.name || 'Hotel Kashi Anupam'}
                </h1>
                <p className="mt-0.5 text-xs text-white/75">
                  Varanasi • 24×7 Room Concierge
                </p>
              </div>
              <motion.div
                initial={shouldReduceMotion ? {} : { rotate: -6, y: 6 }}
                animate={{ rotate: 3, y: 0 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="shrink-0 drop-shadow-xl"
              >
                <LuxuryKeycardIllustration className="h-14 w-22" />
              </motion.div>
            </div>

            <div className="p-6 text-center sm:p-7">
              <div className="mx-auto -mt-12 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#D4AF68]/50 bg-white p-1.5 shadow-md">
                <img
                  src={hotelInfo?.hotel.logo_url || '/logo.png'}
                  alt={hotelInfo?.hotel.name || 'Hotel Kashi Anupam'}
                  className="h-full w-full rounded-xl object-contain"
                />
              </div>

              <p className="mt-4 text-sm leading-relaxed text-stone-600 dark:text-slate-300">
                {hotelInfo?.welcomeMessage ||
                  'Enter your suite or room number to unlock curated in-room dining, housekeeping, and concierge care.'}
              </p>

              <form onSubmit={handleContinue} className="mt-6 space-y-4 text-left">
                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                    {error}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-stone-500 dark:text-slate-400">
                    Suite / Room Number
                  </label>
                  <div className="relative">
                    <BedDouble className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-[#9A6B2F] dark:text-[#D4AF68]" />
                    <input
                      type="text"
                      required
                      autoFocus
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      placeholder="e.g. 201"
                      className="w-full rounded-2xl border border-[#E2D9CC] bg-[#FAF7F0] py-3.5 pl-12 pr-4 text-base font-semibold text-stone-900 placeholder-stone-400 transition-all focus:border-[#D4AF68] focus:bg-white focus:ring-2 focus:ring-[#D4AF68]/40 focus:outline-none dark:border-[#2B2E38] dark:bg-[#121214] dark:text-white dark:placeholder-slate-500 dark:focus:border-[#D4AF68] dark:focus:bg-[#121214]"
                    />
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={submitting || !roomNumber.trim()}
                  className="gold-cta flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#521526] py-3.5 text-sm font-bold tracking-wide text-[#FAF7F0] shadow-md transition hover:bg-[#6A1D32] disabled:opacity-60 dark:bg-[#D4AF68] dark:text-[#121214] dark:hover:bg-[#E2C282]"
                >
                  {submitting ? 'Preparing Your Concierge...' : 'Enter Room Concierge'}
                  <ArrowRight className="h-4 w-4 text-[#D4AF68] dark:text-[#121214]" />
                </motion.button>
              </form>

              <p className="mt-5 text-[11px] tracking-wide text-stone-400 dark:text-slate-500">
                Instant access • No sign-up or app download required
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
