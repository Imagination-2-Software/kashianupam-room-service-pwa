import { PhoneCall } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

export function GuestContactPage() {
  const { session } = useGuestSession();
  if (!session) return null;

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-50">Contact Reception</h1>
      <div className="rounded-2xl border border-[#E7DFD3] bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#1B1917]">
        <p className="text-sm text-stone-600 dark:text-stone-300">
          Need immediate assistance for Suite {session.room.room_number}? Call our front desk or
          submit a reception request directly.
        </p>

        {session.settings.reception_phone && (
          <a
            href={`tel:${session.settings.reception_phone}`}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3 text-sm font-bold text-[#FAF7F2] dark:bg-[#D4AF37] dark:text-stone-950"
          >
            <PhoneCall className="h-4 w-4" />
            Call Reception ({session.settings.reception_phone})
          </a>
        )}

        <Link
          to="/g/services/reception-concierge"
          className="mt-3 block w-full rounded-2xl border border-[#E2D9CC] py-3 text-center text-sm font-semibold text-stone-800 dark:border-stone-700 dark:text-stone-200"
        >
          Send Reception Request Online
        </Link>
      </div>
    </div>
  );
}
