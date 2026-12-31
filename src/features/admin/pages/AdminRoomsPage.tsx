import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  Building2,
  Edit3,
  History,
  Plus,
  QrCode,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { QrPrintModal } from '@/features/admin/components/QrPrintModal';
import { RoomTypeEditorModal } from '@/features/admin/components/RoomTypeEditorModal';
import { VenueEditorModal } from '@/features/admin/components/VenueEditorModal';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatDateTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import { roomFormSchema } from '@/shared/lib/validators';
import type {
  HotelVenue,
  Room,
  RoomStatus,
  RoomType,
  ServiceRequest,
} from '@/shared/types/domain';

type RoomFormValues = z.infer<typeof roomFormSchema>;
type SectionTab = 'room_types' | 'venues' | 'hotel_qr' | 'rooms';

const ROOM_STATUS_OPTIONS: RoomStatus[] = [
  'available',
  'occupied',
  'cleaning',
  'maintenance',
  'out_of_service',
];

export function AdminRoomsPage() {
  const { activeHotelId, activeRole, session } = useAdminAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<SectionTab>('room_types');
  const [showAddModal, setShowAddModal] = useState(false);
  const [qrRoom, setQrRoom] = useState<Room | null>(null);
  const [hotelQrData, setHotelQrData] = useState<{ token: string; dataUrl: string } | null>(null);
  const [historyRoom, setHistoryRoom] = useState<Room | null>(null);

  const [editingRoomType, setEditingRoomType] = useState<RoomType | null | 'new'>(null);
  const [editingVenue, setEditingVenue] = useState<HotelVenue | null | 'new'>(null);
  const [roomTypeSearch, setRoomTypeSearch] = useState('');

  const isAdmin = activeRole === 'super_admin' || activeRole === 'hotel_admin';
  const canManage = isAdmin || activeRole === 'receptionist';

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: { room_type: 'Standard', status: 'available' },
  });

  const selectedRoomTypeName = watch('room_type');

  const { data: rooms = [], isLoading: roomsLoading } = useQuery({
    queryKey: ['admin-rooms', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .eq('is_active', true)
        .order('room_number', { ascending: true });
      if (error) throw error;
      return data as Room[];
    },
  });

  const {
    data: roomTypes = [],
    isLoading: rtLoading,
    error: rtError,
  } = useQuery({
    queryKey: ['admin-room-types', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('room_types')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .order('display_order', { ascending: true })
        .order('name', { ascending: true });
      if (error) throw error;
      return (data as RoomType[] | null) ?? [];
    },
  });

  const {
    data: venues = [],
    isLoading: venuesLoading,
    error: venuesError,
  } = useQuery({
    queryKey: ['admin-venues', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hotel_venues')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .order('display_order', { ascending: true })
        .order('name', { ascending: true });
      if (error) throw error;
      return (data as HotelVenue[] | null) ?? [];
    },
  });

  const toggleRoomTypeActive = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('room_types')
        .update({ is_active: isActive })
        .eq('id', id)
        .eq('hotel_id', activeHotelId!);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-room-types', activeHotelId] });
    },
  });

  const toggleVenueActive = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('hotel_venues')
        .update({ is_active: isActive })
        .eq('id', id)
        .eq('hotel_id', activeHotelId!);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-venues', activeHotelId] });
    },
  });

  // Fix: destructure isLoading so Room History never flashes an incorrect empty state
  const { data: roomHistory = [], isLoading: historyLoading } = useQuery({
    queryKey: ['admin-room-history', historyRoom?.id],
    enabled: Boolean(historyRoom?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('service_requests')
        .select('*, service_request_items(*)')
        .eq('room_id', historyRoom!.id)
        .order('created_at', { ascending: false })
        .limit(25);
      if (error) throw error;
      return data as ServiceRequest[];
    },
  });

  const activeRoomTypeOptions = useMemo(() => {
    const active = roomTypes.filter((rt) => rt.is_active);
    if (active.length > 0) return active;
    // Fallback to distinct legacy room types if room_types table is empty/unmigrated
    const distinct = Array.from(new Set(rooms.map((r) => r.room_type.trim()).filter(Boolean)));
    return distinct.map((name, idx) => ({ id: `legacy-${idx}`, name } as Pick<RoomType, 'id' | 'name'>));
  }, [roomTypes, rooms]);

  const filteredRoomTypeOptions = useMemo(() => {
    const q = roomTypeSearch.trim().toLowerCase();
    if (!q) return activeRoomTypeOptions;
    return activeRoomTypeOptions.filter((rt) => rt.name.toLowerCase().includes(q));
  }, [activeRoomTypeOptions, roomTypeSearch]);

  const createRoom = useMutation({
    mutationFn: async (values: RoomFormValues) => {
      const matchedRt = roomTypes.find(
        (rt) => rt.name.trim().toLowerCase() === values.room_type.trim().toLowerCase()
      );
      const { error } = await supabase.from('rooms').insert({
        hotel_id: activeHotelId!,
        room_number: values.room_number,
        floor: values.floor || null,
        room_type: values.room_type,
        ...(matchedRt ? { room_type_id: matchedRt.id } : {}),
        status: values.status,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      reset();
      setShowAddModal(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-rooms', activeHotelId] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ roomId, status }: { roomId: string; status: RoomStatus }) => {
      const { error } = await supabase.from('rooms').update({ status }).eq('id', roomId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-rooms', activeHotelId] });
    },
  });

  const deactivateRoom = useMutation({
    mutationFn: async (roomId: string) => {
      const { error } = await supabase.from('rooms').update({ is_active: false }).eq('id', roomId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-rooms', activeHotelId] });
    },
  });

  const handleResetStay = async (room: Room) => {
    if (!session?.access_token) return;
    if (
      !window.confirm(
        `Reset guest stay session for Room ${room.room_number}? Previous requests will no longer be visible to the next guest.`
      )
    ) {
      return;
    }
    await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      },
      body: JSON.stringify({ action: 'reset_stay', roomId: room.id }),
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-rooms', activeHotelId] });
  };

  const openHotelQr = async () => {
    if (!session?.access_token || !activeHotelId) return;
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-qr?hotelId=${activeHotelId}`,
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
      }
    );
    const data = await res.json();
    if (!res.ok) return;
    const QRCode = (await import('qrcode')).default;
    const url = `${window.location.origin}/h/${data.hotelToken}`;
    const dataUrl = await QRCode.toDataURL(url, { width: 600, margin: 2 });
    setHotelQrData({ token: data.hotelToken, dataUrl });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#211A18] dark:text-[#F7F4EE]">
            Rooms, Venues &amp; QR
          </h1>
          <p className="mt-1 text-sm text-[#665E59] dark:text-[#B9BBC5]">
            Manage room types, hotel venues &amp; facilities, check-in QR, and individual rooms.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void openHotelQr()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#B18A48]/50 bg-[#F4EEE5] px-4 py-2.5 text-sm font-semibold text-[#641B30] hover:bg-[#EADBC4] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]"
          >
            <QrCode className="h-4 w-4" />
            Hotel Check-In QR
          </button>
          {isAdmin && (
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#641B30] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#521526] dark:bg-[#E2BD78] dark:text-[#101114]"
            >
              <Plus className="h-4 w-4" />
              Add Room
            </button>
          )}
        </div>
      </div>

      {/* 4 Clear Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E8E2DA] pb-3 dark:border-[#34353D]">
        {(
          [
            { id: 'room_types', label: '1. Room Types' },
            { id: 'venues', label: '2. Venues & Facilities' },
            { id: 'hotel_qr', label: '3. Hotel Check-In QR' },
            { id: 'rooms', label: '4. Individual Rooms' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === tab.id
                ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                : 'border border-[#E8E2DA] bg-white text-[#665E59] hover:text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#B9BBC5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ROOM TYPES */}
      {activeTab === 'room_types' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#665E59] dark:text-[#B9BBC5]">
              Configure room categories, occupancy, area, and guest visibility.
            </p>
            {canManage && (
              <button
                type="button"
                onClick={() => setEditingRoomType('new')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#641B30] px-3.5 py-2 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Room Type
              </button>
            )}
          </div>

          {rtError ? (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-5 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-[#FF858E]">
              <p className="font-bold">Database migration required for Room Types</p>
              <p className="mt-1">
                {(rtError as Error).message}. Run{' '}
                <code>supabase/manual_run_rooms_venues_notifications.sql</code> in Supabase SQL Editor.
              </p>
            </div>
          ) : rtLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-44 animate-pulse rounded-2xl border border-[#E8E2DA] bg-white dark:border-[#34353D] dark:bg-[#1A1B20]"
                />
              ))}
            </div>
          ) : roomTypes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8E2DA] bg-white p-8 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
              <BedDouble className="mx-auto h-8 w-8 text-[#665E59]" />
              <p className="mt-2 text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                No room types configured yet
              </p>
              <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                Add room types (e.g. Standard, Deluxe, Suite) to standardize room classification.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {roomTypes.map((rt) => (
                <div
                  key={rt.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E8E2DA] bg-white shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]"
                >
                  {rt.cover_image_url ? (
                    <img
                      src={rt.cover_image_url}
                      alt={rt.name}
                      className="h-36 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-28 items-center justify-center bg-[#F4EEE5] text-[#641B30] dark:bg-[#23242A] dark:text-[#E2BD78]">
                      <BedDouble className="h-8 w-8" />
                    </div>
                  )}
                  <div className="flex-1 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
                        {rt.name}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          rt.is_active
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-[#65D6A3]'
                            : 'bg-slate-100 text-slate-600 dark:bg-[#23242A] dark:text-[#B9BBC5]'
                        }`}
                      >
                        {rt.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                      {rt.short_description || 'Not configured'}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                      <span>
                        Max Occupancy:{' '}
                        <strong className="text-[#211A18] dark:text-[#F7F4EE]">
                          {rt.max_occupancy ?? 'Not configured'}
                        </strong>
                      </span>
                      <span>
                        Area:{' '}
                        <strong className="text-[#211A18] dark:text-[#F7F4EE]">
                          {rt.room_area ? `${rt.room_area} ${rt.area_unit}` : 'Not configured'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex items-center justify-between border-t border-[#E8E2DA] px-4 py-2.5 dark:border-[#34353D]">
                      <button
                        type="button"
                        onClick={() => setEditingRoomType(rt)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#641B30] hover:underline dark:text-[#E2BD78]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Room Type
                      </button>
                      <button
                        type="button"
                        disabled={toggleRoomTypeActive.isPending}
                        onClick={() =>
                          toggleRoomTypeActive.mutate({ id: rt.id, isActive: !rt.is_active })
                        }
                        className="rounded-lg border border-[#E8E2DA] px-2.5 py-1 text-[11px] font-semibold text-[#665E59] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
                      >
                        {rt.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VENUES & FACILITIES */}
      {activeTab === 'venues' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#665E59] dark:text-[#B9BBC5]">
              Manage hotel facilities, dining venues, and banquet halls (separate from guest rooms).
            </p>
            {canManage && (
              <button
                type="button"
                onClick={() => setEditingVenue('new')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#641B30] px-3.5 py-2 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Venue
              </button>
            )}
          </div>

          {venuesError ? (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-5 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-[#FF858E]">
              <p className="font-bold">Database migration required for Venues &amp; Facilities</p>
              <p className="mt-1">
                {(venuesError as Error).message}. Run{' '}
                <code>supabase/manual_run_rooms_venues_notifications.sql</code> in Supabase SQL Editor.
              </p>
            </div>
          ) : venuesLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1].map((n) => (
                <div
                  key={n}
                  className="h-44 animate-pulse rounded-2xl border border-[#E8E2DA] bg-white dark:border-[#34353D] dark:bg-[#1A1B20]"
                />
              ))}
            </div>
          ) : venues.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8E2DA] bg-white p-8 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
              <Building2 className="mx-auto h-8 w-8 text-[#665E59]" />
              <p className="mt-2 text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                No venues configured yet
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {venues.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E8E2DA] bg-white shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]"
                >
                  {v.cover_image_url ? (
                    <img src={v.cover_image_url} alt={v.name} className="h-36 w-full object-cover" />
                  ) : (
                    <div className="flex h-24 items-center justify-center bg-[#F4EEE5] text-[#641B30] dark:bg-[#23242A] dark:text-[#E2BD78]">
                      <Building2 className="h-7 w-7" />
                    </div>
                  )}
                  <div className="flex-1 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
                          {v.name}
                        </h3>
                        <p className="text-xs text-[#665E59] dark:text-[#B9BBC5]">
                          {v.category || 'Facility'}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          v.is_active
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-[#65D6A3]'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {v.is_active ? 'Active' : 'Draft / Incomplete'}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                      <span>
                        Seating:{' '}
                        <strong className="text-[#211A18] dark:text-[#F7F4EE]">
                          {v.seating_capacity ?? 'Not configured'}
                        </strong>
                      </span>
                      <span>
                        Total Area:{' '}
                        <strong className="text-[#211A18] dark:text-[#F7F4EE]">
                          {v.total_area ? `${v.total_area} ${v.area_unit}` : 'Not configured'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex items-center justify-between border-t border-[#E8E2DA] px-4 py-2.5 dark:border-[#34353D]">
                      <button
                        type="button"
                        onClick={() => setEditingVenue(v)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#641B30] hover:underline dark:text-[#E2BD78]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Venue Details
                      </button>
                      <button
                        type="button"
                        disabled={toggleVenueActive.isPending}
                        onClick={() =>
                          toggleVenueActive.mutate({ id: v.id, isActive: !v.is_active })
                        }
                        className="rounded-lg border border-[#E8E2DA] px-2.5 py-1 text-[11px] font-semibold text-[#665E59] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
                      >
                        {v.is_active ? 'Set Draft' : 'Activate'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HOTEL CHECK-IN QR */}
      {activeTab === 'hotel_qr' && (
        <div className="rounded-2xl border border-[#E8E2DA] bg-white p-6 text-center shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
          <QrCode className="mx-auto h-10 w-10 text-[#641B30] dark:text-[#E2BD78]" />
          <h2 className="mt-3 font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
            Hotel-Wide Check-In QR
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#665E59] dark:text-[#B9BBC5]">
            Guests scan this QR code anywhere in the hotel and enter their suite/room number to access Digital Concierge.
          </p>
          <button
            type="button"
            onClick={() => void openHotelQr()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#641B30] px-5 py-2.5 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
          >
            <QrCode className="h-4 w-4" />
            Generate / View Hotel Check-In QR
          </button>
        </div>
      )}

      {/* TAB 4: INDIVIDUAL ROOMS */}
      {activeTab === 'rooms' && (
        <>
          {roomsLoading ? (
            <p className="text-sm text-[#665E59]">Loading rooms...</p>
          ) : rooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8E2DA] bg-white p-10 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
              <p className="text-sm font-medium text-[#211A18] dark:text-[#F7F4EE]">
                No rooms configured yet.
              </p>
              <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                Add your first room to generate its QR code.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E8E2DA] bg-white shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
              <div className="max-h-[70vh] overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-[#E8E2DA] bg-[#F8F7F4] text-xs font-semibold uppercase tracking-wider text-[#665E59] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#B9BBC5]">
                    <tr>
                      <th className="px-5 py-3.5">Room</th>
                      <th className="px-5 py-3.5">Floor</th>
                      <th className="px-5 py-3.5">Type</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
                    {rooms.map((room) => (
                      <tr key={room.id} className="hover:bg-[#F8F7F4]/70 dark:hover:bg-[#23242A]/50">
                        <td className="px-5 py-3.5 font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                          Room {room.room_number}
                        </td>
                        <td className="px-5 py-3.5 text-[#665E59] dark:text-[#B9BBC5]">
                          {room.floor || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-[#665E59] dark:text-[#B9BBC5]">
                          {room.room_type}
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            value={room.status}
                            onChange={(e) =>
                              updateStatus.mutate({
                                roomId: room.id,
                                status: e.target.value as RoomStatus,
                              })
                            }
                            className="rounded-lg border border-[#E8E2DA] bg-white px-2.5 py-1 text-xs font-medium capitalize text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
                          >
                            {ROOM_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st.replace(/_/g, ' ')}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setQrRoom(room)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#B18A48]/50 bg-[#F4EEE5] px-2.5 py-1.5 text-xs font-semibold text-[#641B30] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              QR Code
                            </button>
                            <button
                              onClick={() => setHistoryRoom(room)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2DA] px-2.5 py-1.5 text-xs font-medium text-[#211A18] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:text-[#F7F4EE]"
                              title="Room Request History"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => void handleResetStay(room)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2DA] px-2.5 py-1.5 text-xs font-medium text-[#211A18] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:text-[#F7F4EE]"
                              title="Reset Guest Stay Session (Checkout)"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Deactivate Room ${room.room_number}? Guests will no longer be able to access concierge services for this room.`
                                    )
                                  ) {
                                    deactivateRoom.mutate(room.id);
                                  }
                                }}
                                className="inline-flex items-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-[#FF858E]"
                                title="Deactivate Room"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add Room Modal (with searchable dropdown from active room_types) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E8E2DA] bg-white p-6 shadow-2xl dark:border-[#34353D] dark:bg-[#1A1B20]">
            <div className="flex items-center justify-between border-b border-[#E8E2DA] pb-3 dark:border-[#34353D]">
              <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
                Add New Room
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#665E59] hover:text-[#211A18] dark:text-[#B9BBC5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit((vals) => createRoom.mutate(vals))}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold">Room Number</label>
                <input
                  placeholder="101"
                  {...register('room_number')}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                />
                {errors.room_number && (
                  <p className="mt-1 text-xs text-rose-600">{errors.room_number.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Floor</label>
                  <input
                    placeholder="1st"
                    {...register('floor')}
                    className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Initial Status</label>
                  <select
                    {...register('status')}
                    className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                  >
                    {ROOM_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Room Type</label>
                <input
                  type="text"
                  value={roomTypeSearch}
                  onChange={(e) => setRoomTypeSearch(e.target.value)}
                  placeholder="Search active room types..."
                  className="mb-1.5 w-full rounded-xl border border-[#E8E2DA] px-3 py-1.5 text-xs dark:border-[#34353D] dark:bg-[#101114]"
                />
                <select
                  value={selectedRoomTypeName}
                  onChange={(e) => setValue('room_type', e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] px-3 py-2 text-sm dark:border-[#34353D] dark:bg-[#101114]"
                >
                  {filteredRoomTypeOptions.map((rt) => (
                    <option key={rt.id} value={rt.name}>
                      {rt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-[#E8E2DA] px-4 py-2 text-sm font-medium dark:border-[#34353D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createRoom.isPending}
                  className="rounded-xl bg-[#641B30] px-4 py-2 text-sm font-bold text-white hover:bg-[#521526] dark:bg-[#E2BD78] dark:text-[#101114]"
                >
                  {createRoom.isPending ? 'Saving...' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrRoom && (
        <QrPrintModal
          room={qrRoom}
          onClose={() => setQrRoom(null)}
          onRegenerated={() =>
            void queryClient.invalidateQueries({ queryKey: ['admin-rooms', activeHotelId] })
          }
        />
      )}

      {hotelQrData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl dark:bg-[#1A1B20]">
            <div className="no-print flex items-center justify-between border-b border-[#E8E2DA] pb-3 text-left dark:border-[#34353D]">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
                  Hotel Check-In QR
                </h3>
                <p className="text-xs text-[#665E59] dark:text-[#B9BBC5]">
                  Guests scan &amp; enter their Room Number
                </p>
              </div>
              <button
                onClick={() => setHotelQrData(null)}
                className="text-[#665E59] hover:text-[#211A18] dark:text-[#B9BBC5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#E8E2DA] bg-[#F8F7F4] p-6 dark:border-[#34353D] dark:bg-[#101114]">
              <img
                src={hotelQrData.dataUrl}
                alt="Hotel QR"
                className="h-56 w-56 rounded-xl bg-white p-2 shadow-sm"
              />
              <p className="no-print mt-3 max-w-full truncate font-mono text-[10px] text-[#665E59]">
                {window.location.origin}/h/{hotelQrData.token}
              </p>
            </div>
            <div className="no-print mt-4 flex justify-center gap-2">
              <a
                href={hotelQrData.dataUrl}
                download="SmartStay-Hotel-QR.png"
                className="rounded-xl bg-[#641B30] px-4 py-2 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
              >
                Download PNG
              </a>
              <button
                onClick={() => window.print()}
                className="rounded-xl border border-[#E8E2DA] px-4 py-2 text-xs font-semibold dark:border-[#34353D]"
              >
                Print Card
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room History Drawer (Fixes incorrect empty-state flash while loading) */}
      {historyRoom && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={() => setHistoryRoom(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#1A1B20]"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2DA] pb-3 dark:border-[#34353D]">
              <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
                Room {historyRoom.room_number} History
              </h3>
              <button
                onClick={() => setHistoryRoom(null)}
                className="text-[#665E59] hover:text-[#211A18] dark:text-[#B9BBC5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {historyLoading ? (
                <div className="space-y-2.5">
                  {[0, 1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-20 animate-pulse rounded-xl bg-[#F8F7F4] dark:bg-[#23242A]"
                    />
                  ))}
                </div>
              ) : roomHistory.length === 0 ? (
                <p className="text-sm text-[#665E59] dark:text-[#B9BBC5]">
                  No service requests recorded for this room.
                </p>
              ) : (
                roomHistory.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-[#E8E2DA] p-3.5 dark:border-[#34353D]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#641B30] dark:text-[#E2BD78]">
                        {req.request_code}
                      </span>
                      <StatusBadge status={req.status} />
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#211A18] dark:text-[#F7F4EE]">
                      {req.service_request_items
                        ?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`)
                        .join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                      {formatDateTime(req.created_at)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {editingRoomType && activeHotelId && (
        <RoomTypeEditorModal
          hotelId={activeHotelId}
          initial={editingRoomType === 'new' ? null : editingRoomType}
          onClose={() => setEditingRoomType(null)}
          onSaved={() => {
            setEditingRoomType(null);
            void queryClient.invalidateQueries({ queryKey: ['admin-room-types', activeHotelId] });
          }}
        />
      )}

      {editingVenue && activeHotelId && (
        <VenueEditorModal
          hotelId={activeHotelId}
          initial={editingVenue === 'new' ? null : editingVenue}
          onClose={() => setEditingVenue(null)}
          onSaved={() => {
            setEditingVenue(null);
            void queryClient.invalidateQueries({ queryKey: ['admin-venues', activeHotelId] });
          }}
        />
      )}
    </div>
  );
}
