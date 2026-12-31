import { Download, PlusSquare, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const DISMISS_KEY = 'smartstay_pwa_banner_dismissed';

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(isRunningStandalone);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (installed || dismissed) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }

    // iOS Safari or browsers where native prompt is not yet triggered
    setShowIosGuide(true);
  };

  return (
    <>
      <div className="flex w-full items-center justify-between gap-2 border-b border-[#E2D9CC] bg-[#F3ECE1] px-3.5 py-2 text-stone-900 dark:border-[#2B2E38] dark:bg-[#181A20] dark:text-slate-100">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logo.png"
            alt="Hotel Kashi Anupam"
            className="h-7 w-7 shrink-0 rounded-lg bg-white object-contain p-0.5"
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold">Install Concierge App</p>
            <p className="truncate text-[10px] text-stone-600 dark:text-slate-400">
              Quick 1-tap access from your home screen
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-3 py-1.5 text-[11px] font-semibold text-[#FAF7F2] transition hover:bg-stone-800 dark:bg-[#D4AF68] dark:font-bold dark:text-[#121214] dark:hover:bg-[#E2C282]"
          >
            <Download className="h-3 w-3" />
            Install
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="rounded-full p-1 text-stone-500 hover:bg-stone-200/60 dark:text-slate-400 dark:hover:bg-[#242730]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[32px] border border-[#E7DFD3] bg-[#FAF7F2] p-6 text-stone-900 shadow-2xl sm:rounded-3xl dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-[#E7DFD3] pb-3 dark:border-[#2B2E38]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A6B2F] dark:text-[#D4AF68]">
                  Add to Home Screen
                </p>
                <h3 className="text-lg font-semibold tracking-tight">
                  Install Hotel Kashi Anupam App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="rounded-full border border-[#E2D9CC] bg-white p-1.5 text-stone-600 dark:border-[#2B2E38] dark:bg-[#242730] dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="mt-4 space-y-3 text-xs text-stone-700 dark:text-slate-300">
                <li className="flex items-center gap-3 rounded-2xl border border-[#E7DFD3] bg-white p-3 dark:border-[#2B2E38] dark:bg-[#121316]">
                  <Share className="h-5 w-5 shrink-0 text-[#9A6B2F] dark:text-[#D4AF68]" />
                  <span>
                    1. Tap the <strong>Share</strong> button in Safari&apos;s bottom/top toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-3 rounded-2xl border border-[#E7DFD3] bg-white p-3 dark:border-[#2B2E38] dark:bg-[#121316]">
                  <PlusSquare className="h-5 w-5 shrink-0 text-[#9A6B2F] dark:text-[#D4AF68]" />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-2 rounded-2xl border border-[#E7DFD3] bg-white p-4 text-xs text-stone-700 dark:border-[#2B2E38] dark:bg-[#121316] dark:text-slate-300">
                <p>
                  Open your browser&apos;s menu (<strong>⋮</strong> or <strong>Install icon</strong>{' '}
                  in the address bar) and select <strong>Install app</strong> /{' '}
                  <strong>Add to Home screen</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-5 w-full rounded-2xl bg-stone-900 py-3 text-sm font-semibold text-[#FAF7F2] dark:bg-[#D4AF68] dark:font-bold dark:text-[#121214]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
