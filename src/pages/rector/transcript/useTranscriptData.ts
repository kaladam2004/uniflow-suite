import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * useTranscriptData — манбаи ягонаи ҳақиқат барои Executive Academic
 * Transcript Center-и Ректор. Транскрипт аз transcripts/transcript_items
 * (ки танҳо ҳангоми пахши дастии "Create" пур мешавад) СОХТА НАМЕШАВАД —
 * он аз final_results (ки бо trigger-и recompute_final_result ҳамеша
 * тоза аст) якҷоя бо curriculum_subjects (кредит), exam_results/exams
 * (бозсупориҳо), student_orders (таърихи расмӣ) ва nb_records (Н/Б)
 * зинда ҳисоб карда мешавад — барои ҲАМАИ семестрҳо, ҳамаи солҳо, ҳамаи
 * ҳолатҳо, аз рӯзи қабул то имрӯз.
 *
 * students.gpa/total_credits истифода НАМЕШАВАД — sync_student_gpa() дар
 * ягон trigger даъват намешавад, аз ин рӯ он бунёдан 0.00 мемонад.
 * GPA дар ин ҷо аз рӯи миқёси 5-хола (numeric_grade, ҳамон формулаи
 * расмии compute_numeric_grade), вазн бо кредит, зинда ҳисоб карда
 * мешавад.
 */

export interface NamedProfile { first_name: string | null; last_name: string | null; middle_name: string | null; avatar_url: string | null }
const fullName = (p: NamedProfile | null | undefined) => p ? (`${p.last_name ?? ""} ${p.first_name ?? ""} ${p.middle_name ?? ""}`.replace(/\s+/g, " ").trim() || "—") : "—";

export interface RosterStudent {
  id: string; student_id_number: string; course: number; status: string;
  admission_year: number; study_form: string; funding_type: string;
  profile: NamedProfile | null;
  group: { id: string; name: string } | null;
  faculty: { id: string; name_tg: string } | null;
  department: { id: string; name_tg: string } | null;
}
export type RosterSortBy = "student_id_number" | "course" | "admission_year" | "status";
export interface RosterFilters {
  search: string; facultyId: string; departmentId: string; groupId: string;
  course: string; admissionYear: string; status: string;
  sortBy: RosterSortBy; sortAsc: boolean; page: number; pageSize: number;
}
const ROSTER_SELECT = "id, student_id_number, course, status, admission_year, study_form, funding_type, profile:profiles!students_profile_fkey(first_name,last_name,middle_name,avatar_url), group:groups(id,name), faculty:faculties(id,name_tg), department:departments(id,name_tg)";
const ROSTER_SELECT_INNER = ROSTER_SELECT.replace("profiles!students_profile_fkey", "profiles!students_profile_fkey!inner");

function applyRosterFilters<T>(q: T, f: RosterFilters): T {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = q as any;
  if (f.facultyId !== "all") query = query.eq("faculty_id", f.facultyId);
  if (f.departmentId !== "all") query = query.eq("department_id", f.departmentId);
  if (f.groupId !== "all") query = query.eq("group_id", f.groupId);
  if (f.course !== "all") query = query.eq("course", Number(f.course));
  if (f.admissionYear !== "all") query = query.eq("admission_year", Number(f.admissionYear));
  if (f.status !== "all") query = query.eq("status", f.status as never);
  return query;
}

export interface RosterResult { rows: RosterStudent[]; total: number }

