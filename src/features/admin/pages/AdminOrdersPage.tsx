import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatCurrency, formatDateTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { FoodOrder, FoodOrderStatus } from '@/shared/types/domain';

const ORDER_FILTERS = [
  { value: 'all', label: 'All Orders' },
  { value: 'submitted', label: 'New / Submitted' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function AdminOrdersPage() {
  const { activeHotelId, activeMembership, user } = useAdminAuth();
  const queryClient = useQueryClient();
  const currency = activeMembership?.hotels.currency_code ?? 'INR';

  const [statusFilter, setStatusFilter] = useState('all');
  const [rejectOrder, setRejectOrder] = useState<FoodOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['admin-orders', activeHotelId, statusFilter],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      let query = supabase
        .from('food_orders')
        .select('*, rooms(room_number, floor, room_type), food_order_items(*)')
        .eq('hotel_id', activeHotelId!)
        .order('created_at', { ascending: false })
        .limit(100);

      if (statusFilter !== 'all') query = query.eq('status', statusFilter);

      const { data, error } = await query;
      if (error) throw error;
      return data as FoodOrder[];
    },
  });

  useEffect(() => {
    if (!activeHotelId) return;
    const channel = supabase
      .channel(`admin-orders-live-${activeHotelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'food_orders', filter: `hotel_id=eq.${activeHotelId}` },
        () => void queryClient.invalidateQueries({ queryKey: ['admin-orders', activeHotelId] })
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, queryClient]);

  const updateOrderStatus = useMutation({
    mutationFn: async ({
      order,
      toStatus,
      reason,
    }: {
      order: FoodOrder;
      toStatus: FoodOrderStatus;
      reason?: string;
    }) => {
      const updates: Record<string, unknown> = { status: toStatus };
      if (reason !== undefined) updates.rejection_reason = reason;

      const { error } = await supabase
        .from('food_orders')
        .update(updates)
        .eq('id', order.id)
        .eq('hotel_id', activeHotelId!);
      if (error) throw error;

      await supabase.from('request_status_history').insert({
        hotel_id: activeHotelId!,
        entity_type: 'food_order',
        entity_id: order.id,
        from_status: order.status,
        to_status: toStatus,
        changed_by_type: 'staff',
        changed_by_id: user?.id ?? null,
        note: reason ? `Rejected: ${reason}` : `Order status: ${toStatus}`,
      });
    },
    onSuccess: async () => {
      setRejectOrder(null);
      setRejectionReason('');
      await queryClient.invalidateQueries({ queryKey: ['admin-orders', activeHotelId] });
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] });
    },
  });

  const totalOrderValue = orders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
  const deliveredOrderValue = orders
    .filter((o) => o.status === 'delivered')
    .reduce((s, o) => s + Number(o.subtotal || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#211A18] dark:text-[#F7F4EE]">
            In-Room Dining Orders
          </h1>
          <p className="mt-1 text-sm text-[#665E59] dark:text-[#B9BBC5]">
            Dedicated kitchen &amp; delivery workflow (offline hotel folio settlement — payment is not collected online).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <div className="rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 dark:border-[#34353D] dark:bg-[#1A1B20]">
            <span className="text-[#665E59] dark:text-[#B9BBC5]">Order Value: </span>
            <strong className="text-[#211A18] dark:text-[#F7F4EE]">
              {formatCurrency(totalOrderValue, currency)}
            </strong>
          </div>
          <div className="rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 dark:border-[#34353D] dark:bg-[#1A1B20]">
            <span className="text-[#665E59] dark:text-[#B9BBC5]">Delivered Value: </span>
            <strong className="text-emerald-700 dark:text-[#65D6A3]">
              {formatCurrency(deliveredOrderValue, currency)}
            </strong>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ORDER_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              statusFilter === f.value
                ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                : 'border border-[#E8E2DA] bg-white text-[#665E59] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#B9BBC5]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading food orders...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No food orders found.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {orders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      Room {order.rooms?.room_number}{' '}
                      <span className="ml-1 font-mono text-xs font-medium text-slate-500">
                        {order.order_code}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(order.created_at)}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                <ul className="mt-3 space-y-1.5 text-sm">
                  {order.food_order_items?.map((item) => (
                    <li key={item.id} className="flex justify-between text-slate-700">
                      <span>
                        {item.item_name_snapshot} × {item.quantity}
                      </span>
                      <span className="font-medium">
                        {formatCurrency(Number(item.line_total), currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.special_instructions && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Note: {order.special_instructions}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-bold text-slate-900">
                  <span>Subtotal (Offline Folio)</span>
                  <span>{formatCurrency(Number(order.subtotal), currency)}</span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {order.status === 'submitted' && (
                  <button
                    onClick={() => updateOrderStatus.mutate({ order, toStatus: 'acknowledged' })}
                    className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Acknowledge
                  </button>
                )}
                {['submitted', 'acknowledged', 'confirmed'].includes(order.status) && (
                  <button
                    onClick={() => updateOrderStatus.mutate({ order, toStatus: 'preparing' })}
                    className="rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Preparing
                  </button>
                )}
                {order.status === 'preparing' && (
                  <button
                    onClick={() => updateOrderStatus.mutate({ order, toStatus: 'ready' })}
                    className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark Ready
                  </button>
                )}
                {order.status === 'ready' && (
                  <button
                    onClick={() => updateOrderStatus.mutate({ order, toStatus: 'out_for_delivery' })}
                    className="rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Out for Delivery
                  </button>
                )}
                {['ready', 'out_for_delivery'].includes(order.status) && (
                  <button
                    onClick={() => updateOrderStatus.mutate({ order, toStatus: 'delivered' })}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark Delivered
                  </button>
                )}
                {!['delivered', 'rejected', 'cancelled'].includes(order.status) && (
                  <button
                    onClick={() => {
                      setRejectOrder(order);
                      setRejectionReason('');
                    }}
                    className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Reject Order {rejectOrder.order_code}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Provide a mandatory reason for rejecting this order.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRejectOrder(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={!rejectionReason.trim() || updateOrderStatus.isPending}
                onClick={() =>
                  updateOrderStatus.mutate({
                    order: rejectOrder,
                    toStatus: 'rejected',
                    reason: rejectionReason.trim(),
                  })
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
