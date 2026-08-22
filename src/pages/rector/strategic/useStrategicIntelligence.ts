import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/* strategic_targets ҳанӯз дар типҳои тавлидшуда нест (миграцияи нав,
   пас аз татбиқ дар Supabase SQL Editor `supabase gen types` бояд аз
   нав иҷро шавад) — ҳамон намунаи fromTable() дар system-control/lib/api.ts */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromStrategicTargets() { return (supabase as any).from("strategic_targets"); }

/**
 * useStrategicIntelligence — манбаи ягонаи ҳақиқат барои Strategic
 * Decision & Reporting Center (Executive BI). Ин аз /rector/performance
 * ва /rector/dashboard пурра ҷудост: on-ҳо "ин семестр"-ро таҳлил
 * мекунанд (тактикӣ), ин ҷо ҲАР СОЛИ ТАЪЛИМӢ (стратегӣ, тамоми таърих)
 * бо се сатҳи муқоиса (Факултет→Кафедра→Гурӯҳ), бо ҳадафҳои воқеии
 * дар strategic_targets сабтшуда, ва бо самти воқеии тадқиқот
 * (teacher_publications/teacher_projects — ҷадвалҳое, ки то ҳол дар
 * ягон саҳифаи дигар истифода нашуда буданд).
 *
 * Ҳама чиз аз рӯи academic_year ҳисоб карда мешавад (на semester), зеро
 * саволи стратегӣ "соли гузашта нисбат ба ин сол" аст, на "семестри
 * гузашта".
 */

export interface YearMetrics {
  yearId: string; yearName: string; startDate: string; isCurrent: boolean;
  avgScore: number | null; passRate: number | null; resultsCount: number;
  activeCount: number; admittedCount: number; graduatedCount: number; expelledCount: number; leaveCount: number;
  totalAmount: number; totalPaid: number; totalBalance: number; collectionRate: number | null;
  publicationsCount: number; teacherCount: number;
}
export interface ScopedYearMetrics extends YearMetrics { scopeId: string; scopeName: string }
export interface StrategicTarget {
  id: string; metric_key: string; scope_type: string; faculty_id: string | null; department_id: string | null; academic_year_id: string; target_value: number; notes: string | null;
}

const METRIC_LABEL: Record<string, string> = {
  avg_score: "Балли миёна", pass_rate: "Фоизи муваффақият (%)", collection_rate: "Сатҳи ҷамъоварӣ (%)",
  active_students: "Донишҷӯёни фаъол", attrition_rate: "Фарсоиш (%)", publications: "Нашрияҳо",
};
export { METRIC_LABEL };

