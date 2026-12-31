import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { getQuickEssentialIllustration } from '@/features/guest/components/LuxuryIllustrations';
import type { SelectedServiceState } from '@/features/guest/context/GuestSessionContext';
import type { ServiceItem } from '@/shared/types/domain';

interface QuickEssentialsRailProps {
  services: ServiceItem[];
  selectedMap: Record<string, SelectedServiceState>;
  onToggle: (service: ServiceItem) => void;
  onUpdateQty: (serviceId: string, delta: number) => void;
}

export function QuickEssentialsRail({
  services,
  selectedMap,
  onToggle,
  onUpdateQty,
}: QuickEssentialsRailProps) {
  if (services.length === 0) return null;

  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 pt-1">
      {services.map((svc, idx) => {
        const picked = selectedMap[svc.id];
        const qty = picked?.quantity ?? 0;

        return (
          <motion.div
            key={svc.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: idx * 0.03, ease: [0.22, 1, 0.36, 1] }}
            className={`tap-card flex w-[138px] shrink-0 snap-start flex-col justify-between rounded-2xl border p-3 shadow-xs ${
              picked
                ? 'border-[#641B30] bg-[#F8E9ED] dark:border-[#E2BD78] dark:bg-[#302820]'
                : 'border-[#E8DED2] bg-white dark:border-[#34353D] dark:bg-[#1A1B20]'
            }`}
          >
            <button
              type="button"
              onClick={() => onToggle(svc)}
              className="flex flex-col items-center text-center focus:outline-none"
            >
              <div className="flex h-[68px] w-full items-center justify-center drop-shadow-sm">
                {getQuickEssentialIllustration(svc.name, 'h-16 w-16')}
              </div>
              <p className="mt-1.5 line-clamp-2 min-h-[34px] text-[13px] font-semibold leading-snug text-[#211A18] dark:text-[#F7F4EE]">
                {svc.name}
              </p>
            </button>

            <div className="mt-2.5 flex justify-center">
              {picked && svc.allows_quantity ? (
                <div className="flex h-11 w-full items-center justify-between rounded-xl border border-[#B18A48] bg-white px-1.5 shadow-xs dark:border-[#E2BD78] dark:bg-[#101114]">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => onUpdateQty(svc.id, -1)}
                    aria-label={`Decrease ${svc.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#641B30] hover:bg-[#F4EEE5] dark:text-[#E2BD78] dark:hover:bg-[#23242A]"
                  >
                    <Minus className="h-4 w-4" />
                  </motion.button>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={qty}
                      initial={{ y: -8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: 8, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="text-sm font-bold text-[#211A18] dark:text-[#F7F4EE]"
                    >
                      {qty}
                    </motion.span>
                  </AnimatePresence>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => onUpdateQty(svc.id, 1)}
                    aria-label={`Increase ${svc.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#641B30] hover:bg-[#F4EEE5] dark:text-[#E2BD78] dark:hover:bg-[#23242A]"
                  >
                    <Plus className="h-4 w-4" />
                  </motion.button>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onToggle(svc)}
                  className={`flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl text-xs font-bold transition ${
                    picked
                      ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                      : 'border border-[#B18A48]/55 bg-[#F4EEE5] text-[#641B30] hover:bg-[#EADBC4] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]'
                  }`}
                >
                  {picked ? 'Selected ✓' : '+ Add'}
                </motion.button>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
