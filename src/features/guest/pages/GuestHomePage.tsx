import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Info,
  Minus,
  PhoneCall,
  Plus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdaptiveHeader } from '@/features/guest/components/AdaptiveHeader';
import { FloatingActionBar } from '@/features/guest/components/FloatingActionBar';
import { HotelWifiCard } from '@/features/guest/components/HotelWifiCard';
import { QuickEssentialsRail } from '@/features/guest/components/QuickEssentialsRail';
import { ServiceCategoryCard } from '@/features/guest/components/ServiceCategoryCard';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { matchesServiceQuery } from '@/shared/lib/serviceSearch';
import type { ServiceCategory, ServiceItem } from '@/shared/types/domain';

const QUICK_SERVICE_KEYWORDS = ['water', 'towel', 'cleaning', 'pillow', 'tea', 'coffee'];

export function GuestHomePage() {
  const {
    session,
    guestSupabase,
    cart,
    cartCount,
    clearCart,
    selectedServices: quickCart,
    toggleServiceSelection,
    updateServiceQty: updateQuickQty,
    clearSelectedServices,
  } = useGuestSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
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

  const searchSuggestions = useMemo(() => {
    const names = popularServices.map((s) => s.name);
    return names.length > 0
      ? names
      : ['Drinking Water', 'Fresh Towels', 'Room Cleaning', 'Coffee', 'Extra Pillow', 'AC Repair'];
  }, [popularServices]);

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

  const handleHeroNavigate = (target: string) => {
    if (target.startsWith('/g/services/')) {
      const targetSlug = target.replace('/g/services/', '');
      const found = categories.find(
        (c) => c.slug === targetSlug || c.slug.includes(targetSlug.split('-')[0])
      );
      navigate(found ? `/g/services/${found.slug}` : '/g/services');
      return;
    }
    navigate(target);
  };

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

  const totalSelectedCount = quickItems.length + cartCount;
  const floatingTitle =
    quickItems.length > 0 && cartCount > 0
      ? `${quickItems.length} Service(s) + ${cartCount} Dining`
      : quickItems.length > 0
        ? `${quickItems.length} Service${quickItems.length > 1 ? 's' : ''} Selected`
        : `${cartCount} Dining Item${cartCount > 1 ? 's' : ''} Selected`;

  const floatingSubtitle = [
    ...quickItems.map((q) => `${q.service.name} × ${q.quantity}`),
    ...cart.map((c) => `${c.foodItem.name} × ${c.quantity}`),
  ].join(', ');

  return (
    <div className="pb-6">
      <AdaptiveHeader
        hotelName={session.hotel.name}
        logoUrl={session.hotel.logo_url}
        roomNumber={session.room.room_number}
        isHome
        activeSlideIndex={activeSlideIndex}
        onSlideChange={setActiveSlideIndex}
        onHeroNavigate={handleHeroNavigate}
        homeSearch={search}
        onHomeSearchChange={setSearch}
        searchSuggestions={searchSuggestions}
      />

      <div className="space-y-5 px-4 pt-2">
        {/* Instant Search Results */}
        {search.trim() && (
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Matching Services ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-white p-5 text-center text-xs text-stone-500 dark:border-[#2B2E38] dark:bg-[#1A1B20] dark:text-slate-400">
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
                          ? 'border-[#D4AF68] bg-[#FAF2E3] dark:border-[#D4AF68] dark:bg-[#221D15]'
                          : 'border-[#E8DFD1] bg-white dark:border-[#2B2E38] dark:bg-[#1A1B20]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 dark:text-slate-100">
                          {svc.name}
                        </p>
                        {catName && (
                          <p className="text-[11px] text-stone-500 dark:text-slate-400">
                            {catName}
                          </p>
                        )}
                      </div>

                      {picked && svc.allows_quantity ? (
                        <div className="flex items-center gap-2 rounded-xl border border-[#D4AF68] bg-white px-2 py-1 dark:bg-[#121214]">
                          <button
                            type="button"
                            onClick={() => updateQuickQty(svc.id, -1)}
                            className="p-1 text-[#521526] dark:text-[#D4AF68]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-4 text-center text-xs font-bold">
                            {picked.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuickQty(svc.id, 1)}
                            className="p-1 text-[#521526] dark:text-[#D4AF68]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleQuickService(svc)}
                          className={`min-h-[36px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                            picked
                              ? 'bg-[#521526] text-white dark:bg-[#D4AF68] dark:text-[#121214]'
                              : 'border border-[#D4AF68]/50 bg-[#FAF7F0] text-[#521526] dark:border-[#2B2E38] dark:bg-[#24262E] dark:text-[#D4AF68]'
                          }`}
                        >
                          {picked ? 'Selected ✓' : '+ Request'}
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

        {/* Quick Essentials Horizontal 3D Rail */}
        {!search.trim() && popularServices.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-stone-600 dark:text-slate-400">
                Quick Essentials
              </h2>
              <Link
                to="/g/services"
                className="text-xs font-bold text-[#521526] dark:text-[#D4AF68]"
              >
                Browse all →
              </Link>
            </div>
            <QuickEssentialsRail
              services={popularServices}
              selectedMap={quickCart}
              onToggle={toggleQuickService}
              onUpdateQty={updateQuickQty}
            />
          </section>
        )}

        {/* 1-Tap Hotel Wi-Fi Connect */}
        <HotelWifiCard />

        {/* Dynamic Service Categories (2-Column 3D Illustrated Grid) */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-stone-600 dark:text-slate-400">
              Concierge &amp; Services
            </h2>
            <Link
              to="/g/services"
              className="text-xs font-bold text-[#521526] dark:text-[#D4AF68]"
            >
              All services
            </Link>
          </div>

          {catsLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 animate-pulse rounded-2xl border border-[#E8DFD1] bg-white/70 dark:border-[#2B2E38] dark:bg-[#1A1B20]"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {categories.map((cat, idx) => (
                <ServiceCategoryCard key={cat.id} category={cat} index={idx} />
              ))}
            </div>
          )}
        </section>

        {/* Hotel Info & Contact Reception */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/g/info"
            className="tap-card flex items-center gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1A1B20]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF3E6] text-[#521526] dark:bg-[#23201B] dark:text-[#D4AF68]">
              <Info className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-stone-900 dark:text-slate-100">Hotel Info</p>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">Wi-Fi &amp; Timings</p>
            </div>
          </Link>

          <Link
            to="/g/contact"
            className="tap-card flex items-center gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-xs dark:border-[#2B2E38] dark:bg-[#1A1B20]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7EEF1] text-[#521526] dark:bg-[#23201B] dark:text-[#D4AF68]">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-stone-900 dark:text-slate-100">
                Contact Reception
              </p>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">Quick front desk</p>
            </div>
          </Link>
        </div>
      </div>

      <FloatingActionBar
        visible={totalSelectedCount > 0}
        title={floatingTitle}
        subtitle={floatingSubtitle}
        ctaLabel={submitting ? 'Sending...' : 'Submit Request'}
        onAction={() => void handleQuickSubmit()}
        disabled={submitting}
      />
    </div>
  );
}