export function useStrategicIntelligence() {
  const qc = useQueryClient();

  const { data: academicYears = [] } = useQuery({
    queryKey: ["si-years"],
    queryFn: async () => {
      const { data } = await supabase.from("academic_years").select("id, name, start_date, end_date, is_current").order("start_date");
      return data ?? [];
    },
  });
  const { data: semesters = [] } = useQuery({
    queryKey: ["si-semesters"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, academic_year_id, start_date, end_date").order("start_date");
      return data ?? [];
    },
  });
  const { data: faculties = [] } = useQuery({
    queryKey: ["si-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["si-departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, code, name_tg, faculty_id").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["si-groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id, course, enrollment_year").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });
  const { data: students = [] } = useQuery({
    queryKey: ["si-students"],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id, faculty_id, department_id, group_id, status, admission_year").is("deleted_at", null).limit(20000);
      return data ?? [];
    },
  });
  const { data: finalResults = [] } = useQuery({
    queryKey: ["si-final-results"],
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("student_id, semester_id, final_score, is_passed").limit(50000);
      return data ?? [];
    },
  });
  const { data: contracts = [] } = useQuery({
    queryKey: ["si-contracts"],
    queryFn: async () => {
      const { data } = await supabase.from("student_contracts").select("student_id, academic_year_id, amount, paid_amount, balance_amount").is("deleted_at", null).limit(20000);
      return data ?? [];
    },
  });
  const { data: orders = [] } = useQuery({
    queryKey: ["si-orders"],
    queryFn: async () => {
      const { data } = await supabase.from("student_orders").select("student_id, order_type, order_date, status").is("deleted_at", null).eq("status", "executed").limit(10000);
      return data ?? [];
    },
  });
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["si-teacher-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("id, faculty_id, department_id, work_start_date").is("deleted_at", null).limit(2000);
      return data ?? [];
    },
  });
  const { data: publications = [] } = useQuery({
    queryKey: ["si-publications"],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_publications").select("teacher_id, year").limit(5000);
      return data ?? [];
    },
  });
  const { data: targetsResult } = useQuery({
    queryKey: ["si-targets"],
    queryFn: async (): Promise<{ rows: StrategicTarget[]; tableMissing: boolean }> => {
      const { data, error } = await fromStrategicTargets().select("id, metric_key, scope_type, faculty_id, department_id, academic_year_id, target_value, notes");
      if (error) {
        if (error.code === "PGRST205" || error.code === "42P01" || error.code === "42703" || error.code === "PGRST204") return { rows: [], tableMissing: true };
        throw error;
      }
      return { rows: (data ?? []) as StrategicTarget[], tableMissing: false };
    },
    retry: false,
  });
  const targets = targetsResult?.rows ?? [];
  const targetsTableMissing = targetsResult?.tableMissing ?? false;

  const studentIdToStudent = useMemo(() => new Map(students.map(s => [s.id, s])), [students]);
  const semesterIdToYearId = useMemo(() => new Map(semesters.map(s => [s.id, s.academic_year_id])), [semesters]);

  function computeMetricsFor(
    yearId: string, yearName: string, startDate: string, isCurrent: boolean,
    scopedStudents: { id: string; admission_year: number; status: string }[],
    scopedStudentIds: Set<string>,
    scopedTeacherIds: Set<string> | null,
  ): YearMetrics {
    const year = academicYears.find(y => y.id === yearId);
    const yearResults = finalResults.filter(r => semesterIdToYearId.get(r.semester_id) === yearId && scopedStudentIds.has(r.student_id) && r.final_score != null);
    const avgScore = yearResults.length > 0 ? +(yearResults.reduce((s, r) => s + Number(r.final_score), 0) / yearResults.length).toFixed(1) : null;
    const passRate = yearResults.length > 0 ? Math.round((yearResults.filter(r => r.is_passed).length / yearResults.length) * 100) : null;

    const yearOrders = orders.filter(o => {
      if (!o.order_date || !year) return false;
      const inYear = o.order_date >= year.start_date && o.order_date <= year.end_date;
      if (!inYear) return false;
      const st = studentIdToStudent.get(o.student_id);
      return st ? scopedStudentIds.has(o.student_id) : false;
    });
    const admittedCount = yearOrders.filter(o => o.order_type === "enroll").length;
    const graduatedCount = yearOrders.filter(o => o.order_type === "graduate").length;
    const expelledCount = yearOrders.filter(o => o.order_type === "expel").length;
    const leaveCount = yearOrders.filter(o => o.order_type === "academic_leave").length;
    const activeCount = scopedStudents.filter(s => s.status === "active").length;

    const yearContracts = contracts.filter(c => c.academic_year_id === yearId && scopedStudentIds.has(c.student_id));
    const totalAmount = yearContracts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
    const totalPaid = yearContracts.reduce((s, c) => s + (Number(c.paid_amount) || 0), 0);
    const totalBalance = yearContracts.reduce((s, c) => s + (Number(c.balance_amount) || 0), 0);
    const collectionRate = totalAmount > 0 ? Math.round((totalPaid / totalAmount) * 100) : null;

    const yearCalendarYears = new Set([new Date(startDate).getFullYear(), new Date(startDate).getFullYear() + 1]);
    const relevantTeacherIds = scopedTeacherIds ?? new Set(teacherProfiles.map(t => t.id));
    const publicationsCount = publications.filter(p => relevantTeacherIds.has(p.teacher_id) && p.year != null && yearCalendarYears.has(p.year)).length;
    const teacherCount = teacherProfiles.filter(t => relevantTeacherIds.has(t.id) && (!t.work_start_date || t.work_start_date <= (year?.end_date ?? "9999-12-31"))).length;

    return {
      yearId, yearName, startDate, isCurrent,
      avgScore, passRate, resultsCount: yearResults.length,
      activeCount, admittedCount, graduatedCount, expelledCount, leaveCount,
      totalAmount, totalPaid, totalBalance, collectionRate,
      publicationsCount, teacherCount,
    };
  }

  const universityByYear: YearMetrics[] = useMemo(() => {
    const allStudentIds = new Set(students.map(s => s.id));
    return academicYears.map(y => computeMetricsFor(y.id, y.name, y.start_date, y.is_current, students, allStudentIds, null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYears, students, finalResults, orders, contracts, publications, teacherProfiles, semesters]);

  const facultyByYear: ScopedYearMetrics[] = useMemo(() => {
    const out: ScopedYearMetrics[] = [];
    for (const f of faculties) {
      const facStudents = students.filter(s => s.faculty_id === f.id);
      const facStudentIds = new Set(facStudents.map(s => s.id));
      const facTeacherIds = new Set(teacherProfiles.filter(t => t.faculty_id === f.id).map(t => t.id));
      for (const y of academicYears) {
        out.push({ scopeId: f.id, scopeName: f.name_tg, ...computeMetricsFor(y.id, y.name, y.start_date, y.is_current, facStudents, facStudentIds, facTeacherIds) });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faculties, academicYears, students, finalResults, orders, contracts, publications, teacherProfiles, semesters]);

  const departmentByYear: ScopedYearMetrics[] = useMemo(() => {
    const out: ScopedYearMetrics[] = [];
    for (const dep of departments) {
      const depStudents = students.filter(s => s.department_id === dep.id);
      const depStudentIds = new Set(depStudents.map(s => s.id));
      const depTeacherIds = new Set(teacherProfiles.filter(t => t.department_id === dep.id).map(t => t.id));
      for (const y of academicYears) {
        out.push({ scopeId: dep.id, scopeName: dep.name_tg, ...computeMetricsFor(y.id, y.name, y.start_date, y.is_current, depStudents, depStudentIds, depTeacherIds) });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departments, academicYears, students, finalResults, orders, contracts, publications, teacherProfiles, semesters]);

  /* ── Гурӯҳ: танҳо соли ҷорӣ (гурӯҳ таърихан бо як кохорт бастааст) ── */
  const currentYear = academicYears.find(y => y.is_current) ?? academicYears[academicYears.length - 1];
  const groupCurrentYear: ScopedYearMetrics[] = useMemo(() => {
    if (!currentYear) return [];
    return groups.map(g => {
      const grpStudents = students.filter(s => s.group_id === g.id);
      const grpStudentIds = new Set(grpStudents.map(s => s.id));
      return { scopeId: g.id, scopeName: g.name, ...computeMetricsFor(currentYear.id, currentYear.name, currentYear.start_date, currentYear.is_current, grpStudents, grpStudentIds, null) };
    }).filter(g => g.activeCount > 0 || g.resultsCount > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, currentYear, students, finalResults, orders, contracts, publications, teacherProfiles, semesters]);

  const setTarget = useMutation({
    mutationFn: async (t: { metric_key: string; scope_type: string; faculty_id: string | null; department_id: string | null; academic_year_id: string; target_value: number }) => {
      const { error } = await fromStrategicTargets().upsert(t as never, { onConflict: "metric_key,scope_type,faculty_id,department_id,academic_year_id" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["si-targets"] }),
  });
  const deleteTarget = useMutation({
    mutationFn: async (id: string) => { const { error } = await fromStrategicTargets().delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["si-targets"] }),
  });

  const isLoading = academicYears.length === 0 && faculties.length === 0;

  return {
    isLoading, academicYears, faculties, departments, groups, currentYear,
    universityByYear, facultyByYear, departmentByYear, groupCurrentYear,
    targets, setTarget, deleteTarget,
    hasResearchData: publications.length > 0,
    targetsTableMissing,
  };
}
