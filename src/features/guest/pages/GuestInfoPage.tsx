import { Clock, Phone } from 'lucide-react';
import { HotelWifiCard } from '@/features/guest/components/HotelWifiCard';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

export function GuestInfoPage() {
  const { session } = useGuestSession();
  if (!session) return null;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">Hotel Information</h1>

      <HotelWifiCard />

      <div className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]">
        <div className="flex items-center gap-2.5 text-sm font-bold text-stone-900 dark:text-slate-100">
          <Clock className="h-4 w-4 text-[#9A6B2F] dark:text-[#D4AF68]" />
          Check-In &amp; Check-Out
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-stone-500 dark:text-slate-400">Check-In</p>
            <p className="font-semibold text-stone-900 dark:text-slate-100">{session.settings.checkin_time || '14:00'}</p>
          </div>
          <div>
            <p className="text-stone-500 dark:text-slate-400">Check-Out</p>
            <p className="font-semibold text-stone-900 dark:text-slate-100">{session.settings.checkout_time || '11:00'}</p>
          </div>
        </div>
      </div>

      {session.settings.reception_phone && (
        <div className="rounded-2xl border border-[#E7DFD3] bg-white p-4 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]">
          <div className="flex items-center gap-2.5 text-sm font-bold text-stone-900 dark:text-slate-100">
            <Phone className="h-4 w-4 text-[#9A6B2F] dark:text-[#D4AF68]" />
            Front Desk Direct Line
          </div>
          <a
            href={`tel:${session.settings.reception_phone}`}
            className="mt-2 inline-block text-sm font-semibold text-[#9A6B2F] underline dark:text-[#D4AF68]"
          >
            {session.settings.reception_phone}
          </a>
        </div>
      )}
    </div>
  );
}