export function useTranscriptRoster(f: RosterFilters) {
  return useQuery({
    queryKey: ["transcript-roster", f],
    queryFn: async (): Promise<RosterResult> => {
      const term = f.search.trim();
      if (!term) {
        let q = supabase.from("students").select(ROSTER_SELECT, { count: "exact" }).is("deleted_at", null);
        q = applyRosterFilters(q, f);
        q = q.order(f.sortBy, { ascending: f.sortAsc });
        const from = f.page * f.pageSize;
        q = q.range(from, from + f.pageSize - 1);
        const { data, error, count } = await q;
        if (error) throw error;
        return { rows: (data ?? []) as unknown as RosterStudent[], total: count ?? 0 };
      }
      // Ҷустуҷӯ: PostgREST ба як .or() иҷозат намедиҳад, ки сутуни ID-и сатҳи
      // боло (student_id_number) ва сутуни номи embed-шуда (profile.last_name)
      // якҷоя карда шавад — аз ин рӯ ду query-и алоҳида, баъд merge+dedupe.
      let byId = supabase.from("students").select(ROSTER_SELECT).is("deleted_at", null).ilike("student_id_number", `%${term}%`);
      byId = applyRosterFilters(byId, f);
      let byName = supabase.from("students").select(ROSTER_SELECT_INNER).is("deleted_at", null)
        .or(`last_name.ilike.%${term}%,first_name.ilike.%${term}%`, { referencedTable: "profile" });
      byName = applyRosterFilters(byName, f);
      const [{ data: idRows, error: idErr }, { data: nameRows, error: nameErr }] = await Promise.all([
        byId.order(f.sortBy, { ascending: f.sortAsc }).limit(200),
        byName.order(f.sortBy, { ascending: f.sortAsc }).limit(200),
      ]);
      if (idErr) throw idErr;
      if (nameErr) throw nameErr;
      const merged = new Map<string, RosterStudent>();
      [...(idRows ?? []), ...(nameRows ?? [])].forEach(r => merged.set((r as unknown as RosterStudent).id, r as unknown as RosterStudent));
      const all = [...merged.values()];
      const from = f.page * f.pageSize;
      return { rows: all.slice(from, from + f.pageSize), total: all.length };
    },
  });
}

