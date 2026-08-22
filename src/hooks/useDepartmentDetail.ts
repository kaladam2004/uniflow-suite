import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

export interface DepartmentDetailRow {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
  created_at: string; updated_at: string;
}
export interface DepartmentDetailFaculty { id: string; code: string; name_tg: string }
export interface DepartmentStaffMember {
  role_id: string; user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  role: AppRole;
}
export interface DepartmentDetailSubject {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null;
}

/**
 * Shared data loader for the admin and rector department-detail pages
 * (previously two near-identical copies of this same query sequence).
 * `notFound` is a flag rather than a callback so callers can each decide
 * their own not-found redirect target without destabilizing this hook's
 * memoized load function.
 */
export function useDepartmentDetail(id: string | undefined) {
  const [dept, setDept] = useState<DepartmentDetailRow | null>(null);
  const [faculty, setFaculty] = useState<DepartmentDetailFaculty | null>(null);
  const [staff, setStaff] = useState<DepartmentStaffMember[]>([]);
  const [subjects, setSubjects] = useState<DepartmentDetailSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [deptIdx, setDeptIdx] = useState(0);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { data: deptData, error: deptErr } = await supabase
        .from("departments").select("*").eq("id", id).is("deleted_at", null).single();
      if (deptErr || !deptData) { setNotFound(true); return; }
      setDept(deptData as DepartmentDetailRow);

      const { data: facData } = await supabase
        .from("faculties").select("id, code, name_tg").eq("id", deptData.faculty_id).single();
      setFaculty(facData as DepartmentDetailFaculty);

      const { data: allDepts } = await supabase
        .from("departments").select("id").eq("faculty_id", deptData.faculty_id)
        .is("deleted_at", null).order("code");
      const idx = (allDepts ?? []).findIndex((d) => d.id === id);
      setDeptIdx(idx >= 0 ? idx : 0);

      // ── Staff: two-step query (more reliable than nested join) ──────────────
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("id, user_id, role")
        .eq("department_id", id)
        .in("role", ["teacher", "head_of_department"] satisfies AppRole[])
        .is("revoked_at", null);

      const userIds = (roleRows ?? []).map((r) => r.user_id);
      const profileMap: Record<string, { first_name: string | null; last_name: string | null; email: string | null }> = {};
      if (userIds.length > 0) {
        const { data: profileRows } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, email")
          .in("user_id", userIds);
        (profileRows ?? []).forEach((p) => { profileMap[p.user_id] = p; });
      }

      setStaff((roleRows ?? []).map((r) => ({
        role_id: r.id, user_id: r.user_id, role: r.role as AppRole,
        first_name: profileMap[r.user_id]?.first_name ?? null,
        last_name:  profileMap[r.user_id]?.last_name  ?? null,
        email:      profileMap[r.user_id]?.email      ?? null,
      })));

      // ── Subjects ─────────────────────────────────────────────────────────────
      const { data: subjectRows } = await supabase
        .from("subjects")
        .select("id, code, name_tg, name_ru, description")
        .eq("department_id", id)
        .is("deleted_at", null)
        .order("code");
      setSubjects((subjectRows ?? []) as DepartmentDetailSubject[]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  return { dept, faculty, staff, subjects, loading, deptIdx, notFound, reload: load };
}
