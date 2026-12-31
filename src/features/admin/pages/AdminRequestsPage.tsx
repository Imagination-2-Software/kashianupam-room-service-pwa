import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlarmClock, AlertTriangle, Search, UserCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import {
  extractScheduleInfo,
  formatElapsed,
  isRequestOverdue,
} from '@/features/admin/lib/requestUtils';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatDateTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { ServiceCategory, ServiceRequest, ServiceRequestStatus } from '@/shared/types/domain';

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All Requests' },
  { value: 'submitted', label: 'New' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function AdminRequestsPage() {
  const { activeHotelId, user } = useAdminAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [staffFilter, setStaffFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReq, setSelectedReq] = useState<ServiceRequest | null>(null);
  const [internalNotes, setInternalNotes] = useState('');
  const [rejectModalReq, setRejectModalReq] = useState<ServiceRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-req-categories', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data } = await supabase
        .from('service_categories')
        .select('id, name, slug')
        .eq('hotel_id', activeHotelId!)
        .eq('is_active', true)
        .order('sort_order');
      return (data as Pick<ServiceCategory, 'id' | 'name' | 'slug'>[] | null) ?? [];
    },
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['admin-assignable-staff', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data } = await supabase
        .from('hotel_users')
        .select('user_id, role, user_profiles(full_name)')
        .eq('hotel_id', activeHotelId!)
        .eq('is_active', true);
      return (
        (data as unknown as Array<{
          user_id: string;
          role: string;
          user_profiles: { full_name: string };
        }> | null) ?? []
      );
    },
  });

  const staffMap = useMemo(
    () => new Map(staffList.map((s) => [s.user_id, s.user_profiles?.full_name || s.role])),
    [staffList]
  );

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['admin-requests', activeHotelId, statusFilter, categoryFilter],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      let query = supabase
        .from('service_requests')
        .select(
          '*, rooms(room_number, floor, room_type), service_categories(name, slug), service_request_items(*)'
        )
        .eq('hotel_id', activeHotelId!)
        .order('created_at', { ascending: false })
        .limit(150);

      if (!['all', 'scheduled', 'overdue'].includes(statusFilter)) {
        query = query.eq('status', statusFilter);
      }
      if (categoryFilter !== 'all') query = query.eq('category_id', categoryFilter);

      const { data, error } = await query;
      if (error) throw error;
      return data as ServiceRequest[];
    },
  });

  useEffect(() => {
    if (!activeHotelId) return;
    const channel = supabase
      .channel(`admin-requests-live-${activeHotelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_requests', filter: `hotel_id=eq.${activeHotelId}` },
        () => void queryClient.invalidateQueries({ queryKey: ['admin-requests', activeHotelId] })
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, queryClient]);

  const updateStatus = useMutation({
    mutationFn: async ({
      req,
      toStatus,
      reason,
      assignedTo,
      notes,
    }: {
      req: ServiceRequest;
      toStatus?: ServiceRequestStatus;
      reason?: string;
      assignedTo?: string | null;
      notes?: string;
    }) => {
      const updates: Record<string, unknown> = {};
      if (toStatus) {
        updates.status = toStatus;
        if (toStatus === 'acknowledged' && !req.acknowledged_at) {
          updates.acknowledged_at = new Date().toISOString();
        }
        if (toStatus === 'completed' && !req.completed_at) {
          updates.completed_at = new Date().toISOString();
        }
      }
      if (reason !== undefined) updates.rejection_reason = reason;
      if (assignedTo !== undefined) updates.assigned_to = assignedTo;
      if (notes !== undefined) updates.internal_notes = notes;

      let { error } = await supabase
        .from('service_requests')
        .update(updates)
        .eq('id', req.id)
        .eq('hotel_id', activeHotelId!);

      // Backward-compatible fallback if acknowledged_at/completed_at columns are not yet migrated
      if (error && (updates.acknowledged_at || updates.completed_at)) {
        delete updates.acknowledged_at;
        delete updates.completed_at;
        const retry = await supabase
          .from('service_requests')
          .update(updates)
          .eq('id', req.id)
          .eq('hotel_id', activeHotelId!);
        error = retry.error;
      }

      if (error) throw error;

      if (toStatus && toStatus !== req.status) {
        await supabase.from('request_status_history').insert({
          hotel_id: activeHotelId!,
          entity_type: 'service_request',
          entity_id: req.id,
          from_status: req.status,
          to_status: toStatus,
          changed_by_type: 'staff',
          changed_by_id: user?.id ?? null,
          note: reason ? `Rejected: ${reason}` : `Status updated to ${toStatus}`,
        });
      }
    },
    onSuccess: async () => {
      setRejectModalReq(null);
      setRejectionReason('');
      await queryClient.invalidateQueries({ queryKey: ['admin-requests', activeHotelId] });
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] });
    },
  });

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter === 'scheduled' && !extractScheduleInfo(r).isScheduledService) return false;
      if (statusFilter === 'overdue' && !isRequestOverdue(r)) return false;
      if (staffFilter !== 'all' && r.assigned_to !== staffFilter) return false;
      if (dateFilter && !r.created_at.startsWith(dateFilter)) return false;
      if (q) {
        const matchCode = r.request_code.toLowerCase().includes(q);
        const matchRoom = (r.rooms?.room_number ?? '').toLowerCase().includes(q);
        const matchService = (r.service_request_items ?? []).some((i) =>
          i.service_name_snapshot.toLowerCase().includes(q)
        );
        if (!matchCode && !matchRoom && !matchService) return false;
      }
      return true;
    });
  }, [requests, statusFilter, staffFilter, dateFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-bold text-[#211A18] dark:text-[#F7F4EE]">
          Service Requests
        </h1>
        <p className="mt-1 text-sm text-[#665E59] dark:text-[#B9BBC5]">
          Review, schedule, assign staff, and track fulfillment in real time.
        </p>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatusFilter(f.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === f.value
                ? 'bg-[#641B30] text-white dark:bg-[#E2BD78] dark:text-[#101114]'
                : 'border border-[#E8E2DA] bg-white text-[#665E59] hover:text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#B9BBC5]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Search & Secondary Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#665E59]" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Request ID, Room #, or Service..."
            className="w-full rounded-xl border border-[#E8E2DA] bg-white py-2 pl-8 pr-3 text-xs text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 text-xs font-medium text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={staffFilter}
          onChange={(e) => setStaffFilter(e.target.value)}
          className="rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 text-xs font-medium text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
        >
          <option value="all">All Staff</option>
          {staffList.map((s) => (
            <option key={s.user_id} value={s.user_id}>
              {s.user_profiles?.full_name || s.role}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter by Date"
          className="rounded-xl border border-[#E8E2DA] bg-white px-3 py-1.5 text-xs text-[#211A18] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
        />
      </div>

      {/* Requests Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E8E2DA] bg-white shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20]">
        {isLoading ? (
          <div className="space-y-2 p-6">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-xl bg-[#F8F7F4] dark:bg-[#23242A]" />
            ))}
          </div>
        ) : filteredRequests.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#665E59] dark:text-[#B9BBC5]">
            No service requests match the current filters.
          </p>
        ) : (
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-[#E8E2DA] bg-[#F8F7F4] text-xs font-semibold uppercase tracking-wider text-[#665E59] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#B9BBC5]">
                <tr>
                  <th className="px-4 py-3">Request ID</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Requested Items &amp; Schedule</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E2DA] dark:divide-[#34353D]">
                {filteredRequests.map((req) => {
                  const schedule = extractScheduleInfo(req);
                  const overdue = isRequestOverdue(req);
                  const assignedName = req.assigned_to ? staffMap.get(req.assigned_to) : null;

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-[#F8F7F4]/70 dark:hover:bg-[#23242A]/50"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#641B30] dark:text-[#E2BD78]">
                        {req.request_code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                        Room {req.rooms?.room_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#211A18] dark:text-[#F7F4EE]">
                          {req.service_request_items
                            ?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`)
                            .join(', ')}
                        </p>

                        {schedule.isScheduledService && (
                          <div className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#F8E9ED] px-2 py-0.5 text-xs font-semibold text-[#641B30] dark:bg-[#302820] dark:text-[#E2BD78]">
                            <AlarmClock className="h-3.5 w-3.5" />
                            <span>{schedule.label}</span>
                          </div>
                        )}

                        {req.special_instructions && (
                          <p className="mt-0.5 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                            Guest Note: {req.special_instructions}
                          </p>
                        )}
                        {assignedName && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#665E59] dark:text-[#B9BBC5]">
                            <UserCheck className="h-3 w-3" /> {assignedName}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                        <p>{formatDateTime(req.created_at)}</p>
                        <p className="mt-0.5 font-medium">{formatElapsed(req.created_at)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={req.status} />
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-[#FF858E]">
                              <AlertTriangle className="h-3 w-3" /> Overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {(req.status === 'submitted' || req.status === 'pending_confirmation') && (
                            <button
                              onClick={() => updateStatus.mutate({ req, toStatus: 'acknowledged' })}
                              className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                            >
                              Acknowledge
                            </button>
                          )}
                          {(req.status === 'acknowledged' || req.status === 'confirmed') && (
                            <button
                              onClick={() => updateStatus.mutate({ req, toStatus: 'in_progress' })}
                              className="rounded-lg bg-purple-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-purple-700"
                            >
                              Start
                            </button>
                          )}
                          {req.status === 'in_progress' && (
                            <button
                              onClick={() => updateStatus.mutate({ req, toStatus: 'completed' })}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              Complete
                            </button>
                          )}
                          {!['completed', 'rejected', 'cancelled'].includes(req.status) && (
                            <button
                              onClick={() => setRejectModalReq(req)}
                              className="rounded-lg border border-rose-300 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:text-[#FF858E]"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedReq(req);
                              setInternalNotes(req.internal_notes ?? '');
                            }}
                            className="rounded-lg border border-[#E8E2DA] px-2.5 py-1 text-xs font-medium text-[#211A18] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:text-[#F7F4EE] dark:hover:bg-[#23242A]"
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Details Drawer (Desktop) / Bottom Sheet (Mobile) */}
      {selectedReq && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-black/50 backdrop-blur-xs sm:items-stretch"
          onClick={() => setSelectedReq(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-h-screen sm:max-w-md sm:rounded-none dark:bg-[#1A1B20]"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2DA] pb-3 dark:border-[#34353D]">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
                  {selectedReq.request_code} • Room {selectedReq.rooms?.room_number}
                </h3>
                <p className="text-xs text-[#665E59] dark:text-[#B9BBC5]">
                  Submitted {formatDateTime(selectedReq.created_at)}
                </p>
              </div>
              <button
                onClick={() => setSelectedReq(null)}
                className="rounded-lg p-1.5 text-[#665E59] hover:bg-[#F8F7F4] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#665E59] dark:text-[#B9BBC5]">
                  Requested Items &amp; Details
                </p>
                <ul className="mt-2 space-y-2">
                  {selectedReq.service_request_items?.map((i) => {
                    const d = i.details_json as Record<string, unknown> | undefined;
                    const schedule = extractScheduleInfo(selectedReq);
                    return (
                      <li
                        key={i.id}
                        className="rounded-xl border border-[#E8E2DA] bg-[#F8F7F4] px-3.5 py-2.5 dark:border-[#34353D] dark:bg-[#23242A]"
                      >
                        <p className="font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                          {i.service_name_snapshot} × {i.quantity}
                        </p>
                        {schedule.isScheduledService && (
                          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#641B30] dark:text-[#E2BD78]">
                            <AlarmClock className="h-3.5 w-3.5" />
                            {schedule.label}
                          </p>
                        )}
                        {d && Object.keys(d).length > 0 && (
                          <div className="mt-1 space-y-0.5 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                            {Object.entries(d)
                              .filter(([k]) => k !== 'summary')
                              .map(([k, v]) => (
                                <p key={k}>
                                  <span className="capitalize">{k.replace(/_/g, ' ')}:</span>{' '}
                                  <strong className="text-[#211A18] dark:text-[#F7F4EE]">
                                    {String(v)}
                                  </strong>
                                </p>
                              ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {selectedReq.special_instructions && (
                <div className="rounded-xl border border-[#E8E2DA] bg-[#FAF7F2] p-3 text-xs dark:border-[#34353D] dark:bg-[#101114]">
                  <p className="font-bold text-[#641B30] dark:text-[#E2BD78]">
                    Guest-Visible Instructions
                  </p>
                  <p className="mt-1 text-[#211A18] dark:text-[#F7F4EE]">
                    {selectedReq.special_instructions}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#665E59] dark:text-[#B9BBC5]">
                  Assign Staff Member
                </label>
                <select
                  value={selectedReq.assigned_to ?? ''}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    updateStatus.mutate({ req: selectedReq, assignedTo: val });
                    setSelectedReq({ ...selectedReq, assigned_to: val });
                  }}
                  className="w-full rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 text-xs text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
                >
                  <option value="">Unassigned</option>
                  {staffList.map((s) => (
                    <option key={s.user_id} value={s.user_id}>
                      {s.user_profiles?.full_name} ({s.role.replace(/_/g, ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#665E59] dark:text-[#B9BBC5]">
                  Staff-Only Internal Notes (Not visible to guest)
                </label>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 text-xs text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
                  placeholder="Add internal operational notes..."
                />
                <button
                  onClick={() => {
                    updateStatus.mutate({ req: selectedReq, notes: internalNotes });
                    setSelectedReq(null);
                  }}
                  className="mt-2.5 w-full rounded-xl bg-[#641B30] py-2.5 text-xs font-bold text-white hover:bg-[#521526] dark:bg-[#E2BD78] dark:text-[#101114]"
                >
                  Save Internal Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Rejection Reason Modal */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1A1B20]">
            <h3 className="font-serif text-lg font-bold text-[#211A18] dark:text-[#F7F4EE]">
              Reject Request {rejectModalReq.request_code}
            </h3>
            <p className="mt-1 text-xs text-[#665E59] dark:text-[#B9BBC5]">
              A guest-visible reason is mandatory before rejecting a request.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Service temporarily unavailable after midnight..."
              className="mt-3 w-full rounded-xl border border-[#E8E2DA] bg-white px-3 py-2 text-sm text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => {
                  setRejectModalReq(null);
                  setRejectionReason('');
                }}
                className="rounded-xl border border-[#E8E2DA] px-4 py-2 text-xs font-semibold text-[#211A18] dark:border-[#34353D] dark:text-[#F7F4EE]"
              >
                Cancel
              </button>
              <button
                disabled={rejectionReason.trim().length < 3 || updateStatus.isPending}
                onClick={() =>
                  updateStatus.mutate({
                    req: rejectModalReq,
                    toStatus: 'rejected',
                    reason: rejectionReason.trim(),
                  })
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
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
