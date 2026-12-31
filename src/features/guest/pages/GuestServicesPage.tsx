import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  LayoutGrid,
  Minus,
  PhoneCall,
  Plus,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatedSearchBar } from '@/features/guest/components/AnimatedSearchBar';
import { FloatingActionBar } from '@/features/guest/components/FloatingActionBar';
import {
  getCategoryIllustration,
  getServiceRowIllustration,
  ServiceTray3D,
} from '@/features/guest/components/LuxuryIllustrations';
import { PremiumBottomSheet } from '@/features/guest/components/PremiumBottomSheet';
import {
  getContextualServiceKind,
  ServiceDetailSheet,
} from '@/features/guest/components/ServiceDetailSheet';
import { ServiceReviewSheet } from '@/features/guest/components/ServiceReviewSheet';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { scoreServiceQuery } from '@/shared/lib/serviceSearch';
import type { ServiceCategory, ServiceItem } from '@/shared/types/domain';

const FREQUENT_KEYWORDS = ['drinking water', 'fresh towels', 'complete room cleaning', 'extra pillow', 'tea', 'coffee'];

function getShortCategoryLabel(name: string, slug?: string): string {
  const key = `${name} ${slug ?? ''}`.toLowerCase();
  if (key.includes('housekeeping')) return 'Housekeeping';
  if (key.includes('bathroom') || key.includes('toilet')) return 'Bath Essentials';
  if (key.includes('water') || key.includes('beverage')) return 'Water & Drinks';
  if (key.includes('essential')) return 'Room Essentials';
  if (key.includes('maintenance') || key.includes('tech')) return 'Maintenance';
  if (key.includes('comfort') || key.includes('special')) return 'Special Requests';
  if (key.includes('reception') || key.includes('concierge')) return 'Reception';
  return name.split(' ').slice(0, 2).join(' ');
}

