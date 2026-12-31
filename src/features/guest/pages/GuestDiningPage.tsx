import { useQuery } from '@tanstack/react-query';
import { Minus, Plus, Search, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { formatCurrency } from '@/shared/lib/formatters';
import type { DietaryType, FoodCategory, FoodItem } from '@/shared/types/domain';

const DIET_DOT: Record<DietaryType, string> = {
  veg: 'border-emerald-600 text-emerald-600',
  non_veg: 'border-rose-600 text-rose-600',
  vegan: 'border-teal-600 text-teal-600',
  egg: 'border-amber-600 text-amber-600',
};

export function GuestDiningPage() {
  const { session, guestSupabase, cart, addToCart, cartCount, cartSubtotal, serviceSelectionCount } =
    useGuestSession();
  const currency = session?.hotel.currency_code ?? 'INR';

  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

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
      const { data, error } = await guestSupabase!
        .from('food_items')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_visible', true)
        .order('sort_order');
      if (error) throw error;
      return data as FoodItem[];
    },
  });

  const filtered = items.filter((item) => {
    if (selectedCat !== 'all' && item.category_id !== selectedCat) return false;
    if (vegOnly && item.dietary_type !== 'veg' && item.dietary_type !== 'vegan') return false;
    if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const getQty = (id: string) => cart.find((c) => c.foodItem.id === id)?.quantity ?? 0;

  return (
    <div className="space-y-4 pb-16">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">In-Room Dining</h1>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Freshly prepared &amp; delivered to Suite {session?.room.room_number}
          </p>
        </div>
        <button
          onClick={() => setVegOnly((v) => !v)}
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            vegOnly
              ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-[#E2D9CC] bg-white text-stone-600 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-300'
          }`}
        >
          Veg Only
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400 dark:text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search dishes, beverages..."
          className="w-full rounded-2xl border border-[#E7DFD3] bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder-stone-400 focus:border-[#9A6B2F] focus:outline-none dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-500"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCat('all')}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            selectedCat === 'all'
              ? 'bg-stone-900 text-[#FAF7F2] dark:bg-blue-600 dark:text-white'
              : 'border border-[#E7DFD3] bg-white text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-300'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCat(cat.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              selectedCat === cat.id
                ? 'bg-stone-900 text-[#FAF7F2] dark:bg-blue-600 dark:text-white'
                : 'border border-[#E7DFD3] bg-white text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-300'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-stone-500 dark:text-slate-400">Loading menu...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E2D9CC] bg-white p-8 text-center text-sm text-stone-500 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-400">
          No dishes match your filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const qty = getQty(item.id);
            return (
              <div
                key={item.id}
                className="tap-card flex gap-3.5 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-24 w-24 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-[#F3ECE1] text-stone-400 dark:bg-[#242730] dark:text-slate-500">
                    <UtensilsCrossed className="h-6 w-6" />
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-3 w-3 rounded-xs border-2 ${DIET_DOT[item.dietary_type]}`}
                      />
                      <h3 className="text-sm font-bold text-stone-900 dark:text-slate-100">{item.name}</h3>
                    </div>
                    {item.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-stone-500 dark:text-slate-400">{item.description}</p>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-stone-900 dark:text-slate-100">
                      {formatCurrency(Number(item.price), currency)}
                    </span>

                    {!item.is_available ? (
                      <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Unavailable</span>
                    ) : qty === 0 ? (
                      <button
                        onClick={() => addToCart(item, 1)}
                        className="rounded-xl bg-stone-900 px-3.5 py-1.5 text-xs font-bold text-[#FAF7F2] hover:bg-stone-800 dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500"
                      >
                        Add
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-[#9A6B2F] bg-[#F3ECE1] px-2 py-1 dark:border-blue-500/40 dark:bg-[#121316]">
                        <button onClick={() => addToCart(item, -1)} className="p-0.5 text-stone-900 dark:text-slate-100">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold text-stone-900 dark:text-slate-100">{qty}</span>
                        <button onClick={() => addToCart(item, 1)} className="p-0.5 text-stone-900 dark:text-slate-100">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(cartCount > 0 || serviceSelectionCount > 0) && (
        <Link
          to="/g/dining/cart"
          className="fixed bottom-20 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between rounded-2xl bg-slate-900 px-5 py-3.5 text-white shadow-2xl dark:border dark:border-[#2B2E38] dark:bg-[#1C1E24]"
        >
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-amber-400 dark:text-blue-400" />
            <span className="text-sm font-semibold">
              {cartCount > 0 && serviceSelectionCount > 0
                ? `${cartCount} dish + ${serviceSelectionCount} service${serviceSelectionCount > 1 ? 's' : ''}`
                : cartCount > 0
                  ? `${cartCount} item${cartCount > 1 ? 's' : ''} • ${formatCurrency(cartSubtotal, currency)}`
                  : `${serviceSelectionCount} service${serviceSelectionCount > 1 ? 's' : ''} selected`}
            </span>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400 dark:text-blue-400">
            Review &amp; Submit →
          </span>
        </Link>
      )}
    </div>
  );
}
