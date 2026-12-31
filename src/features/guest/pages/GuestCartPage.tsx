import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Info, Minus, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';
import { formatCurrency } from '@/shared/lib/formatters';

export function GuestCartPage() {
  const {
    session,
    cart,
    addToCart,
    setCartQuantity,
    clearCart,
    cartSubtotal,
    selectedServices,
    updateServiceQty,
    toggleServiceSelection,
    clearSelectedServices,
  } = useGuestSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderCode, setOrderCode] = useState<string | null>(null);

  if (!session) return null;
  const currency = session.hotel.currency_code;
  const serviceList = Object.values(selectedServices);
  const hasAnyItems = cart.length > 0 || serviceList.length > 0;

  const handleSubmitOrder = async () => {
    if (!hasAnyItems) return;
    setSubmitting(true);
    setError(null);

    try {
      // If any room services are selected (with or without food), submit as a single unified request
      if (serviceList.length > 0) {
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/guest-requests`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.jwt}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
          },
          body: JSON.stringify({
            categoryId: serviceList[0].service.category_id,
            specialInstructions: notes.trim() || null,
            items: serviceList.map((s) => ({
              serviceId: s.service.id,
              quantity: s.quantity,
              details: s.details,
            })),
            foodItems: cart.map((c) => ({
              foodItemId: c.foodItem.id,
              quantity: c.quantity,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to submit request');

        clearSelectedServices();
        clearCart();
        setOrderCode(data.request.request_code);
        await queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
        return;
      }

      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/guest-orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.jwt}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        },
        body: JSON.stringify({
          specialInstructions: notes.trim() || null,
          items: cart.map((c) => ({
            foodItemId: c.foodItem.id,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit order');

      clearCart();
      if (data.mergedIntoRequest) {
        setOrderCode(data.mergedIntoRequest.request_code);
        await queryClient.invalidateQueries({ queryKey: ['guest-my-requests'] });
      } else {
        setOrderCode(data.order.order_code);
        await queryClient.invalidateQueries({ queryKey: ['guest-my-orders'] });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (orderCode) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-7 text-center shadow-sm dark:border-emerald-800/50 dark:bg-[#1C1E24]">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600 dark:text-emerald-400" />
        <h2 className="mt-4 text-xl font-bold tracking-tight text-stone-900 dark:text-slate-50">Order Submitted!</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">
          Order <span className="font-mono font-bold text-stone-900 dark:text-slate-50">{orderCode}</span> has been
          received for Suite {session.room.room_number}.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => navigate('/g/requests')}
            className="w-full rounded-2xl bg-stone-900 py-3 text-sm font-semibold text-white dark:bg-[#D4AF68] dark:font-bold dark:text-[#121214] dark:hover:bg-[#E2C282]"
          >
            Track Order Status
          </button>
          <Link
            to="/g/dining"
            className="w-full rounded-2xl border border-[#E2D9CC] py-3 text-sm font-semibold text-stone-700 dark:border-[#2B2E38] dark:text-slate-200"
          >
            Back to Menu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link
          to="/g/dining"
          className="rounded-xl border border-[#E7DFD3] bg-white p-2 text-stone-700 dark:border-[#2B2E38] dark:bg-[#1C1E24] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-stone-900 dark:text-slate-50">Review Your Order</h1>
          <p className="text-xs text-stone-500 dark:text-slate-400">Delivering to Suite {session.room.room_number}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {!hasAnyItems ? (
        <div className="rounded-2xl border border-dashed border-[#E2D9CC] bg-white p-8 text-center dark:border-[#2B2E38] dark:bg-[#1C1E24]">
          <p className="text-sm text-stone-600 dark:text-slate-400">Your cart is empty.</p>
          <Link
            to="/g/dining"
            className="mt-4 inline-block rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white dark:bg-[#D4AF68] dark:font-bold dark:text-[#121214]"
          >
            Browse Menu
          </Link>
        </div>
      ) : (
        <>
          {cart.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Dining Items
              </p>
              <div className="divide-y divide-[#E7DFD3] rounded-2xl border border-[#E7DFD3] bg-white px-4 dark:divide-[#2B2E38] dark:border-[#2B2E38] dark:bg-[#1C1E24]">
                {cart.map(({ foodItem, quantity }) => (
                  <div key={foodItem.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-stone-900 dark:text-slate-100">{foodItem.name}</p>
                      <p className="text-xs text-stone-500 dark:text-slate-400">
                        {formatCurrency(Number(foodItem.price), currency)} each
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded-xl border border-[#E2D9CC] px-2 py-1 dark:border-[#2B2E38] dark:bg-[#121316]">
                        <button onClick={() => addToCart(foodItem, -1)}>
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold">{quantity}</span>
                        <button onClick={() => addToCart(foodItem, 1)}>
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        onClick={() => setCartQuantity(foodItem.id, 0)}
                        className="p-1 text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {serviceList.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Room Services
              </p>
              <div className="divide-y divide-[#E7DFD3] rounded-2xl border border-[#E7DFD3] bg-white px-4 dark:divide-[#2B2E38] dark:border-[#2B2E38] dark:bg-[#1C1E24]">
                {serviceList.map(({ service, quantity }) => (
                  <div key={service.id} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-stone-900 dark:text-slate-100">{service.name}</p>
                      <p className="text-xs text-stone-500 dark:text-slate-400">Room Service</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {service.allows_quantity ? (
                        <div className="flex items-center gap-1.5 rounded-xl border border-[#E2D9CC] px-2 py-1 dark:border-[#2B2E38] dark:bg-[#121316]">
                          <button onClick={() => updateServiceQty(service.id, -1)}>
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-4 text-center text-xs font-bold">{quantity}</span>
                          <button onClick={() => updateServiceQty(service.id, 1)}>
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">Selected</span>
                      )}
                      <button
                        onClick={() => toggleServiceSelection(service)}
                        className="p-1 text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#E7DFD3] bg-white p-4 dark:border-[#2B2E38] dark:bg-[#1C1E24]">
            <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-slate-300">
              Special Instructions (Allergies, Spice Level, Cutlery)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#E2D9CC] bg-[#FAF7F2] px-3 py-2 text-sm text-stone-900 dark:border-[#2B2E38] dark:bg-[#121316] dark:text-slate-100"
            />
          </div>

          {/* Offline Payment Disclaimer */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-[#D4AF68]/30 dark:bg-[#D4AF68]/10 dark:text-[#F3D79B]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-[#D4AF68]" />
            <p>
              <strong>No online payment required:</strong>{' '}
              {session.settings.tax_disclaimer ||
                'Payment is settled offline at reception or checkout.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7DFD3] bg-white p-4 dark:border-[#2B2E38] dark:bg-[#1C1E24]">
            {cart.length > 0 && (
              <div className="mb-4 flex items-center justify-between text-base font-bold text-stone-900 dark:text-slate-50">
                <span>Dining Subtotal</span>
                <span>{formatCurrency(cartSubtotal, currency)}</span>
              </div>
            )}
            <button
              onClick={() => void handleSubmitOrder()}
              disabled={submitting}
              className="w-full rounded-2xl bg-stone-900 py-3.5 text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-60 dark:bg-[#D4AF68] dark:text-[#121214] dark:hover:bg-[#E2C282]"
            >
              {submitting
                ? 'Submitting...'
                : serviceList.length > 0 && cart.length > 0
                  ? 'Submit Combined Request & Order'
                  : serviceList.length > 0
                    ? 'Submit Service Request'
                    : 'Submit Food Order'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
