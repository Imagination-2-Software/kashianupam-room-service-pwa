import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatCurrency, formatDateTime, isCancellableByGuest } from '@/shared/lib/formatters';
import type { FoodOrder, ServiceRequest } from '@/shared/types/domain';

interface StatusHistoryRow {
  id: string;
  entity_type: 'service_request' | 'food_order';
  entity_id: string;
  to_status: string;
  note: string | null;
  created_at: string;
}

const SERVICE_STEPS = ['submitted', 'acknowledged', 'in_progress', 'completed'] as const;
const ORDER_STEPS = [
  'submitted',
  'acknowledged',
  'preparing',
  'ready',
  'out_for_delivery',
  'delivered',
] as const;

function StatusTimeline({
  steps,
  currentStatus,
  rejectionReason,
}: {
  steps: readonly string[];
  currentStatus: string;
  rejectionReason?: string | null;
}) {
  if (currentStatus === 'rejected') {
    return (
      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
        <div className="flex items-center gap-1.5 font-semibold">
          <XCircle className="h-4 w-4" />
          Request Rejected
        </div>
        {rejectionReason && <p className="mt-1">Reason: {rejectionReason}</p>}
      </div>
    );
  }

  if (currentStatus === 'cancelled') {
    return (
      <p className="mt-3 text-xs font-medium text-slate-500">Cancelled by guest.</p>
    );
  }

  const currentIdx = steps.indexOf(currentStatus);

  return (
    <div className="mt-3 flex items-center justify-between gap-1">
      {steps.map((step, idx) => {
        const done = currentIdx >= idx;
        return (
          <div key={step} className="flex flex-1 flex-col items-center text-center">
            <div
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
              }`}
            >
              {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3 w-3" />}
            </div>
            <span
              className={`mt-1 text-[9px] font-semibold capitalize ${
                done ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {step.replace(/_/g, ' ')}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function GuestRequestsPage() {
  const { session, guestSupabase } = useGuestSession();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'services' | 'orders'>('services');

  const currency = session?.hotel.currency_code ?? 'INR';

  const { data: requests = [], isLoading: reqLoading } = useQuery({
    queryKey: ['guest-my-requests', session?.room.id, session?.stayId],
    enabled: Boolean(guestSupabase && session),
    queryFn: async () => {
      const { data, error } = await guestSupabase!
        .from('service_requests')
        .select('*, service_request_items(*)')
        .eq('room_id', session!.room.id)
        .eq('stay_id', session!.stayId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as ServiceRequest[];
    },
  });

  const { data: orders = [], isLoading: ordLoading } = useQuery({
    queryKey: ['guest-my-orders', session?.room.id, session?.stayId],
    enabled: Boolean(guestSupabase && session),
    queryFn: async () => {
      const { data, error } = await guestSupabase!
        .from('food_orders')
        .select('*, food_order_items(*)')
        .eq('room_id', session!.room.id)
        .eq('stay_id', session!.stayId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as FoodOrder[];
    },
  });

  // Also fetch status history for transparency
  useQuery({
    queryKey: ['guest-status-history', session?.room.id],
    enabled: Boolean(guestSupabase && session),
    queryFn: async () => {
      const { data } = await guestSupabase!
        .from('request_status_history')
        .select('*')
        .order('created_at', { ascending: true });
      return (data as StatusHistoryRow[] | null) ?? [];
    },
  });

  useEffect(() => {
    if (!guestSupabase || !session) return;

    const channel = guestSupabase
      .channel(`guest-live-${session.room.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_requests',
          filter: `room_id=eq.${session.room.id}`,
        },
        () => void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] })
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'food_orders',
          filter: `room_id=eq.${session.room.id}`,
        },
        () => void queryClient.invalidateQueries({ queryKey: ['guest-my-orders'] })
      )
      .subscribe();

    return () => {
      void guestSupabase.removeChannel(channel);
    };
  }, [guestSupabase, session, queryClient]);

  const cancelRequest = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/guest-requests`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session!.jwt}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({ requestId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to cancel');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] }),
  });

  const cancelOrder = useMutation({
    mutationFn: async (orderId: string) => {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/guest-orders`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session!.jwt}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to cancel');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['guest-my-orders'] }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">My Requests</h1>
        <p className="text-xs text-stone-500 dark:text-slate-400">
          Live status updates for Suite {session?.room.room_number}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#E7DFD3]/70 p-1 dark:bg-[#1C1E24] dark:border dark:border-[#2B2E38]">
        <button
          onClick={() => setTab('services')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            tab === 'services'
              ? 'bg-white text-stone-900 shadow-xs dark:bg-blue-600 dark:text-white'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Service Requests ({requests.length})
        </button>
        <button
          onClick={() => setTab('orders')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            tab === 'orders'
              ? 'bg-white text-stone-900 shadow-xs dark:bg-blue-600 dark:text-white'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Food Orders ({orders.length})
        </button>
      </div>

      {tab === 'services' ? (
        reqLoading ? (
          <p className="text-sm text-stone-500 dark:text-slate-400">Loading requests...</p>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E2D9CC] bg-white p-8 text-center text-sm text-stone-500 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-400">
            No service requests submitted yet.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="tap-card rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-stone-700 dark:text-slate-300">
                      {req.request_code}
                    </span>
                    <p className="text-[11px] text-stone-400 dark:text-slate-500">{formatDateTime(req.created_at)}</p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <p className="mt-2.5 text-sm font-semibold text-stone-900 dark:text-slate-100">
                  {req.service_request_items
                    ?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`)
                    .join(', ')}
                </p>

                <StatusTimeline
                  steps={SERVICE_STEPS}
                  currentStatus={req.status}
                  rejectionReason={req.rejection_reason}
                />

                {isCancellableByGuest(req.status) && (
                  <button
                    onClick={() => cancelRequest.mutate(req.id)}
                    disabled={cancelRequest.isPending}
                    className="mt-3 w-full rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-950/30"
                  >
                    Cancel Request
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : ordLoading ? (
        <p className="text-sm text-stone-500 dark:text-slate-400">Loading food orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E2D9CC] bg-white p-8 text-center text-sm text-stone-500 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-400">
          No food orders placed yet.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((ord) => (
            <div
              key={ord.id}
              className="tap-card rounded-2xl border border-[#E8DFD3] bg-white p-4 shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-stone-700 dark:text-stone-300">
                    {ord.order_code}
                  </span>
                  <p className="text-[11px] text-stone-400">{formatDateTime(ord.created_at)}</p>
                </div>
                <StatusBadge status={ord.status} />
              </div>

              <ul className="mt-2.5 space-y-1 text-xs text-stone-700 dark:text-stone-300">
                {ord.food_order_items?.map((i) => (
                  <li key={i.id} className="flex justify-between">
                    <span>
                      {i.item_name_snapshot} × {i.quantity}
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(Number(i.line_total), currency)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-2 flex justify-between border-t border-[#E7DFD3] pt-2 text-xs font-bold text-stone-900 dark:border-stone-800 dark:text-stone-100">
                <span>Subtotal (Offline Folio)</span>
                <span>{formatCurrency(Number(ord.subtotal), currency)}</span>
              </div>

              <StatusTimeline
                steps={ORDER_STEPS}
                currentStatus={ord.status}
                rejectionReason={ord.rejection_reason}
              />

              {isCancellableByGuest(ord.status) && (
                <button
                  onClick={() => cancelOrder.mutate(ord.id)}
                  disabled={cancelOrder.isPending}
                  className="mt-3 w-full rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-950/30"
                >
                  Cancel Order
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
