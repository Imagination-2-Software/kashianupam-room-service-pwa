import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/shared/lib/supabaseClient';
import type { RoomType } from '@/shared/types/domain';

interface RoomTypeEditorModalProps {
  hotelId: string;
  initial: RoomType | null;
  onClose: () => void;
  onSaved: () => void;
}

export function RoomTypeEditorModal({
  hotelId,
  initial,
  onClose,
  onSaved,
}: RoomTypeEditorModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [shortDesc, setShortDesc] = useState(initial?.short_description ?? '');
  const [detailedDesc, setDetailedDesc] = useState(initial?.detailed_description ?? '');
  const [coverUrl, setCoverUrl] = useState(initial?.cover_image_url ?? '');
  const [maxAdults, setMaxAdults] = useState(
    initial?.max_adults !== null && initial?.max_adults !== undefined ? String(initial.max_adults) : ''
  );
  const [maxChildren, setMaxChildren] = useState(
    initial?.max_children !== null && initial?.max_children !== undefined
      ? String(initial.max_children)
      : ''
  );
  const [maxOccupancy, setMaxOccupancy] = useState(
    initial?.max_occupancy !== null && initial?.max_occupancy !== undefined
      ? String(initial.max_occupancy)
      : ''
  );
  const [bedType, setBedType] = useState(initial?.bed_type ?? '');
  const [roomArea, setRoomArea] = useState(
    initial?.room_area !== null && initial?.room_area !== undefined ? String(initial.room_area) : ''
  );
  const [areaUnit, setAreaUnit] = useState(initial?.area_unit ?? 'sq ft');
  const [isAc, setIsAc] = useState(initial?.is_ac ?? true);
  const [amenitiesText, setAmenitiesText] = useState((initial?.amenities ?? []).join(', '));
  const [basePrice, setBasePrice] = useState(
    initial?.base_price !== null && initial?.base_price !== undefined ? String(initial.base_price) : ''
  );
  const [displayOrder, setDisplayOrder] = useState(String(initial?.display_order ?? 0));
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [isGuestVisible, setIsGuestVisible] = useState(initial?.is_guest_visible ?? true);

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const markDirty = () => {
    if (!dirty) setDirty(true);
  };

  const handleClose = () => {
    if (dirty && !window.confirm('Discard unsaved changes to this room type?')) {
      return;
    }
    onClose();
  };

  const parseOptInt = (v: string): number | null => {
    if (!v.trim()) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return NaN;
    return Math.floor(n);
  };

  const parseOptNum = (v: string): number | null => {
    if (!v.trim()) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return NaN;
    return n;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Room type name must be at least 2 characters.');
      return;
    }

    const adults = parseOptInt(maxAdults);
    const children = parseOptInt(maxChildren);
    const occupancy = parseOptInt(maxOccupancy);
    const area = parseOptNum(roomArea);
    const price = parseOptNum(basePrice);

    if ([adults, children, occupancy, area, price].some((x) => Number.isNaN(x))) {
      setError('Numeric fields (capacity, area, price) cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        hotel_id: hotelId,
        name: trimmedName,
        short_description: shortDesc.trim() || null,
        detailed_description: detailedDesc.trim() || null,
        cover_image_url: coverUrl.trim() || null,
        max_adults: adults,
        max_children: children,
        max_occupancy: occupancy,
        bed_type: bedType.trim() || null,
        room_area: area,
        area_unit: areaUnit,
        is_ac: isAc,
        amenities: amenitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        base_price: price,
        display_order: Math.floor(Number(displayOrder) || 0),
        is_active: isActive,
        is_guest_visible: isGuestVisible,
        updated_at: new Date().toISOString(),
      };

      const { error: dbErr } = initial
        ? await supabase.from('room_types').update(payload).eq('id', initial.id).eq('hotel_id', hotelId)
        : await supabase.from('room_types').insert(payload);

      if (dbErr) throw dbErr;
      setDirty(false);
      onSaved();
    } catch (err) {
      setError((err as Error).message || 'Failed to save room type.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E8E2DA] bg-white p-6 shadow-2xl dark:border-[#34353D] dark:bg-[#1A1B20]">
        <div className="flex items-center justify-between border-b border-[#E8E2DA] pb-3 dark:border-[#34353D]">
          <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
            {initial ? `Edit Room Type: ${initial.name}` : 'Add Room Type'}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-[#665E59] hover:bg-[#F8F7F4] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} onChange={markDirty} className="mt-4 space-y-5 text-sm">
          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-[#FF858E]">
              {error}
            </div>
          )}

          {/* Basic Information */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Basic Information
            </legend>
            <div>
              <label className="mb-1 block text-xs font-semibold">Room Type Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Deluxe Room"
                className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Short Description</label>
              <input
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                placeholder="Brief summary for reception & guests"
                className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Detailed Description</label>
              <textarea
                rows={2}
                value={detailedDesc}
                onChange={(e) => setDetailedDesc(e.target.value)}
                className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
              />
            </div>
          </fieldset>

          {/* Images */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Images
            </legend>
            <div>
              <label className="mb-1 block text-xs font-semibold">Cover Image URL</label>
              <input
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
              />
            </div>
          </fieldset>

          {/* Capacity & Area */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Capacity and Area
            </legend>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Max Adults</label>
                <input
                  type="number"
                  min={0}
                  value={maxAdults}
                  onChange={(e) => setMaxAdults(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Max Children</label>
                <input
                  type="number"
                  min={0}
                  value={maxChildren}
                  onChange={(e) => setMaxChildren(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Max Total</label>
                <input
                  type="number"
                  min={0}
                  value={maxOccupancy}
                  onChange={(e) => setMaxOccupancy(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Bed Type</label>
                <input
                  value={bedType}
                  onChange={(e) => setBedType(e.target.value)}
                  placeholder="King / Twin"
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Room Area</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={roomArea}
                  onChange={(e) => setRoomArea(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Unit</label>
                <select
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                >
                  <option value="sq ft">sq ft</option>
                  <option value="sq m">sq m</option>
                </select>
              </div>
            </div>
          </fieldset>

          {/* Facilities & Pricing */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Facilities &amp; Pricing
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Optional Base Price</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  placeholder="Leave blank if N/A"
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={isAc}
                    onChange={(e) => setIsAc(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  Air-Conditioned (AC)
                </label>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Amenities (comma-separated)
              </label>
              <input
                value={amenitiesText}
                onChange={(e) => setAmenitiesText(e.target.value)}
                placeholder="Wi-Fi, Smart TV, Tea/Coffee Maker, Balcony"
                className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
              />
            </div>
          </fieldset>

          {/* Visibility */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Visibility &amp; Ordering
            </legend>
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Active
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={isGuestVisible}
                  onChange={(e) => setIsGuestVisible(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Guest Visible
              </label>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold">Display Order:</label>
                <input
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="w-20 rounded-xl border border-[#E8E2DA] px-2.5 py-1 text-xs dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 border-t border-[#E8E2DA] pt-4 dark:border-[#34353D]">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-[#E8E2DA] px-4 py-2 text-xs font-semibold dark:border-[#34353D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#641B30] px-5 py-2 text-xs font-bold text-white hover:bg-[#521526] disabled:opacity-60 dark:bg-[#E2BD78] dark:text-[#101114]"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
