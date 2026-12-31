import { useQueryClient } from '@tanstack/react-query';
import { BellRing, ExternalLink, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import {
  dismissNotificationsForStaff,
  fetchStaffNotificationReceipts,
} from '@/features/admin/lib/notificationReceipts';
import { formatRelativeTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { NotificationItem } from '@/shared/types/domain';

const SOUND_PREF_KEY = 'smartstay_admin_sound_enabled';

function playSoftChime(audioCtx: AudioContext) {
  const playTone = (startOffset: number, freq: number) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + startOffset);
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.18, audioCtx.currentTime + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + startOffset + 0.22);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + startOffset);
    osc.stop(audioCtx.currentTime + startOffset + 0.24);
  };

  playTone(0, 784);
  playTone(0.22, 987.77);
}

/**
 * Non-blocking incoming alert stack.
 * Only alerts on NEW notifications arriving after dashboard load (never replays historical queue),
 * and persists dismissals per staff user across refresh/reconnection.
 */
export function LiveRequestAlarmModal() {
  const { activeHotelId, user } = useAdminAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== '0';
    } catch {
      return true;
    }
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const dismissedIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef<boolean>(false);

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
    const unlock = () => ensureAudioReady();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [ensureAudioReady]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (!activeHotelId || !user?.id) return;
    initializedRef.current = false;
    seenIdsRef.current.clear();

    let active = true;

    async function bootstrap() {
      const [{ dismissedIds }, { data: initialNotifs }] = await Promise.all([
        fetchStaffNotificationReceipts(user!.id, activeHotelId!),
        supabase
          .from('notifications')
          .select('id')
          .eq('hotel_id', activeHotelId!)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      if (!active) return;
      dismissedIdsRef.current = dismissedIds;
      for (const row of (initialNotifs ?? []) as Array<{ id: string }>) {
        seenIdsRef.current.add(row.id);
      }
      initializedRef.current = true;
    }

    void bootstrap();

    const channel = supabase
      .channel(`reception-live-alerts-${activeHotelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `hotel_id=eq.${activeHotelId}`,
        },
        (payload) => {
          if (!initializedRef.current) return;
          const item = payload.new as NotificationItem;
          if (!item?.id) return;
          if (seenIdsRef.current.has(item.id) || dismissedIdsRef.current.has(item.id)) {
            return;
          }
          seenIdsRef.current.add(item.id);
          setAlerts((prev) => [item, ...prev].slice(0, 4));

          if (soundEnabled) {
            const ctx = ensureAudioReady();
            if (ctx && ctx.state === 'running') playSoftChime(ctx);
          }

          void queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
          void queryClient.invalidateQueries({ queryKey: ['admin-requests', activeHotelId] });
          void queryClient.invalidateQueries({ queryKey: ['admin-orders', activeHotelId] });
          void queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats', activeHotelId] });
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, user?.id, soundEnabled, ensureAudioReady, queryClient]);

  const handleDismissOne = async (id: string) => {
    dismissedIdsRef.current.add(id);
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    if (user?.id && activeHotelId) {
      await dismissNotificationsForStaff(user.id, activeHotelId, [id]);
      void queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
    }
  };

  const handleDismissAll = async () => {
    const ids = alerts.map((a) => a.id);
    for (const id of ids) dismissedIdsRef.current.add(id);
    setAlerts([]);
    if (user?.id && activeHotelId && ids.length > 0) {
      await dismissNotificationsForStaff(user.id, activeHotelId, ids);
      void queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
    }
  };

  const handleView = async (item: NotificationItem) => {
    await handleDismissOne(item.id);
    navigate(item.entity_type === 'food_order' ? '/admin/orders' : '/admin/requests');
  };

  if (alerts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5"
    >
      {alerts.length > 1 && (
        <div className="pointer-events-auto flex items-center justify-between rounded-xl border border-[#E8E2DA] bg-white px-3.5 py-2 text-xs shadow-lg dark:border-[#34353D] dark:bg-[#1A1B20]">
          <span className="font-bold text-[#641B30] dark:text-[#E2BD78]">
            {alerts.length} New Incoming Alerts
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
              className="rounded-lg p-1 text-[#665E59] hover:bg-[#F8F7F4] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void handleDismissAll()}
              className="rounded-lg bg-[#F8F7F4] px-2.5 py-1 font-semibold text-[#211A18] hover:bg-[#E8E2DA] dark:bg-[#23242A] dark:text-[#F7F4EE]"
            >
              Dismiss All
            </button>
          </div>
        </div>
      )}

      {alerts.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto overflow-hidden rounded-2xl border border-[#B18A48]/50 bg-white shadow-xl dark:border-[#E2BD78]/40 dark:bg-[#1A1B20]"
        >
          <div className="flex items-center justify-between bg-[#641B30] px-4 py-2 text-white dark:bg-[#23242A]">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[#E2BD78]" />
              <span className="text-xs font-bold tracking-wide">{item.title}</span>
            </div>
            <div className="flex items-center gap-1">
              {alerts.length === 1 && (
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/10"
                >
                  {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDismissOne(item.id)}
                aria-label="Dismiss alert"
                className="rounded-lg p-1 text-white/80 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-3.5">
            <p className="text-xs font-medium text-[#211A18] dark:text-[#F7F4EE]">{item.body}</p>
            <p className="mt-1 text-[11px] text-[#665E59] dark:text-[#B9BBC5]">
              {formatRelativeTime(item.created_at)}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleView(item)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#641B30] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#521526] dark:bg-[#E2BD78] dark:text-[#101114]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Request
              </button>
              <button
                type="button"
                onClick={() => void handleDismissOne(item.id)}
                className="rounded-xl border border-[#E8E2DA] px-3 py-2 text-xs font-semibold text-[#665E59] hover:bg-[#F8F7F4] dark:border-[#34353D] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
