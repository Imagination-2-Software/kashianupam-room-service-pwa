import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useGuestSession } from '@/features/guest/context/GuestSessionContext';

export function GuestGuard({ children }: { children: ReactNode }) {
  const { session } = useGuestSession();
  if (!session || session.expiresAt <= Date.now()) {
    return <Navigate to="/qr-invalid" replace />;
  }
  return <>{children}</>;
}
