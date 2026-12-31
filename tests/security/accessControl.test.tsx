import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminGuard } from '@/features/admin/components/AdminGuard';
import * as AdminAuthModule from '@/features/admin/context/AdminAuthContext';
import { GuestGuard } from '@/features/guest/components/GuestGuard';
import * as GuestSessionModule from '@/features/guest/context/GuestSessionContext';
import { isCancellableByGuest } from '@/shared/lib/formatters';

function renderWithAdminAuth(
  authOverrides: Partial<ReturnType<typeof AdminAuthModule.useAdminAuth>>,
  allowedRoles?: Array<
    'super_admin' | 'hotel_admin' | 'receptionist' | 'housekeeping_staff' | 'restaurant_staff'
  >
) {
  vi.spyOn(AdminAuthModule, 'useAdminAuth').mockReturnValue({
    session: null,
    user: null,
    fullName: null,
    memberships: [],
    activeMembership: null,
    activeHotelId: null,
    activeRole: null,
    loading: false,
    profileError: null,
    setActiveHotelId: vi.fn(),
    refreshMemberships: vi.fn(),
    signOut: vi.fn(),
    ...authOverrides,
  });

  return render(
    <MemoryRouter initialEntries={['/admin/protected']}>
      <Routes>
        <Route path="/admin/login" element={<div>Login Page</div>} />
        <Route
          path="/admin/protected"
          element={
            <AdminGuard allowedRoles={allowedRoles}>
              <div>Protected Content</div>
            </AdminGuard>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('Broken Access Control Regression Tests', () => {
  describe('AdminGuard (Deny-by-Default RBAC)', () => {
    it('redirects unauthenticated requests to /admin/login', () => {
      renderWithAdminAuth({ session: null, activeRole: null });
      expect(screen.getByText('Login Page')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('denies authenticated users with no active hotel_users role', () => {
      renderWithAdminAuth({
        session: { access_token: 'tok', user: { id: 'u1', email: 'a@b.com' } } as never,
        activeRole: null,
      });
      expect(screen.getByText('No Active Hotel Assignment')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('blocks restaurant_staff from accessing service requests or staff management', () => {
      renderWithAdminAuth(
        {
          session: { access_token: 'tok' } as never,
          activeRole: 'restaurant_staff',
        },
        ['hotel_admin', 'receptionist', 'housekeeping_staff']
      );
      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('blocks receptionist from accessing hotel_admin-only routes', () => {
      renderWithAdminAuth(
        {
          session: { access_token: 'tok' } as never,
          activeRole: 'receptionist',
        },
        ['hotel_admin']
      );
      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('blocks housekeeping_staff from accessing food orders', () => {
      renderWithAdminAuth(
        {
          session: { access_token: 'tok' } as never,
          activeRole: 'housekeeping_staff',
        },
        ['hotel_admin', 'receptionist', 'restaurant_staff']
      );
      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    });

    it('allows authorized role when explicitly permitted', () => {
      renderWithAdminAuth(
        {
          session: { access_token: 'tok' } as never,
          activeRole: 'hotel_admin',
        },
        ['hotel_admin']
      );
      expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });
  });

  describe('GuestGuard (Room Session Isolation)', () => {
    it('redirects unauthenticated guest to /qr-invalid', () => {
      vi.spyOn(GuestSessionModule, 'useGuestSession').mockReturnValue({
        session: null,
        guestSupabase: null,
        setSession: vi.fn(),
        clearSession: vi.fn(),
        cart: [],
        addToCart: vi.fn(),
        setCartQuantity: vi.fn(),
        clearCart: vi.fn(),
        cartCount: 0,
        cartSubtotal: 0,
        selectedServices: {},
        toggleServiceSelection: vi.fn(),
        updateServiceQty: vi.fn(),
        updateServiceDetail: vi.fn(),
        clearSelectedServices: vi.fn(),
        serviceSelectionCount: 0,
      });

      render(
        <MemoryRouter initialEntries={['/g/home']}>
          <Routes>
            <Route path="/qr-invalid" element={<div>QR Invalid</div>} />
            <Route
              path="/g/home"
              element={
                <GuestGuard>
                  <div>Guest Home</div>
                </GuestGuard>
              }
            />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('QR Invalid')).toBeInTheDocument();
      expect(screen.queryByText('Guest Home')).not.toBeInTheDocument();
    });

    it('blocks expired guest session JWTs', () => {
      vi.spyOn(GuestSessionModule, 'useGuestSession').mockReturnValue({
        session: {
          jwt: 'expired',
          expiresAt: Date.now() - 1000,
          stayId: 's1',
          hotel: {} as never,
          settings: {} as never,
          room: { id: 'r1', room_number: '101', floor: '1', room_type: 'Standard' },
        },
        guestSupabase: null,
        setSession: vi.fn(),
        clearSession: vi.fn(),
        cart: [],
        addToCart: vi.fn(),
        setCartQuantity: vi.fn(),
        clearCart: vi.fn(),
        cartCount: 0,
        cartSubtotal: 0,
        selectedServices: {},
        toggleServiceSelection: vi.fn(),
        updateServiceQty: vi.fn(),
        updateServiceDetail: vi.fn(),
        clearSelectedServices: vi.fn(),
        serviceSelectionCount: 0,
      });

      render(
        <MemoryRouter initialEntries={['/g/home']}>
          <Routes>
            <Route path="/qr-invalid" element={<div>QR Invalid</div>} />
            <Route
              path="/g/home"
              element={
                <GuestGuard>
                  <div>Guest Home</div>
                </GuestGuard>
              }
            />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('QR Invalid')).toBeInTheDocument();
    });
  });

  describe('Guest Cancellation & Input Validation Rules', () => {
    it('prevents guest cancellation after staff acknowledgment or fulfillment', () => {
      expect(isCancellableByGuest('submitted')).toBe(true);
      expect(isCancellableByGuest('pending_confirmation')).toBe(true);
      expect(isCancellableByGuest('acknowledged')).toBe(false);
      expect(isCancellableByGuest('in_progress')).toBe(false);
      expect(isCancellableByGuest('completed')).toBe(false);
      expect(isCancellableByGuest('preparing')).toBe(false);
      expect(isCancellableByGuest('delivered')).toBe(false);
    });

    it('rejects PostgREST filter injection and invalid UUIDs', () => {
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      expect(UUID_REGEX.test('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
      expect(
        UUID_REGEX.test('550e8400-e29b-41d4-a716-446655440000,is_active.eq.false')
      ).toBe(false);
      expect(UUID_REGEX.test("'; DROP TABLE rooms;--")).toBe(false);
    });

    it('rejects unsafe room number injection payloads', () => {
      const ROOM_REGEX = /^[a-zA-Z0-9-]{1,12}$/;
      expect(ROOM_REGEX.test('201')).toBe(true);
      expect(ROOM_REGEX.test('A-102')).toBe(true);
      expect(ROOM_REGEX.test('101; DROP TABLE rooms')).toBe(false);
      expect(ROOM_REGEX.test('../admin')).toBe(false);
    });
  });
});
