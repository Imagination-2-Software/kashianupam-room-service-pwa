import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import { enforceRateLimit } from '../_shared/rateLimit.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { verifyActiveGuestSession } from '../_shared/verifyGuestSession.ts';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const admin = getSupabaseAdmin();
    const session = await verifyActiveGuestSession(req, admin);
    if ('error' in session) {
      return errorResponse(session.error, session.status);
    }

    const { claims } = session;

    if (req.method === 'POST') {
      const allowed = await enforceRateLimit(admin, `guest_order:${claims.room_id}`, 15, 600);
      if (!allowed) {
        return errorResponse('Too many orders submitted recently. Please wait a few minutes.', 429);
      }

      const body = await req.json().catch(() => null);
      const items = Array.isArray(body?.items) ? body.items : [];
      if (items.length === 0 || items.length > 30) {
        return errorResponse('Order must contain between 1 and 30 items', 400);
      }

      const itemIds = items.map((i: { foodItemId?: string }) => i.foodItemId).filter(Boolean);
      const { data: dbItems, error: itemErr } = await admin
        .from('food_items')
        .select('id, name, price, is_available, is_visible')
        .eq('hotel_id', claims.hotel_id)
        .in('id', itemIds);

      if (itemErr || !dbItems || dbItems.length === 0) {
        return errorResponse('Selected menu items could not be found', 400);
      }

      const itemMap = new Map(dbItems.map((fi) => [fi.id, fi]));
      let subtotal = 0;

      const resolvedItems: Array<{
        food_item_id: string;
        item_name_snapshot: string;
        unit_price_snapshot: number;
        quantity: number;
        line_total: number;
      }> = [];

      for (const entry of items) {
        const fi = itemMap.get(entry.foodItemId);
        if (!fi || !fi.is_visible || !fi.is_available) {
          return errorResponse(
            `${fi?.name ?? 'An item'} is currently unavailable. Please update your cart.`,
            400
          );
        }

        const qty = Math.floor(Number(entry.quantity ?? 0));
        if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
          return errorResponse('Item quantity must be between 1 and 25', 400);
        }

        const unitPrice = Number(fi.price);
        const lineTotal = Number((unitPrice * qty).toFixed(2));
        subtotal = Number((subtotal + lineTotal).toFixed(2));

        resolvedItems.push({
          food_item_id: fi.id,
          item_name_snapshot: fi.name,
          unit_price_snapshot: unitPrice,
          quantity: qty,
          line_total: lineTotal,
        });
      }

      const { data: roomInfo } = await admin
        .from('rooms')
        .select('room_number')
        .eq('id', claims.room_id)
        .single();

      const guestName =
        typeof body?.guestName === 'string' ? body.guestName.trim().slice(0, 100) || null : null;
      const specialInstructions =
        typeof body?.specialInstructions === 'string'
          ? body.specialInstructions.trim().slice(0, 500) || null
          : null;

      const { data: createdOrder, error: orderErr } = await admin
        .from('food_orders')
        .insert({
          hotel_id: claims.hotel_id,
          room_id: claims.room_id,
          stay_id: claims.stay_id,
          status: 'submitted',
          guest_name: guestName,
          subtotal,
          payment_mode: 'offline_hotel_folio',
          special_instructions: specialInstructions,
        })
        .select('*')
        .single();

      if (orderErr || !createdOrder) {
        return errorResponse('Failed to submit food order', 500);
      }

      await admin.from('food_order_items').insert(
        resolvedItems.map((ri) => ({
          hotel_id: claims.hotel_id,
          food_order_id: createdOrder.id,
          ...ri,
        }))
      );

      await admin.from('request_status_history').insert({
        hotel_id: claims.hotel_id,
        entity_type: 'food_order',
        entity_id: createdOrder.id,
        from_status: null,
        to_status: 'submitted',
        changed_by_type: 'guest',
        note: 'Food order submitted via Room QR (offline payment)',
      });

      const summaryNames = resolvedItems.map((i) => `${i.item_name_snapshot} x${i.quantity}`).join(', ');
      await admin.from('notifications').insert({
        hotel_id: claims.hotel_id,
        target_role: 'restaurant_staff',
        entity_type: 'food_order',
        entity_id: createdOrder.id,
        title: `New Food Order — Room ${roomInfo?.room_number ?? ''}`,
        body: `${createdOrder.order_code}: ${summaryNames}`.slice(0, 200),
      });

      return jsonResponse({ order: createdOrder }, 201);
    }

    if (req.method === 'PATCH') {
      const body = await req.json().catch(() => null);
      const orderId = typeof body?.orderId === 'string' ? body.orderId : '';
      if (!orderId) return errorResponse('orderId is required', 400);

      const { data: existing, error: fetchErr } = await admin
        .from('food_orders')
        .select('id, status')
        .eq('id', orderId)
        .eq('hotel_id', claims.hotel_id)
        .eq('room_id', claims.room_id)
        .eq('stay_id', claims.stay_id)
        .single();

      if (fetchErr || !existing) {
        return errorResponse('Food order not found for this room', 404);
      }

      if (!['submitted', 'pending_confirmation'].includes(existing.status)) {
        return errorResponse('Order can no longer be cancelled because the kitchen has confirmed it', 409);
      }

      const { data: updated, error: updErr } = await admin
        .from('food_orders')
        .update({ status: 'cancelled' })
        .eq('id', existing.id)
        .select('*')
        .single();

      if (updErr) return errorResponse('Unable to cancel order', 500);

      await admin.from('request_status_history').insert({
        hotel_id: claims.hotel_id,
        entity_type: 'food_order',
        entity_id: existing.id,
        from_status: existing.status,
        to_status: 'cancelled',
        changed_by_type: 'guest',
        note: 'Cancelled by guest',
      });

      return jsonResponse({ order: updated });
    }

    return errorResponse('Method not allowed', 405);
  } catch (err) {
    console.error('guest-orders error:', err);
    return errorResponse('Internal server error', 500);
  }
});
