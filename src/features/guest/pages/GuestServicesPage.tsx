import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Minus, Plus, Search, Send, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { matchesServiceQuery } from '@/shared/lib/serviceSearch';
import type { ServiceCategory, ServiceItem } from '@/shared/types/domain';

function getDynamicFieldsForService(service: ServiceItem, categorySlug?: string) {
  const lower = service.name.toLowerCase();
  if (lower.includes('wake-up') || lower.includes('wake up')) {
    return [
      { key: 'wake_up_date', label: 'Wake-Up Date', type: 'date' as const },
      { key: 'wake_up_time', label: 'Wake-Up Time', type: 'time' as const },
    ];
  }
  if (lower.includes('laundry') || lower.includes('ironing') || categorySlug?.includes('laundry')) {
    return [
      {
        key: 'service_type',
        label: 'Service Type',
        type: 'select' as const,
        options: ['Wash & Fold', 'Dry Cleaning', 'Express Ironing'],
      },
      { key: 'pickup_time', label: 'Preferred Pickup Time', type: 'time' as const },
    ];
  }
  if (
    categorySlug?.includes('maintenance') ||
    lower.includes('not working') ||
    lower.includes('problem') ||
    lower.includes('issue')
  ) {
    return [
      {
        key: 'urgency',
        label: 'Urgency',
        type: 'select' as const,
        options: ['Standard', 'Urgent — Needs Immediate Attention'],
      },
      { key: 'problem_description', label: 'Describe the Issue', type: 'text' as const },
    ];
  }
  if (categorySlug?.includes('housekeeping') || lower.includes('cleaning')) {
    return [{ key: 'preferred_time', label: 'Preferred Time (Optional)', type: 'time' as const }];
  }
  return [];
}

