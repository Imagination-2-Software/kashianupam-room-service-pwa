import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import { LoadingScreen } from '@/shared/components/LoadingScreen';
import type { StaffRole } from '@/shared/types/domain';

interface AdminGuardProps {
  children: ReactNode;
  allowedRoles?: StaffRole[];
}

export function AdminGuard({ children, allowedRoles }: AdminGuardProps) {
  const { session, activeRole, loading, profileError, user, signOut } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen message="Verifying staff credentials..." />;
  }

  if (!session) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (!activeRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">No Active Hotel Assignment</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your account ({user?.email}) is authenticated, but it is not assigned to any active hotel role.
            Contact your hotel administrator.
          </p>
          {profileError && (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
              {profileError}
            </p>
          )}
          <button
            onClick={() => void signOut()}
            className="mt-5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (allowedRoles && activeRole !== 'super_admin' && !allowedRoles.includes(activeRole)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-rose-900">Access Restricted</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your role (<span className="font-mono font-medium">{activeRole}</span>) does not have
            permission to view this section.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
