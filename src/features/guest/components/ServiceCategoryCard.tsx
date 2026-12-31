import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCategoryIllustration } from '@/features/guest/components/LuxuryIllustrations';
import type { ServiceCategory } from '@/shared/types/domain';

const TINT_VARIANTS = [
  'bg-gradient-to-br from-[#FAF3E6] to-[#FFFFFF] dark:from-[#1E1B16] dark:to-[#18191E]',
  'bg-gradient-to-br from-[#F7EEF1] to-[#FFFFFF] dark:from-[#21171B] dark:to-[#18191E]',
  'bg-gradient-to-br from-[#EEF5F3] to-[#FFFFFF] dark:from-[#141F1D] dark:to-[#18191E]',
  'bg-gradient-to-br from-[#EEF2F7] to-[#FFFFFF] dark:from-[#151B26] dark:to-[#18191E]',
];

interface ServiceCategoryCardProps {
  category: ServiceCategory;
  index: number;
}

export function ServiceCategoryCard({ category, index }: ServiceCategoryCardProps) {
  const tint = TINT_VARIANTS[index % TINT_VARIANTS.length];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.28), ease: [0.22, 1, 0.36, 1] }}
    >
      <Link
        to={`/g/services/${category.slug}`}
        className={`tap-card flex h-full flex-col justify-between rounded-2xl border border-[#E8DFD1] p-3.5 shadow-xs dark:border-[#2B2E38] ${tint}`}
      >
        <div className="flex items-start justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 p-1 shadow-xs dark:bg-[#121214]/90">
            {getCategoryIllustration(category.name, category.slug, 'h-10 w-10')}
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/5 text-stone-500 dark:bg-white/5 dark:text-slate-400">
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="mt-3">
          <p className="text-[13px] font-bold leading-snug text-stone-900 dark:text-slate-100">
            {category.name}
          </p>
          {category.description && (
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-stone-500 dark:text-slate-400">
              {category.description}
            </p>
          )}
        </div>
      </Link>
    </motion.div>
  );
}
