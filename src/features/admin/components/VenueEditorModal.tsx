import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/shared/lib/supabaseClient';
import type { HotelVenue } from '@/shared/types/domain';

interface VenueEditorModalProps {
  hotelId: string;
  initial: HotelVenue | null;
  onClose: () => void;
  onSaved: () => void;
}

export function VenueEditorModal({
  hotelId,
  initial,
  onClose,
  onSaved,
}: VenueEditorModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [locationFloor, setLocationFloor] = useState(initial?.location_floor ?? '');
  const [coverUrl, setCoverUrl] = useState(initial?.cover_image_url ?? '');

  const [seatingCap, setSeatingCap] = useState(
    initial?.seating_capacity !== null && initial?.seating_capacity !== undefined
      ? String(initial.seating_capacity)
      : ''
  );
  const [maxGuestCap, setMaxGuestCap] = useState(
    initial?.max_guest_capacity !== null && initial?.max_guest_capacity !== undefined
      ? String(initial.max_guest_capacity)
      : ''
  );
  const [standingCap, setStandingCap] = useState(
    initial?.standing_capacity !== null && initial?.standing_capacity !== undefined
      ? String(initial.standing_capacity)
      : ''
  );

  const [totalArea, setTotalArea] = useState(
    initial?.total_area !== null && initial?.total_area !== undefined ? String(initial.total_area) : ''
  );
  const [coveredArea, setCoveredArea] = useState(
    initial?.covered_area !== null && initial?.covered_area !== undefined
      ? String(initial.covered_area)
      : ''
  );
  const [openArea, setOpenArea] = useState(
    initial?.open_area !== null && initial?.open_area !== undefined ? String(initial.open_area) : ''
  );
  const [areaUnit, setAreaUnit] = useState(initial?.area_unit ?? 'sq ft');
  const [settingType, setSettingType] = useState<string>(initial?.setting_type ?? '');
  const [isAc, setIsAc] = useState<string>(
    initial?.is_ac === true ? 'yes' : initial?.is_ac === false ? 'no' : ''
  );

  const [openingTime, setOpeningTime] = useState(initial?.opening_time ?? '');
  const [closingTime, setClosingTime] = useState(initial?.closing_time ?? '');
  const [facilitiesText, setFacilitiesText] = useState((initial?.facilities ?? []).join(', '));
  const [optionalPricing, setOptionalPricing] = useState(
    initial?.optional_pricing !== null && initial?.optional_pricing !== undefined
      ? String(initial.optional_pricing)
      : ''
  );
  const [additionalNotes, setAdditionalNotes] = useState(initial?.additional_notes ?? '');

  // Banquet layouts
  const layouts = initial?.banquet_layouts ?? {};
  const [theatreCap, setTheatreCap] = useState(
    layouts.theatre !== null && layouts.theatre !== undefined ? String(layouts.theatre) : ''
  );
  const [roundCap, setRoundCap] = useState(
    layouts.round_table !== null && layouts.round_table !== undefined
      ? String(layouts.round_table)
      : ''
  );
  const [classroomCap, setClassroomCap] = useState(
    layouts.classroom !== null && layouts.classroom !== undefined ? String(layouts.classroom) : ''
  );
  const [conferenceCap, setConferenceCap] = useState(
    layouts.conference !== null && layouts.conference !== undefined ? String(layouts.conference) : ''
  );

  const [displayOrder, setDisplayOrder] = useState(String(initial?.display_order ?? 0));
  const [isActive, setIsActive] = useState(initial?.is_active ?? false);
  const [isGuestVisible, setIsGuestVisible] = useState(initial?.is_guest_visible ?? false);

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    if (dirty && !window.confirm('Discard unsaved changes to this venue?')) {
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

    if (name.trim().length < 2) {
      setError('Venue name must be at least 2 characters.');
      return;
    }

    const sCap = parseOptInt(seatingCap);
    const mCap = parseOptInt(maxGuestCap);
    const stCap = parseOptInt(standingCap);
    const tArea = parseOptNum(totalArea);
    const cArea = parseOptNum(coveredArea);
    const oArea = parseOptNum(openArea);
    const price = parseOptNum(optionalPricing);
    const thCap = parseOptInt(theatreCap);
    const rdCap = parseOptInt(roundCap);
    const clCap = parseOptInt(classroomCap);
    const cfCap = parseOptInt(conferenceCap);

    if (
      [sCap, mCap, stCap, tArea, cArea, oArea, price, thCap, rdCap, clCap, cfCap].some((x) =>
        Number.isNaN(x)
      )
    ) {
      setError('All capacity, area, and price fields must be non-negative numbers.');
      return;
    }

    if (cArea !== null && tArea !== null && cArea > tArea) {
      setError('Covered area cannot exceed total area.');
      return;
    }

    if (sCap !== null && mCap !== null && sCap > mCap) {
      setError('Seating capacity cannot exceed maximum guest capacity.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        hotel_id: hotelId,
        name: name.trim(),
        category: category.trim() || null,
        description: description.trim() || null,
        location_floor: locationFloor.trim() || null,
        cover_image_url: coverUrl.trim() || null,
        seating_capacity: sCap,
        max_guest_capacity: mCap,
        standing_capacity: stCap,
        total_area: tArea,
        covered_area: cArea,
        open_area: oArea,
        area_unit: areaUnit,
        setting_type: settingType || null,
        is_ac: isAc === 'yes' ? true : isAc === 'no' ? false : null,
        opening_time: openingTime || null,
        closing_time: closingTime || null,
        facilities: facilitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        optional_pricing: price,
        additional_notes: additionalNotes.trim() || null,
        banquet_layouts: {
          theatre: thCap,
          round_table: rdCap,
          classroom: clCap,
          conference: cfCap,
        },
        display_order: Math.floor(Number(displayOrder) || 0),
        is_active: isActive,
        is_guest_visible: isGuestVisible,
        updated_at: new Date().toISOString(),
      };

      const { error: dbErr } = initial
        ? await supabase.from('hotel_venues').update(payload).eq('id', initial.id).eq('hotel_id', hotelId)
        : await supabase.from('hotel_venues').insert(payload);

      if (dbErr) throw dbErr;
      setDirty(false);
      onSaved();
    } catch (err) {
      setError((err as Error).message || 'Failed to save venue.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E8E2DA] bg-white p-6 shadow-2xl dark:border-[#34353D] dark:bg-[#1A1B20]">
        <div className="flex items-center justify-between border-b border-[#E8E2DA] pb-3 dark:border-[#34353D]">
          <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
            {initial ? `Edit Venue: ${initial.name}` : 'Add Venue / Facility'}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-[#665E59] hover:bg-[#F8F7F4] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          onChange={() => {
            if (!dirty) setDirty(true);
          }}
          className="mt-4 space-y-5 text-sm"
        >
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Venue Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Banquet Hall / Dining Venue / Facility"
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Location / Floor</label>
                <input
                  value={locationFloor}
                  onChange={(e) => setLocationFloor(e.target.value)}
                  placeholder="e.g. Rooftop / 2nd Floor"
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Setting</label>
                <select
                  value={settingType}
                  onChange={(e) => setSettingType(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                >
                  <option value="">Not configured</option>
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                  <option value="semi_covered">Semi-covered</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
              />
            </div>
          </fieldset>

          {/* Images */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Images
            </legend>
            <input
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="Cover Image URL (https://...)"
              className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
            />
          </fieldset>

          {/* Capacity & Area */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Capacity and Area
            </legend>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Seating Capacity</label>
                <input
                  type="number"
                  min={0}
                  value={seatingCap}
                  onChange={(e) => setSeatingCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Max Guest Capacity</label>
                <input
                  type="number"
                  min={0}
                  value={maxGuestCap}
                  onChange={(e) => setMaxGuestCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Standing Capacity</label>
                <input
                  type="number"
                  min={0}
                  value={standingCap}
                  onChange={(e) => setStandingCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Total Area</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={totalArea}
                  onChange={(e) => setTotalArea(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Covered Area</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={coveredArea}
                  onChange={(e) => setCoveredArea(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Open Area</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={openArea}
                  onChange={(e) => setOpenArea(e.target.value)}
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

            <div className="grid grid-cols-4 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Theatre</label>
                <input
                  type="number"
                  min={0}
                  value={theatreCap}
                  onChange={(e) => setTheatreCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Round Table</label>
                <input
                  type="number"
                  min={0}
                  value={roundCap}
                  onChange={(e) => setRoundCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Classroom</label>
                <input
                  type="number"
                  min={0}
                  value={classroomCap}
                  onChange={(e) => setClassroomCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Conference</label>
                <input
                  type="number"
                  min={0}
                  value={conferenceCap}
                  onChange={(e) => setConferenceCap(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
            </div>
          </fieldset>

          {/* Facilities & Operating Info */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-[#641B30] dark:text-[#E2BD78]">
              Facilities &amp; Operating Information
            </legend>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Opening Time</label>
                <input
                  type="time"
                  value={openingTime}
                  onChange={(e) => setOpeningTime(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Closing Time</label>
                <input
                  type="time"
                  value={closingTime}
                  onChange={(e) => setClosingTime(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Air-Conditioned</label>
                <select
                  value={isAc}
                  onChange={(e) => setIsAc(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                >
                  <option value="">Not configured</option>
                  <option value="yes">Yes (AC)</option>
                  <option value="no">No (Non-AC)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Available Facilities (comma-separated)
                </label>
                <input
                  value={facilitiesText}
                  onChange={(e) => setFacilitiesText(e.target.value)}
                  placeholder="Projector, Sound System, Stage, Wi-Fi"
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Optional Pricing</label>
                <input
                  type="number"
                  min={0}
                  value={optionalPricing}
                  onChange={(e) => setOptionalPricing(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Additional Notes</label>
              <input
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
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
