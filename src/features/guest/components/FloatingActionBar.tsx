import { AnimatePresence, motion } from 'framer-motion';
import { Send, ShoppingBag } from 'lucide-react';

interface FloatingActionBarProps {
  visible: boolean;
  title: string;
  subtitle: string;
  ctaLabel: string;
  onAction: () => void;
  disabled?: boolean;
  variant?: 'request' | 'cart';
}

export function FloatingActionBar({
  visible,
  title,
  subtitle,
  ctaLabel,
  onAction,
  disabled = false,
  variant = 'request',
}: FloatingActionBarProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 28, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="fixed bottom-[82px] left-1/2 z-30 flex w-[calc(100%-1.5rem)] max-w-[488px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[#D4AF68]/45 bg-[#521526] px-4 py-3 text-[#FAF7F0] shadow-[0_14px_34px_rgba(28,12,16,0.38)] dark:border-[#D4AF68]/40 dark:bg-[#1C1C22] dark:shadow-[0_14px_34px_rgba(0,0,0,0.65)]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#D4AF68]">
              {variant === 'cart' ? (
                <ShoppingBag className="h-4 w-4" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#F3D79B]">{title}</p>
              <p className="truncate text-[11px] text-white/80 dark:text-slate-300">
                {subtitle}
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onAction}
            disabled={disabled}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#D4AF68] px-3.5 py-2 text-xs font-bold text-[#1C120A] shadow-sm transition hover:bg-[#E2C282] disabled:opacity-60"
          >
            {ctaLabel}
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
