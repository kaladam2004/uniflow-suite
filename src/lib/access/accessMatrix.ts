// SMART UMS — Canonical Role Access Matrix
// Single source of truth for what each role can see.
// Mirrors the SECURITY DEFINER helpers in Postgres (has_role, has_any_role,
// current_user_can_view_curator_group, user_can_view_student,
// current_user_faculty_ids, current_user_dept_ids).
//
// IMPORTANT: This file documents access intent for the frontend, route guards,
// and the AI assistant. The DATABASE is the enforcement boundary via RLS.
// Never use this matrix to make security decisions on the client alone.

import type { AppRole } from "@/contexts/AuthContext";

export type Scope =
  | "global"          // entire university
  | "faculty"         // own faculty/faculties
  | "department"      // own department(s)
  | "group"           // single group (curator)
  | "teaching_load"   // groups+subjects assigned via teacher_loads
  | "own"             // own user record only
  | "linked_child"    // parent → linked students
  | "none";

export interface RoleAccess {
  // Academic data
  groups: Scope;
  students: Scope;
  subjects: Scope;
  teachers: Scope;
  schedule: Scope;
  journal: Scope;       // lesson_instances + topics
  attendance: Scope;
  ratings: Scope;       // R1/R2 + final_results
  exams: Scope;
  homework: Scope;
  // Operational
  curriculum: Scope;
  syllabi: Scope;
  loads: Scope;
  // Student services
  library: Scope;
  dormitory: Scope;
  finance: Scope;       // contracts, ledger, payments
  // Analytics + safety
  analytics: Scope;     // KPI dashboards
  riskAlerts: Scope;
  warnings: Scope;
  // Admin
  users: Scope;
  roles: Scope;
  audit: Scope;
  systemSettings: Scope;
}

const NONE: RoleAccess = {
  groups: "none", students: "none", subjects: "none", teachers: "none",
  schedule: "none", journal: "none", attendance: "none", ratings: "none",
  exams: "none", homework: "none", curriculum: "none", syllabi: "none",
  loads: "none", library: "none", dormitory: "none", finance: "none",
  analytics: "none", riskAlerts: "none", warnings: "none",
  users: "none", roles: "none", audit: "none", systemSettings: "none",
};

const ALL = (s: Scope = "global"): RoleAccess => ({
  groups: s, students: s, subjects: s, teachers: s, schedule: s, journal: s,
  attendance: s, ratings: s, exams: s, homework: s, curriculum: s, syllabi: s,
  loads: s, library: s, dormitory: s, finance: s, analytics: s,
  riskAlerts: s, warnings: s, users: s, roles: s, audit: s, systemSettings: s,
});

export const ACCESS_MATRIX: Record<AppRole, RoleAccess> = {
  // ── Administration / leadership ──
  super_admin: ALL("global"),

  rector: { ...ALL("global"), roles: "global", users: "global", systemSettings: "none" },

  academic_council: {
    ...NONE,
    groups: "global", students: "global", subjects: "global", teachers: "global",
    schedule: "global", journal: "global", ratings: "global", exams: "global",
    curriculum: "global", syllabi: "global", analytics: "global",
  },

  registrar: {
    ...NONE,
    students: "global", groups: "global", finance: "global",
    exams: "global", ratings: "global", subjects: "global", curriculum: "global",
  },

  // ── Faculty leadership (own faculty only) ──
  dean: {
    ...ALL("faculty"),
    users: "none", roles: "none", audit: "none", systemSettings: "none",
    library: "none", dormitory: "none",
  },
  vice_dean: {
    ...ALL("faculty"),
    users: "none", roles: "none", audit: "none", systemSettings: "none",
    library: "none", dormitory: "none", finance: "none",
  },

  // ── Department head (own department) ──
  head_of_department: {
    ...ALL("department"),
    users: "none", roles: "none", audit: "none", systemSettings: "none",
    library: "none", dormitory: "none", finance: "none",
  },

  // ── Teacher: only own loads ──
  teacher: {
    ...NONE,
    schedule: "teaching_load",
    journal: "teaching_load",
    attendance: "teaching_load",
    ratings: "teaching_load",
    homework: "teaching_load",
    students: "teaching_load",
    groups: "teaching_load",
    subjects: "teaching_load",
    syllabi: "teaching_load",
    loads: "own",
    exams: "teaching_load",
  },

  // ── Curator: single assigned group ──
  curator: {
    ...NONE,
    groups: "group", students: "group", schedule: "group", journal: "group",
    attendance: "group", ratings: "group", exams: "group", homework: "group",
    analytics: "group", riskAlerts: "group", warnings: "group",
  },

  // ── Student: only own ──
  student: {
    ...NONE,
    schedule: "own", journal: "own", attendance: "own", ratings: "own",
    exams: "own", homework: "own", subjects: "own", library: "own",
    dormitory: "own", finance: "own",
  },

  // ── Parent: linked children ──
  parent: {
    ...NONE,
    schedule: "linked_child", attendance: "linked_child", ratings: "linked_child",
    exams: "linked_child", finance: "linked_child", warnings: "linked_child",
  },

  // ── Operations roles ──
  exam_manager: {
    ...NONE,
    exams: "global", students: "global", groups: "global", subjects: "global",
    ratings: "global", schedule: "global",
  },
  test_center_admin: {
    ...NONE,
    exams: "global", students: "global", groups: "global", subjects: "global",
  },
  dormitory_manager: {
    ...NONE,
    dormitory: "global", students: "global", finance: "global",
  },
  librarian: {
    ...NONE,
    library: "global", students: "global",
  },
};

/** Role priority for choosing the AI assistant's "active scope" when a user has multiple roles. */
export const ROLE_PRIORITY: AppRole[] = [
  "super_admin", "rector", "academic_council",
  "dean", "vice_dean", "head_of_department",
  "registrar", "exam_manager", "test_center_admin",
  "dormitory_manager", "librarian",
  "curator", "teacher", "parent", "student",
];

export function pickPrimaryRole(roles: AppRole[]): AppRole | null {
  for (const r of ROLE_PRIORITY) if (roles.includes(r)) return r;
  return roles[0] ?? null;
}

/** Human-friendly role label (Tajik). */
export const ROLE_LABEL_TG: Record<AppRole, string> = {
  super_admin: "Маъмури олӣ",
  rector: "Ректор",
  academic_council: "Шӯрои илмӣ",
  dean: "Декан",
  vice_dean: "Муовини декан",
  head_of_department: "Мудири кафедра",
  registrar: "Сардори раёсати таълим",
  exam_manager: "Мутасаддии имтиҳонот",
  test_center_admin: "Маркази тестӣ",
  dormitory_manager: "Мудири хобгоҳ",
  librarian: "Китобдор",
  curator: "Куратор",
  teacher: "Муаллим",
  parent: "Падару модар",
  student: "Донишҷӯ",
};
