import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import { sha256Hex } from '../_shared/crypto.ts';
import { getGuestJwtSecret, signGuestJwt } from '../_shared/guestJwt.ts';
import { enforceRateLimit, getClientIp } from '../_shared/rateLimit.ts';
import { PayloadTooLargeError, parseBoundedJson } from '../_shared/requestGuard.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { escapeLikePattern, isValidRoomNumber, isValidUuid } from '../_shared/validators.ts';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  const admin = getSupabaseAdmin();
  const ip = getClientIp(req);

  try {
    // GET /guest-session?hotelToken=<opaque_hotel_token> OR ?default=true
    // Returns safe public hotel branding for the Welcome & Room Number Entry screen.
    if (req.method === 'GET') {
      const allowedGet = await enforceRateLimit(admin, `qr_info:${ip}`, 60, 60);
      if (!allowedGet) {
        return errorResponse('Too many requests. Please wait a moment.', 429, 'RATE_LIMITED');
      }
      const url = new URL(req.url);
      const hotelToken = url.searchParams.get('hotelToken')?.trim() ?? '';
      const useDefault = url.searchParams.get('default') === 'true';

      let hotelQuery = admin
        .from('hotels')
        .select('id, name, slug, logo_url, banner_url, timezone, currency_code, is_active')
        .eq('is_active', true);

      if (hotelToken) {
        if (hotelToken.length < 16) {
          return errorResponse('Invalid hotel QR token', 400, 'INVALID_QR');
        }
        const tokenHash = await sha256Hex(hotelToken);
        hotelQuery = hotelQuery.eq('qr_token_hash', tokenHash);
      } else if (useDefault) {
        hotelQuery = hotelQuery.order('created_at', { ascending: true }).limit(1);
      } else {
        return errorResponse('Invalid hotel QR token', 400, 'INVALID_QR');
      }

      const { data: hotel, error } = await hotelQuery.maybeSingle();

      if (error || !hotel) {
        return errorResponse('Hotel QR code not recognized or inactive', 404, 'QR_NOT_FOUND');
      }

      const { data: settings } = await admin
        .from('hotel_settings')
        .select('welcome_message')
        .eq('hotel_id', hotel.id)
        .maybeSingle();

      return jsonResponse({
        hotel,
        welcomeMessage:
          settings?.welcome_message ??
          'Welcome! Enter your room number to access digital room services.',
      });
    }

    if (req.method !== 'POST') {
      return errorResponse('Method not allowed', 405);
    }

    // Rate limit session initialization: max 25 attempts per 2 minutes per IP (fail closed)
    const allowed = await enforceRateLimit(admin, `qr_session:${ip}`, 25, 120, true);
    if (!allowed) {
      return errorResponse('Too many attempts. Please wait a moment.', 429, 'RATE_LIMITED');
    }

    const body = await parseBoundedJson(req);
    const hotelToken = typeof body?.hotelToken === 'string' ? body.hotelToken.trim() : '';
    const hotelId = typeof body?.hotelId === 'string' ? body.hotelId.trim() : '';
    const roomNumber = typeof body?.roomNumber === 'string' ? body.roomNumber.trim() : '';
    const qrToken = typeof body?.qrToken === 'string' ? body.qrToken.trim() : '';

    // Flow A: Hotel QR or Root Welcome + Room Number Entry (Primary Finalized Guest Journey)
    if (hotelToken || hotelId) {
      if (!isValidRoomNumber(roomNumber)) {
        return errorResponse('Please enter a valid room number (letters, digits, or hyphen)', 400, 'INVALID_ROOM');
      }

      let hotelQuery = admin
        .from('hotels')
        .select('id, name, slug, logo_url, banner_url, timezone, currency_code, is_active')
        .eq('is_active', true);

      if (hotelToken) {
        const hotelHash = await sha256Hex(hotelToken);
        hotelQuery = hotelQuery.eq('qr_token_hash', hotelHash);
      } else {
        if (!isValidUuid(hotelId)) {
          return errorResponse('Invalid hotel identifier', 400, 'INVALID_HOTEL');
        }
        hotelQuery = hotelQuery.eq('id', hotelId);
      }

      const { data: hotel, error: hErr } = await hotelQuery.maybeSingle();

      if (hErr || !hotel || !hotel.is_active) {
        return errorResponse('Invalid or inactive hotel QR code', 404, 'QR_NOT_FOUND');
      }

      let { data: room, error: rErr } = await admin
        .from('rooms')
        .select('id, room_number, floor, room_type, status, active_token_version, current_stay_id, is_active')
        .eq('hotel_id', hotel.id)
        .ilike('room_number', escapeLikePattern(roomNumber.trim()))
        .eq('is_active', true)
        .maybeSingle();

      const strictValidation = Deno.env.get('STRICT_ROOM_VALIDATION') === 'true';

      if (!room && !strictValidation) {
        const { data: createdRoom, error: createErr } = await admin
          .from('rooms')
          .upsert(
            {
              hotel_id: hotel.id,
              room_number: roomNumber,
              room_type: 'Standard',
              status: 'occupied',
              is_active: true,
            },
            { onConflict: 'hotel_id,room_number' }
          )
          .select('id, room_number, floor, room_type, status, active_token_version, current_stay_id, is_active')
          .single();

        if (!createErr && createdRoom) {
          room = createdRoom;
        }
      }

      if (rErr || !room || room.status === 'out_of_service') {
        return errorResponse(
          `Room "${roomNumber}" was not found or is currently unavailable. Please check your room number or contact reception.`,
          404,
          'ROOM_NOT_FOUND'
        );
      }

      const { data: settings } = await admin
        .from('hotel_settings')
        .select('*')
        .eq('hotel_id', hotel.id)
        .maybeSingle();

      const { jwt, expiresAt } = await signGuestJwt(
        {
          sub: room.id,
          hotel_id: hotel.id,
          room_id: room.id,
          stay_id: room.current_stay_id,
          token_version: room.active_token_version,
        },
        getGuestJwtSecret()
      );

      return jsonResponse({
        jwt,
        expiresAt,
        stayId: room.current_stay_id,
        hotel,
        settings: settings ?? {
          hotel_id: hotel.id,
          welcome_message: 'Welcome to our hotel.',
          wifi_network: null,
          wifi_password: null,
          reception_phone: null,
          checkin_time: '14:00',
          checkout_time: '11:00',
          tax_disclaimer:
            'Prices are exclusive of applicable hotel taxes. Payment is settled offline at reception or checkout.',
          hotel_info_json: {},
        },
        room: {
          id: room.id,
          room_number: room.room_number,
          floor: room.floor,
          room_type: room.room_type,
        },
      });
    }

    // Flow B: Direct Room-Specific QR Token (/r/:qrToken)
    if (!qrToken || qrToken.length < 16 || qrToken.length > 128) {
      return errorResponse('Invalid QR token format', 400, 'INVALID_QR');
    }

    const tokenHash = await sha256Hex(qrToken);
    const { data: tokenRow, error: tokenErr } = await admin
      .from('room_access_tokens')
      .select(`
        id,
        hotel_id,
        room_id,
        token_version,
        is_active,
        expires_at,
        revoked_at,
        rooms!inner (
          id,
          room_number,
          floor,
          room_type,
          active_token_version,
          current_stay_id,
          is_active
        ),
        hotels!inner (
          id,
          name,
          slug,
          logo_url,
          banner_url,
          timezone,
          currency_code,
          is_active
        )
      `)
      .eq('token_hash', tokenHash)
      .single();

    if (tokenErr || !tokenRow) {
      return errorResponse('QR code not recognized', 404, 'QR_NOT_FOUND');
    }

    const now = new Date();
    const expired = tokenRow.expires_at ? new Date(tokenRow.expires_at) <= now : false;

    if (!tokenRow.is_active || tokenRow.revoked_at || expired) {
      return errorResponse('This QR code has been revoked or expired', 403, 'QR_REVOKED');
    }

    const room = tokenRow.rooms as unknown as {
      id: string;
      room_number: string;
      floor: string | null;
      room_type: string;
      active_token_version: number;
      current_stay_id: string;
      is_active: boolean;
    };

    const hotel = tokenRow.hotels as unknown as {
      id: string;
      name: string;
      slug: string;
      logo_url: string | null;
      banner_url: string | null;
      timezone: string;
      currency_code: string;
      is_active: boolean;
    };

    if (!room.is_active || !hotel.is_active || room.active_token_version !== tokenRow.token_version) {
      return errorResponse('Room access is currently inactive', 403, 'ROOM_INACTIVE');
    }

    const { data: settings } = await admin
      .from('hotel_settings')
      .select('*')
      .eq('hotel_id', hotel.id)
      .maybeSingle();

    const { jwt, expiresAt } = await signGuestJwt(
      {
        sub: tokenRow.id,
        hotel_id: hotel.id,
        room_id: room.id,
        stay_id: room.current_stay_id,
        token_version: tokenRow.token_version,
      },
      getGuestJwtSecret()
    );

    return jsonResponse({
      jwt,
      expiresAt,
      stayId: room.current_stay_id,
      hotel,
      settings: settings ?? {
        hotel_id: hotel.id,
        welcome_message: 'Welcome to our hotel.',
        wifi_network: null,
        wifi_password: null,
        reception_phone: null,
        checkin_time: '14:00',
        checkout_time: '11:00',
        tax_disclaimer:
          'Prices are exclusive of applicable hotel taxes. Payment is settled offline at reception or checkout.',
        hotel_info_json: {},
      },
      room: {
        id: room.id,
        room_number: room.room_number,
        floor: room.floor,
        room_type: room.room_type,
      },
    });
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return errorResponse(err.message, 413, 'PAYLOAD_TOO_LARGE');
    }
    console.error('guest-session error:', err);
    const message = err instanceof Error ? err.message : 'Unable to initialize room session';
    return errorResponse(message, 500);
  }
});
