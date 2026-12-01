import { Navigate, Outlet, createBrowserRouter } from 'react-router-dom';
import { AdminGuard } from '@/features/admin/components/AdminGuard';
import { AdminLayout } from '@/features/admin/components/AdminLayout';
import { AdminAuthProvider } from '@/features/admin/context/AdminAuthContext';
import { AdminDashboardPage } from '@/features/admin/pages/AdminDashboardPage';
import { AdminLoginPage } from '@/features/admin/pages/AdminLoginPage';
import { AdminMenuPage } from '@/features/admin/pages/AdminMenuPage';
import { AdminOrdersPage } from '@/features/admin/pages/AdminOrdersPage';
import { AdminRequestsPage } from '@/features/admin/pages/AdminRequestsPage';
import { AdminRoomsPage } from '@/features/admin/pages/AdminRoomsPage';
import { AdminServicesPage } from '@/features/admin/pages/AdminServicesPage';
import { AdminSettingsPage } from '@/features/admin/pages/AdminSettingsPage';
import { AdminStaffPage } from '@/features/admin/pages/AdminStaffPage';
import { GuestGuard } from '@/features/guest/components/GuestGuard';
import { GuestLayout } from '@/features/guest/components/GuestLayout';
import { GuestSessionProvider } from '@/features/guest/context/GuestSessionContext';
import { GuestThemeProvider } from '@/features/guest/context/GuestThemeContext';
import { GuestCartPage } from '@/features/guest/pages/GuestCartPage';
import { GuestContactPage } from '@/features/guest/pages/GuestContactPage';
import { GuestDiningPage } from '@/features/guest/pages/GuestDiningPage';
import { GuestHomePage } from '@/features/guest/pages/GuestHomePage';
import { GuestInfoPage } from '@/features/guest/pages/GuestInfoPage';
import { GuestRequestsPage } from '@/features/guest/pages/GuestRequestsPage';
import { GuestServicesPage } from '@/features/guest/pages/GuestServicesPage';
import { GuestWelcomePage } from '@/features/guest/pages/GuestWelcomePage';
import { QrInvalidPage } from '@/features/guest/pages/QrInvalidPage';

function AdminRoot() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

function GuestRoot() {
  return (
    <GuestThemeProvider>
      <GuestSessionProvider>
        <Outlet />
      </GuestSessionProvider>
    </GuestThemeProvider>
  );
}

export const router = createBrowserRouter([
  {
    element: <GuestRoot />,
    children: [
      { path: '/', element: <GuestWelcomePage /> },
      { path: '/h/:hotelToken', element: <GuestWelcomePage /> },
      { path: '/r/:qrToken', element: <GuestWelcomePage /> },
      { path: '/qr-invalid', element: <QrInvalidPage /> },
      {
        path: '/g',
        element: (
          <GuestGuard>
            <GuestLayout />
          </GuestGuard>
        ),
        children: [
          { index: true, element: <Navigate to="/g/home" replace /> },
          { path: 'home', element: <GuestHomePage /> },
          { path: 'services', element: <GuestServicesPage /> },
          { path: 'services/:categorySlug', element: <GuestServicesPage /> },
          { path: 'dining', element: <GuestDiningPage /> },
          { path: 'dining/cart', element: <GuestCartPage /> },
          { path: 'requests', element: <GuestRequestsPage /> },
          { path: 'info', element: <GuestInfoPage /> },
          { path: 'contact', element: <GuestContactPage /> },
        ],
      },
    ],
  },
  {
    path: '/admin',
    element: <AdminRoot />,
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: 'login', element: <AdminLoginPage /> },
      {
        element: (
          <AdminGuard>
            <AdminLayout />
          </AdminGuard>
        ),
        children: [
          { path: 'dashboard', element: <AdminDashboardPage /> },
          {
            path: 'requests',
            element: (
              <AdminGuard allowedRoles={['hotel_admin', 'receptionist', 'housekeeping_staff']}>
                <AdminRequestsPage />
              </AdminGuard>
            ),
          },
          {
            path: 'orders',
            element: (
              <AdminGuard allowedRoles={['hotel_admin', 'receptionist', 'restaurant_staff']}>
                <AdminOrdersPage />
              </AdminGuard>
            ),
          },
          {
            path: 'rooms',
            element: (
              <AdminGuard allowedRoles={['hotel_admin', 'receptionist', 'housekeeping_staff']}>
                <AdminRoomsPage />
              </AdminGuard>
            ),
          },
          {
            path: 'services',
            element: (
              <AdminGuard allowedRoles={['hotel_admin']}>
                <AdminServicesPage />
              </AdminGuard>
            ),
          },
          {
            path: 'menu',
            element: (
              <AdminGuard allowedRoles={['hotel_admin', 'restaurant_staff']}>
                <AdminMenuPage />
              </AdminGuard>
            ),
          },
          {
            path: 'staff',
            element: (
              <AdminGuard allowedRoles={['hotel_admin']}>
                <AdminStaffPage />
              </AdminGuard>
            ),
          },
          {
            path: 'settings',
            element: (
              <AdminGuard allowedRoles={['hotel_admin']}>
                <AdminSettingsPage />
              </AdminGuard>
            ),
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
