import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  Info,
  PhoneCall,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { HotelWifiCard } from '@/features/guest/components/HotelWifiCard';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import type { ServiceCategory } from '@/shared/types/domain';

export function GuestHomePage() {
  const { session, guestSupabase } = useGuestSession();

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['guest-service-categories', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data, error } = await guestSupabase!
        .from('service_categories')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ServiceCategory[];
    },
  });

  if (!session) return null;

  return (
    <div className="space-y-6">
      {/* Hero / Welcome Banner */}
      <div className="overflow-hidden rounded-3xl border border-[#E7DFD3] bg-white text-stone-900 shadow-xs dark:border-stone-800 dark:bg-[#1B1917] dark:text-stone-100">
        {session.hotel.banner_url ? (
          <img
            src={session.hotel.banner_url}
            alt={session.hotel.name}
            className="h-36 w-full object-cover"
          />
        ) : (
          <div className="h-1.5 w-full bg-gradient-to-r from-[#C5A059] via-[#9A6B2F] to-[#C5A059]" />
        )}
        <div className="p-5">
          <h1 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-50">
            Welcome to {session.hotel.name}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            {session.settings.welcome_message}
          </p>
        </div>
      </div>

      {/* 1-Tap Hotel Wi-Fi Connect */}
      <HotelWifiCard />

      {/* Dynamic Service Categories */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-stone-600 dark:text-stone-400">
            Room &amp; Concierge Services
          </h2>
          <Link to="/g/services" className="text-xs font-semibold text-[#9A6B2F] dark:text-[#D4AF37]">
            View all
          </Link>
        </div>

        {isLoading ? (
          <p className="text-sm text-stone-500 dark:text-stone-400">Loading services...</p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/g/services/${cat.slug}`}
                className="flex items-center justify-between rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs transition hover:border-[#9A6B2F]/50 active:scale-[0.99] dark:border-stone-800 dark:bg-[#1B1917]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3ECE1] text-[#9A6B2F] dark:bg-stone-800 dark:text-[#D4AF37]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{cat.name}</p>
                    {cat.description && (
                      <p className="line-clamp-1 text-xs text-stone-500 dark:text-stone-400">{cat.description}</p>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Hotel Info & Contact Reception */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/g/info"
          className="flex items-center gap-3 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs dark:border-stone-800 dark:bg-[#1B1917]"
        >
          <Info className="h-5 w-5 shrink-0 text-stone-600 dark:text-stone-300" />
          <div>
            <p className="text-xs font-bold text-stone-900 dark:text-stone-100">Hotel Info</p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">Wi-Fi &amp; Timings</p>
          </div>
        </Link>

        <Link
          to="/g/contact"
          className="flex items-center gap-3 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 shadow-xs dark:border-stone-800 dark:bg-[#1B1917]"
        >
          <PhoneCall className="h-5 w-5 shrink-0 text-[#9A6B2F] dark:text-[#D4AF37]" />
          <div>
            <p className="text-xs font-bold text-stone-900 dark:text-stone-100">Contact Reception</p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">Quick front desk</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
