import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

/**
 * useRatingPeriodsData — манбаи ягонаи маълумот барои ҳарду системаи
 * давраҳои рейтинг: CRUD-и Декан/Муовини декан/Super Admin (RatingPeriodsPage)
 * ва Executive Rating Monitoring Center-и Ректор (танҳо мушоҳида). Ҳарду
 * ин як маҷмӯи query-ро истифода мебаранд — на нусхаи алоҳида. Ҳисоби
 * сатҳи пуршавӣ то дараҷаи донишҷӯ воқеӣ аст: teacher_loads (универсуми
 * фан×гурӯҳ), students (интизорӣ), ratings (воқеӣ бо rating_period_id).
 */

export interface NamedProfile { first_name: string | null; last_name: string | null }
export interface Period {
  id: string; semester_id: string; kind: string; status: string; start_date: string | null; end_date: string | null;
  semester: { type: string; academic_year: { name: string } | null } | null;
  activator: NamedProfile | null; closer: NamedProfile | null;
}
interface TeacherLoadRow {
  id: string; teacher_id: string; subject_id: string; group_id: string; semester_id: string;
  subject: { name_tg: string; code: string; department_id: string | null; department: { name_tg: string; faculty_id: string; faculty: { name_tg: string } | null } | null } | null;
  group: { name: string; course: number } | null;
}
interface RatingRow { rating_period_id: string | null; student_id: string; subject_id: string; group_id: string }
interface ProfileLite { user_id: string; first_name: string | null; last_name: string | null }
interface StudentRow { id: string; student_id_number: string; group_id: string; profile: NamedProfile | null }

export interface MissingStudent { id: string; name: string; idNumber: string }
/** Синфи (фан×гурӯҳ) дар дохили як давра — воқеан ҳисобшуда, то сатҳи донишҷӯ. */
export interface ClassStat {
  key: string;
  subjectId: string; subjectName: string; subjectCode: string;
  departmentId: string | null; departmentName: string;
  facultyId: string | null; facultyName: string;
  groupId: string; groupName: string; course: number;
  teacherId: string; teacherName: string;
  expected: number; filled: number; missing: number; pct: number;
  missingStudents: MissingStudent[];
}
export interface PeriodStat {
  totalExpected: number; totalFilled: number; fillRate: number;
  classCount: number; incompleteCount: number; emptyCount: number; classes: ClassStat[];
}

export const fmtDate = (d?: string | null) => { if (!d) return "—"; try { return new Date(d).toLocaleDateString("tg-TJ", { day: "2-digit", month: "short", year: "numeric" }); } catch { return d; } };
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);
const fullName = (p: NamedProfile | null | undefined) => p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—") : "—";

