import { motion } from 'framer-motion';
import { ClipboardList, Home, Sparkles, UtensilsCrossed } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';

interface AnimatedBottomNavProps {
  serviceSelectionCount: number;
  cartCount: number;
}

export function AnimatedBottomNav({
  serviceSelectionCount,
  cartCount,
}: AnimatedBottomNavProps) {
  const { pathname } = useLocation();

  const items = [
    { to: '/g/home', label: 'Home', icon: Home, badge: 0 },
    { to: '/g/services', label: 'Services', icon: Sparkles, badge: serviceSelectionCount },
    { to: '/g/dining', label: 'Dining', icon: UtensilsCrossed, badge: cartCount },
    { to: '/g/requests', label: 'My Requests', icon: ClipboardList, badge: 0 },
  ];

  return (
    <div className="pointer-events-none fixed bottom-0 left-1/2 z-30 w-full max-w-lg -translate-x-1/2 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
      <nav
        aria-label="Guest navigation"
        className="pointer-events-auto flex items-center justify-around rounded-2xl border border-[#E5DCCB]/90 bg-[#FAF7F0]/92 px-1.5 py-1.5 shadow-[0_10px_30px_-8px_rgba(28,25,23,0.18)] backdrop-blur-md dark:border-[#2B2E38] dark:bg-[#16171C]/92 dark:shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.to ||
            (item.to !== '/g/home' && pathname.startsWith(item.to));

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className="relative flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-colors"
            >
              {isActive && (
                <motion.span
                  layoutId="guest-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[#521526] shadow-sm dark:bg-[#D4AF68]"
                />
              )}

              <motion.div
                animate={{ scale: isActive ? 1.08 : 1 }}
                transition={{ duration: 0.18 }}
                className={`relative z-10 ${
                  isActive
                    ? 'text-[#FAF7F0] dark:text-[#121214]'
                    : 'text-stone-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.8} />
                {item.badge > 0 && (
                  <motion.span
                    key={item.badge}
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold shadow-xs ${
                      isActive
                        ? 'bg-[#D4AF68] text-[#1C120A] dark:bg-[#521526] dark:text-white'
                        : 'bg-[#521526] text-white dark:bg-[#D4AF68] dark:text-[#121214]'
                    }`}
                  >
                    {item.badge}
                  </motion.span>
                )}
              </motion.div>

              <span
                className={`relative z-10 transition-all ${
                  isActive
                    ? 'font-bold text-[#FAF7F0] dark:text-[#121214]'
                    : 'text-stone-500 dark:text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
