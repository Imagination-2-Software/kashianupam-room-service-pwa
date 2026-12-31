import { Check, Copy, QrCode, Wifi, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function HotelWifiCard() {
  const { session } = useGuestSession();
  const [wifiModalOpen, setWifiModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'ssid' | 'password' | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  const ssid = session?.settings.wifi_network?.trim() || 'Hotel_Kashi_Anupam_Guest';
  const password = session?.settings.wifi_password?.trim() || '';
  const isProtected = password.length > 0;
  const securityType = isProtected ? 'WPA' : 'nopass';

  useEffect(() => {
    let active = true;
    const wifiPayload = `WIFI:S:${escapeWifiField(ssid)};T:${securityType};P:${escapeWifiField(password)};H:false;;`;

    QRCode.toDataURL(wifiPayload, {
      width: 480,
      margin: 2,
      color: { dark: '#1c1917', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('/hotel-wifi-qr.png');
      });

    return () => {
      active = false;
    };
  }, [ssid, securityType, password]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    };
  }, []);

  const showToast = (message: string) => {
    setToastText(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
    }, 4500);
  };

  const handleCopyValue = async (value: string, field: 'ssid' | 'password') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleWifiConnect = async () => {
    const valueToCopy = isProtected ? password : ssid;
    const copiedLabel = isProtected ? 'Wi-Fi password' : 'Network name (SSID)';

    try {
      await navigator.clipboard.writeText(valueToCopy);
      showToast(`${copiedLabel} copied! Opening Wi-Fi Settings...`);
    } catch {
      showToast('Opening Wi-Fi Settings...');
    }

    const isAndroid = /Android/i.test(navigator.userAgent);
    if (isAndroid) {
      window.location.href = 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end';
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          setWifiModalOpen(true);
        }
      }, 1500);
    } else {
      setWifiModalOpen(true);
    }
  };

  const handleOpenQrDirectly = (e: MouseEvent) => {
    e.stopPropagation();
    setWifiModalOpen(true);
  };

  return (
    <>
      {/* Main 1-Tap Wi-Fi Action Card */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => void handleWifiConnect()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            void handleWifiConnect();
          }
        }}
        className="tap-card flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-4 text-left shadow-xs dark:border-[#2B2E38] dark:bg-[#1C1E24]"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3ECE1] text-[#9A6B2F] dark:bg-[#D4AF68]/15 dark:text-[#D4AF68]">
            <Wifi className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-stone-900 dark:text-slate-100">
                HOTEL WI-FI
              </span>
              <span className="rounded-full bg-[#F3ECE1] px-2 py-0.5 text-[10px] font-semibold text-[#9A6B2F] dark:bg-[#D4AF68]/15 dark:text-[#D4AF68]">
                1-Tap Connect
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-slate-400">
              SSID: {ssid} • Tap to Connect
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenQrDirectly}
          aria-label="Show Wi-Fi QR Code"
          title="Show Wi-Fi QR Code"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2D9CC] bg-[#FAF7F2] text-stone-700 transition hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#242730] dark:text-[#D4AF68] dark:hover:bg-[#2B2E38]"
        >
          <QrCode className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Toast Notification */}
      {toastText && (
        <div className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-[#E2D9CC] bg-stone-900 px-4 py-3 text-center text-xs font-medium text-[#FAF7F2] shadow-xl dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100">
          {toastText}
        </div>
      )}

      {/* Wi-Fi QR & Credentials Bottom Sheet Modal */}
      {wifiModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setWifiModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[32px] border border-[#E7DFD3] bg-[#FAF7F2] p-6 text-stone-900 shadow-2xl sm:rounded-3xl dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-[#E7DFD3] pb-3.5 dark:border-[#2B2E38]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2F] dark:text-[#D4AF68]">
                  Complimentary Access
                </p>
                <h3 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-slate-50">
                  Hotel Guest Wi-Fi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWifiModalOpen(false)}
                aria-label="Close modal"
                className="rounded-full border border-[#E2D9CC] bg-white p-2 text-stone-600 hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#242730] dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* High-Contrast QR Code */}
            <div className="mt-5 flex flex-col items-center">
              <div className="rounded-2xl border border-[#E7DFD3] bg-white p-3 shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Wi-Fi QR for ${ssid}`}
                    className="h-48 w-48 object-contain"
                  />
                ) : (
                  <div className="flex h-48 w-48 items-center justify-center text-xs text-stone-400">
                    Generating QR...
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs font-medium text-stone-600 dark:text-stone-400">
                Scan with Camera / Lens to Connect
              </p>
            </div>

            {/* Credentials Box */}
            <div className="mt-5 space-y-2.5 rounded-2xl border border-[#E7DFD3] bg-white p-4 dark:border-[#2B2E38] dark:bg-[#121316]">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-500">
                    Network Name (SSID)
                  </p>
                  <p className="truncate text-sm font-semibold text-stone-900 dark:text-slate-100">
                    {ssid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyValue(ssid, 'ssid')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E2D9CC] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#242730] dark:text-slate-100"
                >
                  {copiedField === 'ssid' ? (
                    <>
                      Copied! <Check className="h-3.5 w-3.5 text-emerald-600" />
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#E7DFD3] pt-2.5 dark:border-[#2B2E38]">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-500">
                    Security / Password
                  </p>
                  {isProtected ? (
                    <p className="truncate font-mono text-sm font-semibold text-stone-900 dark:text-slate-100">
                      {password}
                    </p>
                  ) : (
                    <span className="mt-0.5 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Open / No Password
                    </span>
                  )}
                </div>

                {isProtected && (
                  <button
                    type="button"
                    onClick={() => void handleCopyValue(password, 'password')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E2D9CC] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-[#F3ECE1] dark:border-[#2B2E38] dark:bg-[#242730] dark:text-slate-100"
                  >
                    {copiedField === 'password' ? (
                      <>
                        Copied! <Check className="h-3.5 w-3.5 text-emerald-600" />
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Password
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* 2-Step Connection Guide */}
            <ol className="mt-4 space-y-1 text-xs text-stone-600 dark:text-stone-400">
              <li>1. Scan QR with Camera / Google Lens to join instantly.</li>
              <li>
                2. Or select <strong className="text-stone-900 dark:text-stone-200">&ldquo;{ssid}&rdquo;</strong> in your device Wi-Fi Settings.
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setWifiModalOpen(false)}
              className="mt-5 w-full rounded-2xl bg-stone-900 py-3 text-sm font-semibold text-[#FAF7F2] transition hover:bg-stone-800 dark:bg-[#D4AF68] dark:font-bold dark:text-[#121214] dark:hover:bg-[#E2C282]"
            >
              Done / Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
