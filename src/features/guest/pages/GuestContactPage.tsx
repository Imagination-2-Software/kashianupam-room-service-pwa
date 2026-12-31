import { ArrowLeft, MessageCircle, PhoneCall } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

const DEFAULT_RECEPTION_PHONE = '9580067575';

function formatWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function GuestContactPage() {
  const { session } = useGuestSession();
  if (!session) return null;

  const displayPhone = session.settings.reception_phone?.trim() || DEFAULT_RECEPTION_PHONE;
  const waDigits = formatWhatsAppDigits(displayPhone);
  const prefillText = encodeURIComponent(
    `Hello ${session.hotel.name} Reception, I am in Suite ${session.room.room_number} and need assistance.`
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to="/g/home"
          className="rounded-xl border border-[#E8DFD1] bg-white p-2 text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">
            Contact Reception
          </h1>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Front desk assistance for Suite {session.room.room_number}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]">
        <p className="text-sm text-stone-600 dark:text-slate-300">
          Choose how you&apos;d like to reach our front desk ({displayPhone}):
        </p>

        <div className="mt-4 space-y-3">
          {/* Option 1: Direct Call */}
          <a
            href={`tel:${displayPhone}`}
            className="gold-cta tap-card flex w-full items-center justify-between rounded-2xl bg-stone-900 px-4 py-3.5 text-[#FAF7F2] dark:bg-[#D4AF68] dark:text-[#121214] dark:hover:bg-[#E2C282]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 dark:bg-black/15">
                <PhoneCall className="h-5 w-5 text-amber-300 dark:text-[#121214]" />
              </span>
              <div>
                <p className="text-sm font-bold">Call Reception</p>
                <p className="text-xs opacity-80">{displayPhone}</p>
              </div>
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider">Call →</span>
          </a>

          {/* Option 2: WhatsApp */}
          <a
            href={`https://wa.me/${waDigits}?text=${prefillText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-card flex w-full items-center justify-between rounded-2xl border border-emerald-600/30 bg-emerald-600 px-4 py-3.5 text-white shadow-xs hover:bg-emerald-500"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold">WhatsApp Reception</p>
                <p className="text-xs text-emerald-100">{displayPhone}</p>
              </div>
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider">Chat →</span>
          </a>
        </div>

        <Link
          to="/g/services/reception-concierge"
          className="mt-4 block w-full rounded-2xl border border-[#E2D9CC] py-3 text-center text-xs font-semibold text-stone-700 hover:bg-[#FAF7F2] dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          Or Send a Reception Request Online
        </Link>
      </div>
    </div>
  );
}
