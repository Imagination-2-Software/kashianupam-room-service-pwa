import { useQueryClient } from '@tanstack/react-query';
import { BellRing, ExternalLink, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { formatDateTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { ServiceRequest } from '@/shared/types/domain';

function playBeepBeep(audioCtx: AudioContext) {
  const playTone = (startOffset: number) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + startOffset);
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.28, audioCtx.currentTime + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + startOffset + 0.18);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + startOffset);
    osc.stop(audioCtx.currentTime + startOffset + 0.2);
  };

  playTone(0);
  playTone(0.26);
}

export function LiveRequestAlarmModal() {
  const { activeHotelId } = useAdminAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [alarmRequests, setAlarmRequests] = useState<ServiceRequest[]>([]);
  const [exitingId, setExitingId] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const beepIntervalRef = useRef<number | null>(null);
  const dismissedIdsRef = useRef<Set<string>>(new Set());
  const alertedIdsRef = useRef<Set<string>>(new Set());

  const ensureAudioReady = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const unlock = () => {
      ensureAudioReady();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [ensureAudioReady]);

  const stopAlarm = useCallback(() => {
    if (beepIntervalRef.current) {
      window.clearInterval(beepIntervalRef.current);
      beepIntervalRef.current = null;
    }
  }, []);

  const startAlarm = useCallback(() => {
    if (beepIntervalRef.current) return;
    const ctx = ensureAudioReady();
    if (!ctx) return;

    playBeepBeep(ctx);
    beepIntervalRef.current = window.setInterval(() => {
      const activeCtx = ensureAudioReady();
      if (activeCtx && activeCtx.state === 'running') {
        playBeepBeep(activeCtx);
      }
    }, 1800);
  }, [ensureAudioReady]);

  const syncPendingRequests = useCallback(async () => {
    if (!activeHotelId) return;

    const { data } = await supabase
      .from('service_requests')
      .select('*, rooms(room_number, floor, room_type), service_request_items(*)')
      .eq('hotel_id', activeHotelId)
      .in('status', ['submitted', 'pending_confirmation'])
      .order('created_at', { ascending: false })
      .limit(15);

    const pending = ((data as ServiceRequest[] | null) ?? []).filter(
      (r) => !dismissedIdsRef.current.has(r.id)
    );

    setAlarmRequests(pending);

    const hasNew = pending.some((r) => !alertedIdsRef.current.has(r.id));
    if (pending.length > 0 && hasNew) {
      for (const r of pending) alertedIdsRef.current.add(r.id);
      startAlarm();
      void queryClient.invalidateQueries({ queryKey: ['admin-requests', activeHotelId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] });
    } else if (pending.length === 0) {
      stopAlarm();
    }
  }, [activeHotelId, queryClient, startAlarm, stopAlarm]);

  useEffect(() => {
    if (!activeHotelId) return;

    // Immediately load all existing pending requests when Admin Panel opens
    void syncPendingRequests();

    const channel = supabase
      .channel(`reception-alarm-${activeHotelId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_requests',
        },
        () => {
          // Brief delay so child items finish inserting
          window.setTimeout(() => void syncPendingRequests(), 350);
        }
      )
      .subscribe();

    const pollTimer = window.setInterval(() => {
      void syncPendingRequests();
    }, 4000);

    return () => {
      stopAlarm();
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, stopAlarm, syncPendingRequests]);

  const handleDismissOne = (id: string) => {
    setExitingId(id);
    window.setTimeout(() => {
      dismissedIdsRef.current.add(id);
      setAlarmRequests((prev) => {
        const next = prev.filter((r) => r.id !== id);
        if (next.length === 0) stopAlarm();
        return next;
      });
      setExitingId(null);
    }, 220);
  };

  const handleDismissAll = () => {
    for (const r of alarmRequests) dismissedIdsRef.current.add(r.id);
    stopAlarm();
    setAlarmRequests([]);
  };

  const handleReview = (id: string) => {
    dismissedIdsRef.current.add(id);
    stopAlarm();
    setAlarmRequests((prev) => prev.filter((r) => r.id !== id));
    navigate('/admin/requests');
  };

  if (alarmRequests.length === 0) return null;

  const visibleDeck = alarmRequests.slice(0, 3);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      {alarmRequests.length > 1 && (
        <div className="mb-3 flex w-full max-w-md items-center justify-between rounded-xl bg-slate-900 px-4 py-2 text-xs text-white shadow-lg">
          <span className="font-semibold text-amber-400">
            Queue: {alarmRequests.length} Pending Requests
          </span>
          <button
            type="button"
            onClick={handleDismissAll}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-700"
          >
            Dismiss All
          </button>
        </div>
      )}

      {/* Layered Card Stack Queue */}
      <div className="relative w-full max-w-md pb-6">
        {visibleDeck.map((req, index) => {
          const isFront = index === 0;
          const isExiting = exitingId === req.id;

          const stackClasses = isExiting
            ? 'z-40 -translate-y-4 scale-95 opacity-0 pointer-events-none'
            : index === 0
              ? 'z-30 translate-y-0 scale-100 opacity-100'
              : index === 1
                ? 'z-20 translate-y-3 scale-[0.96] opacity-90 pointer-events-none'
                : 'z-10 translate-y-6 scale-[0.92] opacity-75 pointer-events-none';

          return (
            <div
              key={req.id}
              className={`${
                isFront ? 'relative' : 'absolute inset-x-0 top-0'
              } w-full overflow-hidden rounded-2xl border-2 border-amber-500 bg-white shadow-2xl transition-all duration-300 ease-out ${stackClasses}`}
            >
              {/* Top-Right Close Button */}
              <button
                type="button"
                onClick={() => handleDismissOne(req.id)}
                aria-label="Close alarm popup"
                className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-1.5 text-slate-600 shadow-xs transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Alarm Header */}
              <div className="flex items-center gap-3 bg-amber-500 px-5 py-4 pr-12 text-slate-950">
                <div className="flex h-10 w-10 shrink-0 animate-bounce items-center justify-center rounded-xl bg-slate-950 text-amber-400">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                    <Volume2 className="h-3.5 w-3.5" />
                    New Guest Service Request
                  </p>
                  <h3 className="text-lg font-bold">
                    Room {req.rooms?.room_number ?? '—'} • {req.request_code}
                  </h3>
                </div>
              </div>

              {/* Request Details */}
              <div className="space-y-3 p-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Requested Services
                  </p>
                  <ul className="mt-1.5 space-y-1 text-sm font-semibold text-slate-900">
                    {req.service_request_items?.length ? (
                      req.service_request_items.map((item) => (
                        <li key={item.id}>
                          • {item.service_name_snapshot} × {item.quantity}
                        </li>
                      ))
                    ) : (
                      <li>• New service request</li>
                    )}
                  </ul>
                </div>

                {req.special_instructions && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    <strong>Note:</strong> {req.special_instructions}
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  Submitted: {formatDateTime(req.created_at)}
                </p>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleReview(req.id)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Review Request
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDismissOne(req.id)}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
