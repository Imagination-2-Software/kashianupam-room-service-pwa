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

  const [alarmRequest, setAlarmRequest] = useState<ServiceRequest | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const beepIntervalRef = useRef<number | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef<string>(new Date().toISOString());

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

  // Unlock browser AudioContext on first staff interaction anywhere in /admin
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
    stopAlarm();
    const ctx = ensureAudioReady();
    if (!ctx) return;

    playBeepBeep(ctx);
    beepIntervalRef.current = window.setInterval(() => {
      const activeCtx = ensureAudioReady();
      if (activeCtx && activeCtx.state === 'running') {
        playBeepBeep(activeCtx);
      }
    }, 1800);
  }, [ensureAudioReady, stopAlarm]);

  const triggerForRequest = useCallback(
    (req: ServiceRequest) => {
      if (seenIdsRef.current.has(req.id)) return;
      seenIdsRef.current.add(req.id);
      setAlarmRequest(req);
      startAlarm();
      if (activeHotelId) {
        void queryClient.invalidateQueries({ queryKey: ['admin-requests', activeHotelId] });
        void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] });
      }
    },
    [activeHotelId, queryClient, startAlarm]
  );

  useEffect(() => {
    if (!activeHotelId) return;
    mountedAtRef.current = new Date().toISOString();

    const fetchAndTrigger = async (requestId: string) => {
      await new Promise((r) => setTimeout(r, 350));
      const { data } = await supabase
        .from('service_requests')
        .select('*, rooms(room_number, floor, room_type), service_request_items(*)')
        .eq('id', requestId)
        .maybeSingle();

      if (data) {
        triggerForRequest(data as ServiceRequest);
      }
    };

    // 1. Primary: Supabase Realtime listener
    const channel = supabase
      .channel(`reception-alarm-${activeHotelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'service_requests',
        },
        (payload) => {
          const row = payload.new as { id?: string; hotel_id?: string };
          if (row?.id && (!row.hotel_id || row.hotel_id === activeHotelId)) {
            void fetchAndTrigger(row.id);
          }
        }
      )
      .subscribe();

    // 2. Fallback: 4s polling in case Realtime replication is disabled on the table
    const pollTimer = window.setInterval(async () => {
      const { data } = await supabase
        .from('service_requests')
        .select('*, rooms(room_number, floor, room_type), service_request_items(*)')
        .eq('hotel_id', activeHotelId)
        .eq('status', 'submitted')
        .gt('created_at', mountedAtRef.current)
        .order('created_at', { ascending: false })
        .limit(5);

      if (data && data.length > 0) {
        for (const req of data as ServiceRequest[]) {
          if (!seenIdsRef.current.has(req.id)) {
            triggerForRequest(req);
            break;
          }
        }
      }
    }, 4000);

    return () => {
      stopAlarm();
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, stopAlarm, triggerForRequest]);

  const handleClose = () => {
    stopAlarm();
    setAlarmRequest(null);
  };

  const handleReview = () => {
    stopAlarm();
    setAlarmRequest(null);
    navigate('/admin/requests');
  };

  if (!alarmRequest) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber-500 bg-white shadow-2xl">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={handleClose}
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
              Room {alarmRequest.rooms?.room_number ?? '—'} • {alarmRequest.request_code}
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
              {alarmRequest.service_request_items?.length ? (
                alarmRequest.service_request_items.map((item) => (
                  <li key={item.id}>
                    • {item.service_name_snapshot} × {item.quantity}
                  </li>
                ))
              ) : (
                <li>• New service request</li>
              )}
            </ul>
          </div>

          {alarmRequest.special_instructions && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <strong>Note:</strong> {alarmRequest.special_instructions}
            </div>
          )}

          <p className="text-xs text-slate-500">
            Submitted: {formatDateTime(alarmRequest.created_at)}
          </p>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleReview}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <ExternalLink className="h-4 w-4" />
              Review Request
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
