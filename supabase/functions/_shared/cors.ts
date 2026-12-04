export function resolveCorsOrigin(requestOrigin: string | null, allowedEnv?: string): string {
  const rawList = allowedEnv ?? Deno.env.get('ALLOWED_ORIGINS') ?? '';
  const allowlist = rawList
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (allowlist.length === 0) {
    return '*';
  }

  if (requestOrigin && allowlist.includes(requestOrigin)) {
    return requestOrigin;
  }

  return allowlist[0];
}

export function getCorsHeaders(req?: Request): Record<string, string> {
  const origin = req ? resolveCorsOrigin(req.headers.get('origin')) : '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    Vary: 'Origin',
  };
}

export const corsHeaders: Record<string, string> = getCorsHeaders();

export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }
  return null;
}

export function jsonResponse(data: unknown, status = 200, req?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}

export function errorResponse(
  message: string,
  status = 400,
  code?: string,
  req?: Request
): Response {
  return jsonResponse({ error: message, ...(code ? { code } : {}) }, status, req);
}
