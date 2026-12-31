import { useQueryClient } from '@tanstack/react-query';
import { Bell, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { FoodOrderStatus, ServiceRequestStatus } from '@/shared/types/domain';

interface StatusAlertPayload {
  id: string;
  code: string;
  kind: 'service' | 'order';
  status: ServiceRequestStatus | FoodOrderStatus;
  summary: string;
  rejectionReason?: string | null;
}

function playBellTone(audioCtx: AudioContext) {
  const playChime = (freq: number, startOffset: number, duration: number) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + startOffset);
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.24, audioCtx.currentTime + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + startOffset + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + startOffset);
    osc.stop(audioCtx.currentTime + startOffset + duration + 0.02);
  };

  // Gentle concierge bell chime (C6 -> E6)
  playChime(1046.5, 0, 0.45);
  playChime(1318.5, 0.14, 0.65);
}

export function GuestStatusPopupModal() {
  const { session, guestSupabase } = useGuestSession();
  const queryClient = useQueryClient();

  const [alertData, setAlertData] = useState<StatusAlertPayload | null>(null);
  const statusMapRef = useRef<Map<string, string>>(new Map());
  const initializedRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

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

  const checkUpdates = useCallback(
    async (silentInit = false) => {
      if (!guestSupabase || !session) return;

      const [{ data: reqs }, { data: ords }] = await Promise.all([
        guestSupabase
          .from('service_requests')
          .select('id, request_code, status, rejection_reason, service_request_items(service_name_snapshot, quantity)')
          .eq('room_id', session.room.id)
          .eq('stay_id', session.stayId),
        guestSupabase
          .from('food_orders')
          .select('id, order_code, status, rejection_reason, food_order_items(item_name_snapshot, quantity)')
          .eq('room_id', session.room.id)
          .eq('stay_id', session.stayId),
      ]);

      let latestChanged: StatusAlertPayload | null = null;

      if (reqs) {
        for (const r of reqs as Array<{
          id: string;
          request_code: string;
          status: ServiceRequestStatus;
          rejection_reason: string | null;
          service_request_items?: Array<{ service_name_snapshot: string; quantity: number }>;
        }>) {
          const prevStatus = statusMapRef.current.get(r.id);
          if (!silentInit && prevStatus && prevStatus !== r.status) {
            latestChanged = {
              id: r.id,
              code: r.request_code,
              kind: 'service',
              status: r.status,
              rejectionReason: r.rejection_reason,
              summary:
                r.service_request_items
                  ?.map((i) => `${i.service_name_snapshot} × ${i.quantity}`)
                  .join(', ') || 'Service Request',
            };
          }
          statusMapRef.current.set(r.id, r.status);
        }
      }

      if (ords) {
        for (const o of ords as Array<{
          id: string;
          order_code: string;
          status: FoodOrderStatus;
          rejection_reason: string | null;
          food_order_items?: Array<{ item_name_snapshot: string; quantity: number }>;
        }>) {
          const prevStatus = statusMapRef.current.get(o.id);
          if (!silentInit && prevStatus && prevStatus !== o.status) {
            latestChanged = {
              id: o.id,
              code: o.order_code,
              kind: 'order',
              status: o.status,
              rejectionReason: o.rejection_reason,
              summary:
                o.food_order_items
                  ?.map((i) => `${i.item_name_snapshot} × ${i.quantity}`)
                  .join(', ') || 'Food Order',
            };
          }
          statusMapRef.current.set(o.id, o.status);
        }
      }

      if (latestChanged) {
        setAlertData(latestChanged);
        const ctx = ensureAudioReady();
        if (ctx) playBellTone(ctx);
        void queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
        void queryClient.invalidateQueries({ queryKey: ['guest-my-orders'] });
      }
    },
    [ensureAudioReady, guestSupabase, queryClient, session]
  );

  useEffect(() => {
    if (!guestSupabase || !session) return;

    if (!initializedRef.current) {
      initializedRef.current = true;
      void checkUpdates(true);
    }

    const channel = guestSupabase
      .channel(`guest-status-popup-${session.room.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'service_requests',
          filter: `room_id=eq.${session.room.id}`,
        },
        () => void checkUpdates(false)
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'food_orders',
          filter: `room_id=eq.${session.room.id}`,
        },
        () => void checkUpdates(false)
      )
      .subscribe();

    const pollTimer = window.setInterval(() => {
      void checkUpdates(false);
    }, 4000);

    return () => {
      window.clearInterval(pollTimer);
      void guestSupabase.removeChannel(channel);
    };
  }, [checkUpdates, guestSupabase, session]);

  if (!alertData) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#E7DFD3] bg-[#FAF7F2] p-6 text-stone-900 shadow-2xl dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100">
        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={() => setAlertData(null)}
          aria-label="Close popup"
          className="absolute right-3.5 top-3.5 rounded-full border border-[#E2D9CC] bg-white p-1.5 text-stone-600 transition hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#242730] dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3ECE1] text-[#9A6B2F] dark:bg-[#D4AF68]/15 dark:text-[#D4AF68]">
            <Bell className="h-6 w-6" />
          </div>

          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2F] dark:text-[#D4AF68]">
            Request Status Update
          </p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-stone-900 dark:text-slate-50">
            {alertData.code}
          </h3>

          <div className="mt-3">
            <StatusBadge status={alertData.status} />
          </div>

          <p className="mt-3 text-sm font-medium text-stone-700 dark:text-slate-300">
            {alertData.summary}
          </p>

          {alertData.status === 'rejected' && alertData.rejectionReason && (
            <div className="mt-3 w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
              Reason: {alertData.rejectionReason}
            </div>
          )}

          <button
            type="button"
            onClick={() => setAlertData(null)}
            className="mt-5 w-full rounded-2xl bg-stone-900 py-3 text-sm font-semibold text-[#FAF7F2] transition hover:bg-stone-800 dark:bg-[#D4AF68] dark:font-bold dark:text-[#121214] dark:hover:bg-[#E2C282]"
          >
            Okay
          </button>
        </div>
      </div>
    </div>
  );
}
