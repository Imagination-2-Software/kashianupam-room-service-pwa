import { motion } from 'framer-motion';
import { UtensilsCrossed } from 'lucide-react';
import type { FoodCategory } from '@/shared/types/domain';

interface DiningCategoryRailProps {
  categories: FoodCategory[];
  selectedCat: string;
  onSelect: (categoryId: string) => void;
}

export function DiningCategoryRail({
  categories,
  selectedCat,
  onSelect,
}: DiningCategoryRailProps) {
  return (
    <div className="sticky top-[61px] z-20 -mx-4 border-b border-[#E8DFD1]/80 bg-[#FAF7F0]/95 px-4 py-2.5 backdrop-blur-md dark:border-[#2B2E38] dark:bg-[#121214]/95">
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => onSelect('all')}
          className={`relative flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition ${
            selectedCat === 'all'
              ? 'border-[#521526] bg-[#521526] text-[#FAF7F0] shadow-xs dark:border-[#D4AF68] dark:bg-[#D4AF68] dark:text-[#121214]'
              : 'border-[#E7DFD3] bg-white text-stone-700 dark:border-[#2B2E38] dark:bg-[#1A1B20] dark:text-slate-300'
          }`}
        >
          <UtensilsCrossed className="h-3.5 w-3.5" />
          <span>All Menu</span>
        </button>

        {categories.map((cat) => {
          const active = selectedCat === cat.id;
          return (
            <motion.button
              key={cat.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelect(cat.id)}
              className={`relative flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'border-[#521526] bg-[#521526] text-[#FAF7F0] shadow-xs dark:border-[#D4AF68] dark:bg-[#D4AF68] dark:text-[#121214]'
                  : 'border-[#E7DFD3] bg-white text-stone-700 dark:border-[#2B2E38] dark:bg-[#1A1B20] dark:text-slate-300'
              }`}
            >
              <span>{cat.name}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
