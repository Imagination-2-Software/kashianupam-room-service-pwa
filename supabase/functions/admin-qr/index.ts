import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import {
  decryptQrToken,
  encryptQrToken,
  generateOpaqueToken,
  sha256Hex,
} from '../_shared/crypto.ts';
import { getAuthenticatedStaffUser, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

function getQrEncryptionKey(): string {
  const key = Deno.env.get('QR_ENCRYPTION_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw new Error('Missing QR_ENCRYPTION_KEY');
  return key;
}

async function issueRoomToken(
  admin: ReturnType<typeof getSupabaseAdmin>,
  hotelId: string,
  roomId: string,
  tokenVersion: number,
  userId: string
): Promise<string> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const tokenCiphertext = await encryptQrToken(rawToken, getQrEncryptionKey());

  const { error } = await admin.from('room_access_tokens').insert({
    hotel_id: hotelId,
    room_id: roomId,
    token_hash: tokenHash,
    token_ciphertext: tokenCiphertext,
    token_version: tokenVersion,
    is_active: true,
    created_by: userId,
  });

  if (error) {
    throw new Error(`Failed to persist QR token: ${error.message}`);
  }

  return rawToken;
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const user = await getAuthenticatedStaffUser(req);
    if (!user) {
      return errorResponse('Unauthorized', 401);
    }

    const admin = getSupabaseAdmin();

    if (req.method === 'GET') {
      const url = new URL(req.url);
      const roomId = url.searchParams.get('roomId');
      const hotelId = url.searchParams.get('hotelId');

      // Hotel-wide QR token lookup / auto-generation
      if (hotelId) {
        const { data: membership } = await admin
          .from('hotel_users')
          .select('role, is_active')
          .eq('user_id', user.id)
          .or(`hotel_id.eq.${hotelId},role.eq.super_admin`)
          .eq('is_active', true)
          .maybeSingle();

        if (!membership || !['super_admin', 'hotel_admin', 'receptionist'].includes(membership.role)) {
          return errorResponse('Forbidden', 403);
        }

        const { data: hotel, error: hErr } = await admin
          .from('hotels')
          .select('id, name, qr_token_ciphertext')
          .eq('id', hotelId)
          .single();

        if (hErr || !hotel) return errorResponse('Hotel not found', 404);

        let rawToken: string;
        if (hotel.qr_token_ciphertext) {
          rawToken = await decryptQrToken(hotel.qr_token_ciphertext, getQrEncryptionKey());
        } else {
          rawToken = generateOpaqueToken(32);
          const tokenHash = await sha256Hex(rawToken);
          const ciphertext = await encryptQrToken(rawToken, getQrEncryptionKey());
          await admin
            .from('hotels')
            .update({ qr_token_hash: tokenHash, qr_token_ciphertext: ciphertext })
            .eq('id', hotel.id);
        }

        return jsonResponse({ hotelId: hotel.id, hotelName: hotel.name, hotelToken: rawToken });
      }

      if (!roomId) return errorResponse('roomId or hotelId is required', 400);

      const { data: room, error: roomErr } = await admin
        .from('rooms')
        .select('id, hotel_id, room_number, active_token_version')
        .eq('id', roomId)
        .single();

      if (roomErr || !room) return errorResponse('Room not found', 404);

      const { data: membership } = await admin
        .from('hotel_users')
        .select('role, is_active')
        .eq('user_id', user.id)
        .or(`hotel_id.eq.${room.hotel_id},role.eq.super_admin`)
        .eq('is_active', true)
        .maybeSingle();

      if (!membership || !['super_admin', 'hotel_admin', 'receptionist'].includes(membership.role)) {
        return errorResponse('Forbidden', 403);
      }

      const { data: existing } = await admin
        .from('room_access_tokens')
        .select('token_ciphertext, token_version')
        .eq('room_id', room.id)
        .eq('is_active', true)
        .is('revoked_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      let rawToken: string;
      let tokenVersion = room.active_token_version;

      if (existing) {
        rawToken = await decryptQrToken(existing.token_ciphertext, getQrEncryptionKey());
        tokenVersion = existing.token_version;
      } else {
        rawToken = await issueRoomToken(admin, room.hotel_id, room.id, room.active_token_version, user.id);
      }

      return jsonResponse({
        roomId: room.id,
        roomNumber: room.room_number,
        tokenVersion,
        qrToken: rawToken,
      });
    }

    if (req.method === 'POST') {
      const body = await req.json().catch(() => null);
      const action = body?.action;
      const roomId = body?.roomId;
      const hotelId = body?.hotelId;

      if (action === 'regenerate_hotel' && hotelId) {
        const { data: membership } = await admin
          .from('hotel_users')
          .select('role, is_active')
          .eq('user_id', user.id)
          .or(`hotel_id.eq.${hotelId},role.eq.super_admin`)
          .eq('is_active', true)
          .maybeSingle();

        if (!membership || !['super_admin', 'hotel_admin'].includes(membership.role)) {
          return errorResponse('Only hotel admins can regenerate the hotel QR code', 403);
        }

        const rawToken = generateOpaqueToken(32);
        const tokenHash = await sha256Hex(rawToken);
        const ciphertext = await encryptQrToken(rawToken, getQrEncryptionKey());

        await admin
          .from('hotels')
          .update({ qr_token_hash: tokenHash, qr_token_ciphertext: ciphertext })
          .eq('id', hotelId);

        await admin.from('audit_logs').insert({
          hotel_id: hotelId,
          actor_user_id: user.id,
          action: 'hotel_qr_regenerated',
          entity_type: 'hotel',
          entity_id: hotelId,
        });

        return jsonResponse({ hotelId, hotelToken: rawToken });
      }

      if (!roomId || !['regenerate', 'reset_stay'].includes(action)) {
        return errorResponse('Invalid action or roomId', 400);
      }

      const { data: room, error: roomErr } = await admin
        .from('rooms')
        .select('id, hotel_id, room_number, active_token_version')
        .eq('id', roomId)
        .single();

      if (roomErr || !room) return errorResponse('Room not found', 404);

      const { data: membership } = await admin
        .from('hotel_users')
        .select('role, is_active')
        .eq('user_id', user.id)
        .or(`hotel_id.eq.${room.hotel_id},role.eq.super_admin`)
        .eq('is_active', true)
        .maybeSingle();

      if (!membership) return errorResponse('Forbidden', 403);

      if (action === 'regenerate') {
        if (!['super_admin', 'hotel_admin'].includes(membership.role)) {
          return errorResponse('Only hotel admins can regenerate QR codes', 403);
        }

        const nextVersion = room.active_token_version + 1;

        await admin
          .from('room_access_tokens')
          .update({ is_active: false, revoked_at: new Date().toISOString() })
          .eq('room_id', room.id)
          .eq('is_active', true);

        await admin
          .from('rooms')
          .update({ active_token_version: nextVersion })
          .eq('id', room.id);

        const rawToken = await issueRoomToken(admin, room.hotel_id, room.id, nextVersion, user.id);

        await admin.from('audit_logs').insert({
          hotel_id: room.hotel_id,
          actor_user_id: user.id,
          action: 'room_qr_regenerated',
          entity_type: 'room',
          entity_id: room.id,
          metadata: { room_number: room.room_number, token_version: nextVersion },
        });

        return jsonResponse({
          roomId: room.id,
          roomNumber: room.room_number,
          tokenVersion: nextVersion,
          qrToken: rawToken,
        });
      }

      if (action === 'reset_stay') {
        if (!['super_admin', 'hotel_admin', 'receptionist'].includes(membership.role)) {
          return errorResponse('Forbidden', 403);
        }

        const newStayId = crypto.randomUUID();
        await admin
          .from('rooms')
          .update({ current_stay_id: newStayId })
          .eq('id', room.id);

        await admin.from('audit_logs').insert({
          hotel_id: room.hotel_id,
          actor_user_id: user.id,
          action: 'room_stay_reset',
          entity_type: 'room',
          entity_id: room.id,
          metadata: { room_number: room.room_number, stay_id: newStayId },
        });

        return jsonResponse({ roomId: room.id, stayId: newStayId });
      }
    }

    return errorResponse('Method not allowed', 405);
  } catch (err) {
    console.error('admin-qr error:', err);
    return errorResponse('Internal server error', 500);
  }
});
