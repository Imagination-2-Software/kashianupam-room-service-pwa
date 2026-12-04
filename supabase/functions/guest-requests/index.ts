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
      if (items.length === 0 || items.length > 20) {
        return errorResponse('Select between 1 and 20 service items', 400);
      }

      const serviceIds = items
        .map((i: { serviceId?: unknown }) => i.serviceId)
        .filter((id): id is string => isValidUuid(id));

      if (serviceIds.length !== items.length) {
        return errorResponse('Invalid service identifier', 400);
      }

      const [allowed, { data: dbServices, error: srvErr }] = await Promise.all([
        enforceRateLimit(admin, `guest_req:${claims.room_id}`, 20, 600),
        admin
          .from('services')
          .select('id, category_id, name, default_priority, is_available, is_active, allows_quantity')
          .eq('hotel_id', claims.hotel_id)
          .in('id', serviceIds),
      ]);

      if (!allowed) {
        return errorResponse('Too many requests submitted recently. Please wait a few minutes.', 429);
      }

      if (srvErr || !dbServices || dbServices.length === 0) {
        return errorResponse('Requested services could not be found', 400);
      }

      const serviceMap = new Map(dbServices.map((s) => [s.id, s]));
      const resolvedItems: Array<{
        service_id: string;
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

      let categoryId = dbServices[0].category_id;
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
      const specialInstructions =
        typeof body?.specialInstructions === 'string'
          ? body.specialInstructions.trim().slice(0, 500) || null
          : null;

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

      const summaryNames = resolvedItems.map((i) => `${i.service_name_snapshot} x${i.quantity}`).join(', ');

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

      return jsonResponse({ request: createdReq }, 201);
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
