import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface TeacherPerformanceRow {
  user_id: string;
  id: string;
  position: string | null;
  profile: { first_name: string | null; last_name: string | null; email: string | null; avatar_url: string | null } | null;
  name: string;
  total: number;
  avg: number;
  passRate: number;
}

export interface TeacherPerformanceStats {
  overallAvg: number;
  overallPass: number;
  totalGrades: number;
  teacherCount: number;
}

/**
 * Ҳамон мантиқи HodPerformancePage.tsx, ҷудошуда то ҳам HOD ва ҳам
 * Rector (RectorDepartmentDetailPage) як маълумоти воқеиро истифода баранд.
 */
export function useTeacherPerformanceMatrix(departmentId: string | null, semesterId: string = "all") {
  const { data: semesters = [] } = useQuery({
    queryKey: ["tpm-semesters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("start_date", { ascending: false })
        .limit(8);
      return data ?? [];
    },
  });

  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["tpm-teachers", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: tps } = await supabase
        .from("teacher_profiles")
        .select("user_id, id, position")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      const rows = tps ?? [];
      const userIds = rows.map(t => t.user_id);
      const profileMap = new Map<string, { first_name: string | null; last_name: string | null; email: string | null; avatar_url: string | null }>();
      if (userIds.length > 0) {
        // teacher_profiles ва profiles ҳарду мустақилона auth.users-ро reference мекунанд —
        // байни онҳо FK-и мустақим нест, аз ин рӯ PostgREST-embed кор намекунад; alоҳида fetch мекунем.
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name, email, avatar_url").in("user_id", userIds);
        (profs ?? []).forEach(p => profileMap.set(p.user_id, p));
      }
      return rows.map(t => ({ ...t, profile: profileMap.get(t.user_id) ?? null }));
    },
  });

  const { data: perfData, isLoading: loadingPerf } = useQuery({
    queryKey: ["tpm-matrix", departmentId, semesterId, teachers.length],
    enabled: !!departmentId && teachers.length > 0,
    queryFn: async () => {
      const tIds = teachers.map(t => t.user_id);

      let loadQuery = supabase
        .from("teacher_loads")
        .select("id, teacher_id, subject_id, group_id, semester_id")
        .in("teacher_id", tIds)
        .is("deleted_at", null);
      if (semesterId !== "all") loadQuery = loadQuery.eq("semester_id", semesterId);
      const { data: loads } = await loadQuery;

      if (!loads?.length) return { teacherResults: {} as Record<string, { final_score: number | null; is_passed: boolean | null }[]> };

      const subIds = Array.from(new Set(loads.map(l => l.subject_id)));
      const semIds = Array.from(new Set(loads.map(l => l.semester_id)));
      const grpIds = Array.from(new Set(loads.map(l => l.group_id)));

      const { data: students } = await supabase
        .from("students")
        .select("id, group_id")
        .in("group_id", grpIds)
        .is("deleted_at", null);

      const stdIds = students?.map(s => s.id) || [];
      const stdToGrp = new Map(students?.map(s => [s.id, s.group_id]));

      const { data: results } = await supabase
        .from("final_results")
        .select("student_id, subject_id, semester_id, final_score, is_passed")
        .in("student_id", stdIds)
        .in("subject_id", subIds)
        .in("semester_id", semIds);

      const loadLookup = new Map<string, string>();
      loads.forEach(l => loadLookup.set(`${l.subject_id}|${l.semester_id}|${l.group_id}`, l.teacher_id));

      const teacherResults: Record<string, { final_score: number | null; is_passed: boolean | null }[]> = {};
      results?.forEach(r => {
        const gid = stdToGrp.get(r.student_id);
        const tid = loadLookup.get(`${r.subject_id}|${r.semester_id}|${gid}`);
        if (tid) {
          if (!teacherResults[tid]) teacherResults[tid] = [];
          teacherResults[tid].push(r);
        }
      });

      return { teacherResults };
    },
  });

  const rows: TeacherPerformanceRow[] = useMemo(() => {
    return teachers.map(t => {
      const tr = perfData?.teacherResults?.[t.user_id] || [];
      const total = tr.length;
      const sum = tr.reduce((a, r) => a + (Number(r.final_score) || 0), 0);
      const avg = total ? sum / total : 0;
      const passed = tr.filter(r => r.is_passed === true).length;
      const passRate = total ? Math.round((passed / total) * 100) : 0;

      return {
        ...t,
        name: `${t.profile?.last_name || ""} ${t.profile?.first_name || ""}`.trim(),
        total,
        avg: Number(avg.toFixed(1)),
        passRate,
      };
    });
  }, [teachers, perfData]);

  const stats: TeacherPerformanceStats = useMemo(() => {
    const evaluated = rows.filter(r => r.total > 0);
    const overallAvg = evaluated.length ? evaluated.reduce((a, r) => a + r.avg, 0) / evaluated.length : 0;
    const overallPass = evaluated.length ? evaluated.reduce((a, r) => a + r.passRate, 0) / evaluated.length : 0;
    const totalGrades = rows.reduce((a, r) => a + r.total, 0);
    return { overallAvg, overallPass, totalGrades, teacherCount: rows.length };
  }, [rows]);

  return { semesters, rows, stats, isLoading: loadingTeachers || loadingPerf };
}
