import { describe, expect, it } from 'vitest';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signJwt(claims: Record<string, unknown>, secret: string): Promise<string> {
  const header = toBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const input = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(input));
  return `${input}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyGuestToken(token: string, secret: string) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    fromBase64Url(sig),
    encoder.encode(`${header}.${payload}`)
  );
  if (!valid) return null;
  const claims = JSON.parse(decoder.decode(fromBase64Url(payload))) as Record<string, unknown>;
  const now = Math.floor(Date.now() / 1000);
  if (claims.type !== 'guest_room_session' || Number(claims.exp) < now) return null;
  return claims;
}

interface OwnedResource {
  id: string;
  hotel_id: string;
  room_id: string;
  stay_id: string;
}

function findOwnedGuestResource<T extends OwnedResource>(
  records: T[],
  resourceId: string,
  claims: { hotel_id: string; room_id: string; stay_id: string }
): T | null {
  return (
    records.find(
      (r) =>
        r.id === resourceId &&
        r.hotel_id === claims.hotel_id &&
        r.room_id === claims.room_id &&
        r.stay_id === claims.stay_id
    ) ?? null
  );
}

describe('Object-Level Authorization (BOLA / IDOR) & Cross-Account Isolation', () => {
  const SECRET = 'test-guest-jwt-secret-32-bytes-minimum';
  const HOTEL_A = '11111111-1111-1111-1111-111111111111';
  const HOTEL_B = '22222222-2222-2222-2222-222222222222';
  const ROOM_101 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const ROOM_102 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const STAY_CURRENT = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const STAY_PREVIOUS = 'dddddddd-dddd-dddd-dddd-dddddddddddd';

  it('rejects Guest JWT if room_id or hotel_id claim is tampered', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = await signJwt(
      {
        sub: ROOM_101,
        type: 'guest_room_session',
        hotel_id: HOTEL_A,
        room_id: ROOM_101,
        stay_id: STAY_CURRENT,
        iat: now,
        exp: now + 3600,
      },
      SECRET
    );

    // Tamper payload to switch room_id to ROOM_102 while keeping original signature
    const [h, , s] = token.split('.');
    const forgedPayload = toBase64Url(
      encoder.encode(
        JSON.stringify({
          sub: ROOM_102,
          type: 'guest_room_session',
          hotel_id: HOTEL_A,
          room_id: ROOM_102,
          stay_id: STAY_CURRENT,
          iat: now,
          exp: now + 3600,
        })
      )
    );
    const tampered = `${h}.${forgedPayload}.${s}`;
    expect(await verifyGuestToken(tampered, SECRET)).toBeNull();
  });

  it('rejects non-guest token types and expired tokens', async () => {
    const now = Math.floor(Date.now() / 1000);
    const wrongType = await signJwt(
      { sub: 'u1', type: 'staff_session', hotel_id: HOTEL_A, iat: now, exp: now + 3600 },
      SECRET
    );
    const expired = await signJwt(
      {
        sub: ROOM_101,
        type: 'guest_room_session',
        hotel_id: HOTEL_A,
        room_id: ROOM_101,
        stay_id: STAY_CURRENT,
        iat: now - 7200,
        exp: now - 10,
      },
      SECRET
    );

    expect(await verifyGuestToken(wrongType, SECRET)).toBeNull();
    expect(await verifyGuestToken(expired, SECRET)).toBeNull();
  });

  it('prevents Room 101 guest from accessing or cancelling Room 102, Hotel B, or prior stay orders', () => {
    const orders: OwnedResource[] = [
      { id: 'ord-101-cur', hotel_id: HOTEL_A, room_id: ROOM_101, stay_id: STAY_CURRENT },
      { id: 'ord-102-cur', hotel_id: HOTEL_A, room_id: ROOM_102, stay_id: STAY_CURRENT },
      { id: 'ord-101-prev', hotel_id: HOTEL_A, room_id: ROOM_101, stay_id: STAY_PREVIOUS },
      { id: 'ord-hotel-b', hotel_id: HOTEL_B, room_id: ROOM_101, stay_id: STAY_CURRENT },
    ];

    const claims = { hotel_id: HOTEL_A, room_id: ROOM_101, stay_id: STAY_CURRENT };

    // Own current stay order: allowed
    expect(findOwnedGuestResource(orders, 'ord-101-cur', claims)?.id).toBe('ord-101-cur');
    // Another room in same hotel: denied
    expect(findOwnedGuestResource(orders, 'ord-102-cur', claims)).toBeNull();
    // Previous guest stay in same room: denied
    expect(findOwnedGuestResource(orders, 'ord-101-prev', claims)).toBeNull();
    // Another hotel: denied
    expect(findOwnedGuestResource(orders, 'ord-hotel-b', claims)).toBeNull();
  });

  it('enforces hotel_id ownership on admin staff modifications and blocks super_admin tampering', () => {
    function canModifyStaffTarget(
      caller: { userId: string; hotelId: string; role: string },
      target: { userId: string; hotelId: string; role: string },
      isDeactivating: boolean
    ): boolean {
      if (!['super_admin', 'hotel_admin'].includes(caller.role)) return false;
      if (caller.role !== 'super_admin' && target.hotelId !== caller.hotelId) return false;
      if (target.role === 'super_admin' && caller.role !== 'super_admin') return false;
      if (target.userId === caller.userId && isDeactivating) return false;
      return true;
    }

    // Hotel A admin modifying Hotel A receptionist: allowed
    expect(
      canModifyStaffTarget(
        { userId: 'u-admin-a', hotelId: HOTEL_A, role: 'hotel_admin' },
        { userId: 'u-rec-a', hotelId: HOTEL_A, role: 'receptionist' },
        true
      )
    ).toBe(true);

    // Hotel A admin modifying Hotel B receptionist: denied (cross-tenant BOLA)
    expect(
      canModifyStaffTarget(
        { userId: 'u-admin-a', hotelId: HOTEL_A, role: 'hotel_admin' },
        { userId: 'u-rec-b', hotelId: HOTEL_B, role: 'receptionist' },
        true
      )
    ).toBe(false);

    // Hotel A admin attempting to modify super_admin: denied (privilege escalation)
    expect(
      canModifyStaffTarget(
        { userId: 'u-admin-a', hotelId: HOTEL_A, role: 'hotel_admin' },
        { userId: 'u-super', hotelId: HOTEL_A, role: 'super_admin' },
        true
      )
    ).toBe(false);

    // Hotel A admin deactivating self: denied
    expect(
      canModifyStaffTarget(
        { userId: 'u-admin-a', hotelId: HOTEL_A, role: 'hotel_admin' },
        { userId: 'u-admin-a', hotelId: HOTEL_A, role: 'hotel_admin' },
        true
      )
    ).toBe(false);
  });
});
