import type { SmartSidebarItem } from "@/components/smart";
import { RECTOR_NAV } from "@/pages/rector/_rectorNav";
import { DEAN_NAV } from "@/pages/dean/_deanNav";
import { VICE_DEAN_NAV } from "@/pages/vice-dean/_viceDeanNav";
import { HOD_NAV } from "@/pages/head-of-department/_hodNav";
import { TEACHER_NAV } from "@/pages/teacher/_teacherNav";
import { CURATOR_NAV } from "@/pages/curator/_curatorNav";
import { STUDENT_NAV } from "@/pages/student/_studentNav";
import { PARENT_NAV } from "@/pages/parent/_parentNav";
import { REGISTRAR_NAV } from "@/pages/registrar/_registrarNav";
import { LIBRARIAN_NAV } from "@/pages/librarian/_librarianNav";
import { DORMITORY_NAV } from "@/pages/dormitory/_dormitoryNav";
import { EXAM_MANAGER_NAV } from "@/pages/exam-manager/_examManagerNav";
import { TEST_CENTER_NAV } from "@/pages/test-center/_testCenterNav";
import { ACADEMIC_COUNCIL_NAV } from "@/pages/academic-council/_academicCouncilNav";
import { SUPER_ADMIN_NAV } from "@/pages/admin/_superAdminNav";

/**
 * Single source of truth for "which pages can a given role reach".
 * Used by the sidebar (indirectly), the Cmd+K palette and — most importantly —
 * by the voice command engine, so a spoken command can only ever navigate to a
 * page the signed-in role already has in its own menu.
 */
export const ROLE_NAV: Record<string, SmartSidebarItem[]> = {
  super_admin: SUPER_ADMIN_NAV,
  rector: RECTOR_NAV,
  dean: DEAN_NAV,
  vice_dean: VICE_DEAN_NAV,
  head_of_department: HOD_NAV,
  teacher: TEACHER_NAV,
  curator: CURATOR_NAV,
  student: STUDENT_NAV,
  parent: PARENT_NAV,
  registrar: REGISTRAR_NAV,
  librarian: LIBRARIAN_NAV,
  dormitory_manager: DORMITORY_NAV,
  exam_manager: EXAM_MANAGER_NAV,
  test_center_admin: TEST_CENTER_NAV,
  academic_council: ACADEMIC_COUNCIL_NAV,
};

export function getNavForRole(role?: string | null): SmartSidebarItem[] {
  if (!role) return [];
  return ROLE_NAV[role] ?? [];
}
