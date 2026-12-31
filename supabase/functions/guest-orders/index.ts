import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import { enforceRateLimit } from '../_shared/rateLimit.ts';
import { PayloadTooLargeError, parseBoundedJson } from '../_shared/requestGuard.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { isValidUuid } from '../_shared/validators.ts';
import { verifyActiveGuestSession } from '../_shared/verifyGuestSession.ts';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const admin = getSupabaseAdmin();
    const [session, body] = await Promise.all([
      verifyActiveGuestSession(req, admin),
      parseBoundedJson(req),
    ]);
    if ('error' in session) {
      return errorResponse(session.error, session.status);
    }

    const { claims, roomNumber } = session;

    if (req.method === 'POST') {
      const items = Array.isArray(body?.items) ? body.items : [];
      if (items.length === 0 || items.length > 30) {
        return errorResponse('Order must contain between 1 and 30 items', 400);
      }

      const itemIds = items
        .map((i: { foodItemId?: unknown }) => i.foodItemId)
        .filter((id): id is string => isValidUuid(id));

      if (itemIds.length !== items.length) {
        return errorResponse('Invalid food item identifier', 400);
      }
      const [allowed, { data: dbItems, error: itemErr }] = await Promise.all([
        enforceRateLimit(admin, `guest_order:${claims.room_id}`, 15, 600),
        admin
          .from('food_items')
          .select('id, name, price, is_available, is_visible')
          .eq('hotel_id', claims.hotel_id)
          .in('id', itemIds),
      ]);

      if (!allowed) {
        return errorResponse('Too many orders submitted recently. Please wait a few minutes.', 429);
      }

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

      const guestName =
        typeof body?.guestName === 'string' ? body.guestName.trim().slice(0, 100) || null : null;
      const specialInstructions =
        typeof body?.specialInstructions === 'string'
          ? body.specialInstructions.trim().slice(0, 500) || null
          : null;

      // If this room already has an open 'submitted' service request, merge dining items into it
      // so reception receives a single consolidated request per room.
      const { data: openReq } = await admin
        .from('service_requests')
        .select('*')
        .eq('hotel_id', claims.hotel_id)
        .eq('room_id', claims.room_id)
        .eq('stay_id', claims.stay_id)
        .eq('status', 'submitted')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (openReq) {
        const diningNote = `Dining Subtotal: ${subtotal.toFixed(2)} (Offline folio)`;
        const mergedInstructions =
          [openReq.special_instructions, specialInstructions, diningNote]
            .filter(Boolean)
            .join(' | ')
            .slice(0, 1000) || null;

        const { data: updatedReq, error: updErr } = await admin
          .from('service_requests')
          .update({
            special_instructions: mergedInstructions,
            updated_at: new Date().toISOString(),
          })
          .eq('id', openReq.id)
          .select('*')
          .single();

        if (updErr || !updatedReq) {
          return errorResponse('Failed to add dining items to open request', 500);
        }

        const summaryNames = resolvedItems.map((i) => `${i.item_name_snapshot} x${i.quantity}`).join(', ');

        await Promise.all([
          admin.from('service_request_items').insert(
            resolvedItems.map((ri) => ({
              hotel_id: claims.hotel_id,
              service_request_id: openReq.id,
              service_id: null,
              service_name_snapshot: `${ri.item_name_snapshot} (Dining)`,
              quantity: ri.quantity,
              details_json: {
                type: 'dining',
                food_item_id: ri.food_item_id,
                unit_price: ri.unit_price_snapshot,
                line_total: ri.line_total,
              },
            }))
          ),
          admin.from('request_status_history').insert({
            hotel_id: claims.hotel_id,
            entity_type: 'service_request',
            entity_id: openReq.id,
            from_status: openReq.status,
            to_status: openReq.status,
            changed_by_type: 'guest',
            note: `Added dining items to open request: ${summaryNames}`.slice(0, 200),
          }),
        ]);

        return jsonResponse({ mergedIntoRequest: updatedReq }, 200);
      }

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

      const summaryNames = resolvedItems.map((i) => `${i.item_name_snapshot} x${i.quantity}`).join(', ');

      await Promise.all([
        admin.from('food_order_items').insert(
          resolvedItems.map((ri) => ({
            hotel_id: claims.hotel_id,
            food_order_id: createdOrder.id,
            ...ri,
          }))
        ),
        admin.from('request_status_history').insert({
          hotel_id: claims.hotel_id,
          entity_type: 'food_order',
          entity_id: createdOrder.id,
          from_status: null,
          to_status: 'submitted',
          changed_by_type: 'guest',
          note: 'Food order submitted via Room QR (offline payment)',
        }),
        admin.from('notifications').insert({
          hotel_id: claims.hotel_id,
          target_role: 'restaurant_staff',
          entity_type: 'food_order',
          entity_id: createdOrder.id,
          title: `New Food Order — Room ${roomNumber}`,
          body: `${createdOrder.order_code}: ${summaryNames}`.slice(0, 200),
        }),
      ]);

      return jsonResponse({ order: createdOrder }, 201);
    }

    if (req.method === 'PATCH') {
      const orderId = body?.orderId;
      if (!isValidUuid(orderId)) return errorResponse('Valid orderId UUID is required', 400);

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
    if (err instanceof PayloadTooLargeError) {
      return errorResponse(err.message, 413, 'PAYLOAD_TOO_LARGE');
    }
    console.error('guest-orders error:', err);
    return errorResponse('Internal server error', 500);
  }
});
