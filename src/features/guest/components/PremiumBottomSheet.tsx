import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

interface PremiumBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function PremiumBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: PremiumBottomSheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-[#E7DFD3] bg-[#FAF7F0] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-stone-900 shadow-2xl sm:rounded-3xl dark:border-[#2B2E38] dark:bg-[#1A1B20] dark:text-slate-100"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300 sm:hidden dark:bg-slate-600" />

            <div className="flex items-start justify-between gap-3 border-b border-[#E7DFD3] pb-3.5 dark:border-[#2B2E38]">
              <div>
                <h3 className="font-serif text-lg font-bold text-stone-900 dark:text-slate-50">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-stone-500 dark:text-slate-400">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sheet"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2D9CC] bg-white text-stone-600 hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#24262E] dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
