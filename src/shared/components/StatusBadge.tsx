import { STATUS_META } from '@/shared/lib/formatters';
import type { FoodOrderStatus, ServiceRequestStatus } from '@/shared/types/domain';

interface StatusBadgeProps {
  status: ServiceRequestStatus | FoodOrderStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
