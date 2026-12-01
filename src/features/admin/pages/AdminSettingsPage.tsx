import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Upload } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { uploadValidatedImage } from '@/shared/lib/storageUpload';
import { supabase } from '@/shared/lib/supabaseClient';
import type { Hotel, HotelSettings } from '@/shared/types/domain';

export function AdminSettingsPage() {
  const { activeHotelId, refreshMemberships } = useAdminAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [currencyCode, setCurrencyCode] = useState('INR');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [wifiNetwork, setWifiNetwork] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [receptionPhone, setReceptionPhone] = useState('');
  const [checkinTime, setCheckinTime] = useState('14:00');
  const [checkoutTime, setCheckoutTime] = useState('11:00');
  const [taxDisclaimer, setTaxDisclaimer] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState<'logo' | 'banner' | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-hotel-settings', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const [{ data: hotel, error: hErr }, { data: settings }] = await Promise.all([
        supabase.from('hotels').select('*').eq('id', activeHotelId!).single(),
        supabase.from('hotel_settings').select('*').eq('hotel_id', activeHotelId!).maybeSingle(),
      ]);
      if (hErr) throw hErr;
      return {
        hotel: hotel as Hotel,
        settings: settings as HotelSettings | null,
      };
    },
  });

  useEffect(() => {
    if (!data) return;
    setName(data.hotel.name);
    setCurrencyCode(data.hotel.currency_code);
    setTimezone(data.hotel.timezone);
    setLogoUrl(data.hotel.logo_url ?? '');
    setBannerUrl(data.hotel.banner_url ?? '');

    if (data.settings) {
      setWelcomeMessage(data.settings.welcome_message ?? '');
      setWifiNetwork(data.settings.wifi_network ?? '');
      setWifiPassword(data.settings.wifi_password ?? '');
      setReceptionPhone(data.settings.reception_phone ?? '');
      setCheckinTime(data.settings.checkin_time ?? '14:00');
      setCheckoutTime(data.settings.checkout_time ?? '11:00');
      setTaxDisclaimer(data.settings.tax_disclaimer ?? '');
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeHotelId) throw new Error('No active hotel');

      const { error: hErr } = await supabase
        .from('hotels')
        .update({
          name: name.trim(),
          currency_code: currencyCode.trim().toUpperCase(),
          timezone: timezone.trim(),
          logo_url: logoUrl.trim() || null,
          banner_url: bannerUrl.trim() || null,
        })
        .eq('id', activeHotelId);

      if (hErr) throw hErr;

      const { error: sErr } = await supabase.from('hotel_settings').upsert(
        {
          hotel_id: activeHotelId,
          welcome_message: welcomeMessage.trim(),
          wifi_network: wifiNetwork.trim() || null,
          wifi_password: wifiPassword.trim() || null,
          reception_phone: receptionPhone.trim() || null,
          checkin_time: checkinTime.trim() || '14:00',
          checkout_time: checkoutTime.trim() || '11:00',
          tax_disclaimer: taxDisclaimer.trim() || null,
        },
        { onConflict: 'hotel_id' }
      );

      if (sErr) throw sErr;
    },
    onSuccess: async () => {
      setFeedback({ type: 'ok', text: 'Hotel settings saved successfully.' });
      await queryClient.invalidateQueries({ queryKey: ['admin-hotel-settings', activeHotelId] });
      await refreshMemberships();
    },
    onError: (err: Error) => {
      setFeedback({ type: 'err', text: err.message });
    },
  });

  const handleImageUpload = async (file: File, target: 'logo' | 'banner') => {
    if (!activeHotelId) return;
    setFeedback(null);
    setUploading(target);
    try {
      const publicUrl = await uploadValidatedImage(file, 'hotel-assets', activeHotelId, target);
      if (target === 'logo') setLogoUrl(publicUrl);
      else setBannerUrl(publicUrl);
      setFeedback({ type: 'ok', text: `${target === 'logo' ? 'Logo' : 'Banner'} uploaded. Click Save Changes to persist.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    saveMutation.mutate();
  };

  if (isLoading) {
    return <p className="text-sm text-slate-500">Loading hotel settings...</p>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Hotel Profile &amp; Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure branding, guest welcome message, Wi-Fi info, and operational defaults.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Hotel Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Currency Code
            </label>
            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AED">AED</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Timezone
            </label>
            <input
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Hotel Logo
            </label>
            <div className="flex items-center gap-3">
              {logoUrl && (
                <img src={logoUrl} alt="Hotel Logo" className="h-12 w-12 rounded-xl border object-cover" />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                {uploading === 'logo' ? 'Uploading...' : 'Upload Logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload(f, 'logo');
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Homepage Banner
            </label>
            <div className="flex items-center gap-3">
              {bannerUrl && (
                <img src={bannerUrl} alt="Banner" className="h-12 w-20 rounded-xl border object-cover" />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                {uploading === 'banner' ? 'Uploading...' : 'Upload Banner'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload(f, 'banner');
                  }}
                />
              </label>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Guest Welcome Message
            </label>
            <textarea
              rows={3}
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Guest Wi-Fi Network
            </label>
            <input
              value={wifiNetwork}
              onChange={(e) => setWifiNetwork(e.target.value)}
              placeholder="Hotel_Guest_5G"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Guest Wi-Fi Password
            </label>
            <input
              value={wifiPassword}
              onChange={(e) => setWifiPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Reception Phone
            </label>
            <input
              value={receptionPhone}
              onChange={(e) => setReceptionPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Check-in Time
              </label>
              <input
                value={checkinTime}
                onChange={(e) => setCheckinTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Check-out Time
              </label>
              <input
                value={checkoutTime}
                onChange={(e) => setCheckoutTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Offline Payment &amp; Tax Disclaimer
            </label>
            <input
              value={taxDisclaimer}
              onChange={(e) => setTaxDisclaimer(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
