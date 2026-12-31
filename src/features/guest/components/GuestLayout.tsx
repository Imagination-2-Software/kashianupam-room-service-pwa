import { motion } from 'framer-motion';
import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AdaptiveHeader } from '@/features/guest/components/AdaptiveHeader';
import { AnimatedBottomNav } from '@/features/guest/components/AnimatedBottomNav';
import { GuestStatusPopupModal } from '@/features/guest/components/GuestStatusPopupModal';
import { PwaInstallBanner } from '@/features/guest/components/PwaInstallBanner';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

export function GuestLayout() {
  const { session, cartCount, serviceSelectionCount } = useGuestSession();
  const [online, setOnline] = useState(navigator.onLine);
  const { pathname } = useLocation();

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

  const isHome = pathname === '/g/home';

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-[#FAF7F0] pb-24 text-stone-900 shadow-[0_0_40px_rgba(28,25,23,0.06)] transition-colors dark:bg-[#121214] dark:text-slate-100">
      {!online && (
        <div className="flex items-center justify-center gap-2 bg-rose-600 px-4 py-2 text-xs font-medium text-white">
          <WifiOff className="h-3.5 w-3.5" />
          You appear offline. Reconnecting to hotel services...
        </div>
      )}

      <PwaInstallBanner />

      {!isHome && (
        <AdaptiveHeader
          hotelName={session.hotel.name}
          logoUrl={session.hotel.logo_url}
          roomNumber={session.room.room_number}
          isHome={false}
          activeSlideIndex={0}
          onSlideChange={() => {}}
          onHeroNavigate={() => {}}
        />
      )}

      <main className={isHome ? 'flex-1' : 'flex-1 px-4 py-5'}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>

      <AnimatedBottomNav
        serviceSelectionCount={serviceSelectionCount}
        cartCount={cartCount}
      />

      <GuestStatusPopupModal />
    </div>
  );
}
