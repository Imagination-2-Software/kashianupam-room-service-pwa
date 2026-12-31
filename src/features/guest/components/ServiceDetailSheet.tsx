import { Clock, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PremiumBottomSheet } from '@/features/guest/components/PremiumBottomSheet';
import type { ServiceItem } from '@/shared/types/domain';

export type ContextualServiceKind = 'maintenance' | 'wakeup' | 'schedule' | 'laundry' | 'none';

export function getContextualServiceKind(
  service: ServiceItem,
  categorySlug?: string
): ContextualServiceKind {
  const lower = service.name.toLowerCase();
  if (lower.includes('wake-up') || lower.includes('wake up')) return 'wakeup';
  if (lower.includes('laundry') || lower.includes('ironing') || categorySlug?.includes('laundry')) {
    return 'laundry';
  }
  if (
    categorySlug?.includes('maintenance') ||
    lower.includes('not working') ||
    lower.includes('problem') ||
    lower.includes('issue')
  ) {
    return 'maintenance';
  }
  if (
    lower.includes('complete room cleaning') ||
    lower.includes('luggage assistance')
  ) {
    return 'schedule';
  }
  return 'none';
}

function getMaintenanceChips(name: string): string[] {
  const lower = name.toLowerCase();
  if (lower.includes('ac')) {
    return ['Not cooling', 'Not starting', 'Water leakage', 'Unusual noise', 'Other'];
  }
  if (lower.includes('tv')) {
    return ['No signal', 'Remote issue', 'No sound / picture', 'Other'];
  }
  if (lower.includes('wi-fi') || lower.includes('wifi')) {
    return ['Cannot connect', 'Slow speed', 'Weak signal', 'Other'];
  }
  if (lower.includes('plumbing') || lower.includes('hot water') || lower.includes('toilet')) {
    return ['Water leakage', 'Low pressure', 'Drainage blocked', 'No hot water', 'Other'];
  }
  if (lower.includes('light') || lower.includes('fan') || lower.includes('electrical')) {
    return ['Not turning on', 'Flickering', 'Switch / socket issue', 'Other'];
  }
  return ['Needs repair', 'Not working', 'Unusual noise', 'Other'];
}

function toLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatAmPm(timeStr: string): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr ?? '00'} ${period}`;
}

interface ServiceDetailSheetProps {
  service: ServiceItem | null;
  categorySlug?: string;
  initialDetails?: Record<string, string>;
  onClose: () => void;
  onConfirm: (service: ServiceItem, details: Record<string, string>) => void;
}

export function ServiceDetailSheet({
  service,
  categorySlug,
  initialDetails,
  onClose,
  onConfirm,
}: ServiceDetailSheetProps) {
  const kind = service ? getContextualServiceKind(service, categorySlug) : 'none';
  const todayStr = useMemo(() => toLocalDateStr(0), []);
  const tomorrowStr = useMemo(() => toLocalDateStr(1), []);

  const [selectedIssue, setSelectedIssue] = useState('');
  const [urgency, setUrgency] = useState('Standard');
  const [note, setNote] = useState('');

  const [dateChoice, setDateChoice] = useState<'today' | 'tomorrow' | 'custom'>('tomorrow');
  const [customDate, setCustomDate] = useState(tomorrowStr);
  const [timeVal, setTimeVal] = useState('07:00');
  const [laundryType, setLaundryType] = useState('Wash & Fold');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!service) return;
    setValidationError(null);
    setSelectedIssue(initialDetails?.issue_type ?? '');
    setUrgency(initialDetails?.urgency ?? 'Standard');
    setNote(initialDetails?.problem_description ?? '');
    const initDate = initialDetails?.wake_up_date || tomorrowStr;
    setCustomDate(initDate);
    setDateChoice(
      initDate === todayStr ? 'today' : initDate === tomorrowStr ? 'tomorrow' : 'custom'
    );
    setTimeVal(
      initialDetails?.wake_up_time ||
        initialDetails?.pickup_time ||
        initialDetails?.preferred_time ||
        (kind === 'wakeup' ? '07:00' : '11:00')
    );
    setLaundryType(initialDetails?.service_type ?? 'Wash & Fold');
  }, [service, initialDetails, kind, todayStr, tomorrowStr]);

  if (!service || kind === 'none') return null;

  const activeDate =
    dateChoice === 'today' ? todayStr : dateChoice === 'tomorrow' ? tomorrowStr : customDate;

  const readableDateLabel =
    activeDate === todayStr
      ? 'Today'
      : activeDate === tomorrowStr
        ? 'Tomorrow'
        : activeDate;

  const handleSave = () => {
    setValidationError(null);

    if (kind === 'maintenance') {
      const combined = [selectedIssue, note.trim()].filter(Boolean).join(' — ');
      onConfirm(service, {
        urgency,
        ...(selectedIssue ? { issue_type: selectedIssue } : {}),
        ...(combined ? { problem_description: combined } : {}),
      });
      return;
    }

    if (kind === 'wakeup') {
      if (!activeDate || !timeVal) {
        setValidationError('Please select both a date and time for your wake-up call.');
        return;
      }
      const chosen = new Date(`${activeDate}T${timeVal}:00`);
      if (chosen.getTime() <= Date.now()) {
        setValidationError('Please choose a future time for your wake-up call.');
        return;
      }
      onConfirm(service, {
        wake_up_date: activeDate,
        wake_up_time: timeVal,
        summary: `${readableDateLabel} at ${formatAmPm(timeVal)}`,
      });
      return;
    }

    if (kind === 'laundry') {
      onConfirm(service, {
        service_type: laundryType,
        ...(timeVal ? { pickup_time: timeVal } : {}),
        summary: `${laundryType}${timeVal ? ` • ${formatAmPm(timeVal)}` : ''}`,
      });
      return;
    }

    onConfirm(service, {
      ...(timeVal ? { preferred_time: timeVal, summary: `Preferred: ${formatAmPm(timeVal)}` } : {}),
    });
  };

  const chips = getMaintenanceChips(service.name);

  return (
    <PremiumBottomSheet
      open={Boolean(service)}
      onClose={onClose}
      title={service.name}
      subtitle={
        kind === 'maintenance'
          ? 'Tell us what needs attention'
          : kind === 'wakeup'
            ? 'Schedule your wake-up call (Hotel local time)'
            : 'Customize your request preferences'
      }
    >
      <div className="space-y-4">
        {validationError && (
          <div className="rounded-xl border border-[#B42335]/30 bg-[#F8E9ED] px-3.5 py-2.5 text-xs font-medium text-[#B42335] dark:border-[#FF858E]/30 dark:bg-[#302820] dark:text-[#FF858E]">
            {validationError}
          </div>
        )}

        {kind === 'maintenance' && (
          <>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                <Wrench className="h-3.5 w-3.5 text-[#641B30] dark:text-[#E2BD78]" />
                Select Issue
              </p>
              <div className="flex flex-wrap gap-2">
                {chips.map((chip) => {
                  const active = selectedIssue === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setSelectedIssue(active ? '' : chip)}
                      className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#641B30] bg-[#641B30] text-white dark:border-[#E2BD78] dark:bg-[#E2BD78] dark:text-[#101114]'
                          : 'border-[#E8DED2] bg-white text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                Urgency
              </label>
              <div className="grid grid-cols-2 gap-2">
                {['Standard', 'Urgent — Needs Immediate Attention'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUrgency(u)}
                    className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      urgency === u
                        ? 'border-[#641B30] bg-[#F8E9ED] text-[#641B30] dark:border-[#E2BD78] dark:bg-[#302820] dark:text-[#E2BD78]'
                        : 'border-[#E8DED2] bg-white text-[#665E59] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#B9BBC5]'
                    }`}
                  >
                    {u.startsWith('Urgent') ? 'Urgent' : 'Standard'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                Additional Details (Optional)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add any helpful details for our technician..."
                className="w-full rounded-xl border border-[#E8DED2] bg-white px-3.5 py-2.5 text-sm text-[#211A18] placeholder-[#665E59]/70 focus:border-[#B18A48] focus:outline-none dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE] dark:placeholder-[#B9BBC5]/60"
              />
            </div>
          </>
        )}

        {kind === 'wakeup' && (
          <>
            <div>
              <p className="mb-2 text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">Select Day</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'today' as const, label: 'Today' },
                  { id: 'tomorrow' as const, label: 'Tomorrow' },
                  { id: 'custom' as const, label: 'Choose Date' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDateChoice(opt.id)}
                    className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      dateChoice === opt.id
                        ? 'border-[#641B30] bg-[#641B30] text-white dark:border-[#E2BD78] dark:bg-[#E2BD78] dark:text-[#101114]'
                        : 'border-[#E8DED2] bg-white text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {dateChoice === 'custom' && (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                  Choose Date
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DED2] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#641B30] dark:text-[#E2BD78]" />
                  Wake-Up Time
                </span>
                <span className="rounded-full bg-[#F4EEE5] px-2.5 py-0.5 text-[11px] font-bold text-[#641B30] dark:bg-[#23242A] dark:text-[#E2BD78]">
                  {formatAmPm(timeVal)}
                </span>
              </label>
              <input
                type="time"
                value={timeVal}
                onChange={(e) => setTimeVal(e.target.value)}
                className="w-full rounded-xl border border-[#E8DED2] bg-white px-3.5 py-2.5 text-base font-semibold text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
              />
            </div>

            <div className="rounded-xl border border-[#E8DED2] bg-[#F4EEE5] px-3.5 py-2.5 text-xs text-[#211A18] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#F7F4EE]">
              Scheduled for:{' '}
              <strong className="text-[#641B30] dark:text-[#E2BD78]">
                {readableDateLabel} at {formatAmPm(timeVal)}
              </strong>
            </div>
          </>
        )}

        {kind === 'laundry' && (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                Service Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['Wash & Fold', 'Dry Cleaning', 'Express Ironing'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setLaundryType(t)}
                    className={`min-h-[42px] rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                      laundryType === t
                        ? 'border-[#641B30] bg-[#641B30] text-white dark:border-[#E2BD78] dark:bg-[#E2BD78] dark:text-[#101114]'
                        : 'border-[#E8DED2] bg-white text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
                <span>Preferred Pickup Time (Optional)</span>
                {timeVal && (
                  <span className="text-[11px] font-bold text-[#641B30] dark:text-[#E2BD78]">
                    {formatAmPm(timeVal)}
                  </span>
                )}
              </label>
              <input
                type="time"
                value={timeVal}
                onChange={(e) => setTimeVal(e.target.value)}
                className="w-full rounded-xl border border-[#E8DED2] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
              />
            </div>
          </>
        )}

        {kind === 'schedule' && (
          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#211A18] dark:text-[#F7F4EE]">
              <span>Preferred Time (Optional)</span>
              {timeVal && (
                <span className="text-[11px] font-bold text-[#641B30] dark:text-[#E2BD78]">
                  {formatAmPm(timeVal)}
                </span>
              )}
            </label>
            <input
              type="time"
              value={timeVal}
              onChange={(e) => setTimeVal(e.target.value)}
              className="w-full rounded-xl border border-[#E8DED2] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#211A18] dark:border-[#34353D] dark:bg-[#101114] dark:text-[#F7F4EE]"
            />
          </div>
        )}

        <button
          type="button"
          onClick={handleSave}
          className="gold-cta min-h-[48px] w-full rounded-2xl bg-[#641B30] py-3 text-sm font-bold text-white transition hover:bg-[#521526] dark:bg-[#E2BD78] dark:text-[#101114] dark:hover:bg-[#CBA35F]"
        >
          Add to Request
        </button>
      </div>
    </PremiumBottomSheet>
  );
}
