import { AppRole } from "@/contexts/AuthContext";

export const ROLE_URL_PREFIX: Record<AppRole, string> = {
  super_admin: "/super-admin",
  rector: "/rector",
  academic_council: "/academic-council",
  dean: "/dean",
  vice_dean: "/vice-dean",
  head_of_department: "/hod",
  teacher: "/teacher",
  curator: "/curator",
  student: "/student",
  parent: "/parent",
  registrar: "/registrar",
  librarian: "/librarian",
  dormitory_manager: "/dormitory-manager",
  exam_manager: "/exam-manager",
  test_center_admin: "/test-center",
};

export function getRoleDashboardPath(role: AppRole | null | undefined): string {
  if (!role) return "/dashboard";
  return ROLE_URL_PREFIX[role] || "/dashboard";
}
