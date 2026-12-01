import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip') || 'unknown';
}

export async function enforceRateLimit(
  admin: SupabaseClient,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  const { data, error } = await admin.rpc('check_rate_limit', {
    p_bucket_key: bucketKey,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    console.error('Rate limit RPC failed:', error.message);
    return true; // Fail open only on internal RPC error, log for alerting
  }

  return Boolean(data);
}
