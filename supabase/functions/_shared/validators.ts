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
 * Escapes SQL LIKE/ILIKE wildcards (%, _, \) so user strings are matched literally.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strictly sanitizes untrusted dynamic service details into flat, bounded key-value pairs.
 */
export function sanitizeServiceDetails(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const clean: Record<string, string | number | boolean> = {};
  let count = 0;

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 10) break;
    if (FORBIDDEN_KEYS.has(key) || !/^[a-z0-9_]{1,40}$/i.test(key)) continue;

    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, 300);
      if (trimmed.length > 0) {
        clean[key] = trimmed;
        count += 1;
      }
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      clean[key] = val;
      count += 1;
    } else if (typeof val === 'boolean') {
      clean[key] = val;
      count += 1;
    }
  }

  return clean;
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