export function useFacultyOptions() {
  return useQuery({
    queryKey: ["transcript-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });
}
export function useDepartmentOptions(facultyId: string) {
  return useQuery({
    queryKey: ["transcript-departments", facultyId],
    queryFn: async () => {
      let q = supabase.from("departments").select("id, name_tg").is("deleted_at", null).order("name_tg");
      if (facultyId !== "all") q = q.eq("faculty_id", facultyId);
      const { data } = await q;
      return data ?? [];
    },
  });
}
export function useGroupOptions(facultyId: string) {
  return useQuery({
    queryKey: ["transcript-groups", facultyId],
    queryFn: async () => {
      let q = supabase.from("groups").select("id, name").is("deleted_at", null).order("name");
      if (facultyId !== "all") q = q.eq("faculty_id", facultyId);
      const { data } = await q;
      return data ?? [];
    },
  });
}
export function useAdmissionYearOptions() {
  return useQuery({
    queryKey: ["transcript-admission-years"],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("admission_year").is("deleted_at", null).order("admission_year", { ascending: false }).limit(1000);
      return [...new Set((data ?? []).map(r => r.admission_year))].sort((a, b) => b - a);
    },
  });
}

/* ══════════════════════════════ Транскрипти пурраи як донишҷӯ ══════════════════════════════ */

interface StudentRow {
  id: string; user_id: string; student_id_number: string; course: number; status: string;
  admission_year: number; graduation_year: number | null; study_form: string; funding_type: string;
  education_level: string; specialty: string | null; citizenship: string | null; birth_date: string | null;
  social_category: string;
  profile: NamedProfile | null;
  group: { id: string; name: string; curator_id: string | null } | null;
  faculty: { id: string; name_tg: string } | null;
  department: { id: string; name_tg: string } | null;
}
interface FinalResultRow {
  id: string; student_id: string; subject_id: string; semester_id: string;
  r1_score: number | null; r2_score: number | null; exam_score: number | null; final_score: number | null;
  letter_grade: string | null; numeric_grade: number | null; verbal_label: string | null; is_passed: boolean | null;
  recalculated_count: number; recalculated_at: string | null; recalculated_by: string | null;
  subject: { id: string; name_tg: string; code: string } | null;
}
interface SemesterRow { id: string; type: string; start_date: string; end_date: string; exam_end: string | null; academic_year: { id: string; name: string } | null }
interface ExamResultRow { id: string; student_id: string; score: number | null; is_absent: boolean; created_at: string; exam: { session: string; subject_id: string; semester_id: string; exam_date: string | null } | null }
interface OrderRow { id: string; order_number: string | null; order_type: string; order_date: string | null; effective_date: string | null; reason: string | null; status: string; issued_at: string | null }
interface NbRow { subject_id: string; semester_id: string; is_nb: boolean; attendance_pct: number }
interface CurriculumSubjectRow { subject_id: string; semester_number: number; credits: number; exam_type: string }

export interface SemesterGroup {
  semesterId: string; label: string; type: string; academicYearName: string; startDate: string; ordinal: number;
  rows: TranscriptRow[];
  semesterWeightedSum: number; semesterCredits: number; semesterAvg: number | null;
  creditsEarned: number;
}
export interface TranscriptRow {
  subjectId: string; subjectName: string; subjectCode: string;
  credits: number | null; examType: string | null;
  r1: number | null; r2: number | null; exam: number | null; final: number | null;
  letter: string | null; numeric: number | null; verbal: string | null;
  isPassed: boolean | null; isNb: boolean;
  retakes: { session: string; score: number | null; isAbsent: boolean; date: string | null }[];
  wasCorrected: boolean; correctedAt: string | null;
}

export interface TranscriptData {
  student: StudentRow;
  semesters: SemesterGroup[];
  cumulativeGpa: number | null;
  cumulativeCreditsAttempted: number;
  cumulativeCreditsEarned: number;
  debtRows: { semesterLabel: string; row: TranscriptRow }[];
  retakeRows: { semesterLabel: string; row: TranscriptRow }[];
  orders: OrderRow[];
  correctionRows: { semesterLabel: string; row: TranscriptRow }[];
}

export function useStudentTranscript(studentId: string | null) {
  const { data: student, isLoading: studentLoading } = useQuery({
    queryKey: ["transcript-student", studentId],
    queryFn: async (): Promise<StudentRow | null> => {
      const { data, error } = await supabase.from("students")
        .select(`id, user_id, student_id_number, course, status, admission_year, graduation_year, study_form, funding_type,
          education_level, specialty, citizenship, birth_date, social_category,
          profile:profiles!students_profile_fkey(first_name,last_name,middle_name,avatar_url),
          group:groups(id,name,curator_id), faculty:faculties(id,name_tg), department:departments(id,name_tg)`)
        .eq("id", studentId!).maybeSingle();
      if (error) throw error;
      return data as unknown as StudentRow | null;
    },
    enabled: !!studentId,
  });

  const { data: finalResults = [], isLoading: frLoading } = useQuery({
    queryKey: ["transcript-final-results", studentId],
    queryFn: async (): Promise<FinalResultRow[]> => {
      const { data, error } = await supabase.from("final_results")
        .select("id, student_id, subject_id, semester_id, r1_score, r2_score, exam_score, final_score, letter_grade, numeric_grade, verbal_label, is_passed, recalculated_count, recalculated_at, recalculated_by, subject:subjects(id,name_tg,code)")
        .eq("student_id", studentId!);
      if (error) throw error;
      return (data ?? []) as unknown as FinalResultRow[];
    },
    enabled: !!studentId,
  });

  const semesterIds = useMemo(() => [...new Set(finalResults.map(r => r.semester_id))], [finalResults]);
  const { data: semesters = [] } = useQuery({
    queryKey: ["transcript-semesters", semesterIds.join(",")],
    queryFn: async (): Promise<SemesterRow[]> => {
      const { data } = await supabase.from("semesters").select("id, type, start_date, end_date, exam_end, academic_year:academic_years(id,name)").in("id", semesterIds);
      return (data ?? []) as unknown as SemesterRow[];
    },
    enabled: semesterIds.length > 0,
  });

  const { data: examResults = [] } = useQuery({
    queryKey: ["transcript-exam-results", studentId],
    queryFn: async (): Promise<ExamResultRow[]> => {
      const { data, error } = await supabase.from("exam_results")
        .select("id, student_id, score, is_absent, created_at, exam:exams(session, subject_id, semester_id, exam_date)")
        .eq("student_id", studentId!).order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ExamResultRow[];
    },
    enabled: !!studentId,
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["transcript-orders", studentId],
    queryFn: async (): Promise<OrderRow[]> => {
      const { data } = await supabase.from("student_orders")
        .select("id, order_number, order_type, order_date, effective_date, reason, status, issued_at")
        .eq("student_id", studentId!).is("deleted_at", null).order("order_date", { ascending: true });
      return (data ?? []) as unknown as OrderRow[];
    },
    enabled: !!studentId,
  });

  const { data: nbRecords = [] } = useQuery({
    queryKey: ["transcript-nb", studentId],
    queryFn: async (): Promise<NbRow[]> => {
      const { data } = await supabase.from("nb_records").select("subject_id, semester_id, is_nb, attendance_pct").eq("student_id", studentId!).eq("is_nb", true);
      return (data ?? []) as unknown as NbRow[];
    },
    enabled: !!studentId,
  });

  /* ── Кредит: беҳтарин мутобиқат бо curriculum_plans (факултет+шакли таҳсил+соли қабул) ── */
  const { data: curriculumPlanIds = [] } = useQuery({
    queryKey: ["transcript-cp-ids", student?.faculty?.id, student?.study_form, student?.admission_year],
    queryFn: async (): Promise<string[]> => {
      const { data } = await supabase.from("curriculum_plans").select("id")
        .eq("faculty_id", student!.faculty!.id).eq("study_form", student!.study_form as never).eq("admission_year", student!.admission_year)
        .is("deleted_at", null);
      return (data ?? []).map(p => p.id);
    },
    enabled: !!student?.faculty?.id,
  });
  const { data: curriculumSubjects = [] } = useQuery({
    queryKey: ["transcript-cs", curriculumPlanIds.join(",")],
    queryFn: async (): Promise<CurriculumSubjectRow[]> => {
      const { data } = await supabase.from("curriculum_subjects").select("subject_id, semester_number, credits, exam_type").in("curriculum_plan_id", curriculumPlanIds);
      return (data ?? []) as unknown as CurriculumSubjectRow[];
    },
    enabled: curriculumPlanIds.length > 0,
  });

  const data: TranscriptData | null = useMemo(() => {
    if (!student) return null;
    const semMap = new Map(semesters.map(s => [s.id, s]));
    const orderedSemIds = [...semesterIds].sort((a, b) => (semMap.get(a)?.start_date ?? "").localeCompare(semMap.get(b)?.start_date ?? ""));

    /* semester_number-и шахсии донишҷӯ (1,2,3...) барои ҷустуҷӯи кредит */
    const semOrdinal = new Map(orderedSemIds.map((id, i) => [id, i + 1]));
    const csBySemesterAndSubject = new Map<string, number>();
    const csExamType = new Map<string, string>();
    curriculumSubjects.forEach(cs => {
      csBySemesterAndSubject.set(`${cs.semester_number}|${cs.subject_id}`, cs.credits);
      csExamType.set(`${cs.semester_number}|${cs.subject_id}`, cs.exam_type);
    });

    const retakesByKey = new Map<string, ExamResultRow[]>();
    examResults.forEach(er => {
      if (!er.exam) return;
      const key = `${er.exam.semester_id}|${er.exam.subject_id}`;
      if (!retakesByKey.has(key)) retakesByKey.set(key, []);
      retakesByKey.get(key)!.push(er);
    });
    const nbByKey = new Set(nbRecords.map(n => `${n.semester_id}|${n.subject_id}`));

    const debtRows: TranscriptData["debtRows"] = [];
    const retakeRows: TranscriptData["retakeRows"] = [];
    const correctionRows: TranscriptData["correctionRows"] = [];

    let cumWeighted = 0, cumCredits = 0, cumCreditsEarned = 0;

    const semesterGroups: SemesterGroup[] = orderedSemIds.map(semId => {
      const sem = semMap.get(semId);
      const ordinal = semOrdinal.get(semId)!;
      const frRows = finalResults.filter(r => r.semester_id === semId);
      const rows: TranscriptRow[] = frRows.map(fr => {
        const csKey = `${ordinal}|${fr.subject_id}`;
        const credits = csBySemesterAndSubject.get(csKey) ?? null;
        const examType = csExamType.get(csKey) ?? null;
        const key = `${semId}|${fr.subject_id}`;
        const allAttempts = retakesByKey.get(key) ?? [];
        const retakes = allAttempts.filter(a => a.exam?.session !== "regular").map(a => ({
          session: a.exam!.session, score: a.score, isAbsent: a.is_absent, date: a.exam?.exam_date ?? null,
        }));
        const isNb = nbByKey.has(key);
        /* "Ислоҳ" танҳо вақте ҳисоб карда мешавад, ки тағйирот БАЪД аз
           анҷоми расмии семестр (imtihon/семестр) рух дода бошад — на
           ҳар recompute-и оддии дохили семестр (R1→R2→Имтиҳон худаш
           3-4 маротиба recalculated_count-ро зиёд мекунад, ин воқеан
           ислоҳ нест). */
        const semesterClose = sem?.exam_end ?? sem?.end_date ?? null;
        const wasCorrected = fr.recalculated_count > 1 && !!fr.recalculated_at && !!semesterClose && fr.recalculated_at > `${semesterClose}T23:59:59`;
        const row: TranscriptRow = {
          subjectId: fr.subject_id, subjectName: fr.subject?.name_tg ?? "—", subjectCode: fr.subject?.code ?? "",
          credits, examType,
          r1: fr.r1_score, r2: fr.r2_score, exam: fr.exam_score, final: fr.final_score,
          letter: fr.letter_grade, numeric: fr.numeric_grade, verbal: fr.verbal_label,
          isPassed: fr.is_passed, isNb,
          retakes, wasCorrected, correctedAt: fr.recalculated_at,
        };
        if (row.isPassed === false || (row.final == null && (row.r1 != null || row.r2 != null || row.exam != null))) {
          debtRows.push({ semesterLabel: `${sem?.type ?? ""} ${sem?.academic_year?.name ?? ""}`, row });
        }
        if (retakes.length > 0) retakeRows.push({ semesterLabel: `${sem?.type ?? ""} ${sem?.academic_year?.name ?? ""}`, row });
        if (wasCorrected) correctionRows.push({ semesterLabel: `${sem?.type ?? ""} ${sem?.academic_year?.name ?? ""}`, row });
        return row;
      }).sort((a, b) => a.subjectName.localeCompare(b.subjectName));

      let semWeighted = 0, semCredits = 0, semCreditsEarned = 0;
      rows.forEach(r => {
        if (r.credits != null && r.numeric != null) { semWeighted += r.numeric * r.credits; semCredits += r.credits; }
        if (r.credits != null && r.isPassed) semCreditsEarned += r.credits;
      });
      cumWeighted += semWeighted; cumCredits += semCredits; cumCreditsEarned += semCreditsEarned;

      return {
        semesterId: semId, label: sem ? `${sem.type} ${sem.academic_year?.name ?? ""}` : "—",
        type: sem?.type ?? "—", academicYearName: sem?.academic_year?.name ?? "—", startDate: sem?.start_date ?? "",
        ordinal, rows,
        semesterWeightedSum: semWeighted, semesterCredits: semCredits,
        semesterAvg: semCredits > 0 ? +(semWeighted / semCredits).toFixed(2) : null,
        creditsEarned: semCreditsEarned,
      };
    });

    return {
      student, semesters: semesterGroups,
      cumulativeGpa: cumCredits > 0 ? +(cumWeighted / cumCredits).toFixed(2) : null,
      cumulativeCreditsAttempted: cumCredits, cumulativeCreditsEarned: cumCreditsEarned,
      debtRows, retakeRows, orders, correctionRows,
    };
  }, [student, semesters, semesterIds, finalResults, examResults, orders, nbRecords, curriculumSubjects]);

  const isLoading = studentLoading || frLoading;
  return { data, isLoading };
}

export { fullName };
