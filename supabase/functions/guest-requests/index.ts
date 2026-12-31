import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import { enforceRateLimit } from '../_shared/rateLimit.ts';
import { PayloadTooLargeError, parseBoundedJson } from '../_shared/requestGuard.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { isValidUuid, sanitizeServiceDetails } from '../_shared/validators.ts';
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
      const foodItems = Array.isArray(body?.foodItems) ? body.foodItems : [];
      const totalEntries = items.length + foodItems.length;

      if (totalEntries === 0 || totalEntries > 30) {
        return errorResponse('Select between 1 and 30 items', 400);
      }

      const serviceIds = items
        .map((i: { serviceId?: unknown }) => i.serviceId)
        .filter((id): id is string => isValidUuid(id));

      if (serviceIds.length !== items.length) {
        return errorResponse('Invalid service identifier', 400);
      }

      const foodItemIds = foodItems
        .map((f: { foodItemId?: unknown }) => f.foodItemId)
        .filter((id): id is string => isValidUuid(id));

      if (foodItemIds.length !== foodItems.length) {
        return errorResponse('Invalid food item identifier', 400);
      }

      const [allowed, srvRes, foodRes] = await Promise.all([
        enforceRateLimit(admin, `guest_req:${claims.room_id}`, 20, 600),
        serviceIds.length > 0
          ? admin
              .from('services')
              .select('id, category_id, name, default_priority, is_available, is_active, allows_quantity')
              .eq('hotel_id', claims.hotel_id)
              .in('id', serviceIds)
          : Promise.resolve({ data: [], error: null }),
        foodItemIds.length > 0
          ? admin
              .from('food_items')
              .select('id, name, price, is_available, is_visible')
              .eq('hotel_id', claims.hotel_id)
              .in('id', foodItemIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (!allowed) {
        return errorResponse('Too many requests submitted recently. Please wait a few minutes.', 429);
      }

      const dbServices = srvRes.data ?? [];
      if (serviceIds.length > 0 && (srvRes.error || dbServices.length === 0)) {
        return errorResponse('Requested services could not be found', 400);
      }

      const dbFoodItems = foodRes.data ?? [];
      if (foodItemIds.length > 0 && (foodRes.error || dbFoodItems.length === 0)) {
        return errorResponse('Selected menu items could not be found', 400);
      }

      const serviceMap = new Map(dbServices.map((s) => [s.id, s]));
      const foodMap = new Map(dbFoodItems.map((fi) => [fi.id, fi]));
      const resolvedItems: Array<{
        service_id: string | null;
        service_name_snapshot: string;
        quantity: number;
        details_json: Record<string, unknown>;
      }> = [];

      let highestPriority = 'normal';
      const priorityRank: Record<string, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

      for (const item of items) {
        const svc = serviceMap.get(item.serviceId);
        if (!svc || !svc.is_active || !svc.is_available) {
          return errorResponse('One or more selected services are currently unavailable', 400);
        }
        const rawQty = Number(item.quantity ?? 1);
        const qty = svc.allows_quantity ? Math.min(Math.max(Math.floor(rawQty), 1), 25) : 1;
        const details = sanitizeServiceDetails(item.details);

        if (priorityRank[svc.default_priority] > priorityRank[highestPriority]) {
          highestPriority = svc.default_priority;
        }

        resolvedItems.push({
          service_id: svc.id,
          service_name_snapshot: svc.name,
          quantity: qty,
          details_json: details,
        });
      }

      let diningSubtotal = 0;
      for (const entry of foodItems) {
        const fi = foodMap.get(entry.foodItemId);
        if (!fi || !fi.is_visible || !fi.is_available) {
          return errorResponse(
            `${fi?.name ?? 'A dining item'} is currently unavailable. Please update your selection.`,
            400
          );
        }
        const qty = Math.floor(Number(entry.quantity ?? 0));
        if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
          return errorResponse('Item quantity must be between 1 and 25', 400);
        }
        const unitPrice = Number(fi.price);
        const lineTotal = Number((unitPrice * qty).toFixed(2));
        diningSubtotal = Number((diningSubtotal + lineTotal).toFixed(2));

        resolvedItems.push({
          service_id: null,
          service_name_snapshot: `${fi.name} (Dining)`,
          quantity: qty,
          details_json: {
            type: 'dining',
            food_item_id: fi.id,
            unit_price: unitPrice,
            line_total: lineTotal,
          },
        });
      }

      let categoryId: string | null = dbServices[0]?.category_id ?? null;
      if (isValidUuid(body?.categoryId)) {
        const { data: ownedCat } = await admin
          .from('service_categories')
          .select('id')
          .eq('id', body.categoryId)
          .eq('hotel_id', claims.hotel_id)
          .maybeSingle();
        if (!ownedCat) {
          return errorResponse('Category does not belong to this hotel', 403);
        }
        categoryId = ownedCat.id;
      }

      const guestName =
        typeof body?.guestName === 'string' ? body.guestName.trim().slice(0, 100) || null : null;
      const rawInstructions =
        typeof body?.specialInstructions === 'string'
          ? body.specialInstructions.trim().slice(0, 500) || null
          : null;
      const diningNote =
        diningSubtotal > 0 ? `Dining Subtotal: ${diningSubtotal.toFixed(2)} (Offline folio)` : null;
      const specialInstructions = [rawInstructions, diningNote].filter(Boolean).join(' • ') || null;

      // Consolidate into an existing open 'submitted' request for the same room + stay if one exists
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

      const summaryNames = resolvedItems.map((i) => `${i.service_name_snapshot} x${i.quantity}`).join(', ');

      if (openReq) {
        const mergedInstructions =
          [openReq.special_instructions, specialInstructions]
            .filter(Boolean)
            .join(' | ')
            .slice(0, 1000) || null;
        const mergedPriority =
          priorityRank[highestPriority] > priorityRank[openReq.priority ?? 'normal']
            ? highestPriority
            : openReq.priority;

        const { data: updatedReq, error: updErr } = await admin
          .from('service_requests')
          .update({
            priority: mergedPriority,
            special_instructions: mergedInstructions,
            updated_at: new Date().toISOString(),
          })
          .eq('id', openReq.id)
          .select('*')
          .single();

        if (updErr || !updatedReq) {
          return errorResponse('Failed to add items to existing request', 500);
        }

        await Promise.all([
          admin.from('service_request_items').insert(
            resolvedItems.map((ri) => ({
              hotel_id: claims.hotel_id,
              service_request_id: openReq.id,
              ...ri,
            }))
          ),
          admin.from('request_status_history').insert({
            hotel_id: claims.hotel_id,
            entity_type: 'service_request',
            entity_id: openReq.id,
            from_status: openReq.status,
            to_status: openReq.status,
            changed_by_type: 'guest',
            note: `Added items to open request: ${summaryNames}`.slice(0, 200),
          }),
        ]);

        return jsonResponse({ request: updatedReq, merged: true }, 200);
      }

      const { data: createdReq, error: insertErr } = await admin
        .from('service_requests')
        .insert({
          hotel_id: claims.hotel_id,
          room_id: claims.room_id,
          stay_id: claims.stay_id,
          category_id: categoryId,
          status: 'submitted',
          priority: highestPriority,
          guest_name: guestName,
          special_instructions: specialInstructions,
        })
        .select('*')
        .single();

      if (insertErr || !createdReq) {
        return errorResponse('Failed to create service request', 500);
      }

      await Promise.all([
        admin.from('service_request_items').insert(
          resolvedItems.map((ri) => ({
            hotel_id: claims.hotel_id,
            service_request_id: createdReq.id,
            ...ri,
          }))
        ),
        admin.from('request_status_history').insert({
          hotel_id: claims.hotel_id,
          entity_type: 'service_request',
          entity_id: createdReq.id,
          from_status: null,
          to_status: 'submitted',
          changed_by_type: 'guest',
          note: 'Submitted via Room QR',
        }),
        admin.from('notifications').insert({
          hotel_id: claims.hotel_id,
          target_role: 'receptionist',
          entity_type: 'service_request',
          entity_id: createdReq.id,
          title: `New Service Request — Room ${roomNumber}`,
          body: `${createdReq.request_code}: ${summaryNames}`.slice(0, 200),
        }),
      ]);

      return jsonResponse({ request: createdReq, merged: false }, 201);
    }

    if (req.method === 'PATCH') {
      const requestId = body?.requestId;
      if (!isValidUuid(requestId)) return errorResponse('Valid requestId UUID is required', 400);

      const { data: existing, error: fetchErr } = await admin
        .from('service_requests')
        .select('id, status, request_code, room_id, stay_id')
        .eq('id', requestId)
        .eq('hotel_id', claims.hotel_id)
        .eq('room_id', claims.room_id)
        .eq('stay_id', claims.stay_id)
        .single();

      if (fetchErr || !existing) {
        return errorResponse('Service request not found for this room', 404);
      }

      if (!['submitted', 'pending_confirmation'].includes(existing.status)) {
        return errorResponse('Request can no longer be cancelled because it is already in progress', 409);
      }

      const { data: updated, error: updErr } = await admin
        .from('service_requests')
        .update({ status: 'cancelled' })
        .eq('id', existing.id)
        .select('*')
        .single();

      if (updErr) return errorResponse('Unable to cancel request', 500);

      await admin.from('request_status_history').insert({
        hotel_id: claims.hotel_id,
        entity_type: 'service_request',
        entity_id: existing.id,
        from_status: existing.status,
        to_status: 'cancelled',
        changed_by_type: 'guest',
        note: 'Cancelled by guest',
      });

      return jsonResponse({ request: updated });
    }

    return errorResponse('Method not allowed', 405);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return errorResponse(err.message, 413, 'PAYLOAD_TOO_LARGE');
    }
    console.error('guest-requests error:', err);
    return errorResponse('Internal server error', 500);
  }
});
