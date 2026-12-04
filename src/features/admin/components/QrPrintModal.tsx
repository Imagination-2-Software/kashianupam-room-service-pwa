import { Download, Printer, RefreshCw, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import type { Room } from '@/shared/types/domain';

interface QrPrintModalProps {
  room: Room;
  onClose: () => void;
  onRegenerated: () => void;
}

export function QrPrintModal({ room, onClose, onRegenerated }: QrPrintModalProps) {
  const { session, activeMembership, activeRole } = useAdminAuth();
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [tokenVersion, setTokenVersion] = useState<number>(room.active_token_version);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
  const canRegenerate = activeRole === 'super_admin' || activeRole === 'hotel_admin';

  useEffect(() => {
    let active = true;
    async function loadQr() {
      if (!session?.access_token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${supabaseUrl}/functions/v1/admin-qr?roomId=${room.id}`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
          },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load QR token');

        if (!active) return;
        setQrToken(data.qrToken);
        setTokenVersion(data.tokenVersion);

        const targetUrl = `${window.location.origin}/r/${data.qrToken}`;
        const url = await QRCode.toDataURL(targetUrl, {
          width: 600,
          margin: 2,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        if (active) setQrDataUrl(url);
      } catch (err) {
        if (active) setError((err as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadQr();
    return () => {
      active = false;
    };
  }, [room.id, session?.access_token, supabaseUrl]);

  const handleRegenerate = async () => {
    if (!session?.access_token) return;
    if (
      !window.confirm(
        `Regenerate QR code for Room ${room.room_number}? This immediately revokes the previous QR code and logs out active guest sessions for this room.`
      )
    ) {
      return;
    }
    setRegenerating(true);
    setError(null);
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/admin-qr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({ action: 'regenerate', roomId: room.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to regenerate QR');

      setQrToken(data.qrToken);
      setTokenVersion(data.tokenVersion);
      const targetUrl = `${window.location.origin}/r/${data.qrToken}`;
      const url = await QRCode.toDataURL(targetUrl, {
        width: 600,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setQrDataUrl(url);
      onRegenerated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRegenerating(false);
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `Room-${room.room_number}-QR-v${tokenVersion}.png`;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Room {room.room_number} QR Code</h3>
            <p className="text-xs text-slate-500">Token Version v{tokenVersion}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Printable Tent Card */}
        <div className="mt-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <img
            src={activeMembership?.hotels.logo_url || '/logo.png'}
            alt="Hotel Logo"
            className="mb-2 h-12 w-12 rounded-xl bg-white object-contain p-1 shadow-xs"
          />
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">
            {activeMembership?.hotels.name ?? 'Hotel Kashi Anupam'}
          </p>
          <h4 className="mt-1 text-2xl font-bold text-slate-900">Room {room.room_number}</h4>
          <p className="mt-1 text-xs text-slate-500">
            Scan for Digital Concierge, Housekeeping &amp; In-Room Dining
          </p>

          <div className="mt-4 flex h-56 w-56 items-center justify-center rounded-2xl bg-white p-3 shadow-sm">
            {loading ? (
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-amber-600" />
            ) : qrDataUrl ? (
              <img src={qrDataUrl} alt={`Room ${room.room_number} QR`} className="h-full w-full" />
            ) : (
              <span className="text-xs text-slate-400">Unavailable</span>
            )}
          </div>

          {qrToken && (
            <p className="no-print mt-3 max-w-full truncate font-mono text-[10px] text-slate-400">
              {window.location.origin}/r/{qrToken}
            </p>
          )}
        </div>

        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              onClick={handleDownload}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download PNG
            </button>
            <button
              onClick={() => window.print()}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Card
            </button>
          </div>

          {canRegenerate && (
            <button
              onClick={() => void handleRegenerate()}
              disabled={regenerating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
              {regenerating ? 'Rotating...' : 'Regenerate'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
