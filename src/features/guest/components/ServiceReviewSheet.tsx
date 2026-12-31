import { CheckCircle2, Minus, Plus, Send, Trash2 } from 'lucide-react';
import { PremiumBottomSheet } from '@/features/guest/components/PremiumBottomSheet';
import type { SelectedServiceState } from '@/features/guest/context/GuestSessionContext';
import type { ServiceItem } from '@/shared/types/domain';

interface ServiceReviewSheetProps {
  open: boolean;
  onClose: () => void;
  roomNumber: string;
  selectedList: SelectedServiceState[];
  notes: string;
  onNotesChange: (val: string) => void;
  onUpdateQty: (serviceId: string, delta: number) => void;
  onRemoveService: (service: ServiceItem) => void;
  onSend: () => void;
  submitting: boolean;
  error: string | null;
  submittedCode: string | null;
  onTrackRequest: () => void;
  onDoneAfterSuccess: () => void;
}

export function ServiceReviewSheet({
  open,
  onClose,
  roomNumber,
  selectedList,
  notes,
  onNotesChange,
  onUpdateQty,
  onRemoveService,
  onSend,
  submitting,
  error,
  submittedCode,
  onTrackRequest,
  onDoneAfterSuccess,
}: ServiceReviewSheetProps) {
  const totalItems = selectedList.reduce((sum, s) => sum + s.quantity, 0);

  return (
    <PremiumBottomSheet
      open={open}
      onClose={onClose}
      title={submittedCode ? 'Request Sent' : 'Review your request'}
      subtitle={
        submittedCode
          ? `Registered for Room ${roomNumber}`
          : `Room ${roomNumber} • ${selectedList.length} service${selectedList.length !== 1 ? 's' : ''} (${totalItems} item${totalItems !== 1 ? 's' : ''})`
      }
    >
      {submittedCode ? (
        <div className="py-2 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-[#14734C] dark:text-[#65D6A3]" />
          <h4 className="mt-3 font-serif text-xl font-bold text-[#211A18] dark:text-[#F7F4EE]">
            Request Submitted!
          </h4>
          <p className="mt-1.5 text-sm text-[#665E59] dark:text-[#B9BBC5]">
            Reference{' '}
            <span className="font-mono font-bold text-[#641B30] dark:text-[#E2BD78]">
              {submittedCode}
            </span>{' '}
            has been sent to our concierge team for Room {roomNumber}.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onTrackRequest}
              className="gold-cta min-h-[48px] w-full rounded-2xl bg-[#641B30] py-3 text-sm font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]"
            >
              Track Request
            </button>
            <button
              type="button"
              onClick={onDoneAfterSuccess}
              className="min-h-[44px] w-full rounded-2xl border border-[#E8DED2] py-2.5 text-sm font-semibold text-[#211A18] dark:border-[#34353D] dark:text-[#F7F4EE]"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="rounded-xl border border-[#B42335]/30 bg-[#F8E9ED] px-3.5 py-2.5 text-xs font-medium text-[#B42335] dark:border-[#FF858E]/30 dark:bg-[#302820] dark:text-[#FF858E]">
              {error}
            </div>
          )}

          <div className="divide-y divide-[#E8DED2] rounded-2xl border border-[#E8DED2] bg-white px-3.5 dark:divide-[#34353D] dark:border-[#34353D] dark:bg-[#101114]">
            {selectedList.map(({ service, quantity, details }) => {
              const detailNote =
                details.summary ||
                details.problem_description ||
                (details.wake_up_time ? `${details.wake_up_date ?? ''} ${details.wake_up_time}`.trim() : '');

              return (
                <div key={service.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                      {service.name}
                    </p>
                    {detailNote && (
                      <p className="mt-0.5 truncate text-xs text-[#665E59] dark:text-[#B9BBC5]">
                        {detailNote}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {service.allows_quantity ? (
                      <div className="flex h-9 items-center gap-2 rounded-xl border border-[#E8DED2] bg-[#FAF7F2] px-2 dark:border-[#34353D] dark:bg-[#1A1B20]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(service.id, -1)}
                          aria-label={`Decrease ${service.name}`}
                          className="p-1 text-[#641B30] dark:text-[#E2BD78]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(service.id, 1)}
                          aria-label={`Increase ${service.name}`}
                          className="p-1 text-[#641B30] dark:text-[#E2BD78]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRemoveService(service)}
                        aria-label={`Remove ${service.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[#B42335] hover:bg-[#F8E9ED] dark:text-[#FF858E] dark:hover:bg-[#302820]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
              Special instructions
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Add a note for our team"
              className="w-full rounded-xl border border-[#E8DED2] bg-white px-3.5 py-2.5 text-sm text-[#211A18] placeholder-[#665E59]/70 focus:border-[#B18A48] focus:outline-none dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE] dark:placeholder-[#B9BBC5]/60"
            />
          </div>

          <button
            type="button"
            onClick={onSend}
            disabled={submitting || selectedList.length === 0}
            className="gold-cta flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#641B30] py-3.5 text-sm font-bold text-white transition hover:bg-[#521526] disabled:opacity-60 dark:bg-[#E2BD78] dark:text-[#101114] dark:hover:bg-[#CBA35F]"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Sending Request...' : 'Send Request'}
          </button>
        </div>
      )}
    </PremiumBottomSheet>
  );
}
