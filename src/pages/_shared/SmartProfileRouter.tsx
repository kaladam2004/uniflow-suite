import { useAuth } from "@/contexts/AuthContext";
import TeacherProfilePage from "@/pages/TeacherProfilePage";
import ProfilePage from "@/pages/ProfilePage";

/**
 * Routes the user to the richer Teacher profile when they hold a teacher role
 * in addition to their current panel role (e.g. a curator who is also a teacher).
 * Otherwise falls back to the generic profile.
 */
export default function SmartProfileRouter() {
  const { hasRole } = useAuth() as any;
  const hasAny = (r: string) => (typeof hasRole === "function" ? hasRole(r) : false);
  if (hasAny("teacher")) return <TeacherProfilePage />;
  return <ProfilePage />;
}
