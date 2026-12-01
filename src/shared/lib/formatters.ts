import type { FoodOrderStatus, ServiceRequestStatus } from '@/shared/types/domain';

export function formatCurrency(amount: number, currencyCode = 'INR'): string {
  try {
    return new Intl.NumberFormat(currencyCode === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currencyCode} ${amount.toFixed(2)}`;
  }
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export const STATUS_META: Record<
  ServiceRequestStatus | FoodOrderStatus,
  { label: string; className: string }
> = {
  submitted: { label: 'Submitted', className: 'bg-sky-100 text-sky-800 border-sky-200' },
  acknowledged: { label: 'Acknowledged', className: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  pending_confirmation: {
    label: 'Pending Confirmation',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  confirmed: { label: 'Confirmed', className: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  in_progress: { label: 'In Progress', className: 'bg-purple-100 text-purple-800 border-purple-200' },
  preparing: { label: 'Preparing', className: 'bg-orange-100 text-orange-800 border-orange-200' },
  ready: { label: 'Ready', className: 'bg-teal-100 text-teal-800 border-teal-200' },
  out_for_delivery: {
    label: 'Out for Delivery',
    className: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
  completed: { label: 'Completed', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  delivered: { label: 'Delivered', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  rejected: { label: 'Rejected', className: 'bg-rose-100 text-rose-800 border-rose-200' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export function isCancellableByGuest(status: ServiceRequestStatus | FoodOrderStatus): boolean {
  return status === 'submitted' || status === 'pending_confirmation';
}
