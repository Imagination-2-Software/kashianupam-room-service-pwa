import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  AlarmClock,
  CheckCircle2,
  Clock,
  ConciergeBell,
  Download,
  RefreshCw,
  Timer,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import {
  extractScheduleInfo,
  formatElapsed,
  isRequestOverdue,
  isUnresolvedRequestStatus,
} from '@/features/admin/lib/requestUtils';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { generateShiftReportCsv, triggerCsvDownload } from '@/shared/lib/csvExport';
import { formatCurrency, formatRelativeTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { FoodOrder, ServiceRequest } from '@/shared/types/domain';

type DatePreset = 'today' | 'yesterday' | '7d' | '30d' | 'custom';

function getDateBounds(preset: DatePreset, customStart: string, customEnd: string) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (preset === 'today') {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (preset === 'yesterday') {
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() - 1);
    end.setHours(23, 59, 59, 999);
  } else if (preset === '7d') {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (preset === '30d') {
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else {
    const s = new Date(`${customStart}T00:00:00`);
    const e = new Date(`${customEnd}T23:59:59.999`);
    return {
      startIso: Number.isNaN(s.getTime()) ? start.toISOString() : s.toISOString(),
      endIso: Number.isNaN(e.getTime()) ? end.toISOString() : e.toISOString(),
    };
  }

  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

function formatDurationMinutes(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function AdminDashboardPage() {
  const { activeHotelId, activeMembership } = useAdminAuth();
  const queryClient = useQueryClient();
  const currency = activeMembership?.hotels.currency_code ?? 'INR';
  const hotelName = activeMembership?.hotels.name ?? 'Hotel Kashi Anupam';
  const timezone = activeMembership?.hotels.timezone ?? 'Asia/Kolkata';

  const todayStr = new Date().toISOString().slice(0, 10);
  const [preset, setPreset] = useState<DatePreset>('today');
  const [customStart, setCustomStart] = useState(todayStr);
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [reportDate, setReportDate] = useState(todayStr);
  const [exporting, setExporting] = useState(false);

  const { startIso, endIso } = useMemo(
    () => getDateBounds(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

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

  const { data: ops, isLoading, dataUpdatedAt, isFetching } = useQuery({
    queryKey: ['admin-dashboard-stats', activeHotelId, preset, startIso, endIso],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const [{ data: allRequests }, { data: allOrders }] = await Promise.all([
        supabase
          .from('service_requests')
          .select('*, rooms(room_number), service_request_items(*)')
          .eq('hotel_id', activeHotelId!)
          .order('created_at', { ascending: false })
          .limit(200),
        supabase
          .from('food_orders')
          .select('*, rooms(room_number), food_order_items(*)')
          .eq('hotel_id', activeHotelId!)
          .order('created_at', { ascending: false })
          .limit(200),
      ]);

      const reqList = (allRequests as ServiceRequest[] | null) ?? [];
      const ordList = (allOrders as FoodOrder[] | null) ?? [];

      const rangeRequests = reqList.filter(
        (r) => r.created_at >= startIso && r.created_at <= endIso
      );

      const unresolvedBacklog = reqList.filter((r) => isUnresolvedRequestStatus(r.status));
      const overdueRequests = unresolvedBacklog.filter((r) => isRequestOverdue(r));

      // Average Response & Completion times from real stored timestamps
      const ackDurations = rangeRequests
        .filter((r) => r.acknowledged_at)
        .map((r) => new Date(r.acknowledged_at!).getTime() - new Date(r.created_at).getTime())
        .filter((d) => d >= 0);

      const compDurations = rangeRequests
        .filter((r) => r.status === 'completed')
        .map((r) => new Date(r.completed_at || r.updated_at).getTime() - new Date(r.created_at).getTime())
        .filter((d) => d >= 0);

      const avgResponseMs =
        ackDurations.length > 0
          ? ackDurations.reduce((a, b) => a + b, 0) / ackDurations.length
          : null;
      const avgCompletionMs =
        compDurations.length > 0
          ? compDurations.reduce((a, b) => a + b, 0) / compDurations.length
          : null;

      // Scheduled services & wake-up calls
      const scheduledQueue = unresolvedBacklog
        .map((req) => ({ req, schedule: extractScheduleInfo(req) }))
        .filter((x) => x.schedule.isScheduledService);

      // Most requested services in selected range
      const freqMap = new Map<string, number>();
      for (const r of rangeRequests) {
        for (const item of r.service_request_items ?? []) {
          freqMap.set(
            item.service_name_snapshot,
            (freqMap.get(item.service_name_snapshot) ?? 0) + item.quantity
          );
        }
      }
      const topServices = Array.from(freqMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      return {
        newRequests: unresolvedBacklog.filter((r) =>
          ['submitted', 'pending_confirmation'].includes(r.status)
        ).length,
        acknowledged: unresolvedBacklog.filter((r) =>
          ['acknowledged', 'confirmed'].includes(r.status)
        ).length,
        inProgress: unresolvedBacklog.filter((r) => r.status === 'in_progress').length,
        completedInRange: rangeRequests.filter((r) => r.status === 'completed').length,
        pendingFoodOrders: ordList.filter((o) =>
          ['submitted', 'pending_confirmation', 'acknowledged', 'preparing', 'ready', 'out_for_delivery'].includes(
            o.status
          )
        ).length,
        overdueCount: overdueRequests.length,
        avgResponseMs,
        avgCompletionMs,
        rangeTotalRequests: rangeRequests.length,
        unresolvedTotal: unresolvedBacklog.length,
        liveIncoming: unresolvedBacklog.slice(0, 6),
        activeOrders: ordList
          .filter((o) => !['delivered', 'rejected', 'cancelled'].includes(o.status))
          .slice(0, 6),
        overdueList: overdueRequests.slice(0, 5),
        scheduledQueue: scheduledQueue.slice(0, 6),
        recentlyCompleted: reqList.filter((r) => r.status === 'completed').slice(0, 5),
        topServices,
      };
    },
  });

  useEffect(() => {
    if (!activeHotelId) return;
    const channel = supabase
      .channel(`admin-dashboard-${activeHotelId}`)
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

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#211A18] dark:text-[#F7F4EE]">
            Operations Overview
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#665E59] dark:text-[#B9BBC5]">
            <span>Timezone: {timezone}</span>
            <span>•</span>
            <span>
              Last updated:{' '}
              {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : 'Syncing...'}
            </span>
            {ops && (
              <>
                <span>•</span>
                <span className="font-semibold text-[#641B30] dark:text-[#E2BD78]">
                  Unresolved Backlog: {ops.unresolvedTotal} | Period Activity: {ops.rangeTotalRequests}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 text-xs font-semibold text-[#211A18] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E8E2DA] bg-white p-1.5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              aria-label="Shift Report Date"
              className="rounded-lg border border-[#E8E2DA] px-2.5 py-1 text-xs font-medium text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
            />
            <button
              type="button"
              onClick={() => void handleExportShiftCsv()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#641B30] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#521526] disabled:opacity-60 dark:bg-[#E2BD78] dark:text-[#101114]"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exporting...' : 'Export Shift CSV'}
            </button>
          </div>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'custom', label: 'Custom Range' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPreset(item.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              preset === item.id
                ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                : 'border border-[#E8E2DA] bg-white text-[#665E59] hover:text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#B9BBC5]'
            }`}
          >
            {item.label}
          </button>
        ))}
        {preset === 'custom' && (
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-xl border border-[#E8E2DA] bg-white px-2.5 py-1 text-xs dark:border-[#34353D] dark:bg-[#1A1B20]"
            />
            <span className="text-xs text-[#665E59]">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-xl border border-[#E8E2DA] bg-white px-2.5 py-1 text-xs dark:border-[#34353D] dark:bg-[#1A1B20]"
            />
          </div>
        )}
      </div>

      {/* Dynamic Operational KPI Grid (8 Cards) */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <KpiCard
          label="New Service Requests"
          value={ops?.newRequests}
          loading={isLoading}
          icon={ConciergeBell}
          tone="amber"
        />
        <KpiCard
          label="Acknowledged"
          value={ops?.acknowledged}
          loading={isLoading}
          icon={Clock}
          tone="blue"
        />
        <KpiCard
          label="In Progress"
          value={ops?.inProgress}
          loading={isLoading}
          icon={Timer}
          tone="purple"
        />
        <KpiCard
          label="Completed (Range)"
          value={ops?.completedInRange}
          loading={isLoading}
          icon={CheckCircle2}
          tone="emerald"
        />
        <KpiCard
          label="Active Food Orders"
          value={ops?.pendingFoodOrders}
          loading={isLoading}
          icon={UtensilsCrossed}
          tone="amber"
        />
        <KpiCard
          label="Overdue (>30m)"
          value={ops?.overdueCount}
          loading={isLoading}
          icon={AlertTriangle}
          tone="rose"
        />
        <KpiCard
          label="Avg Response Time"
          value={ops ? formatDurationMinutes(ops.avgResponseMs) : undefined}
          loading={isLoading}
          icon={Clock}
          tone="slate"
        />
        <KpiCard
          label="Avg Completion Time"
          value={ops ? formatDurationMinutes(ops.avgCompletionMs) : undefined}
          loading={isLoading}
          icon={TrendingUp}
          tone="slate"
        />
      </div>

      {/* Main Operational Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live Incoming Service Requests */}
        <section className="rounded-2xl border border-[#E8E2DA] bg-white p-5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
              Live Incoming Service Requests
            </h2>
            <Link
              to="/admin/requests"
              className="text-xs font-bold text-[#641B30] hover:underline dark:text-[#E2BD78]"
            >
              Manage all →
            </Link>
          </div>
          <div className="mt-4 divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
            {isLoading ? (
              <p className="py-6 text-xs text-[#665E59]">Loading...</p>
            ) : !ops?.liveIncoming.length ? (
              <p className="py-6 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
                No unresolved service requests.
              </p>
            ) : (
              ops.liveIncoming.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                      Room {req.rooms?.room_number ?? '—'}{' '}
                      <span className="font-mono text-xs text-[#665E59] dark:text-[#B9BBC5]">
                        ({req.request_code})
                      </span>
                    </p>
                    <p className="truncate text-xs text-[#665E59] dark:text-[#B9BBC5]">
                      {req.service_request_items
                        ?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`)
                        .join(', ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={req.status} />
                    <span className="text-[11px] text-[#665E59] dark:text-[#B9BBC5]">
                      {formatElapsed(req.created_at)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Active Food Orders */}
        <section className="rounded-2xl border border-[#E8E2DA] bg-white p-5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
              Active Food Orders
            </h2>
            <Link
              to="/admin/orders"
              className="text-xs font-bold text-[#641B30] hover:underline dark:text-[#E2BD78]"
            >
              Kitchen queue →
            </Link>
          </div>
          <div className="mt-4 divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
            {isLoading ? (
              <p className="py-6 text-xs text-[#665E59]">Loading...</p>
            ) : !ops?.activeOrders.length ? (
              <p className="py-6 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
                No active dining orders right now.
              </p>
            ) : (
              ops.activeOrders.map((ord) => (
                <div key={ord.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                      Room {ord.rooms?.room_number ?? '—'}{' '}
                      <span className="font-mono text-xs text-[#665E59] dark:text-[#B9BBC5]">
                        ({ord.order_code})
                      </span>
                    </p>
                    <p className="truncate text-xs text-[#665E59] dark:text-[#B9BBC5]">
                      {ord.food_order_items
                        ?.map((i) => `${i.item_name_snapshot} × ${i.quantity}`)
                        .join(', ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={ord.status} />
                    <span className="text-xs font-bold text-[#211A18] dark:text-[#E2BD78]">
                      {formatCurrency(Number(ord.subtotal), currency)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Upcoming Scheduled Services & Wake-Up Calls */}
        <section className="rounded-2xl border border-[#E8E2DA] bg-white p-5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
              <AlarmClock className="h-4 w-4 text-[#641B30] dark:text-[#E2BD78]" />
              Scheduled Services &amp; Wake-Up Calls
            </h2>
            <Link
              to="/admin/requests"
              className="text-xs font-bold text-[#641B30] hover:underline dark:text-[#E2BD78]"
            >
              View queue →
            </Link>
          </div>
          <div className="mt-4 divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
            {!ops?.scheduledQueue.length ? (
              <p className="py-6 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
                No pending scheduled services or wake-up calls.
              </p>
            ) : (
              ops.scheduledQueue.map(({ req, schedule }) => (
                <div key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                      Room {req.rooms?.room_number ?? '—'} • {req.request_code}
                    </p>
                    <p className="text-xs font-medium text-[#641B30] dark:text-[#E2BD78]">
                      {schedule.label}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      schedule.state === 'overdue'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        : schedule.state === 'due'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                          : schedule.state === 'missing'
                            ? 'bg-slate-100 text-slate-600 dark:bg-[#23242A] dark:text-[#B9BBC5]'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    }`}
                  >
                    {schedule.state === 'missing' ? 'Needs follow-up' : schedule.state}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Overdue Requests & Most Requested Services */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E8E2DA] bg-white p-5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-rose-700 dark:text-[#FF858E]">
                Overdue Requests (&gt; 30 mins)
              </h2>
              <Link
                to="/admin/requests"
                className="text-xs font-bold text-[#641B30] hover:underline dark:text-[#E2BD78]"
              >
                Resolve →
              </Link>
            </div>
            <div className="mt-3 divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
              {!ops?.overdueList.length ? (
                <p className="py-4 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
                  No overdue requests right now.
                </p>
              ) : (
                ops.overdueList.map((req) => (
                  <div key={req.id} className="flex items-center justify-between py-2.5 text-xs">
                    <span className="font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                      Room {req.rooms?.room_number} • {req.request_code}
                    </span>
                    <span className="font-bold text-rose-600 dark:text-[#FF858E]">
                      {formatElapsed(req.created_at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E8E2DA] bg-white p-5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
            <h2 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
              Most Requested Services (Selected Period)
            </h2>
            <div className="mt-3 space-y-2">
              {!ops?.topServices.length ? (
                <p className="py-3 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
                  No requests in this period.
                </p>
              ) : (
                ops.topServices.map(([name, count]) => (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-xl bg-[#F8F7F4] px-3 py-2 text-xs dark:bg-[#23242A]"
                  >
                    <span className="font-semibold text-[#211A18] dark:text-[#F7F4EE]">{name}</span>
                    <span className="rounded-full bg-[#641B30] px-2.5 py-0.5 font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]">
                      {count}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Recently Completed */}
      <section className="rounded-2xl border border-[#E8E2DA] bg-white p-5 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
        <h2 className="font-serif text-base font-bold text-[#211A18] dark:text-[#F7F4EE]">
          Recently Completed Requests
        </h2>
        <div className="mt-3 divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
          {!ops?.recentlyCompleted.length ? (
            <p className="py-4 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
              No completed requests yet.
            </p>
          ) : (
            ops.recentlyCompleted.map((req) => (
              <div key={req.id} className="flex items-center justify-between py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                    Room {req.rooms?.room_number} • {req.request_code}
                  </span>{' '}
                  <span className="text-[#665E59] dark:text-[#B9BBC5]">
                    — {req.service_request_items?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`).join(', ')}
                  </span>
                </div>
                <span className="shrink-0 text-[#665E59] dark:text-[#B9BBC5]">
                  {formatRelativeTime(req.completed_at || req.updated_at)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  loading,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string | undefined;
  loading: boolean;
  icon: typeof ConciergeBell;
  tone: 'amber' | 'blue' | 'purple' | 'emerald' | 'rose' | 'slate';
}) {
  const toneClass: Record<typeof tone, string> = {
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
    purple: 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
    slate: 'bg-[#F8F7F4] text-[#641B30] dark:bg-[#23242A] dark:text-[#E2BD78]',
  };

  return (
    <div className="rounded-2xl border border-[#E8E2DA] bg-white p-4 shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#665E59] dark:text-[#B9BBC5]">{label}</span>
        <span className={`rounded-xl p-2 ${toneClass[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold text-[#211A18] dark:text-[#F7F4EE]">
        {loading ? '—' : value ?? 0}
      </p>
    </div>
  );
}
