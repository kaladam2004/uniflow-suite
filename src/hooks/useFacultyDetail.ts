import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

export interface FacultyDetailRow {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null;
  created_at: string; updated_at: string;
}
export interface FacultyDetailDepartment {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
}
export interface FacultyDetailGroup {
  id: string; code: string; name: string;
  course: number; enrollment_year: number | null;
  is_active: boolean; faculty_id: string;
}
export interface FacultyDetailStaffMember {
  user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  role: AppRole;
  dept_name?: string;
  role_entry_id: string;
}
export interface FacultyDetailStudent {
  id: string; user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  course: number; status: string;
  group_name?: string;
  student_id_number: string;
}

/**
 * Shared Overview-tab data loader for the admin and rector faculty-detail
 * pages (previously two near-identical copies). Deliberately scoped to
 * Overview data only (faculty/departments/groups/staff/students) — the
 * rector page's separate Activity-tab strategic-KPI block (pending
 * contracts, risk alerts, curriculum, exams, attendance rate) is NOT
 * covered here. That block is duplicated across 4 dashboards with
 * already-drifted formulas (see Phase 2 plan) and needs a business-rules
 * decision before it can be safely merged — this hook must not be
 * expanded to include it without that decision being made first.
 */
export function useFacultyDetail(id: string | undefined) {
  const [fac, setFac] = useState<FacultyDetailRow | null>(null);
  const [departments, setDepartments] = useState<FacultyDetailDepartment[]>([]);
  const [groups, setGroups] = useState<FacultyDetailGroup[]>([]);
  const [staff, setStaff] = useState<FacultyDetailStaffMember[]>([]);
  const [students, setStudents] = useState<FacultyDetailStudent[]>([]);
  const [facIdx, setFacIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      // 1. Faculty + palette index
      const [{ data: facData }, { data: allFacs }] = await Promise.all([
        supabase.from("faculties").select("*").eq("id", id).is("deleted_at", null).single(),
        supabase.from("faculties").select("id").is("deleted_at", null).order("code"),
      ]);
      if (!facData) { setNotFound(true); return; }

      setFac(facData as FacultyDetailRow);
      const idx = (allFacs ?? []).findIndex((f) => f.id === id);
      setFacIdx(idx >= 0 ? idx : 0);

      // 2. Departments of this faculty
      const { data: depts } = await supabase
        .from("departments").select("id, code, name_tg, name_ru, description, faculty_id")
        .eq("faculty_id", id).is("deleted_at", null).order("code");
      setDepartments((depts ?? []) as FacultyDetailDepartment[]);

      const deptIds = (depts ?? []).map((d: any) => d.id);

      // 3. Groups of this faculty
      const { data: grps } = await supabase
        .from("groups").select("id, code, name, course, enrollment_year, is_active, faculty_id")
        .eq("faculty_id", id).is("deleted_at", null).order("course").order("name");
      setGroups((grps ?? []) as FacultyDetailGroup[]);

      const groupMap: Record<string, string> = {};
      (grps ?? []).forEach((g: any) => { groupMap[g.id] = g.name; });

      // 4. Staff (two-step: roles first, then profiles separately)
      const [{ data: facRoles }, { data: deptRoles }] = await Promise.all([
        supabase.from("user_roles")
          .select("id, user_id, role")
          .eq("faculty_id", id)
          .in("role", ["dean", "vice_dean"] satisfies AppRole[])
          .is("revoked_at", null),
        deptIds.length > 0
          ? supabase.from("user_roles")
              .select("id, user_id, role, department_id")
              .in("department_id", deptIds)
              .in("role", ["teacher", "head_of_department"] satisfies AppRole[])
              .is("revoked_at", null)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const allRoleRows = [...(facRoles ?? []), ...(deptRoles ?? [])];
      const allUserIds  = [...new Set(allRoleRows.map((r) => r.user_id))];

      const profileMap: Record<string, { first_name: string | null; last_name: string | null; email: string | null }> = {};
      if (allUserIds.length > 0) {
        const { data: profRows } = await supabase
          .from("profiles").select("user_id, first_name, last_name, email")
          .in("user_id", allUserIds);
        (profRows ?? []).forEach((p: any) => { profileMap[p.user_id] = p; });
      }

      const deptIdList = [...new Set((deptRoles ?? []).map((r: any) => r.department_id).filter(Boolean))];
      const deptNameMap: Record<string, string> = {};
      if (deptIdList.length > 0) {
        const { data: deptNameRows } = await supabase
          .from("departments").select("id, name_tg").in("id", deptIdList);
        (deptNameRows ?? []).forEach((d: any) => { deptNameMap[d.id] = d.name_tg; });
      }

      const staffList: FacultyDetailStaffMember[] = [
        ...(facRoles ?? []).map((r: any) => ({
          user_id: r.user_id, role: r.role as AppRole,
          first_name: profileMap[r.user_id]?.first_name ?? null,
          last_name:  profileMap[r.user_id]?.last_name  ?? null,
          email:      profileMap[r.user_id]?.email      ?? null,
          dept_name: undefined, role_entry_id: r.id,
        })),
        ...(deptRoles ?? []).map((r: any) => ({
          user_id: r.user_id, role: r.role as AppRole,
          first_name: profileMap[r.user_id]?.first_name ?? null,
          last_name:  profileMap[r.user_id]?.last_name  ?? null,
          email:      profileMap[r.user_id]?.email      ?? null,
          dept_name: r.department_id ? deptNameMap[r.department_id] : undefined,
          role_entry_id: r.id,
        })),
      ];
      const seen = new Set<string>();
      setStaff(staffList.filter((s) => { if (seen.has(s.user_id)) return false; seen.add(s.user_id); return true; }));

      // 5. Students (two-step)
      const { data: stuRows } = await supabase
        .from("students")
        .select("id, user_id, course, status, student_id_number, group_id")
        .eq("faculty_id", id)
        .is("deleted_at", null)
        .order("course")
        .order("student_id_number");

      const stuUserIds = (stuRows ?? []).map((s: any) => s.user_id);
      const stuProfileMap: Record<string, { first_name: string | null; last_name: string | null; email: string | null }> = {};
      if (stuUserIds.length > 0) {
        const { data: stuProfRows } = await supabase
          .from("profiles").select("user_id, first_name, last_name, email")
          .in("user_id", stuUserIds);
        (stuProfRows ?? []).forEach((p: any) => { stuProfileMap[p.user_id] = p; });
      }

      setStudents(
        (stuRows ?? []).map((s: any) => ({
          id:                s.id,
          user_id:           s.user_id,
          first_name:        stuProfileMap[s.user_id]?.first_name ?? null,
          last_name:         stuProfileMap[s.user_id]?.last_name  ?? null,
          email:             stuProfileMap[s.user_id]?.email      ?? null,
          course:            s.course,
          status:            s.status,
          student_id_number: s.student_id_number,
          group_name:        groupMap[s.group_id] ?? undefined,
        })),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато ҳангоми боргузорӣ");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  return { fac, departments, groups, staff, students, facIdx, loading, notFound, reload: load };
}
