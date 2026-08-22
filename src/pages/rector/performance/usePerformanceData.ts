import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  SemesterOpt, ResultRow, FacultyLite, DepartmentLite, GroupLite, StudentLite,
} from "./types";
import { computeTrend, linearForecastNext } from "./helpers";

export interface LoadRow { teacher_id: string; subject_id: string; group_id: string; lecture_hours: number; seminar_hours: number; lab_hours: number }
export interface SubjectLite { id: string; code: string; name_tg: string; department_id: string | null }
export interface TeacherProfileLite {
  id: string; user_id: string; department_id: string | null; faculty_id: string | null;
  academic_degree: string; is_full_time: boolean; weekly_hours_limit: number;
}
export interface OrderRow { id: string; student_id: string; order_type: string; status: string; order_date: string | null; issued_at: string | null }
export interface ContractRow { id: string; student_id: string; academic_year_id: string; amount: number; paid_amount: number; balance_amount: number; status: string }
export interface AcademicYearLite { id: string; name: string; is_current: boolean; start_date: string }
export interface RiskAlertRow { id: string; student_id: string; risk_level: string; is_resolved: boolean; created_at: string; resolved_at: string | null }
export interface RiskScoreRow { student_id: string; composite_score: number; risk_level: string; attendance_score: number; rating_score: number; exam_score_val: number }
export interface CurriculumPlanRow { id: string; faculty_id: string; status: string; created_at: string }
export interface ExamRow { semester_id: string; session: string; group_id: string }
export interface ProfileLite { user_id: string; first_name: string | null; last_name: string | null; email: string | null }

/* ══════════════════════════════════════════════════════════════════════
   Ҳадафи ин hook: як маротиба тамоми маълумоти воқеии заруриро барои
   ҳамаи 6 pillar боргирӣ ва харитаҳои муштараки заруриро тайёр кунад.
   Ҳисоби хосси ҳар pillar (когорта, teacher perf, аудити молиявӣ...)
   дар худи компоненти pillar анҷом мешавад — на дар ин ҷо.
   ══════════════════════════════════════════════════════════════════════ */
