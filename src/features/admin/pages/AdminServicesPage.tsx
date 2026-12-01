import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { supabase } from '@/shared/lib/supabaseClient';
import { serviceFormSchema } from '@/shared/lib/validators';
import type { ServiceCategory, ServiceItem } from '@/shared/types/domain';

type ServiceFormValues = z.infer<typeof serviceFormSchema>;

export function AdminServicesPage() {
  const { activeHotelId } = useAdminAuth();
  const queryClient = useQueryClient();

  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catIcon, setCatIcon] = useState('sparkles');
  const [showServiceModal, setShowServiceModal] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      icon: 'concierge-bell',
      allows_quantity: true,
      default_priority: 'normal',
      is_available: true,
    },
  });

  const { data: categories = [], isLoading: catsLoading } = useQuery({
    queryKey: ['admin-service-categories', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('service_categories')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ServiceCategory[];
    },
  });

  const activeCategoryId = selectedCatId ?? categories[0]?.id ?? null;

  const { data: services = [], isLoading: srvLoading } = useQuery({
    queryKey: ['admin-services', activeHotelId, activeCategoryId],
    enabled: Boolean(activeHotelId && activeCategoryId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .eq('category_id', activeCategoryId!)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ServiceItem[];
    },
  });

  const createCategory = useMutation({
    mutationFn: async () => {
      const slug = catName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const { error } = await supabase.from('service_categories').insert({
        hotel_id: activeHotelId!,
        name: catName.trim(),
        slug: `${slug}-${Date.now().toString(36)}`,
        icon: catIcon.trim() || 'sparkles',
        description: catDesc.trim() || null,
        sort_order: categories.length + 1,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setCatName('');
      setCatDesc('');
      setShowCatModal(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-service-categories', activeHotelId] });
    },
  });

  const createService = useMutation({
    mutationFn: async (vals: ServiceFormValues) => {
      const { error } = await supabase.from('services').insert({
        hotel_id: activeHotelId!,
        category_id: vals.category_id,
        name: vals.name,
        description: vals.description || null,
        icon: vals.icon,
        allows_quantity: vals.allows_quantity,
        default_priority: vals.default_priority,
        is_available: vals.is_available,
        sort_order: services.length + 1,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      reset();
      setShowServiceModal(false);
      await queryClient.invalidateQueries({
        queryKey: ['admin-services', activeHotelId, activeCategoryId],
      });
    },
  });

  const toggleAvailability = useMutation({
    mutationFn: async (svc: ServiceItem) => {
      const { error } = await supabase
        .from('services')
        .update({ is_available: !svc.is_available })
        .eq('id', svc.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-services', activeHotelId, activeCategoryId],
      });
    },
  });

  const deactivateService = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('services').update({ is_active: false }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-services', activeHotelId, activeCategoryId],
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Room Services Catalog</h1>
          <p className="mt-1 text-sm text-slate-500">
            Organize dynamic service categories and items visible on the guest concierge app.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCatModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
          <button
            onClick={() => {
              if (activeCategoryId) setValue('category_id', activeCategoryId);
              setShowServiceModal(true);
            }}
            disabled={!activeCategoryId}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Categories Sidebar */}
        <div className="space-y-2 lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Service Categories
          </h2>
          {catsLoading ? (
            <p className="text-sm text-slate-500">Loading categories...</p>
          ) : (
            <div className="space-y-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                    activeCategoryId === cat.id
                      ? 'border-amber-400 bg-amber-50/70 text-slate-900 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Sparkles className="h-4 w-4 text-amber-600" />
                    <div>
                      <p className="text-sm font-semibold">{cat.name}</p>
                      {cat.description && (
                        <p className="line-clamp-1 text-xs text-slate-500">{cat.description}</p>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Services List */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                {categories.find((c) => c.id === activeCategoryId)?.name ?? 'Services'}
              </h3>
            </div>
            {srvLoading ? (
              <p className="p-6 text-sm text-slate-500">Loading services...</p>
            ) : services.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No services in this category yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {services.map((svc) => (
                  <div
                    key={svc.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{svc.name}</p>
                      <p className="text-xs text-slate-500">
                        {svc.allows_quantity ? 'Quantity enabled' : 'Single request'} • Priority:{' '}
                        <span className="capitalize">{svc.default_priority}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleAvailability.mutate(svc)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          svc.is_available
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {svc.is_available ? 'Available' : 'Unavailable'}
                      </button>
                      <button
                        onClick={() => deactivateService.mutate(svc.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Remove service"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">New Service Category</h3>
              <button onClick={() => setShowCatModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Category Name</label>
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Laundry & Ironing"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Express dry cleaning and pressing"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Icon Key</label>
                <input
                  value={catIcon}
                  onChange={(e) => setCatIcon(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowCatModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={() => createCategory.mutate()}
                  disabled={!catName.trim() || createCategory.isPending}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Save Category
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Service Modal */}
      {showServiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">Add Room Service</h3>
              <button onClick={() => setShowServiceModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit((vals) => createService.mutate(vals))}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
                <select
                  {...register('category_id')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Service Name</label>
                <input
                  {...register('name')}
                  placeholder="Extra Bath Towel"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
                <input
                  {...register('description')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Priority</label>
                  <select
                    {...register('default_priority')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" {...register('allows_quantity')} />
                    Allow Quantity
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowServiceModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createService.isPending}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Save Service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
