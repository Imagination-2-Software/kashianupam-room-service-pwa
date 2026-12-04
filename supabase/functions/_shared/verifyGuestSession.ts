import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { getGuestJwtSecret, verifyGuestJwt, type GuestJwtClaims } from './guestJwt.ts';

export async function verifyActiveGuestSession(
  req: Request,
  admin: SupabaseClient
): Promise<{ claims: GuestJwtClaims; roomNumber: string } | { error: string; status: number }> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { error: 'Missing guest session authorization', status: 401 };
  }

  const token = authHeader.slice(7).trim();
  const claims = await verifyGuestJwt(token, getGuestJwtSecret());
  if (!claims) {
    return { error: 'Invalid or expired guest session', status: 401 };
  }

  const { data: room, error } = await admin
    .from('rooms')
    .select('id, hotel_id, room_number, active_token_version, current_stay_id, is_active, hotels!inner(is_active)')
    .eq('id', claims.room_id)
    .eq('hotel_id', claims.hotel_id)
    .single();

  if (error || !room || !room.is_active) {
    return { error: 'Room access is no longer active', status: 403 };
  }

  const hotelActive = (room.hotels as unknown as { is_active: boolean })?.is_active;
  if (!hotelActive) {
    return { error: 'Hotel is currently inactive', status: 403 };
  }

  if (room.active_token_version !== claims.token_version) {
    return { error: 'QR code has been rotated. Please scan the new room QR code.', status: 401 };
  }

  if (room.current_stay_id !== claims.stay_id) {
    return { error: 'Room stay session has been reset. Please re-scan the QR code.', status: 401 };
  }

  return { claims, roomNumber: room.room_number };
}