export function usePerformanceData() {
  const [referenceSemesterId, setReferenceSemesterId] = useState<string | null>(null);

  const semQ = useQuery({
    queryKey: ["perf-semesters"],
    queryFn: async (): Promise<SemesterOpt[]> => {
      const { data } = await supabase.from("semesters")
        .select("id, type, start_date, end_date, is_current, academic_year:academic_years(name)")
        .order("start_date", { ascending: false }).limit(8);
      return ((data ?? []) as unknown as { id: string; type: string; start_date: string; end_date: string; is_current: boolean; academic_year: { name: string } | null }[])
        .map(s => ({ id: s.id, type: s.type, start_date: s.start_date, end_date: s.end_date, isCurrent: s.is_current, yearName: s.academic_year?.name ?? "" }))
        .reverse();
    },
  });
  const semesters = useMemo(() => semQ.data ?? [], [semQ.data]);
  const semIds = useMemo(() => semesters.map(s => s.id), [semesters]);

  const orgQ = useQuery({
    queryKey: ["perf-org"],
    queryFn: async () => {
      const [fac, dep, grp, stu] = await Promise.all([
        supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("name_tg"),
        supabase.from("departments").select("id, code, name_tg, faculty_id").is("deleted_at", null),
        supabase.from("groups").select("id, code, name, course, faculty_id").is("deleted_at", null).eq("is_active", true),
        supabase.from("students").select("id, group_id, faculty_id, status, admission_year, funding_type").is("deleted_at", null).limit(20000),
      ]);
      return {
        faculties: (fac.data ?? []) as FacultyLite[],
        departments: (dep.data ?? []) as DepartmentLite[],
        groups: (grp.data ?? []) as GroupLite[],
        students: (stu.data ?? []) as StudentLite[],
      };
    },
  });
  const org = orgQ.data;

  const resultsQ = useQuery({
    queryKey: ["perf-results", semIds.join(",")],
    enabled: semIds.length > 0,
    queryFn: async (): Promise<ResultRow[]> => {
      const { data } = await supabase.from("final_results")
        .select("student_id, subject_id, semester_id, final_score, is_passed")
        .not("final_score", "is", null).in("semester_id", semIds).limit(40000);
      return (data ?? []) as unknown as ResultRow[];
    },
  });
  const results = useMemo(() => resultsQ.data ?? [], [resultsQ.data]);

  const examsQ = useQuery({
    queryKey: ["perf-exams", semIds.join(",")],
    enabled: semIds.length > 0,
    queryFn: async (): Promise<ExamRow[]> => {
      const { data } = await supabase.from("exams").select("semester_id, session, group_id").in("semester_id", semIds).limit(20000);
      return (data ?? []) as ExamRow[];
    },
  });
  const exams = useMemo(() => examsQ.data ?? [], [examsQ.data]);

  const curriculumQ = useQuery({
    queryKey: ["perf-curriculum"],
    queryFn: async (): Promise<CurriculumPlanRow[]> => {
      const { data } = await supabase.from("curriculum_plans").select("id, faculty_id, status, created_at").is("deleted_at", null);
      return (data ?? []) as CurriculumPlanRow[];
    },
  });
  const curriculumPlans = useMemo(() => curriculumQ.data ?? [], [curriculumQ.data]);

  const riskAlertsQ = useQuery({
    queryKey: ["perf-risk-alerts-all"],
    queryFn: async (): Promise<RiskAlertRow[]> => {
      const { data } = await supabase.from("risk_alerts").select("id, student_id, risk_level, is_resolved, created_at, resolved_at").limit(20000);
      return (data ?? []) as RiskAlertRow[];
    },
  });
  const riskAlertsAll = useMemo(() => riskAlertsQ.data ?? [], [riskAlertsQ.data]);
  const riskAlerts = useMemo(() => riskAlertsAll.filter(r => !r.is_resolved), [riskAlertsAll]);

  const riskScoresQ = useQuery({
    queryKey: ["perf-risk-scores", referenceSemesterId],
    enabled: !!referenceSemesterId,
    queryFn: async (): Promise<RiskScoreRow[]> => {
      const { data } = await supabase.from("risk_scores")
        .select("student_id, composite_score, risk_level, attendance_score, rating_score, exam_score_val")
        .eq("semester_id", referenceSemesterId!);
      return (data ?? []) as RiskScoreRow[];
    },
  });
  const riskScores = useMemo(() => riskScoresQ.data ?? [], [riskScoresQ.data]);

  const loadQ = useQuery({
    queryKey: ["perf-loads", referenceSemesterId],
    enabled: !!referenceSemesterId,
    queryFn: async () => {
      const [loads, subs] = await Promise.all([
        supabase.from("teacher_loads")
          .select("teacher_id, subject_id, group_id, lecture_hours, seminar_hours, lab_hours")
          .eq("semester_id", referenceSemesterId!),
        supabase.from("subjects").select("id, code, name_tg, department_id").is("deleted_at", null),
      ]);
      const teacherIds = [...new Set((loads.data ?? []).map(l => l.teacher_id))];
      let profiles: ProfileLite[] = [];
      if (teacherIds.length) {
        const { data } = await supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", teacherIds);
        profiles = data ?? [];
      }
      return { loads: (loads.data ?? []) as LoadRow[], subjects: (subs.data ?? []) as SubjectLite[], profiles };
    },
  });

  const teacherProfilesQ = useQuery({
    queryKey: ["perf-teacher-profiles"],
    queryFn: async (): Promise<TeacherProfileLite[]> => {
      const { data } = await supabase.from("teacher_profiles")
        .select("id, user_id, department_id, faculty_id, academic_degree, is_full_time, weekly_hours_limit")
        .is("deleted_at", null);
      return (data ?? []) as TeacherProfileLite[];
    },
  });
  const teacherProfiles = useMemo(() => teacherProfilesQ.data ?? [], [teacherProfilesQ.data]);

  const headDeptQ = useQuery({
    queryKey: ["perf-head-of-dept"],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("user_id, department_id")
        .eq("role", "head_of_department").is("revoked_at", null).not("department_id", "is", null);
      return data ?? [];
    },
  });
  const headOfDeptRows = useMemo(() => headDeptQ.data ?? [], [headDeptQ.data]);

  const attendanceQ = useQuery({
    queryKey: ["perf-attendance", referenceSemesterId],
    enabled: !!referenceSemesterId,
    queryFn: async () => {
      const sem = semesters.find(s => s.id === referenceSemesterId);
      if (!sem) return [];
      const { data } = await supabase.from("attendance")
        .select("student_id, status, lesson_instances!inner(lesson_date)")
        .gte("lesson_instances.lesson_date", sem.start_date)
        .lte("lesson_instances.lesson_date", sem.end_date)
        .limit(50000);
      return (data ?? []) as unknown as { student_id: string; status: string }[];
    },
  });
  const attendance = useMemo(() => attendanceQ.data ?? [], [attendanceQ.data]);

  const ordersQ = useQuery({
    queryKey: ["perf-orders"],
    queryFn: async (): Promise<OrderRow[]> => {
      const { data, error } = await supabase.from("student_orders")
        .select("id, student_id, order_type, status, order_date, issued_at")
        .is("deleted_at", null).limit(10000);
      if (error) return [];
      return (data ?? []) as unknown as OrderRow[];
    },
  });
  const studentOrders = useMemo(() => ordersQ.data ?? [], [ordersQ.data]);

  const academicYearsQ = useQuery({
    queryKey: ["perf-academic-years"],
    queryFn: async (): Promise<AcademicYearLite[]> => {
      const { data } = await supabase.from("academic_years").select("id, name, is_current, start_date").order("start_date", { ascending: false }).limit(6);
      return (data ?? []) as AcademicYearLite[];
    },
  });
  const academicYears = useMemo(() => [...(academicYearsQ.data ?? [])].reverse(), [academicYearsQ.data]);

  const contractsQ = useQuery({
    queryKey: ["perf-contracts"],
    queryFn: async (): Promise<ContractRow[]> => {
      const { data } = await supabase.from("student_contracts")
        .select("id, student_id, academic_year_id, amount, paid_amount, balance_amount, status")
        .is("deleted_at", null).limit(20000);
      return (data ?? []) as ContractRow[];
    },
  });
  const contracts = useMemo(() => contractsQ.data ?? [], [contractsQ.data]);

  const loading = semQ.isLoading || orgQ.isLoading || resultsQ.isLoading;

  /* ── Семестри референсро худкорона муайян мекунад ── */
  useEffect(() => {
    if (referenceSemesterId || !semesters.length || !resultsQ.data) return;
    const withData = [...semesters].reverse().find(s => resultsQ.data!.some(r => r.semester_id === s.id));
    setReferenceSemesterId(withData?.id ?? semesters[semesters.length - 1]?.id ?? null);
  }, [semesters, resultsQ.data, referenceSemesterId]);

  const refIdx = semesters.findIndex(s => s.id === referenceSemesterId);
  const refSemester = refIdx >= 0 ? semesters[refIdx] : null;
  const prevSemesterId = refIdx > 0 ? semesters[refIdx - 1].id : null;

  const studentMap = useMemo(() => {
    const m = new Map<string, StudentLite>();
    (org?.students ?? []).forEach(s => m.set(s.id, s));
    return m;
  }, [org]);
  const studentGroupMap = useMemo(() => {
    const m = new Map<string, string>();
    (org?.students ?? []).forEach(s => m.set(s.id, s.group_id));
    return m;
  }, [org]);

  const resultsRef = useMemo(() => results.filter(r => r.semester_id === referenceSemesterId), [results, referenceSemesterId]);
  const resultsPrev = useMemo(() => prevSemesterId ? results.filter(r => r.semester_id === prevSemesterId) : [], [results, prevSemesterId]);

  const scoreByStudentRef = useMemo(() => {
    const m = new Map<string, number[]>();
    resultsRef.forEach(r => { const a = m.get(r.student_id) ?? []; a.push(Number(r.final_score)); m.set(r.student_id, a); });
    return m;
  }, [resultsRef]);
  const passByStudentRef = useMemo(() => {
    const m = new Map<string, { p: number; t: number }>();
    resultsRef.forEach(r => { const c = m.get(r.student_id) ?? { p: 0, t: 0 }; c.t++; if (r.is_passed) c.p++; m.set(r.student_id, c); });
    return m;
  }, [resultsRef]);
  const scoreByStudentPrev = useMemo(() => {
    const m = new Map<string, number[]>();
    resultsPrev.forEach(r => { const a = m.get(r.student_id) ?? []; a.push(Number(r.final_score)); m.set(r.student_id, a); });
    return m;
  }, [resultsPrev]);
  const resultsBySubjectRef = useMemo(() => {
    const m = new Map<string, ResultRow[]>();
    resultsRef.forEach(r => { const a = m.get(r.subject_id) ?? []; a.push(r); m.set(r.subject_id, a); });
    return m;
  }, [resultsRef]);
  const attendanceByStudent = useMemo(() => {
    const m = new Map<string, { present: number; total: number }>();
    attendance.forEach(a => { const c = m.get(a.student_id) ?? { present: 0, total: 0 }; c.total++; if (a.status === "present") c.present++; m.set(a.student_id, c); });
    return m;
  }, [attendance]);
  const riskAlertsByStudent = useMemo(() => {
    const m = new Map<string, number>();
    riskAlerts.forEach(r => m.set(r.student_id, (m.get(r.student_id) ?? 0) + 1));
    return m;
  }, [riskAlerts]);
  const riskLevelByStudent = useMemo(() => {
    const m = new Map<string, string>();
    riskScores.forEach(r => m.set(r.student_id, r.risk_level));
    return m;
  }, [riskScores]);

  const trendPoints = useMemo(() => computeTrend(results, semesters), [results, semesters]);
  const forecastValue = useMemo(() => linearForecastNext(trendPoints.map(p => ({ x: p.x, y: p.avgScore }))), [trendPoints]);

  return {
    loading,
    semesters, referenceSemesterId, setReferenceSemesterId, refSemester, prevSemesterId,
    org, studentMap, studentGroupMap,
    results, resultsRef, resultsPrev, scoreByStudentRef, passByStudentRef, scoreByStudentPrev, resultsBySubjectRef,
    exams, curriculumPlans,
    attendance, attendanceByStudent,
    riskAlertsAll, riskAlerts, riskAlertsByStudent, riskScores, riskLevelByStudent,
    loadData: loadQ.data, teacherProfiles, headOfDeptRows,
    studentOrders, academicYears, contracts,
    trendPoints, forecastValue,
  };
}
export type PerformanceData = ReturnType<typeof usePerformanceData>;
