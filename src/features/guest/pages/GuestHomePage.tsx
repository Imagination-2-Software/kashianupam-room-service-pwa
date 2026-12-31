import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Info,
  Minus,
  PhoneCall,
  Plus,
  UtensilsCrossed,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdaptiveHeader } from '@/features/guest/components/AdaptiveHeader';
import { FloatingActionBar } from '@/features/guest/components/FloatingActionBar';
import { HotelWifiCard } from '@/features/guest/components/HotelWifiCard';
import { QuickEssentialsRail } from '@/features/guest/components/QuickEssentialsRail';
import { ServiceCategoryCard } from '@/features/guest/components/ServiceCategoryCard';
import { ServiceReviewSheet } from '@/features/guest/components/ServiceReviewSheet';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { formatCurrency } from '@/shared/lib/formatters';
import { scoreServiceQuery } from '@/shared/lib/serviceSearch';
import type { FoodItem, ServiceCategory, ServiceItem } from '@/shared/types/domain';

const QUICK_SERVICE_KEYWORDS = ['water', 'towel', 'cleaning', 'pillow', 'tea', 'coffee'];

export function GuestHomePage() {
  const {
    session,
    guestSupabase,
    selectedServices: quickCart,
    toggleServiceSelection,
    updateServiceQty: updateQuickQty,
    clearSelectedServices,
  } = useGuestSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [notes, setNotes] = useState('');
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

  const { data: foodItems = [] } = useQuery({
    queryKey: ['guest-food-items', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id && search.trim().length > 0),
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

  const serviceSearchResults = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    return allServices
      .map((s) => ({
        svc: s,
        score: scoreServiceQuery(s, q, categoryMap.get(s.category_id)?.name),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.svc);
  }, [search, allServices, categoryMap]);

  const diningSearchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return foodItems
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.description ?? '').toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [search, foodItems]);

  const infoSearchMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const entries = [
      { title: 'Hotel Wi-Fi & Password', keywords: 'wifi wi-fi internet password net', to: '/g/info' },
      { title: 'Check-In & Check-Out Timings', keywords: 'check-in checkout time timing', to: '/g/info' },
      { title: 'Contact Reception / Front Desk', keywords: 'reception front desk call whatsapp help', to: '/g/contact' },
    ];
    return entries.filter((e) => e.keywords.includes(q) || e.title.toLowerCase().includes(q));
  }, [search]);

  const toggleQuickService = (svc: ServiceItem) => {
    setSubmittedCode(null);
    toggleServiceSelection(svc);
  };

  const quickItems = Object.values(quickCart);
  const totalQty = quickItems.reduce((sum, s) => sum + s.quantity, 0);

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
    if (!session || quickItems.length === 0 || submitting) return;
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
          specialInstructions: notes.trim() || null,
          items: quickItems.map((q) => ({
            serviceId: q.service.id,
            quantity: q.quantity,
            details: q.details,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');

      setSubmittedCode(data.request.request_code);
      clearSelectedServices();
      setNotes('');
      setSearch('');
      void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
    } catch (err) {
      setSubmitError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) return null;

  const hasAnySearchResults =
    serviceSearchResults.length > 0 ||
    diningSearchResults.length > 0 ||
    infoSearchMatches.length > 0;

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

      <div className="space-y-5 px-4 pt-3">
        {/* Grouped Instant Search Results (Room Services, Dining, Hotel Info) */}
        {search.trim() && (
          <div className="space-y-4">
            {!hasAnySearchResults ? (
              <div className="rounded-3xl border border-dashed border-[#E8DED2] bg-white p-6 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
                <p className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
                  Couldn&apos;t find what you need?
                </p>
                <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                  No exact matches for &ldquo;{search}&rdquo;. Our front desk can help right away.
                </p>
                <Link
                  to="/g/contact"
                  className="gold-cta mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#641B30] px-4 py-2 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Contact Reception
                </Link>
              </div>
            ) : (
              <>
                {serviceSearchResults.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#665E59] dark:text-[#B9BBC5]">
                      Room Services ({serviceSearchResults.length})
                    </p>
                    <div className="space-y-2">
                      {serviceSearchResults.map((svc) => {
                        const picked = quickCart[svc.id];
                        const catName = categoryMap.get(svc.category_id)?.name;
                        return (
                          <div
                            key={svc.id}
                            className={`tap-card flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                              picked
                                ? 'border-[#641B30] bg-[#F8E9ED] dark:border-[#E2BD78] dark:bg-[#302820]'
                                : 'border-[#E8DED2] bg-white dark:border-[#34353D] dark:bg-[#1A1B20]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                                {svc.name}
                              </p>
                              {catName && (
                                <p className="text-[11px] text-[#665E59] dark:text-[#B9BBC5]">
                                  {catName}
                                </p>
                              )}
                            </div>

                            {picked && svc.allows_quantity ? (
                              <div className="flex h-9 items-center gap-2 rounded-xl border border-[#B18A48] bg-white px-2 dark:border-[#E2BD78] dark:bg-[#101114]">
                                <button
                                  type="button"
                                  onClick={() => updateQuickQty(svc.id, -1)}
                                  className="p-1 text-[#641B30] dark:text-[#E2BD78]"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="min-w-4 text-center text-xs font-bold">
                                  {picked.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQuickQty(svc.id, 1)}
                                  className="p-1 text-[#641B30] dark:text-[#E2BD78]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleQuickService(svc)}
                                className={`min-h-[38px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                                  picked
                                    ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                                    : 'border border-[#B18A48]/50 bg-[#F4EEE5] text-[#641B30] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]'
                                }`}
                              >
                                {picked ? 'Selected ✓' : '+ Request'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {diningSearchResults.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#665E59] dark:text-[#B9BBC5]">
                      Dining ({diningSearchResults.length})
                    </p>
                    <div className="space-y-2">
                      {diningSearchResults.map((dish) => (
                        <Link
                          key={dish.id}
                          to="/g/dining"
                          className="tap-card flex items-center justify-between gap-3 rounded-2xl border border-[#E8DED2] bg-white p-3.5 dark:border-[#34353D] dark:bg-[#1A1B20]"
                        >
                          <div className="flex items-center gap-2.5">
                            <UtensilsCrossed className="h-4 w-4 text-[#641B30] dark:text-[#E2BD78]" />
                            <span className="text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                              {dish.name}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-[#641B30] dark:text-[#E2BD78]">
                            {formatCurrency(Number(dish.price), session.hotel.currency_code)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {infoSearchMatches.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#665E59] dark:text-[#B9BBC5]">
                      Hotel Information
                    </p>
                    <div className="space-y-2">
                      {infoSearchMatches.map((entry) => (
                        <Link
                          key={entry.title}
                          to={entry.to}
                          className="tap-card flex items-center justify-between rounded-2xl border border-[#E8DED2] bg-white p-3.5 text-sm font-semibold text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
                        >
                          <span>{entry.title}</span>
                          <span className="text-xs font-bold text-[#641B30] dark:text-[#E2BD78]">
                            View →
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Quick Essentials Horizontal 3D Rail */}
        {!search.trim() && popularServices.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#665E59] dark:text-[#B9BBC5]">
                Quick Essentials
              </h2>
              <Link
                to="/g/services"
                className="text-xs font-bold text-[#641B30] dark:text-[#E2BD78]"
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
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#665E59] dark:text-[#B9BBC5]">
              Concierge &amp; Services
            </h2>
            <Link
              to="/g/services"
              className="text-xs font-bold text-[#641B30] dark:text-[#E2BD78]"
            >
              All services
            </Link>
          </div>

          {catsLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 animate-pulse rounded-2xl border border-[#E8DED2] bg-white/70 dark:border-[#34353D] dark:bg-[#1A1B20]"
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
            className="tap-card flex items-center gap-3 rounded-2xl border border-[#E8DED2] bg-white p-3.5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4EEE5] text-[#641B30] dark:bg-[#23242A] dark:text-[#E2BD78]">
              <Info className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">Hotel Info</p>
              <p className="text-[11px] text-[#665E59] dark:text-[#B9BBC5]">Wi-Fi &amp; Timings</p>
            </div>
          </Link>

          <Link
            to="/g/contact"
            className="tap-card flex items-center gap-3 rounded-2xl border border-[#E8DED2] bg-white p-3.5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8E9ED] text-[#641B30] dark:bg-[#23242A] dark:text-[#E2BD78]">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                Contact Reception
              </p>
              <p className="text-[11px] text-[#665E59] dark:text-[#B9BBC5]">Quick front desk</p>
            </div>
          </Link>
        </div>
      </div>

      {/* Unified Floating Review Bar */}
      <FloatingActionBar
        visible={quickItems.length > 0}
        title={`${quickItems.length} service${quickItems.length !== 1 ? 's' : ''} • ${totalQty} item${totalQty !== 1 ? 's' : ''}`}
        subtitle={quickItems.map((q) => `${q.service.name} × ${q.quantity}`).join(', ')}
        ctaLabel="Review Request"
        onAction={() => {
          setSubmittedCode(null);
          setReviewOpen(true);
        }}
      />

      <ServiceReviewSheet
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        roomNumber={session.room.room_number}
        selectedList={quickItems}
        notes={notes}
        onNotesChange={setNotes}
        onUpdateQty={updateQuickQty}
        onRemoveService={toggleQuickService}
        onSend={() => void handleQuickSubmit()}
        submitting={submitting}
        error={submitError}
        submittedCode={submittedCode}
        onTrackRequest={() => {
          setReviewOpen(false);
          navigate('/g/requests');
        }}
        onDoneAfterSuccess={() => {
          setSubmittedCode(null);
          setReviewOpen(false);
        }}
      />
    </div>
  );
}
