import { describe, expect, it } from 'vitest';

const ASSIGNABLE_ROLES = [
  'hotel_admin',
  'receptionist',
  'housekeeping_staff',
  'restaurant_staff',
] as const;

type StaffRole = (typeof ASSIGNABLE_ROLES)[number] | 'super_admin';

function authorizeRoleAssignment(
  callerRole: StaffRole | null,
  requestedRole: string
): { allowed: boolean; status: number; error?: string } {
  if (!callerRole || !['super_admin', 'hotel_admin'].includes(callerRole)) {
    return { allowed: false, status: 403, error: 'Only hotel administrators can manage staff accounts' };
  }
  if (!ASSIGNABLE_ROLES.includes(requestedRole as (typeof ASSIGNABLE_ROLES)[number])) {
    return { allowed: false, status: 403, error: 'Cannot assign super_admin or invalid role' };
  }
  return { allowed: true, status: 201 };
}

function validateProfileUpdatePayload(
  callerRole: 'authenticated' | 'service_role',
  oldRow: { id: string; email: string; full_name: string },
  newRow: { id: string; email: string; full_name: string }
): boolean {
  if (callerRole === 'service_role') return true;
  return newRow.id === oldRow.id && newRow.email === oldRow.email;
}

function validateRoomUpdatePayload(
  callerRole: StaffRole,
  oldRoom: { hotel_id: string; active_token_version: number; current_stay_id: string; is_active: boolean },
  newRoom: { hotel_id: string; active_token_version: number; current_stay_id: string; is_active: boolean }
): boolean {
  if (
    newRoom.hotel_id !== oldRoom.hotel_id ||
    newRoom.active_token_version !== oldRoom.active_token_version ||
    newRoom.current_stay_id !== oldRoom.current_stay_id
  ) {
    return false;
  }
  if (newRoom.is_active !== oldRoom.is_active && !['super_admin', 'hotel_admin'].includes(callerRole)) {
    return false;
  }
  return true;
}

describe('Role Management & Privileged Field Authorization Tests', () => {
  it('blocks non-admin staff from creating or assigning roles', () => {
    for (const role of ['receptionist', 'housekeeping_staff', 'restaurant_staff', null] as const) {
      const res = authorizeRoleAssignment(role, 'receptionist');
      expect(res.allowed).toBe(false);
      expect(res.status).toBe(403);
    }
  });

  it('prevents hotel_admin from escalating any user to super_admin', () => {
    const res = authorizeRoleAssignment('hotel_admin', 'super_admin');
    expect(res.allowed).toBe(false);
    expect(res.status).toBe(403);
  });

  it('allows hotel_admin to assign valid operational staff roles', () => {
    for (const role of ASSIGNABLE_ROLES) {
      const res = authorizeRoleAssignment('hotel_admin', role);
      expect(res.allowed).toBe(true);
    }
  });

  it('prevents authenticated users from tampering with immutable profile id or email', () => {
    const base = { id: 'u1', email: 'staff@hotel.com', full_name: 'Staff One' };
    expect(validateProfileUpdatePayload('authenticated', base, { ...base, full_name: 'Updated Name' })).toBe(true);
    expect(validateProfileUpdatePayload('authenticated', base, { ...base, email: 'hacked@evil.com' })).toBe(false);
    expect(validateProfileUpdatePayload('authenticated', base, { ...base, id: 'u2' })).toBe(false);
  });

  it('prevents housekeeping or receptionist from modifying room token version, stay_id, or is_active', () => {
    const base = {
      hotel_id: 'h1',
      active_token_version: 1,
      current_stay_id: 'stay-1',
      is_active: true,
    };

    expect(validateRoomUpdatePayload('housekeeping_staff', base, { ...base })).toBe(true);
    expect(validateRoomUpdatePayload('housekeeping_staff', base, { ...base, active_token_version: 2 })).toBe(false);
    expect(validateRoomUpdatePayload('receptionist', base, { ...base, current_stay_id: 'stay-2' })).toBe(false);
    expect(validateRoomUpdatePayload('housekeeping_staff', base, { ...base, is_active: false })).toBe(false);
    expect(validateRoomUpdatePayload('hotel_admin', base, { ...base, is_active: false })).toBe(true);
  });
});