export function GuestServicesPage() {
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const {
    session,
    guestSupabase,
    selectedServices: selected,
    toggleServiceSelection,
    updateServiceQty: updateQty,
    updateServiceDetail,
    clearSelectedServices,
  } = useGuestSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [allCatsSheetOpen, setAllCatsSheetOpen] = useState(false);
  const [detailService, setDetailService] = useState<ServiceItem | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const catButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const { data: categories = [] } = useQuery({
    queryKey: ['guest-service-categories', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data } = await guestSupabase!
        .from('service_categories')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_active', true)
        .order('sort_order');
      return (data as ServiceCategory[] | null) ?? [];
    },
  });

  const { data: services = [], isLoading: srvLoading } = useQuery({
    queryKey: ['guest-all-services', session?.hotel.id],
    enabled: Boolean(guestSupabase && session?.hotel.id),
    queryFn: async () => {
      const { data, error: err } = await guestSupabase!
        .from('services')
        .select('*')
        .eq('hotel_id', session!.hotel.id)
        .eq('is_active', true)
        .eq('is_available', true)
        .order('sort_order');
      if (err) throw err;
      return data as ServiceItem[];
    },
  });

  // Sync URL :categorySlug into selectedCatId
  useEffect(() => {
    if (!categorySlug) {
      setSelectedCatId('all');
      return;
    }
    const found = categories.find((c) => c.slug === categorySlug);
    if (found) setSelectedCatId(found.id);
  }, [categorySlug, categories]);

  // Auto-scroll active category pill into view
  useEffect(() => {
    const btn = catButtonRefs.current[selectedCatId];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedCatId]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const frequentServices = useMemo(() => {
    const list: ServiceItem[] = [];
    for (const kw of FREQUENT_KEYWORDS) {
      const match = services.find(
        (s) => s.name.toLowerCase().includes(kw) && !list.some((x) => x.id === s.id)
      );
      if (match) list.push(match);
    }
    return list;
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = search.trim();
    const list = services
      .filter((svc) => selectedCatId === 'all' || svc.category_id === selectedCatId)
      .map((svc) => ({
        svc,
        score: q ? scoreServiceQuery(svc, q, categoryMap.get(svc.category_id)?.name) : 1,
      }))
      .filter((x) => x.score > 0);

    if (q) {
      list.sort((a, b) => b.score - a.score);
    }
    return list.map((x) => x.svc);
  }, [services, selectedCatId, search, categoryMap]);

  const groupedServices = useMemo(() => {
    if (search.trim()) {
      return [{ category: null as ServiceCategory | null, items: filteredServices }];
    }
    const groups: Array<{ category: ServiceCategory | null; items: ServiceItem[] }> = [];
    const targetCats =
      selectedCatId === 'all'
        ? categories
        : categories.filter((c) => c.id === selectedCatId);

    for (const cat of targetCats) {
      const items = filteredServices.filter((s) => s.category_id === cat.id);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [categories, filteredServices, search, selectedCatId]);

  const selectedList = Object.values(selected);
  const totalQuantity = selectedList.reduce((sum, s) => sum + s.quantity, 0);

  const handleSelectCategory = (catId: string) => {
    setSelectedCatId(catId);
    if (catId === 'all' && categorySlug) {
      navigate('/g/services');
    } else if (catId !== 'all') {
      const cat = categoryMap.get(catId);
      if (cat && categorySlug !== cat.slug) {
        navigate(`/g/services/${cat.slug}`);
      }
    }
  };

  const handleServiceAction = (svc: ServiceItem) => {
    setSubmittedCode(null);
    const catSlug = categoryMap.get(svc.category_id)?.slug;
    const kind = getContextualServiceKind(svc, catSlug);

    // Type E: Information / Contact Reception
    const lower = svc.name.toLowerCase();
    if (lower === 'contact reception' || lower === 'request information') {
      navigate(lower.includes('information') ? '/g/info' : '/g/contact');
      return;
    }

    // Type C & Type D: Open Contextual Sheet if not yet selected, or allow editing
    if (kind !== 'none' && !selected[svc.id]) {
      setDetailService(svc);
      return;
    }

    toggleServiceSelection(svc);
  };

  const handleDetailConfirm = (svc: ServiceItem, details: Record<string, string>) => {
    if (!selected[svc.id]) {
      toggleServiceSelection(svc);
    }
    for (const [k, v] of Object.entries(details)) {
      updateServiceDetail(svc.id, k, v);
    }
    setDetailService(null);
  };

  const handleSubmit = async () => {
    if (!session || selectedList.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/guest-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.jwt}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({
          categoryId:
            selectedCatId !== 'all' ? selectedCatId : selectedList[0]?.service.category_id,
          specialInstructions: notes.trim() || null,
          items: selectedList.map((s) => ({
            serviceId: s.service.id,
            quantity: s.quantity,
            details: s.details,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');

      setSubmittedCode(data.request.request_code);
      clearSelectedServices();
      setNotes('');
      void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* A. Compact Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/g/home"
            aria-label="Back to Home"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8DED2] bg-white text-[#211A18] shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-serif text-xl font-bold tracking-tight text-[#211A18] dark:text-[#F7F4EE]">
              Room Services
            </h1>
            <p className="text-xs text-[#665E59] dark:text-[#B9BBC5]">
              What can we help you with?
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#E8DED2] bg-[#F4EEE5] px-3 py-1 text-xs font-bold text-[#641B30] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#E2BD78]">
          Room {session?.room.room_number}
        </span>
      </div>

      {/* B. Sticky Search */}
      <div className="sticky top-[61px] z-20 -mx-4 bg-[#FAF7F2]/95 px-4 pb-2 pt-1 backdrop-blur-md dark:bg-[#101114]/95">
        <AnimatedSearchBar
          value={search}
          onChange={setSearch}
          suggestions={[
            'Extra towels',
            'Drinking water',
            'AC problem',
            'Room cleaning',
            'Toothbrush',
            'Extra pillow',
          ]}
          tone="surface"
        />

        {/* C. Illustrated Category Navigation Rail */}
        <div className="mt-2.5 flex items-center gap-2">
          <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto pb-1">
            <button
              ref={(el) => {
                catButtonRefs.current.all = el;
              }}
              type="button"
              onClick={() => handleSelectCategory('all')}
              className={`relative flex shrink-0 flex-col items-center rounded-2xl px-3 py-2 transition ${
                selectedCatId === 'all'
                  ? 'bg-[#F8E9ED] text-[#641B30] dark:bg-[#302820] dark:text-[#E2BD78]'
                  : 'text-[#665E59] hover:bg-[#F4EEE5] dark:text-[#B9BBC5] dark:hover:bg-[#1A1B20]'
              }`}
            >
              <ServiceTray3D className="h-9 w-9" />
              <span className="mt-1 whitespace-nowrap text-[11px] font-bold">All Services</span>
              {selectedCatId === 'all' && (
                <motion.span
                  layoutId="services-cat-underline"
                  transition={{ duration: 0.2 }}
                  className="mt-1 h-0.5 w-8 rounded-full bg-[#641B30] dark:bg-[#E2BD78]"
                />
              )}
            </button>

            {categories.map((cat) => {
              const active = selectedCatId === cat.id;
              return (
                <button
                  key={cat.id}
                  ref={(el) => {
                    catButtonRefs.current[cat.id] = el;
                  }}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`relative flex shrink-0 flex-col items-center rounded-2xl px-3 py-2 transition ${
                    active
                      ? 'bg-[#F8E9ED] text-[#641B30] dark:bg-[#302820] dark:text-[#E2BD78]'
                      : 'text-[#665E59] hover:bg-[#F4EEE5] dark:text-[#B9BBC5] dark:hover:bg-[#1A1B20]'
                  }`}
                >
                  {getCategoryIllustration(cat.name, cat.slug, 'h-9 w-9')}
                  <span className="mt-1 whitespace-nowrap text-[11px] font-bold">
                    {getShortCategoryLabel(cat.name, cat.slug)}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="services-cat-underline"
                      transition={{ duration: 0.2 }}
                      className="mt-1 h-0.5 w-8 rounded-full bg-[#641B30] dark:bg-[#E2BD78]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setAllCatsSheetOpen(true)}
            aria-label="All Categories"
            title="All Categories"
            className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#E8DED2] bg-white text-[#641B30] shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#E2BD78]"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* D. Frequently Needed Services (Horizontal Quick Rail) */}
      {!search.trim() && selectedCatId === 'all' && frequentServices.length > 0 && (
        <section>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#665E59] dark:text-[#B9BBC5]">
            Frequently Needed
          </p>
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
            {frequentServices.map((svc) => {
              const state = selected[svc.id];
              const isPicked = Boolean(state);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => handleServiceAction(svc)}
                  className={`tap-card flex shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left shadow-xs ${
                    isPicked
                      ? 'border-[#641B30] bg-[#F8E9ED] dark:border-[#E2BD78] dark:bg-[#302820]'
                      : 'border-[#E8DED2] bg-white dark:border-[#34353D] dark:bg-[#1A1B20]'
                  }`}
                >
                  {getServiceRowIllustration(svc.name, undefined, undefined, 'h-8 w-8 shrink-0')}
                  <div className="pr-1">
                    <p className="text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                      {svc.name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#641B30] dark:text-[#E2BD78]">
                      {isPicked ? `Selected (${state.quantity})` : '+ Add'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* E. Grouped Illustrated Service Rows */}
      {srvLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-2xl border border-[#E8DED2] bg-white/80 dark:border-[#34353D] dark:bg-[#1A1B20]"
            />
          ))}
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E8DED2] bg-white p-8 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
          <p className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
            Couldn&apos;t find what you need?
          </p>
          <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
            Our front desk team is available 24×7 to assist with any request.
          </p>
          <div className="mt-4 flex justify-center gap-2.5">
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="min-h-[42px] rounded-xl border border-[#E8DED2] px-4 py-2 text-xs font-semibold text-[#211A18] dark:border-[#34353D] dark:text-[#F7F4EE]"
              >
                Clear Search
              </button>
            )}
            <Link
              to="/g/contact"
              className="gold-cta inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#641B30] px-4 py-2 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Contact Reception
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedServices.map((group) => (
            <section key={group.category?.id ?? 'search-results'} className="space-y-2.5">
              {group.category && (
                <div className="flex items-center justify-between pt-1">
                  <h2 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
                    {group.category.name}
                  </h2>
                  <span className="text-xs font-medium text-[#665E59] dark:text-[#B9BBC5]">
                    {group.items.length} services
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {group.items.map((svc) => {
                  const state = selected[svc.id];
                  const isSelected = Boolean(state);
                  const cat = categoryMap.get(svc.category_id);
                  const kind = getContextualServiceKind(svc, cat?.slug);
                  const lower = svc.name.toLowerCase();
                  const isInfoAction =
                    lower === 'contact reception' || lower === 'request information';

                  return (
                    <div
                      key={svc.id}
                      className={`tap-card flex items-center justify-between gap-3 rounded-2xl border p-3 transition-colors duration-180 ${
                        isSelected
                          ? 'border-[#641B30] bg-[#F8E9ED] dark:border-[#E2BD78] dark:bg-[#302820]'
                          : 'border-[#E8DED2] bg-white dark:border-[#34353D] dark:bg-[#1A1B20]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleServiceAction(svc)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#FAF7F2] p-1 dark:bg-[#101114]">
                          {getServiceRowIllustration(svc.name, cat?.name, cat?.slug, 'h-12 w-12')}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-bold leading-snug text-[#211A18] dark:text-[#F7F4EE]">
                            {svc.name}
                          </p>
                          {svc.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                              {svc.description}
                            </p>
                          )}
                          {isSelected &&
                            (state.details.summary || state.details.problem_description) && (
                              <p className="mt-0.5 truncate text-[11px] font-semibold text-[#641B30] dark:text-[#E2BD78]">
                                {state.details.summary || state.details.problem_description}
                              </p>
                            )}
                        </div>
                      </button>

                      {/* Contextual Action Control (Type A, B, C, D, E) */}
                      {isInfoAction ? (
                        <button
                          type="button"
                          onClick={() => handleServiceAction(svc)}
                          className="min-h-[40px] shrink-0 rounded-xl border border-[#E8DED2] bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#641B30] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]"
                        >
                          Open
                        </button>
                      ) : isSelected && svc.allows_quantity ? (
                        <div className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#B18A48] bg-white px-2 dark:border-[#E2BD78] dark:bg-[#101114]">
                          <button
                            type="button"
                            onClick={() => updateQty(svc.id, -1)}
                            aria-label={`Decrease ${svc.name}`}
                            className="p-1 text-[#641B30] dark:text-[#E2BD78]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <AnimatePresence mode="popLayout" initial={false}>
                            <motion.span
                              key={state.quantity}
                              initial={{ y: -6, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: 6, opacity: 0 }}
                              transition={{ duration: 0.15 }}
                              className="min-w-4 text-center text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]"
                            >
                              {state.quantity}
                            </motion.span>
                          </AnimatePresence>
                          <button
                            type="button"
                            onClick={() => updateQty(svc.id, 1)}
                            aria-label={`Increase ${svc.name}`}
                            className="p-1 text-[#641B30] dark:text-[#E2BD78]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleServiceAction(svc)}
                          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            isSelected
                              ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                              : 'border border-[#B18A48]/50 bg-[#F4EEE5] text-[#641B30] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Selected
                            </>
                          ) : kind === 'maintenance' ? (
                            <>
                              <Wrench className="h-3.5 w-3.5" />
                              Report
                            </>
                          ) : kind === 'wakeup' || kind === 'laundry' ? (
                            <>
                              <CalendarClock className="h-3.5 w-3.5" />
                              Schedule
                            </>
                          ) : svc.allows_quantity ? (
                            '+ Add'
                          ) : (
                            'Request'
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Primary Floating Review Bar */}
      <FloatingActionBar
        visible={selectedList.length > 0}
        title={`${selectedList.length} service${selectedList.length !== 1 ? 's' : ''} • ${totalQuantity} item${totalQuantity !== 1 ? 's' : ''}`}
        subtitle={selectedList.map((s) => `${s.service.name} × ${s.quantity}`).join(', ')}
        ctaLabel="Review Request"
        onAction={() => {
          setSubmittedCode(null);
          setReviewOpen(true);
        }}
      />

      {/* All Categories Bottom Sheet */}
      <PremiumBottomSheet
        open={allCatsSheetOpen}
        onClose={() => setAllCatsSheetOpen(false)}
        title="All Service Categories"
        subtitle="Choose a category to jump directly"
      >
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              handleSelectCategory('all');
              setAllCatsSheetOpen(false);
            }}
            className={`tap-card flex items-center gap-2.5 rounded-2xl border p-3 text-left ${
              selectedCatId === 'all'
                ? 'border-[#641B30] bg-[#F8E9ED] dark:border-[#E2BD78] dark:bg-[#302820]'
                : 'border-[#E8DED2] bg-white dark:border-[#34353D] dark:bg-[#101114]'
            }`}
          >
            <ServiceTray3D className="h-10 w-10 shrink-0" />
            <span className="text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
              All Services
            </span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                handleSelectCategory(cat.id);
                setAllCatsSheetOpen(false);
              }}
              className={`tap-card flex items-center gap-2.5 rounded-2xl border p-3 text-left ${
                selectedCatId === cat.id
                  ? 'border-[#641B30] bg-[#F8E9ED] dark:border-[#E2BD78] dark:bg-[#302820]'
                  : 'border-[#E8DED2] bg-white dark:border-[#34353D] dark:bg-[#101114]'
              }`}
            >
              {getCategoryIllustration(cat.name, cat.slug, 'h-10 w-10 shrink-0')}
              <span className="line-clamp-2 text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                {getShortCategoryLabel(cat.name, cat.slug)}
              </span>
            </button>
          ))}
        </div>
      </PremiumBottomSheet>

      {/* Type C & D Contextual Service Details Sheet */}
      <ServiceDetailSheet
        service={detailService}
        categorySlug={detailService ? categoryMap.get(detailService.category_id)?.slug : undefined}
        initialDetails={detailService ? selected[detailService.id]?.details : undefined}
        onClose={() => setDetailService(null)}
        onConfirm={handleDetailConfirm}
      />

      {/* Unified Request Review Sheet */}
      <ServiceReviewSheet
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        roomNumber={session?.room.room_number ?? ''}
        selectedList={selectedList}
        notes={notes}
        onNotesChange={setNotes}
        onUpdateQty={updateQty}
        onRemoveService={toggleServiceSelection}
        onSend={() => void handleSubmit()}
        submitting={submitting}
        error={error}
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