export function GuestServicesPage() {
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const {
    session,
    guestSupabase,
    cart,
    cartCount,
    clearCart,
    selectedServices: selected,
    toggleServiceSelection: toggleService,
    updateServiceQty: updateQty,
    updateServiceDetail: updateDetail,
    clearSelectedServices,
  } = useGuestSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedCatFilter, setSelectedCatFilter] = useState<string>('all');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [bottomCardVisible, setBottomCardVisible] = useState(false);
  const bottomCardRef = useRef<HTMLDivElement | null>(null);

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

  const activeCategory = categorySlug
    ? categories.find((c) => c.slug === categorySlug)
    : undefined;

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

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredServices = useMemo(() => {
    const targetCatId = activeCategory?.id ?? (selectedCatFilter !== 'all' ? selectedCatFilter : null);

    return services.filter((svc) => {
      if (targetCatId && svc.category_id !== targetCatId) return false;
      if (search.trim()) {
        return matchesServiceQuery(svc, search, categoryMap.get(svc.category_id)?.name);
      }
      return true;
    });
  }, [services, activeCategory?.id, selectedCatFilter, search, categoryMap]);

  const selectedList = Object.values(selected);

  useEffect(() => {
    const el = bottomCardRef.current;
    if (!el || selectedList.length === 0) {
      setBottomCardVisible(false);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setBottomCardVisible(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedList.length]);

  const handleSubmit = async () => {
    if (!session || (selectedList.length === 0 && cart.length === 0)) return;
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
          categoryId: activeCategory?.id ?? selectedList[0]?.service.category_id,
          specialInstructions: notes.trim() || null,
          items: selectedList.map((s) => ({
            serviceId: s.service.id,
            quantity: s.quantity,
            details: s.details,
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
      setNotes('');
      void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedCode) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-7 text-center shadow-sm dark:border-emerald-800/50 dark:bg-[#1C1E24]">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600 dark:text-emerald-400" />
        <h2 className="mt-4 text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">
          Request Submitted!
        </h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">
          Your request{' '}
          <span className="font-mono font-bold text-stone-900 dark:text-slate-50">{submittedCode}</span>{' '}
          for Suite {session?.room.room_number} has been registered and sent to our team.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => navigate('/g/requests')}
            className="gold-cta w-full rounded-2xl bg-stone-900 py-3 text-sm font-semibold text-white dark:bg-blue-600 dark:font-bold dark:text-white dark:hover:bg-blue-500"
          >
            Track in My Requests
          </button>
          <button
            onClick={() => setSubmittedCode(null)}
            className="w-full rounded-2xl border border-[#E2D9CC] py-3 text-sm font-semibold text-stone-700 dark:border-[#2B2E38] dark:text-slate-200"
          >
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to={categorySlug ? '/g/services' : '/g/home'}
          className="rounded-xl border border-[#E8DFD1] bg-white p-2 text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-stone-900 dark:text-slate-50">
            {activeCategory?.name ?? 'All Room Services'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Search, filter, or tap services to request
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#9A6B2F] dark:text-blue-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search water, towels, pillow, iron, AC..."
          className="w-full rounded-2xl border border-[#E8DFD1] bg-white py-2.5 pl-10 pr-9 text-sm text-stone-900 placeholder-stone-400 focus:border-[#9A6B2F] focus:outline-none dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-500"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
            className="absolute right-3 top-2.5 rounded-full p-0.5 text-stone-400"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Category Filter Pills (shown when browsing all services) */}
      {!categorySlug && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCatFilter('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCatFilter === 'all'
                ? 'bg-stone-900 text-[#FAF7F2] dark:bg-blue-600 dark:text-white'
                : 'border border-[#E8DFD1] bg-white text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-300'
            }`}
          >
            All ({services.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCatFilter(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCatFilter === cat.id
                  ? 'bg-stone-900 text-[#FAF7F2] dark:bg-blue-600 dark:text-white'
                  : 'border border-[#E8DFD1] bg-white text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {srvLoading ? (
        <p className="text-sm text-stone-500 dark:text-slate-400">Loading available services...</p>
      ) : filteredServices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8DFD1] bg-white p-8 text-center text-xs text-stone-500 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-400">
          No matching services found. Try clearing your search or switching category filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredServices.map((svc) => {
            const state = selected[svc.id];
            const isSelected = Boolean(state);
            const catSlug = categoryMap.get(svc.category_id)?.slug ?? categorySlug;
            const catName = categoryMap.get(svc.category_id)?.name;
            const dynamicFields = getDynamicFieldsForService(svc, catSlug);

            return (
              <div
                key={svc.id}
                className={`tap-card rounded-2xl border p-4 ${
                  isSelected
                    ? 'border-[#9A6B2F] bg-[#F5EFE6] shadow-xs dark:border-blue-500 dark:bg-blue-500/10'
                    : 'border-[#E8DFD1] bg-white dark:border-[#2B2E38] dark:bg-[#1C1E24]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleService(svc)}
                    className="flex-1 text-left"
                  >
                    <p className="text-sm font-semibold text-stone-900 dark:text-slate-100">
                      {svc.name}
                    </p>
                    {!categorySlug && catName && (
                      <p className="text-[11px] font-medium text-[#9A6B2F] dark:text-blue-400">
                        {catName}
                      </p>
                    )}
                    {svc.description && (
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                        {svc.description}
                      </p>
                    )}
                  </button>

                  {isSelected && svc.allows_quantity ? (
                    <div className="flex items-center gap-2 rounded-xl border border-[#9A6B2F]/40 bg-white px-2 py-1 dark:border-blue-500/40 dark:bg-[#121316]">
                      <button
                        type="button"
                        onClick={() => updateQty(svc.id, -1)}
                        className="p-1 text-stone-700 dark:text-slate-200"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-5 text-center text-xs font-bold text-stone-900 dark:text-slate-100">
                        {state.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(svc.id, 1)}
                        className="p-1 text-stone-700 dark:text-slate-200"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleService(svc)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        isSelected
                          ? 'bg-stone-900 text-[#FAF7F2] dark:bg-blue-600 dark:text-white'
                          : 'border border-[#E2D9CC] bg-[#FAF7F2] text-stone-700 dark:border-[#2B2E38] dark:bg-[#242730] dark:text-blue-400'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Select'}
                    </button>
                  )}
                </div>

                {/* Dynamic Service-Specific Fields */}
                {isSelected && dynamicFields.length > 0 && (
                  <div className="mt-3 grid gap-2.5 border-t border-[#E2D9CC] pt-3 dark:border-[#2B2E38]">
                    {dynamicFields.map((field) => (
                      <div key={field.key}>
                        <label className="mb-1 block text-[11px] font-semibold text-stone-700 dark:text-slate-300">
                          {field.label}
                        </label>
                        {field.type === 'select' ? (
                          <select
                            value={state.details[field.key] ?? ''}
                            onChange={(e) => updateDetail(svc.id, field.key, e.target.value)}
                            className="w-full rounded-xl border border-[#E2D9CC] bg-white px-3 py-2 text-xs text-stone-900 dark:border-[#2B2E38] dark:bg-[#121316] dark:text-slate-100"
                          >
                            <option value="">Select...</option>
                            {field.options?.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type}
                            value={state.details[field.key] ?? ''}
                            onChange={(e) => updateDetail(svc.id, field.key, e.target.value)}
                            className="w-full rounded-xl border border-[#E2D9CC] bg-white px-3 py-2 text-xs text-stone-900 dark:border-[#2B2E38] dark:bg-[#121316] dark:text-slate-100"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {(selectedList.length > 0 || cart.length > 0) && (
        <div
          ref={bottomCardRef}
          className="space-y-3 rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm dark:border-[#2B2E38] dark:bg-[#1C1E24]"
        >
          {cart.length > 0 && (
            <div className="rounded-xl border border-[#E2D9CC] bg-[#FAF7F2] px-3 py-2 text-xs text-stone-700 dark:border-[#2B2E38] dark:bg-[#121316] dark:text-slate-300">
              <span className="font-semibold">Included from Dining ({cartCount}):</span>{' '}
              {cart.map((c) => `${c.foodItem.name} × ${c.quantity}`).join(', ')}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-slate-300">
              Special Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional notes for our team..."
              className="w-full rounded-xl border border-[#E2D9CC] bg-[#FAF7F2] px-3 py-2 text-sm text-stone-900 dark:border-[#2B2E38] dark:bg-[#121316] dark:text-slate-100"
            />
          </div>
          <button
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="gold-cta flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3.5 text-sm font-bold text-[#FAF7F2] transition hover:bg-stone-800 disabled:opacity-60 dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500"
          >
            <Send className="h-4 w-4" />
            {submitting
              ? 'Submitting Request...'
              : cart.length > 0
                ? `Submit ${selectedList.length} Service(s) + ${cartCount} Dining Item(s)`
                : `Submit ${selectedList.length} Service Request${selectedList.length > 1 ? 's' : ''}`}
          </button>
        </div>
      )}

      {/* Floating Submit Bar (visible above bottom nav until user scrolls to bottom card) */}
      {(selectedList.length > 0 || cart.length > 0) && !bottomCardVisible && (
        <div className="fixed bottom-20 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[#E2D9CC] bg-stone-900 px-4 py-3 text-[#FAF7F2] shadow-[0_12px_32px_rgba(28,25,23,0.28)] dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:shadow-[0_12px_32px_rgba(0,0,0,0.6)]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-300 dark:text-blue-400">
              {selectedList.length} Service{selectedList.length !== 1 ? 's' : ''}
              {cartCount > 0 ? ` + ${cartCount} Dining` : ''} Selected
            </p>
            <p className="truncate text-[11px] text-stone-300 dark:text-slate-400">
              {[
                ...selectedList.map((s) => `${s.service.name} × ${s.quantity}`),
                ...cart.map((c) => `${c.foodItem.name} × ${c.quantity}`),
              ].join(', ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="gold-cta inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60 dark:bg-blue-600 dark:text-white dark:hover:bg-blue-500"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? 'Sending...' : 'Submit'}
          </button>
        </div>
      )}
    </div>
  );
}
