import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];

export interface UserProfile {
  id: string;
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  middle_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  locale: string;
  status: Database["public"]["Enums"]["user_status"];
  must_change_password: boolean;
}

export interface UserRoleAssignment {
  id: string;
  role: AppRole;
  faculty_id: string | null;
  department_id: string | null;
  group_id: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  roles: UserRoleAssignment[];
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
  hasAnyRole: (roles: AppRole[]) => boolean;
  primaryRole: AppRole | null;
  activeRole: AppRole | null;
  setActiveRole: (role: AppRole) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Role priority for choosing primary landing dashboard
const ROLE_PRIORITY: AppRole[] = [
  "super_admin",
  "rector",
  "academic_council",
  "dean",
  "vice_dean",
  "head_of_department",
  "registrar",
  "exam_manager",
  "test_center_admin",
  "dormitory_manager",
  "librarian",
  "curator",
  "teacher",
  "parent",
  "student",
];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<UserRoleAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfileAndRoles = async (userId: string) => {
    const [{ data: profileData }, { data: rolesData }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase
        .from("user_roles")
        .select("id, role, faculty_id, department_id, group_id")
        .eq("user_id", userId)
        .is("revoked_at", null),
    ]);
    setProfile((profileData as UserProfile) ?? null);
    setRoles((rolesData as UserRoleAssignment[]) ?? []);
  };

  useEffect(() => {
    // Set up listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        // If the user changed or we don't have roles yet, show loading
        if (!user || user.id !== newSession.user.id || roles.length === 0) {
          setLoading(true);
        }
        // Defer DB calls to avoid Supabase auth deadlocks
        setTimeout(() => {
          void loadProfileAndRoles(newSession.user.id).finally(() => setLoading(false));
        }, 0);
      } else {
        setProfile(null);
        setRoles([]);
        setLoading(false);
      }
    });

    // THEN check existing session
    void supabase.auth.getSession().then(({ data: { session: existing } }) => {
      setSession(existing);
      setUser(existing?.user ?? null);
      if (existing?.user) {
        void loadProfileAndRoles(existing.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
  };

  const refreshProfile = async () => {
    if (user) await loadProfileAndRoles(user.id);
  };

  const hasRole = (role: AppRole) => roles.some((r) => r.role === role);
  const hasAnyRole = (rs: AppRole[]) => roles.some((r) => rs.includes(r.role));

  const primaryRole: AppRole | null = (() => {
    for (const r of ROLE_PRIORITY) {
      if (roles.some((ur) => ur.role === r)) return r;
    }
    return null;
  })();

  const [activeRole, setActiveRole] = useState<AppRole | null>(null);

  useEffect(() => {
    if (primaryRole && !activeRole) {
      setActiveRole(primaryRole);
    }
  }, [primaryRole]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        roles,
        loading,
        signIn,
        signOut,
        refreshProfile,
        hasRole,
        hasAnyRole,
        primaryRole,
        activeRole: activeRole || primaryRole,
        setActiveRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
