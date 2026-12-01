import { QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';

export function QrInvalidPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
      <div className="max-w-sm rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <QrCode className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-slate-900">QR Session Unavailable</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          This QR code may have expired or been rotated. Please scan the QR code in your hotel
          room or contact reception for assistance.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
