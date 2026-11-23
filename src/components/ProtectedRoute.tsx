import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { AUTH_REQUIRED_EVENT } from '../lib/authEvents';
import type { UserRole } from '../types/database';

// Kept as a re-export so existing imports from this module keep working.
export { AUTH_REQUIRED_EVENT };

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Require an authenticated session (default: true). */
  requireAuth?: boolean;
  /** Restrict by the role derived server-side from the profile RPC. */
  allowedRoles?: UserRole[];
  /** Require the user's own manufacturer record (may still be unverified). */
  requireManufacturerRecord?: boolean;
  /** Require the user's own manufacturer record to be verified. */
  requireVerifiedManufacturer?: boolean;
  /** Public page to send unauthorised visitors to. */
  redirectTo?: string;
}

/**
 * Client-side navigation guard. It is a convenience for UX only — the
 * authoritative authorisation lives in Supabase RLS, column grants and server
 * functions. Role always comes from the trusted profile RPC via useAuth();
 * user_metadata is never consulted here.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAuth = true,
  allowedRoles,
  requireManufacturerRecord = false,
  requireVerifiedManufacturer = false,
  redirectTo = '/',
}) => {
  const { isAuthenticated, isLoading, role, manufacturer } = useAuth();
  const location = useLocation();

  const denied = (reason: string) => (
    <Navigate
      to={redirectTo}
      replace
      state={{ from: location.pathname + location.search, authReason: reason }}
    />
  );

  // Avoid redirecting while the restored session / profile is still loading.
  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#354B3A]">
        <Loader2 className="w-7 h-7 animate-spin" />
        <p className="text-xs font-medium text-[#777777]">Checking your access…</p>
      </div>
    );
  }

  if (requireAuth && !isAuthenticated) {
    // Let the shared Navbar open its sign-in modal without a redirect loop.
    return <AuthRequiredNotice reason="auth-required" />;
  }

  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return denied('forbidden-role');
  }

  if ((requireManufacturerRecord || requireVerifiedManufacturer) && !manufacturer) {
    return denied('workshop-required');
  }

  if (requireVerifiedManufacturer && !manufacturer?.is_verified) {
    return denied('verification-required');
  }

  return <>{children}</>;
};

/** Redirects unauthenticated visitors and asks the Navbar to open the auth modal. */
const AuthRequiredNotice: React.FC<{ reason: string }> = ({ reason }) => {
  const location = useLocation();

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason } }));
  }, [reason]);

  return (
    <Navigate
      to="/"
      replace
      state={{ from: location.pathname + location.search, authReason: reason }}
    />
  );
};

/** Small reusable panel for access-denied messaging on public pages. */
export const AccessDeniedNotice: React.FC<{ message: string }> = ({ message }) => (
  <div className="max-w-3xl mx-auto my-10 px-4">
    <div className="flex items-start gap-3 p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
      <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold">Access restricted</p>
        <p className="text-xs mt-1">{message}</p>
      </div>
    </div>
  </div>
);
