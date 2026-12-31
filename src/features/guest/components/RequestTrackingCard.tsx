import { motion } from 'framer-motion';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatDateTime } from '@/shared/lib/formatters';

function TrackingTimeline({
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
      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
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
      <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs font-medium text-stone-600 dark:border-[#2B2E38] dark:bg-[#121214] dark:text-slate-400">
        Cancelled by guest
      </div>
    );
  }

  const activeIdx = steps.indexOf(currentStatus);

  return (
    <div className="mt-3 flex items-center gap-1">
      {steps.map((step, idx) => {
        const done = activeIdx >= idx;
        return (
          <div key={step} className="flex flex-1 flex-col items-center gap-1">
            <div
              className={`h-1.5 w-full rounded-full transition-colors ${
                done
                  ? 'bg-[#521526] dark:bg-[#D4AF68]'
                  : 'bg-[#E7DFD3] dark:bg-[#2B2E38]'
              }`}
            />
            <span
              className={`text-[9px] capitalize ${
                done
                  ? 'font-semibold text-[#521526] dark:text-[#D4AF68]'
                  : 'text-stone-400 dark:text-slate-500'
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

interface RequestTrackingCardProps {
  code: string;
  createdAt: string;
  status: ComponentProps<typeof StatusBadge>['status'];
  summary: string;
  steps: readonly string[];
  rejectionReason?: string | null;
  amountLabel?: string;
  canCancel?: boolean;
  cancelling?: boolean;
  onCancel?: () => void;
  index?: number;
}

export function RequestTrackingCard({
  code,
  createdAt,
  status,
  summary,
  steps,
  rejectionReason,
  amountLabel,
  canCancel = false,
  cancelling = false,
  onCancel,
  index = 0,
}: RequestTrackingCardProps) {
  const isConfirmedOrDone = ['confirmed', 'in_progress', 'preparing', 'ready', 'out_for_delivery', 'completed', 'delivered'].includes(status);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, delay: Math.min(index * 0.04, 0.2), ease: [0.22, 1, 0.36, 1] }}
      className="tap-card rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-xs dark:border-[#2B2E38] dark:bg-[#1A1B20]"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-[#521526] dark:text-[#D4AF68]">
              {code}
            </span>
            {isConfirmedOrDone && (
              <motion.span
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                title="Confirmed by hotel team"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              </motion.span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-stone-400 dark:text-slate-500">
            {formatDateTime(createdAt)}
          </p>
        </div>

        <StatusBadge status={status} />
      </div>

      <div className="mt-1 flex items-center gap-1 text-[11px] text-stone-400 dark:text-slate-500">
        <Clock className="h-3 w-3" />
        <span>{formatDateTime(createdAt)}</span>
      </div>

      <p className="mt-2.5 text-sm font-semibold text-stone-900 dark:text-slate-100">
        {summary}
      </p>

      {amountLabel && (
        <p className="mt-1 text-xs font-bold text-[#521526] dark:text-[#D4AF68]">
          {amountLabel}
        </p>
      )}

      <TrackingTimeline
        steps={steps}
        currentStatus={status}
        rejectionReason={rejectionReason}
      />

      {canCancel && onCancel && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onCancel}
          disabled={cancelling}
          className="mt-3 min-h-[40px] w-full rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-950/30"
        >
          {cancelling ? 'Cancelling...' : 'Cancel Request'}
        </motion.button>
      )}
    </motion.div>
  );
}
