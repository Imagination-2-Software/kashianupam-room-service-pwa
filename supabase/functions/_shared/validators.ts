import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROOM_NUMBER_REGEX = /^[a-zA-Z0-9-]{1,12}$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isValidRoomNumber(value: unknown): value is string {
  return typeof value === 'string' && ROOM_NUMBER_REGEX.test(value.trim());
}

/**
 * Parameterized, injection-safe staff membership check (deny-by-default).
 */
export async function getStaffRoleForHotel(
  admin: SupabaseClient,
  userId: string,
  hotelId: string
): Promise<string | null> {
  if (!isValidUuid(userId) || !isValidUuid(hotelId)) return null;

  const { data: superAdmin } = await admin
    .from('hotel_users')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'super_admin')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();

  if (superAdmin?.role) return superAdmin.role;

  const { data: membership } = await admin
    .from('hotel_users')
    .select('role')
    .eq('user_id', userId)
    .eq('hotel_id', hotelId)
    .eq('is_active', true)
    .maybeSingle();

  return membership?.role ?? null;
}
