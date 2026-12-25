import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { AccessDeniedState } from '@/components/ui/States';
import type { Permission } from '@/constants/permissions';

interface ProtectedRouteProps {
  children: React.ReactNode;
  permission?: Permission | readonly Permission[];
  superAdminOnly?: boolean;
}

export function ProtectedRoute({ children, permission, superAdminOnly = false }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, can, isSuperAdmin } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--purple-primary)]" />
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          Verifying administrator session…
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/super-admin/login" replace state={{ from: location }} />;
  }

  if (superAdminOnly && !isSuperAdmin) {
    return <AccessDeniedState requiredPermission="super_admin role" />;
  }

  if (permission && !can(permission)) {
    const label = Array.isArray(permission) ? permission.join(' or ') : String(permission);
    return <AccessDeniedState requiredPermission={label} />;
  }

  return <>{children}</>;
}
