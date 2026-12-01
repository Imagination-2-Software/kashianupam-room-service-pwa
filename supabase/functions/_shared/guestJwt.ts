import { fromBase64Url, toBase64Url } from './crypto.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface GuestJwtClaims {
  sub: string;
  aud: 'authenticated';
  role: 'authenticated';
  type: 'guest_room_session';
  hotel_id: string;
  room_id: string;
  stay_id: string;
  token_version: number;
  iat: number;
  exp: number;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signGuestJwt(
  claims: Omit<GuestJwtClaims, 'aud' | 'role' | 'type' | 'iat' | 'exp'>,
  secret: string,
  ttlSeconds = 12 * 60 * 60
): Promise<{ jwt: string; expiresAt: number }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + ttlSeconds;

  const fullClaims: GuestJwtClaims = {
    ...claims,
    aud: 'authenticated',
    role: 'authenticated',
    type: 'guest_room_session',
    iat: now,
    exp,
  };

  const header = toBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = toBase64Url(encoder.encode(JSON.stringify(fullClaims)));
  const signingInput = `${header}.${payload}`;

  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  const jwt = `${signingInput}.${toBase64Url(new Uint8Array(signature))}`;

  return { jwt, expiresAt: exp * 1000 };
}

export async function verifyGuestJwt(
  token: string,
  secret: string
): Promise<GuestJwtClaims | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, payload, sig] = parts;
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sig),
      encoder.encode(`${header}.${payload}`)
    );

    if (!valid) return null;

    const claims = JSON.parse(decoder.decode(fromBase64Url(payload))) as GuestJwtClaims;
    const now = Math.floor(Date.now() / 1000);

    if (claims.type !== 'guest_room_session' || !claims.exp || claims.exp < now) {
      return null;
    }

    return claims;
  } catch {
    return null;
  }
}

export function getGuestJwtSecret(): string {
  const secret = Deno.env.get('GUEST_JWT_SECRET') || Deno.env.get('SUPABASE_JWT_SECRET');
  if (!secret) {
    throw new Error('Missing GUEST_JWT_SECRET or SUPABASE_JWT_SECRET');
  }
  return secret;
}
