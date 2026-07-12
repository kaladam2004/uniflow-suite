import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth, AppRole } from "@/contexts/AuthContext";
import { Loader2, Wrench } from "lucide-react";
import { getRoleDashboardPath } from "@/lib/role-utils";
import { useMaintenanceMode } from "@/hooks/useMaintenanceMode";
interface ProtectedRouteProps {
  children: ReactNode;
  roles?: AppRole[];
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { session, loading, hasAnyRole, profile, primaryRole } = useAuth();
  const location = useLocation();
  // Only evaluated for signed-in, non-loading sessions below — fails open
  // (never blocks) on any query error, see useMaintenanceMode.
  const { enabled: maintenanceOn } = useMaintenanceMode();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Force password change on first login
  if (profile?.must_change_password && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  // Maintenance mode: super_admin always keeps access; everyone else is
  // blocked with an explanatory screen instead of the normal app shell.
  if (maintenanceOn && !hasAnyRole(["super_admin"])) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <Wrench className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-lg font-semibold text-foreground">Система дар ҳолати таъмир аст</h1>
        <p className="text-sm text-muted-foreground max-w-sm">
          Дастрасӣ муваққатан маҳдуд карда шудааст. Лутфан баъдтар кӯшиш кунед.
        </p>
      </div>
    );
  }

  if (roles && roles.length > 0 && !hasAnyRole(roles)) {
    return <Navigate to={getRoleDashboardPath(primaryRole)} replace />;
  }

  return <>{children}</>;
}
