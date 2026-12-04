import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatDateTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { ServiceCategory, ServiceRequest, ServiceRequestStatus } from '@/shared/types/domain';

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'submitted', label: 'New / Submitted' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

export function AdminRequestsPage() {
  const { activeHotelId, user } = useAdminAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [roomSearch, setRoomSearch] = useState('');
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
        .limit(100);

      if (statusFilter !== 'all') query = query.eq('status', statusFilter);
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
      if (toStatus) updates.status = toStatus;
      if (reason !== undefined) updates.rejection_reason = reason;
      if (assignedTo !== undefined) updates.assigned_to = assignedTo;
      if (notes !== undefined) updates.internal_notes = notes;

      const { error } = await supabase
        .from('service_requests')
        .update(updates)
        .eq('id', req.id)
        .eq('hotel_id', activeHotelId!);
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

  const filteredRequests = roomSearch.trim()
    ? requests.filter((r) =>
        r.rooms?.room_number.toLowerCase().includes(roomSearch.trim().toLowerCase())
      )
    : requests;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Live Service Requests</h1>
        <p className="mt-1 text-sm text-slate-500">
          Submitted guest requests appear automatically. Acknowledge, assign, and track fulfillment.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                statusFilter === f.value
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Filter Room #"
              className="w-36 rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Requests Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-500">Loading service requests...</p>
        ) : filteredRequests.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No service requests match filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Request ID</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Services</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                      {req.request_code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      Room {req.rooms?.room_number}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {req.service_request_items
                          ?.map((i) => `${i.service_name_snapshot} x${i.quantity}`)
                          .join(', ')}
                      </p>
                      {req.special_instructions && (
                        <p className="mt-0.5 text-xs text-slate-500">Note: {req.special_instructions}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(req.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {req.status === 'submitted' && (
                          <button
                            onClick={() => updateStatus.mutate({ req, toStatus: 'acknowledged' })}
                            className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            Acknowledge
                          </button>
                        )}
                        {['submitted', 'acknowledged', 'confirmed'].includes(req.status) && (
                          <button
                            onClick={() => updateStatus.mutate({ req, toStatus: 'in_progress' })}
                            className="rounded-lg bg-purple-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-purple-500"
                          >
                            In Progress
                          </button>
                        )}
                        {['acknowledged', 'confirmed', 'in_progress'].includes(req.status) && (
                          <button
                            onClick={() => updateStatus.mutate({ req, toStatus: 'completed' })}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            Complete
                          </button>
                        )}
                        {!['completed', 'rejected', 'cancelled'].includes(req.status) && (
                          <button
                            onClick={() => {
                              setRejectModalReq(req);
                              setRejectionReason('');
                            }}
                            className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSelectedReq(req);
                            setInternalNotes(req.internal_notes ?? '');
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mandatory Rejection Reason Modal */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Reject Request {rejectModalReq.request_code}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              A rejection reason is mandatory and will be visible to the guest.
            </p>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g., Requested item is currently out of stock; we can provide an alternative."
              className="mt-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRejectModalReq(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                disabled={!rejectionReason.trim() || updateStatus.isPending}
                onClick={() =>
                  updateStatus.mutate({
                    req: rejectModalReq,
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

      {/* Request Details & Assignment Drawer */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {selectedReq.request_code} • Room {selectedReq.rooms?.room_number}
                </h3>
                <p className="text-xs text-slate-500">{formatDateTime(selectedReq.created_at)}</p>
              </div>
              <button onClick={() => setSelectedReq(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">Current Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedReq.status} />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">Requested Items</p>
                <div className="mt-1.5 space-y-2">
                  {selectedReq.service_request_items?.map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                      <p className="font-semibold text-slate-900">
                        {item.service_name_snapshot} × {item.quantity}
                      </p>
                      {item.details_json && Object.keys(item.details_json).length > 0 && (
                        <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                          {Object.entries(item.details_json).map(([k, v]) => (
                            <p key={k}>
                              <span className="capitalize">{k.replace(/_/g, ' ')}:</span> {String(v)}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Assign Staff Member
                </label>
                <select
                  value={selectedReq.assigned_to ?? ''}
                  onChange={(e) =>
                    updateStatus.mutate({
                      req: selectedReq,
                      assignedTo: e.target.value || null,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                  Internal Staff Notes
                </label>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  onClick={() => {
                    updateStatus.mutate({ req: selectedReq, notes: internalNotes });
                    setSelectedReq(null);
                  }}
                  className="mt-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Save Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
