import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, UtensilsCrossed } from 'lucide-react';
import { formatCurrency } from '@/shared/lib/formatters';
import type { FoodItem } from '@/shared/types/domain';

const DIET_DOT: Record<FoodItem['dietary_type'], string> = {
  veg: 'border-emerald-600 text-emerald-600',
  non_veg: 'border-rose-600 text-rose-600',
  egg: 'border-amber-600 text-amber-600',
  vegan: 'border-emerald-700 text-emerald-700',
};

interface DishCardProps {
  item: FoodItem;
  currency: string;
  quantity: number;
  onAdd: (item: FoodItem, delta: number) => void;
  index?: number;
}

export function DishCard({
  item,
  currency,
  quantity,
  onAdd,
  index = 0,
}: DishCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.2), ease: [0.22, 1, 0.36, 1] }}
      className="tap-card flex gap-3.5 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1A1B20]"
    >
      {item.image_url ? (
        <img
          src={item.image_url}
          alt={item.name}
          loading="lazy"
          className="h-24 w-24 shrink-0 rounded-xl object-cover shadow-xs"
        />
      ) : (
        <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#F7EFE2] to-[#EFE1C6] text-[#521526]/70 dark:from-[#23201B] dark:to-[#181715] dark:text-[#D4AF68]">
          <UtensilsCrossed className="h-6 w-6" />
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs border-2 ${DIET_DOT[item.dietary_type]}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
            </span>
            <h3 className="text-sm font-bold text-stone-900 dark:text-slate-100">
              {item.name}
            </h3>
          </div>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500 dark:text-slate-400">
              {item.description}
            </p>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-sm font-bold text-stone-900 dark:text-slate-50">
            {formatCurrency(Number(item.price), currency)}
          </span>

          {!item.is_available ? (
            <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
              Unavailable
            </span>
          ) : quantity === 0 ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onAdd(item, 1)}
              className="min-h-[36px] rounded-xl bg-[#521526] px-4 py-1.5 text-xs font-bold text-[#FAF7F0] shadow-xs transition hover:bg-[#6A1D32] dark:bg-[#D4AF68] dark:text-[#121214]"
            >
              + Add
            </motion.button>
          ) : (
            <div className="flex h-9 items-center gap-2.5 rounded-xl border border-[#D4AF68] bg-[#FAF2E3] px-2.5 dark:border-[#D4AF68] dark:bg-[#121214]">
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => onAdd(item, -1)}
                aria-label={`Decrease ${item.name}`}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[#521526] dark:text-[#D4AF68]"
              >
                <Minus className="h-3.5 w-3.5" />
              </motion.button>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={quantity}
                  initial={{ y: -8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 8, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="min-w-4 text-center text-xs font-bold text-stone-900 dark:text-slate-50"
                >
                  {quantity}
                </motion.span>
              </AnimatePresence>
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => onAdd(item, 1)}
                aria-label={`Increase ${item.name}`}
                className="flex h-6 w-6 items-center justify-center rounded-md text-[#521526] dark:text-[#D4AF68]"
              >
                <Plus className="h-3.5 w-3.5" />
              </motion.button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
