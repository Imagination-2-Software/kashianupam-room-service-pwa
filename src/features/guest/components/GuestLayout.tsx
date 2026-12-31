import { ClipboardList, Home, Sparkles, UtensilsCrossed, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { GuestStatusPopupModal } from '@/features/guest/components/GuestStatusPopupModal';
import { PwaInstallBanner } from '@/features/guest/components/PwaInstallBanner';
import { ThemeToggleButton } from '@/features/guest/components/ThemeToggleButton';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

export function GuestLayout() {
  const { session, cartCount, serviceSelectionCount } = useGuestSession();
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!session) return null;

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-[#FAF7F2] pb-20 text-stone-900 shadow-[0_0_40px_rgba(28,25,23,0.06)] transition-colors dark:bg-[#121316] dark:text-slate-100">
      {!online && (
        <div className="flex items-center justify-center gap-2 bg-rose-600 px-4 py-2 text-xs font-medium text-white">
          <WifiOff className="h-3.5 w-3.5" />
          You appear offline. Reconnecting to hotel services...
        </div>
      )}

      <PwaInstallBanner />

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E7DFD3] bg-[#FAF7F2]/95 px-4 py-3 backdrop-blur-sm dark:border-[#2B2E38] dark:bg-[#121316]/95">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={session.hotel.logo_url || '/logo.png'}
            alt={session.hotel.name}
            className="h-9 w-9 shrink-0 rounded-xl border border-[#E7DFD3] bg-white object-contain p-0.5 dark:border-[#2B2E38]"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-stone-900 dark:text-slate-50">
              {session.hotel.name}
            </p>
            <p className="text-[11px] tracking-wide text-stone-500 dark:text-slate-400">
              Digital Concierge
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggleButton className="h-8 w-8" />
          <span className="rounded-full border border-[#E2D9CC] bg-[#F3ECE1] px-3 py-1 text-xs font-semibold text-stone-900 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400">
            Suite {session.room.room_number}
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 py-5">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-lg -translate-x-1/2 border-t border-[#E7DFD3] bg-[#FAF7F2]/95 px-2 py-2 backdrop-blur-sm dark:border-[#2B2E38] dark:bg-[#181A20]/95">
        {[
          { to: '/g/home', label: 'Home', icon: Home },
          { to: '/g/services', label: 'Services', icon: Sparkles, badge: serviceSelectionCount },
          { to: '/g/dining', label: 'Dining', icon: UtensilsCrossed, badge: cartCount },
          { to: '/g/requests', label: 'My Requests', icon: ClipboardList },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  isActive
                    ? 'font-semibold text-[#9A6B2F] dark:text-blue-400'
                    : 'text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge ? (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[9px] font-bold text-white dark:bg-blue-600">
                    {item.badge}
                  </span>
                ) : null}
              </div>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <GuestStatusPopupModal />
    </div>
  );
}
