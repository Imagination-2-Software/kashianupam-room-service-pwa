import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ReceptionBell3D,
  ServiceTray3D,
} from '@/features/guest/components/LuxuryIllustrations';
import { RequestTrackingCard } from '@/features/guest/components/RequestTrackingCard';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { formatCurrency, isCancellableByGuest } from '@/shared/lib/formatters';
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
        <h1 className="font-serif text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">
          My Requests
        </h1>
        <p className="text-xs text-stone-500 dark:text-slate-400">
          Live status updates for Suite {session?.room.room_number}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E7DFD3] bg-[#F3ECE1]/80 p-1 dark:border-[#2B2E38] dark:bg-[#1A1B20]">
        <button
          onClick={() => setTab('services')}
          className={`min-h-[38px] rounded-xl py-2 text-xs font-bold transition ${
            tab === 'services'
              ? 'bg-[#521526] text-[#FAF7F0] shadow-xs dark:bg-[#D4AF68] dark:text-[#121214]'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Service Requests ({requests.length})
        </button>
        <button
          onClick={() => setTab('orders')}
          className={`min-h-[38px] rounded-xl py-2 text-xs font-bold transition ${
            tab === 'orders'
              ? 'bg-[#521526] text-[#FAF7F0] shadow-xs dark:bg-[#D4AF68] dark:text-[#121214]'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Food Orders ({orders.length})
        </button>
      </div>

      {tab === 'services' ? (
        reqLoading ? (
          <div className="space-y-3">
            {[0, 1].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-[#E8DFD1] bg-white/80 dark:border-[#2B2E38] dark:bg-[#1A1B20]"
              />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#E8DED2] bg-white p-8 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
            <ReceptionBell3D className="mx-auto h-16 w-16" />
            <h3 className="mt-3 font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
              You&apos;re all caught up.
            </h3>
            <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
              Your room service requests will appear here.
            </p>
            <Link
              to="/g/services"
              className="gold-cta mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[#641B30] px-5 py-2.5 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
            >
              Explore Services
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req, idx) => (
              <RequestTrackingCard
                key={req.id}
                index={idx}
                code={req.request_code}
                createdAt={req.created_at}
                status={req.status}
                summary={
                  req.service_request_items
                    ?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`)
                    .join(', ') || 'Service request'
                }
                steps={SERVICE_STEPS}
                rejectionReason={req.rejection_reason}
                canCancel={isCancellableByGuest(req.status)}
                cancelling={cancelRequest.isPending}
                onCancel={() => cancelRequest.mutate(req.id)}
              />
            ))}
          </div>
        )
      ) : ordLoading ? (
        <div className="space-y-3">
          {[0, 1].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-[#E8DFD1] bg-white/80 dark:border-[#2B2E38] dark:bg-[#1A1B20]"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E8DED2] bg-white p-8 text-center dark:border-[#34353D] dark:bg-[#1A1B20]">
          <ServiceTray3D className="mx-auto h-16 w-16" />
          <h3 className="mt-3 font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
            No food orders yet.
          </h3>
          <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
            Explore our freshly prepared in-room dining menu.
          </p>
          <Link
            to="/g/dining"
            className="gold-cta mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[#641B30] px-5 py-2.5 text-xs font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
          >
            Explore Dining
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((ord, idx) => (
            <RequestTrackingCard
              key={ord.id}
              index={idx}
              code={ord.order_code}
              createdAt={ord.created_at}
              status={ord.status}
              summary={
                ord.food_order_items
                  ?.map((i) => `${i.item_name_snapshot} × ${i.quantity}`)
                  .join(', ') || 'Food order'
              }
              amountLabel={`Subtotal (Offline Folio): ${formatCurrency(Number(ord.subtotal), currency)}`}
              steps={ORDER_STEPS}
              rejectionReason={ord.rejection_reason}
              canCancel={isCancellableByGuest(ord.status)}
              cancelling={cancelOrder.isPending}
              onCancel={() => cancelOrder.mutate(ord.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
