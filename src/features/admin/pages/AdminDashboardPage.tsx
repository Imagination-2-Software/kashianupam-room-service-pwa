import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  CheckCircle2,
  Clock,
  ConciergeBell,
  Download,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { generateShiftReportCsv, triggerCsvDownload } from '@/shared/lib/csvExport';
import { formatCurrency, formatRelativeTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { FoodOrder, Room, ServiceRequest } from '@/shared/types/domain';

export function AdminDashboardPage() {
  const { activeHotelId, activeMembership } = useAdminAuth();
  const queryClient = useQueryClient();
  const currency = activeMembership?.hotels.currency_code ?? 'INR';
  const hotelName = activeMembership?.hotels.name ?? 'Hotel Kashi Anupam';

  const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [exporting, setExporting] = useState(false);

  const handleExportShiftCsv = async () => {
    if (!activeHotelId) return;
    setExporting(true);
    try {
      const start = new Date(`${reportDate}T00:00:00`);
      const end = new Date(`${reportDate}T23:59:59.999`);

      const [{ data: dayOrders }, { data: dayRequests }] = await Promise.all([
        supabase
          .from('food_orders')
          .select('*, rooms(room_number), food_order_items(*)')
          .eq('hotel_id', activeHotelId)
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .order('created_at', { ascending: true }),
        supabase
          .from('service_requests')
          .select('*, rooms(room_number), service_request_items(*)')
          .eq('hotel_id', activeHotelId)
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .order('created_at', { ascending: true }),
      ]);

      const csv = generateShiftReportCsv(
        hotelName,
        reportDate,
        currency,
        (dayOrders as FoodOrder[] | null) ?? [],
        (dayRequests as ServiceRequest[] | null) ?? []
      );

      const safeSlug = hotelName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      triggerCsvDownload(`${safeSlug}-shift-report-${reportDate}.csv`, csv);
    } finally {
      setExporting(false);
    }
  };

  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-dashboard-stats', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayIso = todayStart.toISOString();

      const [{ data: rooms }, { data: requests }, { data: orders }] = await Promise.all([
        supabase
          .from('rooms')
          .select('id, status')
          .eq('hotel_id', activeHotelId!)
          .eq('is_active', true),
        supabase
          .from('service_requests')
          .select('*, rooms(room_number), service_request_items(service_name_snapshot, quantity)')
          .eq('hotel_id', activeHotelId!)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('food_orders')
          .select('*, rooms(room_number), food_order_items(item_name_snapshot, quantity)')
          .eq('hotel_id', activeHotelId!)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      const roomList = (rooms as Pick<Room, 'id' | 'status'>[] | null) ?? [];
      const reqList = (requests as ServiceRequest[] | null) ?? [];
      const ordList = (orders as FoodOrder[] | null) ?? [];

      const requestsToday = reqList.filter((r) => r.created_at >= todayIso);
      const ordersToday = ordList.filter((o) => o.created_at >= todayIso);

      return {
        totalRooms: roomList.length,
        occupiedRooms: roomList.filter((r) => r.status === 'occupied').length,
        requestsToday: requestsToday.length,
        pendingRequests: reqList.filter((r) =>
          ['submitted', 'pending_confirmation'].includes(r.status)
        ).length,
        acknowledgedRequests: reqList.filter((r) =>
          ['acknowledged', 'confirmed'].includes(r.status)
        ).length,
        inProgressRequests: reqList.filter((r) => r.status === 'in_progress').length,
        completedRequests: requestsToday.filter((r) => r.status === 'completed').length,
        ordersToday: ordersToday.length,
        pendingOrders: ordList.filter((o) =>
          ['submitted', 'pending_confirmation'].includes(o.status)
        ).length,
        recentRequests: reqList.slice(0, 6),
        recentOrders: ordList.slice(0, 6),
      };
    },
  });

  useEffect(() => {
    if (!activeHotelId) return;
    const channel = supabase
      .channel(`dashboard-live-${activeHotelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_requests', filter: `hotel_id=eq.${activeHotelId}` },
        () => void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] })
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'food_orders', filter: `hotel_id=eq.${activeHotelId}` },
        () => void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] })
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, queryClient]);

  if (isLoading || !stats) {
    return <p className="text-sm text-slate-500">Loading operations overview...</p>;
  }

  const cards = [
    {
      label: 'Total Rooms',
      value: stats.totalRooms,
      sub: `${stats.occupiedRooms} occupied`,
      icon: BedDouble,
      tone: 'text-slate-900 bg-slate-100',
    },
    {
      label: 'New / Pending Requests',
      value: stats.pendingRequests,
      sub: `${stats.requestsToday} total today`,
      icon: Clock,
      tone: 'text-amber-700 bg-amber-100',
    },
    {
      label: 'In Progress',
      value: stats.inProgressRequests,
      sub: `${stats.acknowledgedRequests} acknowledged`,
      icon: ConciergeBell,
      tone: 'text-indigo-700 bg-indigo-100',
    },
    {
      label: 'Completed Today',
      value: stats.completedRequests,
      sub: 'Service requests',
      icon: CheckCircle2,
      tone: 'text-emerald-700 bg-emerald-100',
    },
    {
      label: 'Pending Food Orders',
      value: stats.pendingOrders,
      sub: `${stats.ordersToday} orders today`,
      icon: UtensilsCrossed,
      tone: 'text-rose-700 bg-rose-100',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Operations Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live hotel room service requests, dining orders, and room occupancy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
          <input
            type="date"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
            aria-label="Shift report date"
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
          />
          <button
            type="button"
            onClick={() => void handleExportShiftCsv()}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            {exporting ? 'Exporting...' : 'Export Shift CSV'}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {c.label}
                </p>
                <span className={`rounded-xl p-2 ${c.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">{c.value}</p>
              <p className="mt-1 text-xs text-slate-500">{c.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Service Requests */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Latest Service Requests</h2>
            <Link to="/admin/requests" className="text-xs font-semibold text-amber-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {stats.recentRequests.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No service requests yet.</p>
            ) : (
              stats.recentRequests.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      Room {req.rooms?.room_number} •{' '}
                      <span className="font-mono text-xs text-slate-500">{req.request_code}</span>
                    </p>
                    <p className="truncate text-xs text-slate-600">
                      {req.service_request_items
                        ?.map((i) => `${i.service_name_snapshot} x${i.quantity}`)
                        .join(', ')}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={req.status} />
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatRelativeTime(req.created_at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Food Orders */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Latest Food Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-amber-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {stats.recentOrders.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No food orders yet.</p>
            ) : (
              stats.recentOrders.map((ord) => (
                <div key={ord.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      Room {ord.rooms?.room_number} •{' '}
                      <span className="font-mono text-xs text-slate-500">{ord.order_code}</span>
                    </p>
                    <p className="truncate text-xs text-slate-600">
                      {ord.food_order_items
                        ?.map((i) => `${i.item_name_snapshot} x${i.quantity}`)
                        .join(', ')}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={ord.status} />
                    <p className="mt-1 text-xs font-semibold text-slate-700">
                      {formatCurrency(Number(ord.subtotal), currency)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
