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
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            className={`tap-card flex w-[132px] shrink-0 snap-start flex-col justify-between rounded-2xl border p-3 shadow-xs ${
              picked
                ? 'border-[#D4AF68] bg-[#FAF2E3] dark:border-[#D4AF68] dark:bg-[#221D15]'
                : 'border-[#E8DFD1] bg-white dark:border-[#2B2E38] dark:bg-[#1A1B20]'
            }`}
          >
            <button
              type="button"
              onClick={() => onToggle(svc)}
              className="flex flex-col items-center text-center focus:outline-none"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FAF7F0] p-1.5 shadow-inner dark:bg-[#121214]">
                {getQuickEssentialIllustration(svc.name, 'h-12 w-12')}
              </div>
              <p className="mt-2 line-clamp-2 min-h-[32px] text-xs font-semibold leading-snug text-stone-900 dark:text-slate-100">
                {svc.name}
              </p>
            </button>

            <div className="mt-2.5 flex justify-center">
              {picked && svc.allows_quantity ? (
                <div className="flex h-9 w-full items-center justify-between rounded-xl border border-[#D4AF68] bg-white px-2 shadow-xs dark:bg-[#121214]">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => onUpdateQty(svc.id, -1)}
                    aria-label={`Decrease ${svc.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#521526] hover:bg-[#FAF7F0] dark:text-[#D4AF68] dark:hover:bg-[#1F2026]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </motion.button>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={qty}
                      initial={{ y: -8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: 8, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="text-xs font-bold text-stone-900 dark:text-slate-50"
                    >
                      {qty}
                    </motion.span>
                  </AnimatePresence>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => onUpdateQty(svc.id, 1)}
                    aria-label={`Increase ${svc.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#521526] hover:bg-[#FAF7F0] dark:text-[#D4AF68] dark:hover:bg-[#1F2026]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onToggle(svc)}
                  className={`flex h-9 w-full items-center justify-center gap-1 rounded-xl text-xs font-bold transition ${
                    picked
                      ? 'bg-[#521526] text-[#FAF7F0] dark:bg-[#D4AF68] dark:text-[#121214]'
                      : 'border border-[#D4AF68]/60 bg-[#FAF7F0] text-[#521526] hover:bg-[#F3E9D6] dark:border-[#D4AF68]/40 dark:bg-[#23201B] dark:text-[#D4AF68]'
                  }`}
                >
                  {picked ? 'Added ✓' : '+ Add'}
                </motion.button>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
