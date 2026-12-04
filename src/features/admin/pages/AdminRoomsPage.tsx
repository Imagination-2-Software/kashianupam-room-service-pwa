import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Plus, QrCode, RotateCcw, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { QrPrintModal } from '@/features/admin/components/QrPrintModal';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatDateTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import { roomFormSchema } from '@/shared/lib/validators';
import type { Room, RoomStatus, ServiceRequest } from '@/shared/types/domain';

type RoomFormValues = z.infer<typeof roomFormSchema>;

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

  const [showAddModal, setShowAddModal] = useState(false);
  const [qrRoom, setQrRoom] = useState<Room | null>(null);
  const [hotelQrData, setHotelQrData] = useState<{ token: string; dataUrl: string } | null>(null);
  const [historyRoom, setHistoryRoom] = useState<Room | null>(null);

  const isAdmin = activeRole === 'super_admin' || activeRole === 'hotel_admin';

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: { room_type: 'Deluxe', status: 'available' },
  });

  const { data: rooms = [], isLoading } = useQuery({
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

  const { data: roomHistory = [] } = useQuery({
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

  const createRoom = useMutation({
    mutationFn: async (values: RoomFormValues) => {
      const { error } = await supabase.from('rooms').insert({
        hotel_id: activeHotelId!,
        room_number: values.room_number,
        floor: values.floor || null,
        room_type: values.room_type,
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
          <h1 className="text-2xl font-semibold text-slate-900">Rooms &amp; QR Codes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage hotel rooms, occupancy status, and hotel/room QR codes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void openHotelQr()}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            <QrCode className="h-4 w-4" />
            Hotel Check-In QR
          </button>
          {isAdmin && (
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Add Room
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading rooms...</p>
      ) : rooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">No rooms configured yet.</p>
          <p className="mt-1 text-xs text-slate-500">Add your first room to generate its QR code.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Room</th>
                  <th className="px-5 py-3.5">Floor</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((room) => (
                  <tr key={room.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      Room {room.room_number}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{room.floor || '—'}</td>
                    <td className="px-5 py-3.5 text-slate-600">{room.room_type}</td>
                    <td className="px-5 py-3.5">
                      <select
                        value={room.status}
                        onChange={(e) =>
                          updateStatus.mutate({
                            roomId: room.id,
                            status: e.target.value as RoomStatus,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium capitalize text-slate-700"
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
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR Code
                        </button>
                        <button
                          onClick={() => setHistoryRoom(room)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          title="Room Request History"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => void handleResetStay(room)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
                            className="inline-flex items-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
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

      {/* Add Room Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">Add New Room</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit((vals) => createRoom.mutate(vals))}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Room Number</label>
                <input
                  placeholder="101"
                  {...register('room_number')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.room_number && (
                  <p className="mt-1 text-xs text-rose-600">{errors.room_number.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Floor</label>
                  <input
                    placeholder="1st"
                    {...register('floor')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Room Type</label>
                  <input
                    placeholder="Deluxe"
                    {...register('room_type')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Initial Status</label>
                <select
                  {...register('status')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {ROOM_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createRoom.isPending}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-100 pb-3 text-left">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Hotel Check-In QR</h3>
                <p className="text-xs text-slate-500">Guests scan &amp; enter their Room Number</p>
              </div>
              <button onClick={() => setHotelQrData(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6">
              <img src={hotelQrData.dataUrl} alt="Hotel QR" className="h-56 w-56 rounded-xl bg-white p-2 shadow-sm" />
              <p className="no-print mt-3 max-w-full truncate font-mono text-[10px] text-slate-400">
                {window.location.origin}/h/{hotelQrData.token}
              </p>
            </div>
            <div className="no-print mt-4 flex justify-center gap-2">
              <a
                href={hotelQrData.dataUrl}
                download="SmartStay-Hotel-QR.png"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Download PNG
              </a>
              <button
                onClick={() => window.print()}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Print Card
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room History Drawer */}
      {historyRoom && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Room {historyRoom.room_number} History
              </h3>
              <button onClick={() => setHistoryRoom(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {roomHistory.length === 0 ? (
                <p className="text-sm text-slate-500">No service requests recorded for this room.</p>
              ) : (
                roomHistory.map((req) => (
                  <div key={req.id} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {req.request_code}
                      </span>
                      <StatusBadge status={req.status} />
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-slate-900">
                      {req.service_request_items
                        ?.map((i) => `${i.service_name_snapshot} x${i.quantity}`)
                        .join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{formatDateTime(req.created_at)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
