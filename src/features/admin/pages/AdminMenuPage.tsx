import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Plus, Trash2, Upload, UtensilsCrossed, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { formatCurrency } from '@/shared/lib/formatters';
import { uploadValidatedImage } from '@/shared/lib/storageUpload';
import { supabase } from '@/shared/lib/supabaseClient';
import { foodItemFormSchema } from '@/shared/lib/validators';
import type { DietaryType, FoodCategory, FoodItem } from '@/shared/types/domain';

type FoodItemFormValues = z.infer<typeof foodItemFormSchema>;

const DIETARY_BADGE: Record<DietaryType, { label: string; color: string }> = {
  veg: { label: 'Veg', color: 'border-emerald-600 text-emerald-700' },
  non_veg: { label: 'Non-Veg', color: 'border-rose-600 text-rose-700' },
  vegan: { label: 'Vegan', color: 'border-teal-600 text-teal-700' },
  egg: { label: 'Egg', color: 'border-amber-600 text-amber-700' },
};

export function AdminMenuPage() {
  const { activeHotelId, activeMembership } = useAdminAuth();
  const queryClient = useQueryClient();
  const currency = activeMembership?.hotels.currency_code ?? 'INR';

  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [showItemModal, setShowItemModal] = useState(false);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FoodItemFormValues>({
    resolver: zodResolver(foodItemFormSchema),
    defaultValues: {
      dietary_type: 'veg',
      is_available: true,
      is_visible: true,
      prep_time_minutes: 20,
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-food-categories', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_categories')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as FoodCategory[];
    },
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['admin-food-items', activeHotelId, selectedCatId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      let query = supabase
        .from('food_items')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .order('sort_order', { ascending: true });
      if (selectedCatId !== 'all') {
        query = query.eq('category_id', selectedCatId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as FoodItem[];
    },
  });

  const createItem = useMutation({
    mutationFn: async (vals: FoodItemFormValues) => {
      const { error } = await supabase.from('food_items').insert({
        hotel_id: activeHotelId!,
        category_id: vals.category_id,
        name: vals.name,
        description: vals.description || null,
        price: vals.price,
        dietary_type: vals.dietary_type,
        image_url: imageUrl || null,
        prep_time_minutes: vals.prep_time_minutes ?? null,
        is_available: vals.is_available,
        is_visible: vals.is_visible,
        sort_order: items.length + 1,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      reset();
      setImageUrl('');
      setShowItemModal(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-food-items', activeHotelId] });
    },
  });

  const toggleField = useMutation({
    mutationFn: async ({
      id,
      field,
      value,
    }: {
      id: string;
      field: 'is_available' | 'is_visible';
      value: boolean;
    }) => {
      const { error } = await supabase
        .from('food_items')
        .update({ [field]: value })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-food-items', activeHotelId] });
    },
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('food_items').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-food-items', activeHotelId] });
    },
  });

  const handleUpload = async (file: File) => {
    if (!activeHotelId) return;
    setUploading(true);
    try {
      const url = await uploadValidatedImage(file, 'food-images', activeHotelId, 'items');
      setImageUrl(url);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Food Menu Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage restaurant dishes, pricing, dietary indicators, and live availability.
          </p>
        </div>
        <button
          onClick={() => setShowItemModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Add Food Item
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCatId('all')}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            selectedCatId === 'all'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCatId(cat.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              selectedCatId === cat.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading food menu...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <UtensilsCrossed className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">No menu items yet.</p>
          <p className="mt-1 text-xs text-slate-500">Add dishes to publish them to the guest menu.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const badge = DIETARY_BADGE[item.dietary_type];
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-40 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-40 items-center justify-center bg-slate-100 text-slate-400">
                    <UtensilsCrossed className="h-8 w-8" />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <h3 className="mt-1.5 font-semibold text-slate-900">{item.name}</h3>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {formatCurrency(Number(item.price), currency)}
                    </p>
                  </div>

                  {item.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">{item.description}</p>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      onClick={() =>
                        toggleField.mutate({
                          id: item.id,
                          field: 'is_available',
                          value: !item.is_available,
                        })
                      }
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        item.is_available
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {item.is_available ? 'In Stock' : 'Sold Out'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          toggleField.mutate({
                            id: item.id,
                            field: 'is_visible',
                            value: !item.is_visible,
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        title={item.is_visible ? 'Hide from guest menu' : 'Show on guest menu'}
                      >
                        {item.is_visible ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <EyeOff className="h-4 w-4 text-slate-400" />
                        )}
                      </button>
                      <button
                        onClick={() => deleteItem.mutate(item.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete dish"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Food Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">Add Menu Item</h3>
              <button onClick={() => setShowItemModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit((vals) => createItem.mutate(vals))}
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
                {errors.category_id && (
                  <p className="mt-1 text-xs text-rose-600">{errors.category_id.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Dish Name</label>
                <input
                  {...register('name')}
                  placeholder="Paneer Butter Masala"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
                <textarea
                  rows={2}
                  {...register('description')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Price</label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('price', { valueAsNumber: true })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Dietary</label>
                  <select
                    {...register('dietary_type')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                    <option value="vegan">Vegan</option>
                    <option value="egg">Egg</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Prep (min)</label>
                  <input
                    type="number"
                    {...register('prep_time_minutes', { valueAsNumber: true })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Food Image</label>
                <div className="flex items-center gap-3">
                  {imageUrl && (
                    <img src={imageUrl} alt="Preview" className="h-14 w-14 rounded-xl object-cover" />
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-4 w-4" />
                    {uploading ? 'Uploading...' : 'Upload Dish Photo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createItem.isPending}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  {createItem.isPending ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
