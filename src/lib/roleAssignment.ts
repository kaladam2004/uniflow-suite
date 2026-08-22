import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

/**
 * UI-side mirror of the security boundary enforced in
 * supabase/functions/admin-manage-user/index.ts. This copy only filters
 * what's shown in the create-user role dropdown (defense-in-depth /
 * clarity) — the edge function's own copy of this map is the actual
 * authorization check, since it runs with the service-role key.
 * Keep both in sync if this ever changes.
 */
const ASSIGNABLE_ROLES: Partial<Record<AppRole, AppRole[]>> = {
  super_admin: [
    "super_admin", "rector", "academic_council", "dean", "vice_dean",
    "head_of_department", "teacher", "curator", "student", "parent",
    "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
  ],
  rector: [
    "rector", "academic_council", "dean", "vice_dean", "head_of_department",
    "teacher", "curator", "student", "parent", "registrar", "librarian",
    "dormitory_manager", "exam_manager", "test_center_admin",
  ],
  registrar: ["student", "parent", "teacher", "curator"],
  dean: ["teacher"],
  head_of_department: ["teacher"],
};

export function getAssignableRoles(callerRoles: AppRole[]): AppRole[] {
  const out = new Set<AppRole>();
  for (const r of callerRoles) {
    for (const allowed of ASSIGNABLE_ROLES[r] ?? []) out.add(allowed);
  }
  return [...out];
}
