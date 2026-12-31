import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatedSearchBar } from '@/features/guest/components/AnimatedSearchBar';
import { DiningCategoryRail } from '@/features/guest/components/DiningCategoryRail';
import { DishCard } from '@/features/guest/components/DishCard';
import { FloatingActionBar } from '@/features/guest/components/FloatingActionBar';
import { PremiumBottomSheet } from '@/features/guest/components/PremiumBottomSheet';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { formatCurrency } from '@/shared/lib/formatters';
import type { FoodCategory, FoodItem } from '@/shared/types/domain';

export function GuestDiningPage() {
  const {
    session,
    guestSupabase,
    cart,
    addToCart,
    setCartQuantity,
    cartCount,
    cartSubtotal,
    selectedServices,
    serviceSelectionCount,
  } = useGuestSession();
  const navigate = useNavigate();

  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non_veg'>('all');
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['guest-food-categories', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data } = await guestSupabase!
        .from('food_categories')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_active', true)
        .order('sort_order');
      return (data as FoodCategory[] | null) ?? [];
    },
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['guest-food-items', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data } = await guestSupabase!
        .from('food_items')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_visible', true)
        .order('name');
      return (data as FoodItem[] | null) ?? [];
    },
  });

  const currency = session?.hotel.currency_code ?? 'INR';

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (selectedCat !== 'all' && item.category_id !== selectedCat) return false;
      if (dietFilter === 'veg' && item.dietary_type !== 'veg' && item.dietary_type !== 'vegan') {
        return false;
      }
      if (dietFilter === 'non_veg' && item.dietary_type !== 'non_veg' && item.dietary_type !== 'egg') {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          (item.description ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, selectedCat, dietFilter, search]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => items.some((i) => i.category_id === c.id)),
    [categories, items]
  );

  const dishSuggestions = useMemo(() => {
    const names = items.slice(0, 6).map((i) => i.name);
    return names.length > 0 ? names : ['Poha', 'Masala Chai', 'Sandwich', 'Biryani'];
  }, [items]);

  const getQty = (id: string) => cart.find((c) => c.foodItem.id === id)?.quantity ?? 0;

  const hasSelection = cartCount > 0 || serviceSelectionCount > 0;
  const serviceList = Object.values(selectedServices);

  const floatingTitle =
    cartCount > 0 && serviceSelectionCount > 0
      ? `${cartCount} dish + ${serviceSelectionCount} service${serviceSelectionCount > 1 ? 's' : ''}`
      : cartCount > 0
        ? `${cartCount} item${cartCount > 1 ? 's' : ''} • ${formatCurrency(cartSubtotal, currency)}`
        : `${serviceSelectionCount} service${serviceSelectionCount > 1 ? 's' : ''} selected`;

  const floatingSubtitle =
    cartCount > 0
      ? cart.map((c) => `${c.foodItem.name} × ${c.quantity}`).join(', ')
      : serviceList.map((s) => `${s.service.name} × ${s.quantity}`).join(', ');

  return (
    <div className="space-y-4 pb-20">
      {/* Animated Dining Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#521526] via-[#681C31] to-[#2B0913] p-5 text-[#FAF7F0] shadow-md"
      >
        <img
          src="/assets/hero-dining.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF68]">
              Kitchen &amp; Culinary
            </p>
            <h1 className="mt-1 font-serif text-xl font-bold text-white">In-Room Dining</h1>
            <p className="mt-0.5 text-xs text-white/80">
              Freshly prepared for Suite {session?.room.room_number}
            </p>
          </div>

          <div
            role="group"
            aria-label="Dietary filter"
            className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/30 p-1 backdrop-blur-xs"
          >
            <button
              type="button"
              onClick={() => setDietFilter('all')}
              className={`min-h-[30px] rounded-full px-3 text-xs font-bold transition ${
                dietFilter === 'all'
                  ? 'bg-[#D4AF68] text-[#121214] shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setDietFilter((prev) => (prev === 'veg' ? 'all' : 'veg'))}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
                dietFilter === 'veg'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-white/70" />
              Veg
            </button>
            <button
              type="button"
              onClick={() => setDietFilter((prev) => (prev === 'non_veg' ? 'all' : 'non_veg'))}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${
                dietFilter === 'non_veg'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-rose-400 ring-1 ring-white/70" />
              Non-Veg
            </button>
          </div>
        </div>
      </motion.div>

      <AnimatedSearchBar
        value={search}
        onChange={setSearch}
        suggestions={dishSuggestions}
        tone="surface"
      />

      <DiningCategoryRail
        categories={visibleCategories}
        selectedCat={selectedCat}
        onSelect={setSelectedCat}
      />

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-[#E8DFD1] bg-white/80 dark:border-[#2B2E38] dark:bg-[#1A1B20]"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E8DED2] bg-white p-8 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
          <UtensilsCrossed className="mx-auto mb-2 h-7 w-7 text-[#665E59] dark:text-[#B9BBC5]" />
          <p className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
            No dishes match your filter
          </p>
          <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
            Try clearing your search or switching dietary/category filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setDietFilter('all');
              setSearch('');
            }}
            className="mt-4 min-h-[42px] rounded-xl border border-[#E8DED2] px-4 py-2 text-xs font-bold text-[#641B30] dark:border-[#34353D] dark:text-[#E2BD78]"
          >
            Show All Dishes
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item, idx) => (
            <DishCard
              key={item.id}
              item={item}
              currency={currency}
              quantity={getQty(item.id)}
              onAdd={addToCart}
              index={idx}
            />
          ))}
        </div>
      )}

      <FloatingActionBar
        visible={hasSelection}
        variant="cart"
        title={floatingTitle}
        subtitle={floatingSubtitle}
        ctaLabel="View Cart"
        onAction={() => setSheetOpen(true)}
      />

      <PremiumBottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Your Dining & Service Cart"
        subtitle={`Suite ${session?.room.room_number} • Offline settlement`}
      >
        <div className="space-y-4">
          {cart.length > 0 && (
            <div className="divide-y divide-[#E7DFD3] rounded-2xl border border-[#E7DFD3] bg-white px-3.5 dark:divide-[#2B2E38] dark:border-[#2B2E38] dark:bg-[#121214]">
              {cart.map(({ foodItem, quantity }) => (
                <div key={foodItem.id} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-stone-900 dark:text-slate-100">
                      {foodItem.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      {formatCurrency(Number(foodItem.price), currency)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#E2D9CC] px-2 py-1 dark:border-[#2B2E38]">
                      <button type="button" onClick={() => addToCart(foodItem, -1)}>
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-4 text-center text-xs font-bold">{quantity}</span>
                      <button type="button" onClick={() => addToCart(foodItem, 1)}>
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCartQuantity(foodItem.id, 0)}
                      className="p-1 text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {serviceList.length > 0 && (
            <div className="rounded-2xl border border-[#E7DFD3] bg-white px-3.5 py-2.5 text-xs text-stone-600 dark:border-[#2B2E38] dark:bg-[#121214] dark:text-slate-300">
              <span className="font-bold text-[#521526] dark:text-[#D4AF68]">
                {serviceList.length} Room Service(s) also included:
              </span>{' '}
              {serviceList.map((s) => `${s.service.name} × ${s.quantity}`).join(', ')}
            </div>
          )}

          {cart.length > 0 && (
            <div className="flex items-center justify-between text-sm font-bold text-stone-900 dark:text-slate-50">
              <span>Dining Subtotal</span>
              <span>{formatCurrency(cartSubtotal, currency)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              navigate('/g/dining/cart');
            }}
            className="gold-cta flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#521526] py-3 text-sm font-bold text-[#FAF7F0] dark:bg-[#D4AF68] dark:text-[#121214]"
          >
            Review &amp; Submit
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </PremiumBottomSheet>
    </div>
  );
}
