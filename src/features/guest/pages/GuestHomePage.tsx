import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronRight,
  Info,
  Minus,
  PhoneCall,
  Plus,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HotelWifiCard } from '@/features/guest/components/HotelWifiCard';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { matchesServiceQuery } from '@/shared/lib/serviceSearch';
import type { ServiceCategory, ServiceItem } from '@/shared/types/domain';

const QUICK_SERVICE_KEYWORDS = ['water', 'towel', 'cleaning', 'pillow', 'tea', 'coffee'];

export function GuestHomePage() {
  const {
    session,
    guestSupabase,
    cart,
    clearCart,
    selectedServices: quickCart,
    toggleServiceSelection,
    updateServiceQty: updateQuickQty,
    clearSelectedServices,
  } = useGuestSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: categories = [], isLoading: catsLoading } = useQuery({
    queryKey: ['guest-service-categories', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data, error } = await guestSupabase!
        .from('service_categories')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ServiceCategory[];
    },
  });

  const { data: allServices = [] } = useQuery({
    queryKey: ['guest-all-services', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data, error } = await guestSupabase!
        .from('services')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_active', true)
        .eq('is_available', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ServiceItem[];
    },
  });

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const popularServices = useMemo(() => {
    const picked: ServiceItem[] = [];
    for (const kw of QUICK_SERVICE_KEYWORDS) {
      const match = allServices.find(
        (s) => s.name.toLowerCase().includes(kw) && !picked.some((p) => p.id === s.id)
      );
      if (match) picked.push(match);
      if (picked.length >= 6) break;
    }
    return picked.length > 0 ? picked : allServices.slice(0, 6);
  }, [allServices]);

  const searchResults = useMemo(() => {
    if (!search.trim()) return [];
    return allServices
      .filter((s) => matchesServiceQuery(s, search, categoryMap.get(s.category_id)?.name))
      .slice(0, 12);
  }, [search, allServices, categoryMap]);

  const toggleQuickService = (svc: ServiceItem) => {
    setSubmittedCode(null);
    toggleServiceSelection(svc);
  };

  const quickItems = Object.values(quickCart);

  const handleQuickSubmit = async () => {
    if (!session || (quickItems.length === 0 && cart.length === 0)) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/guest-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.jwt}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({
          categoryId: quickItems[0]?.service.category_id,
          items: quickItems.map((q) => ({
            serviceId: q.service.id,
            quantity: q.quantity,
            details: q.details,
          })),
          foodItems: cart.map((c) => ({
            foodItemId: c.foodItem.id,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');

      setSubmittedCode(data.request.request_code);
      clearSelectedServices();
      clearCart();
      setSearch('');
      void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
    } catch (err) {
      setSubmitError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) return null;

  return (
    <div className="space-y-5">
      {/* Global Instant Service Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-[#9A6B2F] dark:text-blue-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search water, towels, cleaning, iron, AC..."
          className="w-full rounded-2xl border border-[#E8DFD1] bg-white py-3 pl-11 pr-10 text-sm text-stone-900 placeholder-stone-400 shadow-xs transition focus:border-[#9A6B2F] focus:outline-none dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-500"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
            className="absolute right-3 top-3 rounded-full p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Instant Search Results */}
      {search.trim() && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            Matching Services ({searchResults.length})
          </p>
          {searchResults.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-white p-5 text-center text-xs text-stone-500 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-400">
              No services found for &ldquo;{search}&rdquo;. Try browsing categories below.
            </div>
          ) : (
            <div className="space-y-2">
              {searchResults.map((svc) => {
                const picked = quickCart[svc.id];
                const catName = categoryMap.get(svc.category_id)?.name;
                return (
                  <div
                    key={svc.id}
                    className={`tap-card flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                      picked
                        ? 'border-[#9A6B2F] bg-[#F5EFE6] dark:border-blue-500 dark:bg-blue-500/10'
                        : 'border-[#E8DFD1] bg-white dark:border-[#2B2E38] dark:bg-[#1C1E24]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 dark:text-slate-100">
                        {svc.name}
                      </p>
                      {catName && (
                        <p className="text-[11px] text-stone-500 dark:text-slate-400">{catName}</p>
                      )}
                    </div>

                    {picked && svc.allows_quantity ? (
                      <div className="flex items-center gap-2 rounded-xl border border-[#9A6B2F]/40 bg-white px-2 py-1 dark:border-blue-500/40 dark:bg-[#121316]">
                        <button type="button" onClick={() => updateQuickQty(svc.id, -1)} className="p-0.5">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold">{picked.quantity}</span>
                        <button type="button" onClick={() => updateQuickQty(svc.id, 1)} className="p-0.5">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleQuickService(svc)}
                        className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          picked
                            ? 'bg-stone-900 text-white dark:bg-blue-600 dark:text-white'
                            : 'border border-[#E2D9CC] bg-[#FAF7F2] text-stone-800 dark:border-[#2B2E38] dark:bg-[#242730] dark:text-blue-400'
                        }`}
                      >
                        {picked ? 'Selected' : '+ Request'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Toast Card after Quick Request */}
      {submittedCode && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xs">
              <p className="font-bold">Request {submittedCode} Submitted!</p>
              <p>Our team has been notified for Suite {session.room.room_number}.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/g/requests')}
            className="shrink-0 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white"
          >
            Track
          </button>
        </div>
      )}

      {submitError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {submitError}
        </div>
      )}

      {/* Quick Request Chips (1-Tap Popular Essentials) */}
      {!search.trim() && popularServices.length > 0 && (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-stone-600 dark:text-slate-400">
              Quick Essentials
            </h2>
            <Link to="/g/services" className="text-xs font-semibold text-[#9A6B2F] dark:text-blue-400">
              Browse all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {popularServices.map((svc) => {
              const picked = quickCart[svc.id];
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => toggleQuickService(svc)}
                  className={`tap-card flex items-center justify-between gap-2 rounded-2xl border p-3 text-left ${
                    picked
                      ? 'border-[#9A6B2F] bg-[#F5EFE6] dark:border-blue-500 dark:bg-blue-500/10'
                      : 'border-[#E8DFD1] bg-white dark:border-[#2B2E38] dark:bg-[#1C1E24]'
                  }`}
                >
                  <span className="line-clamp-2 text-xs font-semibold text-stone-900 dark:text-slate-100">
                    {svc.name}
                  </span>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      picked
                        ? 'bg-stone-900 text-white dark:bg-blue-600 dark:text-white'
                        : 'bg-[#F3ECE1] text-[#9A6B2F] dark:bg-blue-500/15 dark:text-blue-400'
                    }`}
                  >
                    {picked ? picked.quantity : '+'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Submit Bar when items selected on Home */}
      {(quickItems.length > 0 || cart.length > 0) && (
        <div className="rounded-2xl border border-[#9A6B2F]/40 bg-[#F5EFE6] p-3.5 shadow-sm dark:border-blue-500/30 dark:bg-[#1C1E24]">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {quickItems.map(({ service, quantity }) => (
              <span
                key={service.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 dark:bg-[#242730] dark:text-blue-400"
              >
                {service.name} × {quantity}
                {service.allows_quantity ? (
                  <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateQuickQty(service.id, -1)}
                      aria-label={`Decrease ${service.name}`}
                      className="rounded-full bg-[#F3ECE1] px-1.5 text-[10px] dark:bg-[#121316]"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => updateQuickQty(service.id, 1)}
                      aria-label={`Increase ${service.name}`}
                      className="rounded-full bg-[#F3ECE1] px-1.5 text-[10px] dark:bg-[#121316]"
                    >
                      +
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleQuickService(service)}
                    aria-label={`Remove ${service.name}`}
                    className="rounded-full bg-[#F3ECE1] px-1.5 text-[10px] dark:bg-[#121316]"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
            {cart.map(({ foodItem, quantity }) => (
              <span
                key={foodItem.id}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 dark:bg-[#242730] dark:text-emerald-400"
              >
                {foodItem.name} × {quantity} (Dining)
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void handleQuickSubmit()}
            disabled={submitting}
            className="gold-cta flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-[#FAF7F2] dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting
              ? 'Submitting...'
              : `Submit ${quickItems.length + cart.length} Item(s) in One Request`}
          </button>
        </div>
      )}

      {/* 1-Tap Hotel Wi-Fi Connect */}
      <HotelWifiCard />

      {/* Dynamic Service Categories (Clean 2-Column Grid) */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-stone-600 dark:text-slate-400">
            Browse by Category
          </h2>
          <Link to="/g/services" className="text-xs font-semibold text-[#9A6B2F] dark:text-blue-400">
            All services
          </Link>
        </div>

        {catsLoading ? (
          <p className="text-sm text-stone-500 dark:text-slate-400">Loading services...</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/g/services/${cat.slug}`}
                className="tap-card flex flex-col justify-between rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3ECE1] text-[#9A6B2F] dark:bg-blue-500/15 dark:text-blue-400">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <ChevronRight className="h-4 w-4 text-stone-400 dark:text-slate-500" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-bold text-stone-900 dark:text-slate-100">{cat.name}</p>
                  {cat.description && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-stone-500 dark:text-slate-400">
                      {cat.description}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Hotel Info & Contact Reception */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/g/info"
          className="tap-card flex items-center gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
        >
          <Info className="h-5 w-5 shrink-0 text-stone-600 dark:text-slate-300" />
          <div>
            <p className="text-xs font-bold text-stone-900 dark:text-slate-100">Hotel Info</p>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">Wi-Fi &amp; Timings</p>
          </div>
        </Link>

        <Link
          to="/g/contact"
          className="tap-card flex items-center gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
        >
          <PhoneCall className="h-5 w-5 shrink-0 text-[#9A6B2F] dark:text-blue-400" />
          <div>
            <p className="text-xs font-bold text-stone-900 dark:text-slate-100">Contact Reception</p>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">Quick front desk</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