export function useRatingPeriodsData() {
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-list"],
    queryFn: async (): Promise<{ id: string; type: string; academic_year: { name: string } | null }[]> => {
      const { data } = await supabase.from("semesters").select("id, type, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(10);
      return (data ?? []) as unknown as { id: string; type: string; academic_year: { name: string } | null }[];
    },
  });

  const { data: periods = [], isLoading: periodsLoading, refetch: refetchPeriods } = useQuery({
    queryKey: ["rating-periods"],
    queryFn: async (): Promise<Period[]> => {
      // Эзоҳ: activated_by/closed_by воқеан ба auth.users ишора мекунанд —
      // FK-и номдор ба profiles дар баъзе муҳитҳо ҳанӯз зинда нест (санҷида
      // шуд бевосита бо REST), аз ин рӯ профилҳоро алоҳида merge мекунем.
      const { data, error } = await supabase.from("rating_periods")
        .select("*, semester:semesters(type, academic_year:academic_years(name))")
        .order("start_date", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as unknown as (Period & { activated_by: string | null; closed_by: string | null })[];
      const uids = [...new Set(rows.flatMap(r => [r.activated_by, r.closed_by]).filter((x): x is string => !!x))];
      let profiles: (NamedProfile & { user_id: string })[] = [];
      if (uids.length) {
        const { data: pd } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", uids);
        profiles = (pd ?? []) as (NamedProfile & { user_id: string })[];
      }
      return rows.map(r => ({
        ...r,
        activator: r.activated_by ? profiles.find(p => p.user_id === r.activated_by) ?? null : null,
        closer: r.closed_by ? profiles.find(p => p.user_id === r.closed_by) ?? null : null,
      }));
    },
  });

  const semesterIds = useMemo(() => [...new Set(periods.map(p => p.semester_id).filter(Boolean))], [periods]);
  const periodIds = useMemo(() => periods.map(p => p.id), [periods]);

  /* ── Фарогирӣ: teacher_loads-и семестрҳои дар рӯйхат буда — универсуми воқеии Faculty→Department→Subject→Teacher→Group ── */
  const { data: teacherLoads = [], isLoading: loadsLoading } = useQuery({
    queryKey: ["rp-teacher-loads", semesterIds.join(",")],
    enabled: semesterIds.length > 0,
    queryFn: async (): Promise<TeacherLoadRow[]> => {
      const { data } = await supabase.from("teacher_loads")
        .select("id, teacher_id, subject_id, group_id, semester_id, subject:subjects(name_tg, code, department_id, department:departments(name_tg, faculty_id, faculty:faculties(name_tg))), group:groups(name, course)")
        .in("semester_id", semesterIds);
      return (data ?? []) as unknown as TeacherLoadRow[];
    },
  });

  /* ── Донишҷӯёни фаъол дар ҳар гурӯҳ, бо ном — барои интизорӣ ва рӯйхати "нопурра" ── */
  const groupIds = useMemo(() => [...new Set(teacherLoads.map(l => l.group_id))], [teacherLoads]);
  const { data: activeStudents = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["rp-active-students", groupIds.join(",")],
    enabled: groupIds.length > 0,
    queryFn: async (): Promise<StudentRow[]> => {
      const { data } = await supabase.from("students")
        .select("id, student_id_number, group_id, profile:profiles!students_profile_fkey(first_name,last_name)")
        .in("group_id", groupIds).eq("status", "active").is("deleted_at", null);
      return (data ?? []) as unknown as StudentRow[];
    },
  });

  /* ── Сабтҳои воқеии рейтинг барои давраҳои дар рӯйхат буда ── */
  const { data: ratings = [], isLoading: ratingsLoading } = useQuery({
    queryKey: ["rp-ratings", periodIds.join(",")],
    enabled: periodIds.length > 0,
    queryFn: async (): Promise<RatingRow[]> => {
      const { data } = await supabase.from("ratings").select("rating_period_id, student_id, subject_id, group_id").in("rating_period_id", periodIds);
      return (data ?? []) as RatingRow[];
    },
  });

  /* ── Номи омӯзгорон (teacher_id → auth.users, бе FK ба profiles — merge-и дастӣ) ── */
  const teacherIds = useMemo(() => [...new Set(teacherLoads.map(l => l.teacher_id).filter(Boolean))], [teacherLoads]);
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["rp-teacher-profiles", teacherIds.join(",")],
    enabled: teacherIds.length > 0,
    queryFn: async (): Promise<ProfileLite[]> => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
      return (data ?? []) as ProfileLite[];
    },
  });
  const teacherName = (uid: string) => {
    const p = teacherProfiles.find(x => x.user_id === uid);
    return p ? (fullName(p)) : "—";
  };

  const studentsByGroup = useMemo(() => {
    const m = new Map<string, MissingStudent[]>();
    activeStudents.forEach(s => {
      const arr = m.get(s.group_id) ?? [];
      arr.push({ id: s.id, name: fullName(s.profile), idNumber: s.student_id_number });
      m.set(s.group_id, arr);
    });
    return m;
  }, [activeStudents]);

  const statsByPeriod = useMemo(() => {
    const m = new Map<string, PeriodStat>();
    for (const p of periods) {
      const loadsForSemester = teacherLoads.filter(l => l.semester_id === p.semester_id);
      const ratingsForPeriod = ratings.filter(r => r.rating_period_id === p.id);
      const filledSets = new Map<string, Set<string>>();
      ratingsForPeriod.forEach(r => {
        const key = `${r.subject_id}|${r.group_id}`;
        if (!filledSets.has(key)) filledSets.set(key, new Set());
        filledSets.get(key)!.add(r.student_id);
      });
      const classes: ClassStat[] = loadsForSemester.map(l => {
        const key = `${l.subject_id}|${l.group_id}`;
        const groupStudents = studentsByGroup.get(l.group_id) ?? [];
        const filledSet = filledSets.get(key) ?? new Set<string>();
        const expected = groupStudents.length;
        const filled = groupStudents.filter(s => filledSet.has(s.id)).length;
        return {
          key,
          subjectId: l.subject_id, subjectName: l.subject?.name_tg ?? "—", subjectCode: l.subject?.code ?? "",
          departmentId: l.subject?.department_id ?? null, departmentName: l.subject?.department?.name_tg ?? "Кафедраи муайяннашуда",
          facultyId: l.subject?.department?.faculty_id ?? null, facultyName: l.subject?.department?.faculty?.name_tg ?? "Факултети муайяннашуда",
          groupId: l.group_id, groupName: l.group?.name ?? "—", course: l.group?.course ?? 0,
          teacherId: l.teacher_id, teacherName: teacherName(l.teacher_id),
          expected, filled, missing: Math.max(0, expected - filled),
          pct: expected > 0 ? Math.round((filled / expected) * 100) : 0,
          missingStudents: groupStudents.filter(s => !filledSet.has(s.id)),
        };
      });
      const totalExpected = classes.reduce((s, c) => s + c.expected, 0);
      const totalFilled = classes.reduce((s, c) => s + c.filled, 0);
      m.set(p.id, {
        totalExpected, totalFilled,
        fillRate: totalExpected > 0 ? (totalFilled / totalExpected) * 100 : 0,
        classCount: classes.length,
        incompleteCount: classes.filter(c => c.expected > 0 && c.filled > 0 && c.filled < c.expected).length,
        emptyCount: classes.filter(c => c.expected > 0 && c.filled === 0).length,
        classes: classes.sort((a, b) => a.pct - b.pct),
      });
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periods, teacherLoads, ratings, studentsByGroup, teacherProfiles]);

  const isOverdue = (p: Period) => p.status === "active" && !!p.end_date && daysBetween(new Date(p.end_date), new Date()) > 0;

  const isLoading = periodsLoading || loadsLoading || studentsLoading || ratingsLoading;
  const refetchAll = () => { refetchPeriods(); };

  return { periods, semesters, statsByPeriod, isOverdue, isLoading, refetchAll };
}
