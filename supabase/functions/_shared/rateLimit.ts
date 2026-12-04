import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

/**
 * Extracts client IP from trusted reverse-proxy headers only.
 * Never trusts leftmost X-Forwarded-For (which is client-spoofable).
 */
export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return 'unknown';
}

export async function enforceRateLimit(
  admin: SupabaseClient,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number,
  failClosed = false
): Promise<boolean> {
  const { data, error } = await admin.rpc('check_rate_limit', {
    p_bucket_key: bucketKey,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    console.error('Rate limit RPC failed:', error.message);
    return !failClosed;
  }

  return Boolean(data);
}
