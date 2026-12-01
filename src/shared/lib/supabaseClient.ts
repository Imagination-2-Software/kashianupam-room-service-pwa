import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const resolvedUrl = supabaseUrl || 'https://placeholder.supabase.co';
const resolvedAnonKey = supabaseAnonKey || 'placeholder-anon-key';

/**
 * Primary Supabase client used for Staff Auth and Admin Dashboard operations.
 */
export const supabase: SupabaseClient = createClient(resolvedUrl, resolvedAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/**
 * Creates a scoped Supabase client authenticated with a short-lived Guest Session JWT.
 * Used for guest-side RLS-protected catalog reads, My Requests tracking, and Realtime updates.
 */
export function createGuestSupabaseClient(guestJwt: string): SupabaseClient {
  return createClient(resolvedUrl, resolvedAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${guestJwt}`,
      },
    },
    realtime: {
      headers: {
        Authorization: `Bearer ${guestJwt}`,
      },
    },
  });
}
