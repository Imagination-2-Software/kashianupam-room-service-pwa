import type { ServiceRequest } from '@/shared/types/domain';

export interface ExtractedSchedule {
  isScheduledService: boolean;
  hasSchedule: boolean;
  label: string;
  scheduledAt: Date | null;
  state: 'upcoming' | 'due' | 'overdue' | 'missing' | 'none';
}

const OVERDUE_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes

export function isUnresolvedRequestStatus(status: string): boolean {
  return ['submitted', 'pending_confirmation', 'acknowledged', 'confirmed', 'in_progress'].includes(
    status
  );
}

export function isRequestOverdue(req: Pick<ServiceRequest, 'status' | 'created_at'>): boolean {
  if (!isUnresolvedRequestStatus(req.status)) return false;
  return Date.now() - new Date(req.created_at).getTime() > OVERDUE_THRESHOLD_MS;
}

export function formatElapsed(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h ago`;
}

export function extractScheduleInfo(req: ServiceRequest): ExtractedSchedule {
  const items = req.service_request_items ?? [];
  let isScheduledService = false;
  let dateStr: string | undefined;
  let timeStr: string | undefined;
  let summaryStr: string | undefined;

  for (const item of items) {
    const lower = item.service_name_snapshot.toLowerCase();
    const details = (item.details_json ?? {}) as Record<string, unknown>;
    if (
      lower.includes('wake-up') ||
      lower.includes('wake up') ||
      details.wake_up_date ||
      details.wake_up_time ||
      details.pickup_time ||
      details.preferred_time
    ) {
      isScheduledService = true;
    }
    if (typeof details.wake_up_date === 'string' && details.wake_up_date) {
      dateStr = details.wake_up_date;
    }
    if (typeof details.wake_up_time === 'string' && details.wake_up_time) {
      timeStr = details.wake_up_time;
    } else if (typeof details.pickup_time === 'string' && details.pickup_time) {
      timeStr = details.pickup_time;
    } else if (typeof details.preferred_time === 'string' && details.preferred_time) {
      timeStr = details.preferred_time;
    }
    if (typeof details.summary === 'string' && details.summary) {
      summaryStr = details.summary;
    }
  }

  if (!isScheduledService) {
    return {
      isScheduledService: false,
      hasSchedule: false,
      label: '',
      scheduledAt: null,
      state: 'none',
    };
  }

  if (!dateStr && !timeStr && !summaryStr) {
    return {
      isScheduledService: true,
      hasSchedule: false,
      label: 'Schedule information unavailable',
      scheduledAt: null,
      state: 'missing',
    };
  }

  let scheduledAt: Date | null = null;
  if (dateStr && timeStr) {
    const parsed = new Date(`${dateStr}T${timeStr}:00`);
    if (!Number.isNaN(parsed.getTime())) scheduledAt = parsed;
  } else if (timeStr) {
    const base = new Date(req.created_at);
    const [h, m] = timeStr.split(':').map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      base.setHours(h, m, 0, 0);
      scheduledAt = base;
    }
  }

  let state: ExtractedSchedule['state'] = 'upcoming';
  if (scheduledAt && isUnresolvedRequestStatus(req.status)) {
    const diff = scheduledAt.getTime() - Date.now();
    if (diff < 0) state = 'overdue';
    else if (diff <= 30 * 60 * 1000) state = 'due';
  }

  const label =
    summaryStr ||
    [dateStr, timeStr].filter(Boolean).join(' at ') ||
    'Schedule information unavailable';

  return {
    isScheduledService: true,
    hasSchedule: true,
    label,
    scheduledAt,
    state,
  };
}
