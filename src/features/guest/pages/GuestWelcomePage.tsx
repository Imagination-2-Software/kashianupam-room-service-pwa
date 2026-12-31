import { ArrowRight, BedDouble } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PwaInstallBanner } from '@/features/guest/components/PwaInstallBanner';
import { ThemeToggleButton } from '@/features/guest/components/ThemeToggleButton';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import type { Hotel } from '@/shared/types/domain';

export function GuestWelcomePage() {
  const { hotelToken, qrToken } = useParams<{ hotelToken?: string; qrToken?: string }>();
  const navigate = useNavigate();
  const { setSession } = useGuestSession();

  const [hotelInfo, setHotelInfo] = useState<{ hotel: Hotel; welcomeMessage: string } | null>(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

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

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF7F2] px-6 text-center text-stone-900 dark:bg-[#121316] dark:text-slate-100">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-3xl border border-[#E7DFD3] bg-white p-2 shadow-sm dark:border-[#2B2E38] dark:bg-[#1C1E24]">
          <img
            src="/logo.png"
            alt="Hotel Kashi Anupam"
            className="h-full w-full rounded-2xl object-contain"
          />
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A6B2F] dark:text-blue-400">
          At Your Service
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-stone-900 dark:text-slate-50">
          Welcome to Hotel Kashi Anupam
        </h1>
        <p className="mt-2 max-w-xs text-xs text-stone-500 dark:text-slate-400">
          Scan, relax, and let us take care of everything for your stay.
        </p>
        <div className="mt-6 h-6 w-6 animate-spin rounded-full border-2 border-[#E2D9CC] border-t-[#9A6B2F] dark:border-[#2B2E38] dark:border-t-blue-500" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#FAF7F2] text-stone-900 transition-colors dark:bg-[#121316] dark:text-slate-100">
      <PwaInstallBanner />
      <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-8">
        <div className="fixed right-4 top-14 z-20">
          <ThemeToggleButton />
        </div>

      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E7DFD3] bg-white shadow-[0_20px_50px_rgba(28,25,23,0.08)] dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        {hotelInfo?.hotel.banner_url ? (
          <img
            src={hotelInfo.hotel.banner_url}
            alt={hotelInfo.hotel.name}
            className="h-40 w-full object-cover"
          />
        ) : (
          <div className="h-1.5 w-full bg-gradient-to-r from-[#C5A059] via-[#9A6B2F] to-[#C5A059] dark:from-blue-600 dark:via-blue-400 dark:to-blue-600" />
        )}

        <div className="p-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-[#E7DFD3] bg-white p-1.5 shadow-xs dark:border-[#2B2E38] dark:bg-white">
            <img
              src={hotelInfo?.hotel.logo_url || '/logo.png'}
              alt={hotelInfo?.hotel.name || 'Hotel Kashi Anupam'}
              className="h-full w-full rounded-xl object-contain"
            />
          </div>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A6B2F] dark:text-blue-400">
            At Your Service, Effortlessly
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900 dark:text-slate-50">
            {hotelInfo?.hotel.name || 'Your Sanctuary Awaits'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-stone-500 dark:text-slate-400">
            {hotelInfo?.welcomeMessage ||
              'Enter your suite or room number to unlock curated in-room dining, housekeeping, and bespoke concierge care.'}
          </p>

          <form onSubmit={handleContinue} className="mt-7 space-y-4 text-left">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-widest text-stone-500 dark:text-slate-400">
                Suite / Room Number
              </label>
              <div className="relative">
                <BedDouble className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-[#9A6B2F] dark:text-blue-400" />
                <input
                  type="text"
                  required
                  autoFocus
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="e.g. 201"
                  className="w-full rounded-2xl border border-[#E2D9CC] bg-[#FAF7F2] py-3 pl-12 pr-4 text-base font-semibold text-stone-900 placeholder-stone-400 transition focus:border-[#9A6B2F] focus:bg-white focus:outline-none dark:border-[#2B2E38] dark:bg-[#121316] dark:text-white dark:placeholder-slate-500 dark:focus:border-blue-500 dark:focus:bg-[#121316]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !roomNumber.trim()}
              className="gold-cta flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3.5 text-sm font-semibold tracking-wide text-[#FAF7F2] shadow-sm transition hover:bg-stone-800 disabled:opacity-60 dark:bg-blue-600 dark:font-semibold dark:text-white dark:hover:bg-blue-500"
            >
              {submitting ? 'Preparing Your Concierge...' : 'Enter Room Concierge'}
              <ArrowRight className="h-4 w-4 text-[#D4AF37] dark:text-white" />
            </button>
          </form>

          <p className="mt-6 text-[11px] tracking-wide text-stone-400 dark:text-slate-500">
            Instant access • No sign-up or app download required
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
