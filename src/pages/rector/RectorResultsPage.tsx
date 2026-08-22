/**
 * RectorResultsPage — клони read-only-и Final Results Control Center
 * (/super-admin/results), бо ҳамон meъморӣ, компонентҳо, business logic
 * ва data source (final_results, students, groups, faculties, subjects,
 * teacher_loads). Фарқи ягона: 100% мушоҳида — бе Create/Edit/Delete/
 * Publish/Approve/Import/Export/Print/AI-card, бо drill-down-и амиқтар
 * (Факултет → Кафедра → Гурӯҳ → Фан → Устод → Донишҷӯ) ки ба
 * профилҳои аллакай сохташуда мебарад.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Award, Search, TrendingUp, BookOpen, Star, CheckCircle2, XCircle,
  X, Eye, BarChart3, Users, Activity, GraduationCap, Building2,
  AlertTriangle, ChevronRight, Target, ExternalLink, Layers, UserCheck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useEnumLabels } from "@/lib/enums";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

/* ─── Grade system (ҳамон системаи /super-admin/results) ─── */
const GRADE_CFG: Record<string, { color: string; bg: string; border: string }> = {
  A: { color: "hsl(221 83% 53%)", bg: "hsl(221 83% 53% / 0.10)", border: "hsl(221 83% 53% / 0.25)" },
  B: { color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.10)", border: "hsl(142 71% 45% / 0.25)" },
  C: { color: "hsl(262 83% 46%)", bg: "hsl(262 83% 58% / 0.10)", border: "hsl(262 83% 58% / 0.25)" },
  D: { color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.10)",  border: "hsl(38 92% 44% / 0.25)" },
  F: { color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.10)",   border: "hsl(0 84% 52% / 0.25)" },
};
const GRADE_LEGEND = [
  { g: "A", range: "90–100", label: "Аъло"   },
  { g: "B", range: "76–89",  label: "Хуб"    },
  { g: "C", range: "70–75",  label: "Қонеъ"  },
  { g: "D", range: "50–69",  label: "Заиф"   },
  { g: "F", range: "0–49",   label: "Норасо" },
];
const GRADE_KEYS = ["A", "B", "C", "D", "F"] as const;

function gs(grade?: string | null) {
  if (!grade) return { color: "hsl(var(--muted-foreground)/0.35)", bg: "transparent", border: "transparent" };
  return GRADE_CFG[grade[0].toUpperCase()] ?? { color: "hsl(var(--muted-foreground))", bg: "transparent", border: "transparent" };
}
function scoreGrade(v: number): string {
  if (v >= 90) return "A"; if (v >= 76) return "B"; if (v >= 70) return "C"; if (v >= 50) return "D"; return "F";
}
function sInit(p: { first_name?: string | null; last_name?: string | null } | null | undefined) {
  return `${(p?.last_name?.[0] ?? "").toUpperCase()}${(p?.first_name?.[0] ?? "").toUpperCase()}`;
}
function relTime(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins} дақ. пеш`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} соат пеш`;
  return `${Math.floor(hrs / 24)} рӯз пеш`;
}

/* ─── Types ─── */
interface SemesterRow { id: string; type: string; is_current: boolean }
interface FacultyRow { id: string; name_tg: string }
interface DepartmentRow { id: string; name_tg: string; faculty_id: string }
interface GroupRow { id: string; name: string; code: string; faculty_id: string }
interface SubjectRow { id: string; code: string; name_tg: string; name_ru?: string; department_id: string | null }
interface ProfileLite { first_name: string | null; last_name: string | null; avatar_url?: string | null }
interface StudentRow { id: string; group_id: string; student_id_number: string; profile: ProfileLite | null }
interface FinalResultRow {
  student_id: string; subject_id: string; final_score: number | null; letter_grade: string | null;
  updated_at?: string; r1_score?: number | null; r2_score?: number | null; exam_score?: number | null;
}
interface TeacherLoadRow { teacher_id: string; subject_id: string; group_id: string }
interface TeacherProfileLite { user_id: string; first_name: string | null; last_name: string | null }

type TabKey = "all" | "passed" | "failed" | "at_risk" | "top";

/* ══════════════════════════════════════════════════════════════════════ */
export default function RectorResultsPage() {
  const navigate = useNavigate();
  const labels = useEnumLabels();

  const [semesterId,    setSemesterId]    = useState("current");
  const [facultyId,     setFacultyId]     = useState("all");
  const [groupId,       setGroupId]       = useState("");
  const [search,        setSearch]        = useState("");
  const [tab,           setTab]           = useState<TabKey>("all");
  const [filterGrade,   setFilterGrade]   = useState("all");
  const [detailStudent, setDetailStudent] = useState<{ student: StudentRow; results: Record<string, FinalResultRow>; final_avg: number } | null>(null);

  /* ── Reference queries ── */
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-results-rector"],
    queryFn: async (): Promise<SemesterRow[]> => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false });
      return (data ?? []) as SemesterRow[];
    },
  });
  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-results-rector"],
    queryFn: async (): Promise<FacultyRow[]> => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return (data ?? []) as FacultyRow[];
    },
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["departments-results-rector"],
    queryFn: async (): Promise<DepartmentRow[]> => {
      const { data } = await supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null);
      return (data ?? []) as DepartmentRow[];
    },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["groups-results-rector", facultyId],
    queryFn: async (): Promise<GroupRow[]> => {
      let q = supabase.from("groups").select("id, name, code, faculty_id").is("deleted_at", null).eq("is_active", true).order("name");
      if (facultyId !== "all") q = q.eq("faculty_id", facultyId);
      const { data } = await q;
      return (data ?? []) as GroupRow[];
    },
  });

  /* Семестрҳое, ки натиҷаи воқеӣ доранд — то "Ҷорӣ" ба семестри холӣ ишора накунад */
  const { data: semIdsWithData } = useQuery({
    queryKey: ["semesters-with-results-rector"],
    queryFn: async (): Promise<Set<string>> => {
      const { data } = await supabase.from("final_results").select("semester_id").limit(5000);
      return new Set((data ?? []).map(r => r.semester_id));
    },
  });

  const selectedSemId = useMemo(() => {
    if (semesterId !== "current") return semesterId;
    if (!semIdsWithData) return semesters.find(s => s.is_current)?.id ?? semesters[0]?.id;
    const current = semesters.find(s => s.is_current);
    if (current && semIdsWithData.has(current.id)) return current.id;
    return semesters.find(s => semIdsWithData.has(s.id))?.id ?? current?.id ?? semesters[0]?.id;
  }, [semesterId, semesters, semIdsWithData]);

  /* ── Overview data (ҳамеша боркунӣ мешавад — Ректор ҳамеша "admin view" мебинад) ── */
  const { data: ovData, isLoading: ovLoading } = useQuery({
    queryKey: ["results-overview-rector", selectedSemId],
    enabled: !!selectedSemId,
    queryFn: async () => {
      const { data: results } = await supabase
        .from("final_results")
        .select("student_id, subject_id, final_score, letter_grade, updated_at")
        .eq("semester_id", selectedSemId!);
      if (!results?.length) return null;

      const stuIds = [...new Set(results.map(r => r.student_id))];
      const { data: students } = await supabase
        .from("students")
        .select("id, group_id, student_id_number, profile:profiles(first_name, last_name, avatar_url)")
        .in("id", stuIds);

      const grpIds = [...new Set((students ?? []).map(s => s.group_id).filter(Boolean))] as string[];
      const { data: grps } = await supabase.from("groups").select("id, name, code, faculty_id").in("id", grpIds);

      const facIds = [...new Set((grps ?? []).map(g => g.faculty_id).filter(Boolean))] as string[];
      const { data: facs } = await supabase.from("faculties").select("id, name_tg").in("id", facIds);

      const subIds = [...new Set(results.map(r => r.subject_id).filter(Boolean))] as string[];
      const { data: subs } = subIds.length
        ? await supabase.from("subjects").select("id, code, name_tg, department_id").in("id", subIds.slice(0, 300))
        : { data: [] };

      const { data: loads } = await supabase
        .from("teacher_loads").select("teacher_id, subject_id, group_id")
        .eq("semester_id", selectedSemId!);
      const teacherIds = [...new Set((loads ?? []).map(l => l.teacher_id))];
      const { data: teacherProfiles } = teacherIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds)
        : { data: [] };

      return {
        results: (results ?? []) as FinalResultRow[],
        students: (students ?? []) as unknown as StudentRow[],
        groups: (grps ?? []) as GroupRow[],
        faculties: (facs ?? []) as FacultyRow[],
        subjects: (subs ?? []) as SubjectRow[],
        loads: (loads ?? []) as TeacherLoadRow[],
        teacherProfiles: (teacherProfiles ?? []) as TeacherProfileLite[],
      };
    },
  });

  /* ── Computed stats ── */
  const stats = useMemo(() => {
    if (!ovData) return null;
    const { results, students, groups: grps, faculties: facs, subjects: subs, loads, teacherProfiles } = ovData;

    const stuMap = new Map(students.map(s => [s.id, s]));
    const grpMap = new Map(grps.map(g => [g.id, g]));
    const facMap = new Map(facs.map(f => [f.id, f]));
    const subMap = new Map(subs.map(s => [s.id, s]));
    const deptMap = new Map(departments.map(d => [d.id, d]));
    const teacherProfMap = new Map(teacherProfiles.map(p => [p.user_id, p]));
    /* subject_id|group_id → teacher_id (ҳамон attribution-и воқеӣ, аз teacher_loads) */
    const teacherBySubjGroup = new Map(loads.map(l => [`${l.subject_id}|${l.group_id}`, l.teacher_id]));

    const activeIds = groupId ? new Set(students.filter(s => s.group_id === groupId).map(s => s.id)) : null;
    const fr = activeIds ? results.filter(r => activeIds.has(r.student_id)) : results;

    const byStu: Record<string, { scores: number[]; hasF: boolean; s: StudentRow | undefined; g: GroupRow | undefined; f: FacultyRow | undefined }> = {};
    fr.forEach(r => {
      if (!byStu[r.student_id]) {
        const s = stuMap.get(r.student_id);
        const g = s ? grpMap.get(s.group_id) : undefined;
        const f = g ? facMap.get(g.faculty_id) : undefined;
        byStu[r.student_id] = { scores: [], hasF: false, s, g, f };
      }
      if (r.final_score != null) byStu[r.student_id].scores.push(Number(r.final_score));
      if (r.letter_grade === "F" || (r.final_score != null && Number(r.final_score) < 50)) byStu[r.student_id].hasF = true;
    });

    const avgs = Object.entries(byStu).map(([id, d]) => ({
      id, avg: d.scores.length ? d.scores.reduce((a, b) => a + b, 0) / d.scores.length : 0,
      hasF: d.hasF, s: d.s, g: d.g, f: d.f,
    }));

    const dist: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    fr.forEach(r => { const k = r.letter_grade?.[0]?.toUpperCase(); if (k && dist[k] !== undefined) dist[k]++; });
    const distTotal = Object.values(dist).reduce((a, b) => a + b, 0);

    const scored = avgs.filter(a => a.avg > 0);
    const classAvg = scored.length ? scored.reduce((a, s) => a + s.avg, 0) / scored.length : 0;
    const kpi = {
      total: avgs.length, classAvg,
      passed: avgs.filter(a => !a.hasF && a.avg >= 50).length,
      failed: avgs.filter(a => a.hasF).length,
      atRisk: avgs.filter(a => !a.hasF && a.avg > 0 && a.avg < 65).length,
      top: avgs.filter(a => a.avg >= 90).length,
    };

    /* факултет */
    const byFac: Record<string, { id: string; name: string; scores: number[]; total: number; passed: number; failed: number }> = {};
    avgs.forEach(a => {
      const fId = a.f?.id; if (!fId) return;
      if (!byFac[fId]) byFac[fId] = { id: fId, name: a.f!.name_tg, scores: [], total: 0, passed: 0, failed: 0 };
      byFac[fId].total++;
      if (a.avg > 0) byFac[fId].scores.push(a.avg);
      if (!a.hasF && a.avg >= 50) byFac[fId].passed++;
      if (a.hasF) byFac[fId].failed++;
    });
    const facRank = Object.values(byFac).map(f => ({ ...f, avg: f.scores.length ? f.scores.reduce((a, b) => a + b, 0) / f.scores.length : 0 })).sort((a, b) => b.avg - a.avg);

    /* гурӯҳ */
    const byGrp: Record<string, { id: string; name: string; scores: number[]; total: number; failed: number }> = {};
    avgs.forEach(a => {
      const gId = a.g?.id; if (!gId) return;
      if (!byGrp[gId]) byGrp[gId] = { id: gId, name: a.g!.name, scores: [], total: 0, failed: 0 };
      byGrp[gId].total++;
      if (a.avg > 0) byGrp[gId].scores.push(a.avg);
      if (a.hasF) byGrp[gId].failed++;
    });
    const grpRank = Object.values(byGrp).map(g => ({ ...g, avg: g.scores.length ? g.scores.reduce((a, b) => a + b, 0) / g.scores.length : 0 })).sort((a, b) => b.avg - a.avg).slice(0, 10);

    /* кафедра — тавассути subjects.department_id */
    const byDept: Record<string, { id: string; name: string; scores: number[]; total: number; failed: number }> = {};
    fr.forEach(r => {
      const subj = subMap.get(r.subject_id);
      const deptId = subj?.department_id;
      if (!deptId || r.final_score == null) return;
      const dept = deptMap.get(deptId);
      if (!dept) return;
      if (!byDept[deptId]) byDept[deptId] = { id: deptId, name: dept.name_tg, scores: [], total: 0, failed: 0 };
      byDept[deptId].total++;
      byDept[deptId].scores.push(Number(r.final_score));
      if (r.letter_grade === "F" || Number(r.final_score) < 50) byDept[deptId].failed++;
    });
    const deptRank = Object.values(byDept).map(d => ({ ...d, avg: d.scores.length ? d.scores.reduce((a, b) => a + b, 0) / d.scores.length : 0 })).sort((a, b) => b.avg - a.avg).slice(0, 10);

    /* устод — тавассути teacher_loads (subject+гурӯҳи донишҷӯ дар семестри интихобшуда) */
    const byTeacher: Record<string, { id: string; name: string; scores: number[]; total: number; failed: number }> = {};
    fr.forEach(r => {
      const s = stuMap.get(r.student_id);
      if (!s || r.final_score == null) return;
      const teacherId = teacherBySubjGroup.get(`${r.subject_id}|${s.group_id}`);
      if (!teacherId) return;
      const p = teacherProfMap.get(teacherId);
      const name = p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "Устод") : "Устод";
      if (!byTeacher[teacherId]) byTeacher[teacherId] = { id: teacherId, name, scores: [], total: 0, failed: 0 };
      byTeacher[teacherId].total++;
      byTeacher[teacherId].scores.push(Number(r.final_score));
      if (r.letter_grade === "F" || Number(r.final_score) < 50) byTeacher[teacherId].failed++;
    });
    const teacherRank = Object.values(byTeacher).map(t => ({ ...t, avg: t.scores.length ? t.scores.reduce((a, b) => a + b, 0) / t.scores.length : 0 })).sort((a, b) => b.avg - a.avg).slice(0, 10);

    /* фан */
    const bySubj: Record<string, { id: string; name: string; code: string; scores: number[]; total: number; failed: number }> = {};
    fr.forEach(r => {
      if (r.final_score == null) return;
      const subj = subMap.get(r.subject_id);
      if (!subj) return;
      if (!bySubj[r.subject_id]) bySubj[r.subject_id] = { id: r.subject_id, name: subj.name_tg, code: subj.code, scores: [], total: 0, failed: 0 };
      bySubj[r.subject_id].total++;
      bySubj[r.subject_id].scores.push(Number(r.final_score));
      if (r.letter_grade === "F" || Number(r.final_score) < 50) bySubj[r.subject_id].failed++;
    });
    const subjRank = Object.values(bySubj).map(s => ({ ...s, avg: s.scores.length ? s.scores.reduce((a, b) => a + b, 0) / s.scores.length : 0 })).sort((a, b) => b.avg - a.avg).slice(0, 10);

    const topPerf = avgs.filter(a => a.avg > 0 && a.s).sort((a, b) => b.avg - a.avg).slice(0, 8);
    const atRiskL = avgs.filter(a => (a.hasF || (a.avg > 0 && a.avg < 65)) && a.s).sort((a, b) => a.avg - b.avg).slice(0, 8);

    const recent = [...fr]
      .filter(r => r.updated_at)
      .sort((a, b) => new Date(b.updated_at!).getTime() - new Date(a.updated_at!).getTime())
      .slice(0, 7)
      .map(r => {
        const stu = stuMap.get(r.student_id);
        const p = stu?.profile;
        return { ...r, name: p ? `${p.last_name} ${p.first_name}` : "—", subCode: subMap.get(r.subject_id)?.code ?? "—" };
      });

    return { kpi, dist, distTotal, facRank, grpRank, deptRank, teacherRank, subjRank, topPerf, atRiskL, recent };
  }, [ovData, groupId, departments]);

  /* ── Matrix query (drill-down) ── */
  const { data: rd, isLoading: matLoading } = useQuery({
    queryKey: ["results-matrix-rector", groupId, selectedSemId],
    enabled: !!groupId && !!selectedSemId,
    queryFn: async () => {
      const { data: students } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles(user_id, first_name, last_name, avatar_url)")
        .eq("group_id", groupId).is("deleted_at", null);
      if (!students?.length) return { students: [] as StudentRow[], subjects: [] as SubjectRow[], matrix: [] as { student: StudentRow; results: Record<string, FinalResultRow>; final_avg: number; has_f: boolean }[] };

      const stuIds = students.map(s => s.id);
      const { data: finalResults } = await supabase.from("final_results").select("*").in("student_id", stuIds).eq("semester_id", selectedSemId!);

      const usedSubIds = Array.from(new Set((finalResults ?? []).map(r => r.subject_id)));
      const { data: subjects } = usedSubIds.length
        ? await supabase.from("subjects").select("id, code, name_tg, name_ru, department_id").in("id", usedSubIds)
        : { data: [] };

      const matrix = (students as unknown as StudentRow[]).map(s => {
        const bySubject: Record<string, FinalResultRow> = {};
        let total = 0, count = 0;
        (finalResults ?? []).filter(r => r.student_id === s.id).forEach(r => {
          bySubject[r.subject_id] = r as FinalResultRow;
          if (r.final_score != null) { total += Number(r.final_score); count++; }
        });
        const avg = count > 0 ? total / count : 0;
        const hasF = Object.values(bySubject).some(r => r.letter_grade === "F" || (r.final_score != null && Number(r.final_score) < 50));
        return { student: s, results: bySubject, final_avg: avg, has_f: hasF };
      });
      matrix.sort((a, b) => {
        const nA = `${a.student.profile?.last_name ?? ""} ${a.student.profile?.first_name ?? ""}`;
        const nB = `${b.student.profile?.last_name ?? ""} ${b.student.profile?.first_name ?? ""}`;
        return nA.localeCompare(nB);
      });
      return { students: students as unknown as StudentRow[], subjects: (subjects ?? []) as SubjectRow[], matrix };
    },
  });

  const processed = useMemo(() => {
    if (!rd?.matrix) return [];
    return rd.matrix.filter(m => {
      if (tab === "passed" && (m.has_f || m.final_avg === 0)) return false;
      if (tab === "failed" && !m.has_f) return false;
      if (tab === "at_risk" && (m.has_f || m.final_avg === 0 || m.final_avg >= 65)) return false;
      if (tab === "top" && m.final_avg < 90) return false;
      if (filterGrade !== "all" && !Object.values(m.results).some(r => r.letter_grade === filterGrade)) return false;
      if (search.trim()) {
        const p = m.student.profile;
        if (!`${p?.first_name ?? ""} ${p?.last_name ?? ""} ${m.student.student_id_number ?? ""}`.toLowerCase().includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [rd, tab, filterGrade, search]);

  const matTabs = [
    { key: "all" as TabKey, label: "Ҳама", count: rd?.matrix?.length ?? 0 },
    { key: "passed" as TabKey, label: "Қабул", count: rd?.matrix?.filter(m => !m.has_f && m.final_avg >= 50).length ?? 0, col: "hsl(142 71% 34%)" },
    { key: "failed" as TabKey, label: "Нагузашт", count: rd?.matrix?.filter(m => m.has_f).length ?? 0, col: "hsl(0 84% 42%)" },
    { key: "at_risk" as TabKey, label: "Хатар", count: rd?.matrix?.filter(m => !m.has_f && m.final_avg > 0 && m.final_avg < 65).length ?? 0, col: "hsl(38 92% 32%)" },
    { key: "top" as TabKey, label: "Аъло (≥90)", count: rd?.matrix?.filter(m => m.final_avg >= 90).length ?? 0, col: "hsl(221 83% 53%)" },
  ];

  const selGrpName = groups.find(g => g.id === groupId)?.name ?? "";

  /* ════════════════════════ RENDER ════════════════════════ */
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>

      {/* ─── HEADER ─── */}
      <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Академик назорат · Танҳо мушоҳида</p>
          <h1 className="text-[22px] font-black leading-tight" style={{ color: "hsl(var(--foreground))" }}>Протоколи натиҷаҳо</h1>
          {stats?.kpi && (
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <HChip label="Ҳамагӣ" value={stats.kpi.total} color="hsl(var(--muted-foreground))" bg="hsl(var(--muted)/0.5)" />
              <HChip label="Қабул" value={stats.kpi.passed} color="hsl(142 71% 34%)" bg="hsl(142 71% 45%/0.10)" />
              {stats.kpi.failed > 0 && <HChip label="Норасо" value={stats.kpi.failed} color="hsl(0 84% 42%)" bg="hsl(0 84% 52%/0.10)" />}
              {stats.kpi.atRisk > 0 && <HChip label="Хатар" value={stats.kpi.atRisk} color="hsl(38 92% 32%)" bg="hsl(38 92% 44%/0.10)" />}
              <HChip label="Аъло" value={stats.kpi.top} color="hsl(221 83% 53%)" bg="hsl(221 83% 53%/0.10)" />
            </div>
          )}
        </div>
        <div style={{ minWidth: 140 }}>
          <Select value={semesterId} onValueChange={setSemesterId}>
            <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="current" className="text-xs font-bold">★ Ҷорӣ</SelectItem>
              {semesters.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{labels.semesterType(s.type as Parameters<typeof labels.semesterType>[0])}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ─── BODY ─── */}
      <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5 space-y-5">

        {/* KPI 5 cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {ovLoading
            ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="rounded-2xl animate-pulse" style={{ height: 72, background: "hsl(var(--muted)/0.4)" }} />)
            : stats?.kpi ? (<>
                <RKpi icon={Users} label="Ҳамагӣ донишҷӯён" value={stats.kpi.total} color="hsl(var(--foreground))" bg="hsl(var(--muted)/0.5)" />
                <RKpi icon={TrendingUp} label="Миёнаи синф" value={stats.kpi.classAvg.toFixed(1)} color="hsl(221 83% 53%)" bg="hsl(221 83% 53%/0.08)" />
                <RKpi icon={CheckCircle2} label="Қабул шуданд" value={stats.kpi.passed} color="hsl(142 71% 34%)" bg="hsl(142 71% 45%/0.08)" />
                <RKpi icon={XCircle} label="Нагузаштанд" value={stats.kpi.failed} color={stats.kpi.failed > 0 ? "hsl(0 84% 42%)" : "hsl(var(--muted-foreground))"} bg={stats.kpi.failed > 0 ? "hsl(0 84% 52%/0.08)" : "hsl(var(--muted)/0.4)"} />
                <RKpi icon={Star} label="Аъло (≥90)" value={stats.kpi.top} color="hsl(38 92% 32%)" bg="hsl(38 92% 44%/0.08)" />
              </>) : null}
        </div>

        {/* Grade distribution */}
        {!ovLoading && stats && stats.distTotal > 0 && (
          <div className="rounded-2xl px-5 py-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Тақсимоти баҳоҳо · {stats.distTotal} натиҷа</p>
              <BarChart3 style={{ width: 14, height: 14, color: "hsl(var(--muted-foreground))" }} />
            </div>
            <div style={{ display: "flex", borderRadius: 8, overflow: "hidden", height: 24, marginBottom: 10 }}>
              {GRADE_KEYS.map(k => {
                const cnt = stats.dist[k] ?? 0;
                const pct = (cnt / stats.distTotal) * 100;
                return pct > 0 ? (
                  <div key={k} title={`${GRADE_LEGEND.find(l => l.g === k)?.label}: ${cnt}`}
                    style={{ width: `${pct}%`, background: GRADE_CFG[k].color, display: "flex", alignItems: "center", justifyContent: "center", transition: "width 0.5s" }}>
                    {pct > 6 && <span style={{ fontSize: 9, fontWeight: 900, color: "white" }}>{k}</span>}
                  </div>
                ) : null;
              })}
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              {GRADE_LEGEND.map(l => {
                const cnt = stats.dist[l.g] ?? 0;
                const pct = stats.distTotal > 0 ? ((cnt / stats.distTotal) * 100).toFixed(0) : "0";
                return (
                  <div key={l.g} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 3, background: GRADE_CFG[l.g].color, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, fontWeight: 800, color: GRADE_CFG[l.g].color }}>{l.g}</span>
                    <span style={{ fontSize: 11, color: "hsl(var(--foreground))" }}>{cnt}</span>
                    <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>({pct}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Факултет + Кафедра */}
        {!ovLoading && stats && (
          <div id="frcc-faculty" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <RankPanel icon={Building2} title="Рейтинги факултетҳо" items={stats.facRank}
              onRowClick={id => navigate(`/rector/faculties/${id}`)} />
            <RankPanel icon={Layers} title="Рейтинги кафедраҳо" items={stats.deptRank}
              onRowClick={id => navigate(`/rector/departments/${id}`)} />
          </div>
        )}

        {/* Гурӯҳ + Устод */}
        {!ovLoading && stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <RankPanel icon={GraduationCap} title="Рейтинги гурӯҳҳо" items={stats.grpRank} activeName={selGrpName}
              onRowClick={id => navigate(`/rector/groups/${id}`)} />
            <RankPanel icon={UserCheck} title="Рейтинги устодон" items={stats.teacherRank}
              onRowClick={id => navigate(`/rector/staff/${id}`)} />
          </div>
        )}

        {/* Фан + Топ/Хатар */}
        {!ovLoading && stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="px-5 py-3 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                <BookOpen style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>Рейтинги фанҳо</p>
              </div>
              <div style={{ background: "hsl(var(--background))" }}>
                {stats.subjRank.length === 0
                  ? <p style={{ padding: "20px", fontSize: 12, color: "hsl(var(--muted-foreground))", textAlign: "center" }}>Маълумот нест</p>
                  : stats.subjRank.map((s, i) => {
                    const g = gs(scoreGrade(s.avg));
                    return (
                      <div key={s.id} style={{ padding: "9px 16px", borderBottom: i < stats.subjRank.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none", display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ width: 18, fontSize: 10, fontWeight: 900, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>#{i + 1}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</p>
                          <p style={{ fontSize: 9, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{s.code} · {s.total} натиҷа</p>
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 900, color: g.color, flexShrink: 0 }}>{s.avg.toFixed(1)}</span>
                      </div>
                    );
                  })}
              </div>
            </div>

            <StudentListPanel icon={Star} iconColor="hsl(221 83%53%)" title="Топ донишҷӯён" items={stats.topPerf}
              onRowClick={id => navigate(`/rector/students/${id}`)} tone="top" />
            <StudentListPanel icon={AlertTriangle} iconColor="hsl(0 84%42%)" title="Дар хатар" items={stats.atRiskL}
              onRowClick={id => navigate(`/rector/students/${id}`)} tone="risk" />
          </div>
        )}

        {/* Recent Activity + шурутҳои зуд (навигатсионӣ, бе CRUD) */}
        {!ovLoading && stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="px-5 py-3 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                <Activity style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>Охирин натиҷаҳои нашршуда</p>
              </div>
              <div style={{ background: "hsl(var(--background))" }}>
                {stats.recent.length === 0
                  ? <p style={{ padding: "20px", fontSize: 12, color: "hsl(var(--muted-foreground))", textAlign: "center" }}>Маълумот нест</p>
                  : stats.recent.map((r, i) => {
                    const cs = gs(r.letter_grade ?? null);
                    return (
                      <div key={i} style={{ padding: "9px 16px", borderBottom: i < stats.recent.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none", display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: cs.color, flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 12, fontWeight: 600, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</p>
                          <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{r.subCode} · {r.final_score?.toFixed(1) ?? "—"}</p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                          <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 7, background: cs.bg, color: cs.color }}>{r.letter_grade ?? "—"}</span>
                          <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{r.updated_at ? relTime(r.updated_at) : ""}</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.12em", color: "hsl(var(--muted-foreground))", marginBottom: 2 }}>Гузариш</p>
              {[
                { icon: Target, label: "Drill-down гурӯҳ", sub: "Матрица бо тафсил", action: () => document.getElementById("frcc-drill")?.scrollIntoView({ behavior: "smooth" }) },
                { icon: BarChart3, label: "Рейтинги факултет", sub: "Ба бахш гузаред", action: () => document.getElementById("frcc-faculty")?.scrollIntoView({ behavior: "smooth" }) },
              ].map(({ icon: Icon, label, sub, action }) => (
                <button key={label} onClick={action}
                  className="flex items-center gap-3 w-full text-left rounded-xl px-3 py-2.5"
                  style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--background))", cursor: "pointer" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "hsl(221 83%53%/0.05)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "hsl(var(--background))"; }}>
                  <div style={{ width: 28, height: 28, borderRadius: 9, background: "hsl(var(--muted)/0.5)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon style={{ width: 12, height: 12, color: "hsl(var(--muted-foreground))" }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{label}</p>
                    <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{sub}</p>
                  </div>
                  <ChevronRight style={{ width: 11, height: 11, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Grade legend + formula */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.12em", color: "hsl(var(--muted-foreground))", marginBottom: 10 }}>Системаи баҳогузорӣ</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {GRADE_LEGEND.map(l => (
                <div key={l.g} style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 10px", borderRadius: 10, background: GRADE_CFG[l.g].bg, border: `1px solid ${GRADE_CFG[l.g].border}` }}>
                  <span style={{ fontSize: 14, fontWeight: 900, color: GRADE_CFG[l.g].color }}>{l.g}</span>
                  <div>
                    <p style={{ fontSize: 10, fontWeight: 700, color: GRADE_CFG[l.g].color }}>{l.label}</p>
                    <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{l.range}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl p-4" style={{ background: "hsl(221 83%53%/0.05)", border: "1px solid hsl(221 83%53%/0.15)" }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: "hsl(221 83%53%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <TrendingUp style={{ width: 14, height: 14, color: "white" }} />
              </div>
              <div>
                <p style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.12em", color: "hsl(221 83%53%)", marginBottom: 5 }}>Формулаи ҳисоб</p>
                <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", marginBottom: 3 }}>R1 (30%) + R2 (30%) + Имтиҳон (40%)</p>
                <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}>= Натиҷаи ниҳоии семестр</p>
              </div>
            </div>
          </div>
        </div>

        {/* ══ GROUP DRILL-DOWN ══ */}
        <div id="frcc-drill" className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4 flex items-center gap-3 flex-wrap" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: "hsl(221 83%53%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Eye style={{ width: 14, height: 14, color: "white" }} />
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 800, color: "hsl(var(--foreground))" }}>{groupId ? `Гурӯҳ: ${selGrpName}` : "Матрицаи гурӯҳ (Drill-down)"}</p>
                <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{groupId ? "Натиҷаҳои ниҳоӣ бо тафсил" : "Гурӯҳро интихоб кунед"}</p>
              </div>
            </div>
            <div style={{ flex: 1 }} />
            <Select value={facultyId} onValueChange={v => { setFacultyId(v); setGroupId(""); }}>
              <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ minWidth: 140, background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                <SelectValue placeholder="Факултет" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">Ҳама факултетҳо</SelectItem>
                {faculties.map(f => <SelectItem key={f.id} value={f.id} className="text-xs">{f.name_tg}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={groupId || "none"} onValueChange={v => { setGroupId(v === "none" ? "" : v); setTab("all"); setSearch(""); }}>
              <SelectTrigger className="h-8 rounded-xl text-[12px] font-semibold" style={{ minWidth: 160, background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                <SelectValue placeholder="Гурӯҳро интихоб кунед" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none" className="text-xs">— гурӯҳ интихоб кунед —</SelectItem>
                {groups.map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {groupId && (
              <button onClick={() => setGroupId("")} style={{ width: 30, height: 30, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid hsl(var(--border))", background: "hsl(var(--background))", cursor: "pointer" }}>
                <X style={{ width: 12, height: 12, color: "hsl(var(--muted-foreground))" }} />
              </button>
            )}
          </div>

          {!groupId ? (
            <div style={{ background: "hsl(var(--background))", padding: "44px 20px", textAlign: "center" }}>
              <div style={{ width: 52, height: 52, borderRadius: 17, background: "hsl(221 83%53%/0.08)", border: "1px solid hsl(221 83%53%/0.15)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                <Award style={{ width: 22, height: 22, color: "hsl(221 83%53%)" }} />
              </div>
              <p style={{ fontSize: 14, fontWeight: 700, color: "hsl(var(--foreground))", marginBottom: 6 }}>Гурӯҳи мавриди таҳлилро интихоб кунед</p>
              <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))", maxWidth: 320, margin: "0 auto", lineHeight: 1.5 }}>Пас аз интихоби гурӯҳ матрицаи пурраи натиҷаҳо нишон дода мешавад</p>
            </div>
          ) : matLoading ? (
            <div style={{ background: "hsl(var(--background))", padding: "20px" }}>
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="rounded-xl animate-pulse mb-2" style={{ height: 44, background: "hsl(var(--muted)/0.4)" }} />)}
            </div>
          ) : (
            <div style={{ background: "hsl(var(--background))" }}>
              <div className="px-4 py-2.5 flex items-center gap-3 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border)/0.5)", background: "hsl(var(--card)/0.4)" }}>
                <div style={{ position: "relative", flex: 1, minWidth: 140 }}>
                  <Search style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", width: 11, height: 11, color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ..."
                    style={{ width: "100%", height: 30, paddingLeft: 27, paddingRight: 8, borderRadius: 9, fontSize: 11, border: "1px solid hsl(var(--border))", background: "hsl(var(--background))", color: "hsl(var(--foreground))", outline: "none" }} />
                </div>
                <Select value={filterGrade} onValueChange={setFilterGrade}>
                  <SelectTrigger className="h-[30px] rounded-lg text-[11px]" style={{ minWidth: 110, background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">Ҳама баҳоҳо</SelectItem>
                    {GRADE_KEYS.map(k => <SelectItem key={k} value={k} className="text-xs">{GRADE_LEGEND.find(l => l.g === k)?.label} ({k})</SelectItem>)}
                  </SelectContent>
                </Select>
                <span style={{ fontSize: 10, fontWeight: 700, color: "hsl(var(--muted-foreground))", flexShrink: 0, marginLeft: "auto" }}>{processed.length}/{rd?.matrix?.length ?? 0}</span>
              </div>

              <div style={{ display: "flex", gap: 1, padding: "0 16px", borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.3)" }}>
                {matTabs.map(tb => (
                  <button key={tb.key} onClick={() => setTab(tb.key)}
                    style={{ padding: "7px 10px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer", color: tab === tb.key ? (tb.col ?? "hsl(221 83%53%)") : "hsl(var(--muted-foreground))", borderBottom: tab === tb.key ? `2px solid ${tb.col ?? "hsl(221 83%53%)"}` : "2px solid transparent", background: "none", marginBottom: -1, display: "flex", alignItems: "center", gap: 4 }}>
                    {tb.label}
                    <span style={{ fontSize: 9, fontWeight: 900, padding: "1px 4px", borderRadius: 5, background: tab === tb.key ? `${tb.col ?? "hsl(221 83%53%)"}18` : "hsl(var(--muted)/0.5)", color: tab === tb.key ? (tb.col ?? "hsl(221 83%53%)") : "hsl(var(--muted-foreground))" }}>{tb.count}</span>
                  </button>
                ))}
              </div>

              {processed.length === 0 ? (
                <div style={{ padding: "40px 20px", textAlign: "center" }}>
                  <BookOpen style={{ width: 28, height: 28, color: "hsl(var(--muted-foreground)/0.3)", margin: "0 auto 8px" }} />
                  <p style={{ fontSize: 13, fontWeight: 600, color: "hsl(var(--muted-foreground))" }}>{search ? "Ёфт нашуд" : "Натиҷа нест"}</p>
                </div>
              ) : (
                <div className="overflow-auto" style={{ maxHeight: "55vh" }}>
                  <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560 }}>
                    <thead>
                      <tr style={{ background: "hsl(var(--card))", borderBottom: "2px solid hsl(var(--border))", position: "sticky", top: 0, zIndex: 15 }}>
                        <th style={{ position: "sticky", left: 0, zIndex: 20, background: "hsl(var(--card))", padding: "9px 14px", textAlign: "left", minWidth: 210, fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                        {rd?.subjects?.map(sub => (
                          <th key={sub.id} style={{ padding: "9px 10px", textAlign: "center", minWidth: 86, fontSize: 8, fontWeight: 800, color: "hsl(var(--muted-foreground))" }}>
                            <p style={{ fontFamily: "monospace", fontSize: 10, fontWeight: 900, color: "hsl(var(--foreground))", whiteSpace: "nowrap" }}>{sub.code}</p>
                            <p style={{ fontSize: 7, opacity: 0.55, maxWidth: 78, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub.name_tg}</p>
                          </th>
                        ))}
                        <th style={{ padding: "9px 12px", textAlign: "center", minWidth: 76, fontSize: 9, fontWeight: 800, textTransform: "uppercase", color: "hsl(221 83%53%)" }}>Миёна</th>
                        <th style={{ padding: "9px 10px", textAlign: "center", minWidth: 48, fontSize: 9, fontWeight: 800, color: "hsl(var(--muted-foreground))" }}>Профил</th>
                      </tr>
                    </thead>
                    <tbody>
                      {processed.map((m, idx) => {
                        const p = m.student.profile;
                        const avgG = scoreGrade(m.final_avg);
                        const as2 = gs(avgG);
                        return (
                          <tr key={m.student.id} style={{
                            background: m.has_f ? "hsl(0 84%52%/0.03)" : idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.4)",
                            borderBottom: "1px solid hsl(var(--border)/0.35)",
                            borderLeft: m.has_f ? "3px solid hsl(0 84%52%/0.4)" : "3px solid transparent",
                          }}>
                            <td style={{ position: "sticky", left: 0, zIndex: 10, background: "inherit", padding: "7px 14px" }}>
                              <button onClick={() => navigate(`/rector/students/${m.student.id}`)}
                                className="flex items-center gap-2 text-left hover:opacity-70 transition-opacity" style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                                <Avatar style={{ width: 28, height: 28, borderRadius: 9, flexShrink: 0 }}>
                                  <AvatarImage src={p?.avatar_url ?? undefined} />
                                  <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 9, background: m.has_f ? "hsl(0 84%52%/0.12)" : "hsl(221 83%53%/0.10)", color: m.has_f ? "hsl(0 84%42%)" : "hsl(221 83%53%)" }}>{sInit(p)}</AvatarFallback>
                                </Avatar>
                                <div>
                                  <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", whiteSpace: "nowrap" }}>{p?.last_name} {p?.first_name}</p>
                                  <p style={{ fontSize: 9, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{m.student.student_id_number}</p>
                                </div>
                              </button>
                            </td>
                            {rd?.subjects?.map(sub => {
                              const res = m.results[sub.id];
                              const cs = gs(res?.letter_grade ?? null);
                              return (
                                <td key={sub.id} style={{ padding: "7px 10px", textAlign: "center", borderLeft: "1px solid hsl(var(--border)/0.2)" }}>
                                  {res ? (
                                    <div>
                                      <p style={{ fontSize: 13, fontWeight: 900, color: cs.color, lineHeight: 1 }}>{res.final_score?.toFixed(1) ?? "—"}</p>
                                      <span style={{ fontSize: 8, fontWeight: 800, padding: "1px 4px", borderRadius: 4, background: cs.bg, color: cs.color, display: "inline-block", marginTop: 2 }}>{res.letter_grade ?? "—"}</span>
                                    </div>
                                  ) : <span style={{ color: "hsl(var(--border))", fontSize: 13 }}>—</span>}
                                </td>
                              );
                            })}
                            <td style={{ padding: "7px 12px", textAlign: "center", borderLeft: "1px solid hsl(221 83%53%/0.12)" }}>
                              {m.final_avg > 0 ? (
                                <div>
                                  <p style={{ fontSize: 14, fontWeight: 900, color: as2.color, lineHeight: 1 }}>{m.final_avg.toFixed(1)}</p>
                                  <span style={{ fontSize: 8, fontWeight: 800, padding: "1px 5px", borderRadius: 4, background: as2.bg, color: as2.color, display: "inline-block", marginTop: 2 }}>{avgG}</span>
                                </div>
                              ) : <span style={{ color: "hsl(var(--border))", fontSize: 13 }}>—</span>}
                            </td>
                            <td style={{ padding: "7px 10px", textAlign: "center" }}>
                              <button onClick={() => setDetailStudent(m)}
                                style={{ width: 26, height: 26, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", color: "hsl(221 83%53%)", background: "transparent", cursor: "pointer", margin: "0 auto" }}
                                onMouseEnter={e => (e.currentTarget.style.background = "hsl(221 83%53%/0.12)")}
                                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                                <Eye style={{ width: 12, height: 12 }} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ─── Detail dialog (танҳо мушоҳида) ─── */}
      <Dialog open={!!detailStudent} onOpenChange={() => setDetailStudent(null)}>
        <DialogContent className="[&>button]:hidden sm:max-w-[520px] p-0 overflow-hidden" style={{ borderRadius: 20 }}>
          {detailStudent && (() => {
            const p = detailStudent.student.profile;
            const avgG = scoreGrade(detailStudent.final_avg);
            const as2 = gs(avgG);
            return (<>
              <DialogHeader className="px-6 pt-5 pb-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Avatar style={{ width: 40, height: 40, borderRadius: 13, flexShrink: 0 }}>
                    <AvatarImage src={p?.avatar_url ?? undefined} />
                    <AvatarFallback style={{ fontSize: 13, fontWeight: 800, borderRadius: 13, background: as2.bg, color: as2.color }}>{sInit(p)}</AvatarFallback>
                  </Avatar>
                  <div style={{ flex: 1 }}>
                    <DialogTitle style={{ fontSize: 15, fontWeight: 800, color: "hsl(var(--foreground))" }}>{p?.last_name} {p?.first_name}</DialogTitle>
                    <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))", marginTop: 2 }}>{detailStudent.student.student_id_number}</p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontSize: 22, fontWeight: 900, color: as2.color, lineHeight: 1 }}>{detailStudent.final_avg.toFixed(1)}</p>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 7, background: as2.bg, color: as2.color }}>{avgG}</span>
                  </div>
                </div>
              </DialogHeader>
              <div style={{ maxHeight: 380, overflowY: "auto", background: "hsl(var(--background))" }}>
                {rd?.subjects?.map((sub, idx) => {
                  const res = detailStudent.results[sub.id];
                  const cs = gs(res?.letter_grade ?? null);
                  return (
                    <div key={sub.id} style={{ padding: "11px 20px", borderBottom: idx < (rd?.subjects.length ?? 0) - 1 ? "1px solid hsl(var(--border)/0.4)" : "none", display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 28, height: 28, borderRadius: 9, background: res ? cs.bg : "hsl(var(--muted)/0.4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <BookOpen style={{ width: 11, height: 11, color: res ? cs.color : "hsl(var(--muted-foreground))" }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{sub.name_tg}</p>
                        <p style={{ fontSize: 9, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{sub.code}</p>
                        {res && (res.r1_score != null || res.r2_score != null || res.exam_score != null) && (
                          <div style={{ display: "flex", gap: 10, marginTop: 3 }}>
                            {res.r1_score != null && <span style={{ fontSize: 9, fontWeight: 700, color: "hsl(var(--muted-foreground))" }}>R1: <b style={{ color: "hsl(var(--foreground))" }}>{res.r1_score}</b></span>}
                            {res.r2_score != null && <span style={{ fontSize: 9, fontWeight: 700, color: "hsl(var(--muted-foreground))" }}>R2: <b style={{ color: "hsl(var(--foreground))" }}>{res.r2_score}</b></span>}
                            {res.exam_score != null && <span style={{ fontSize: 9, fontWeight: 700, color: "hsl(var(--muted-foreground))" }}>Имт: <b style={{ color: "hsl(var(--foreground))" }}>{res.exam_score}</b></span>}
                          </div>
                        )}
                      </div>
                      {res
                        ? <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <p style={{ fontSize: 16, fontWeight: 900, color: cs.color, lineHeight: 1 }}>{res.final_score?.toFixed(1) ?? "—"}</p>
                            <span style={{ fontSize: 9, fontWeight: 800, padding: "2px 6px", borderRadius: 5, background: cs.bg, color: cs.color }}>{res.letter_grade ?? "—"}</span>
                          </div>
                        : <span style={{ fontSize: 12, color: "hsl(var(--border))" }}>—</span>}
                    </div>
                  );
                })}
              </div>
              <div style={{ padding: "11px 20px", borderTop: "1px solid hsl(var(--border))", background: "hsl(var(--card))", display: "flex", justifyContent: "space-between", gap: 8 }}>
                <button onClick={() => navigate(`/rector/students/${detailStudent.student.id}`)}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold"
                  style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(221 83%53%)" }}>
                  <ExternalLink style={{ width: 12, height: 12 }} />Профили пурра
                </button>
                <button onClick={() => setDetailStudent(null)} className="h-8 px-4 rounded-xl text-[12px] font-bold" style={{ background: "hsl(221 83%53%)", color: "white" }}>Ёпиш</button>
              </div>
            </>);
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Ёрирасонҳои презентатсионӣ ── */
function RKpi({ icon: Icon, label, value, color, bg }: { icon: React.ElementType; label: string; value: string | number; color: string; bg: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 16, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div style={{ width: 32, height: 32, borderRadius: 10, background: bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon style={{ width: 14, height: 14, color }} />
      </div>
      <div>
        <p style={{ fontSize: 18, fontWeight: 900, color, lineHeight: 1 }}>{value}</p>
        <p style={{ fontSize: 9.5, fontWeight: 600, color: "hsl(var(--muted-foreground))", marginTop: 1 }}>{label}</p>
      </div>
    </div>
  );
}
function HChip({ label, value, color, bg }: { label: string; value: number; color: string; bg: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 8, background: bg, fontSize: 11, fontWeight: 700, color }}>
      {value} {label}
    </span>
  );
}
interface RankItem { id: string; name: string; avg: number; total: number; failed: number }
function RankPanel({ icon: Icon, title, items, activeName, onRowClick }: {
  icon: React.ElementType; title: string; items: RankItem[]; activeName?: string; onRowClick: (id: string) => void;
}) {
  const maxA = items[0]?.avg ?? 100;
  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
      <div className="px-5 py-3 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
        <Icon style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
        <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{title}</p>
      </div>
      <div style={{ background: "hsl(var(--background))" }}>
        {items.length === 0
          ? <p style={{ padding: "20px", fontSize: 12, color: "hsl(var(--muted-foreground))", textAlign: "center" }}>Маълумот нест</p>
          : items.map((it, i) => {
            const g = gs(scoreGrade(it.avg));
            const isAct = it.name === activeName;
            return (
              <button key={it.id} onClick={() => onRowClick(it.id)}
                className="w-full text-left transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
                style={{ padding: "10px 16px", borderTop: "none", borderLeft: "none", borderRight: "none", borderBottom: i < items.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none", display: "flex", alignItems: "center", gap: 10, background: isAct ? "hsl(221 83%53%/0.05)" : "transparent", cursor: "pointer" }}>
                <span style={{ width: 20, fontSize: 10, fontWeight: 900, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>#{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 12, fontWeight: isAct ? 800 : 700, color: isAct ? "hsl(221 83%53%)" : "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                    <div style={{ flex: 1, height: 4, borderRadius: 2, background: "hsl(var(--muted))" }}>
                      <div style={{ height: "100%", width: `${(it.avg / maxA) * 100}%`, borderRadius: 2, background: g.color, transition: "width 0.5s" }} />
                    </div>
                    <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>{it.total} натиҷа</span>
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <p style={{ fontSize: 14, fontWeight: 900, color: g.color, lineHeight: 1 }}>{it.avg.toFixed(1)}</p>
                  {it.failed > 0 && <span style={{ fontSize: 9, color: "hsl(0 84% 42%)" }}>⚠ {it.failed}</span>}
                </div>
                <ChevronRight style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
              </button>
            );
          })}
      </div>
    </div>
  );
}
interface StudentAvgItem { id: string; avg: number; hasF: boolean; s?: StudentRow; g?: GroupRow }
function StudentListPanel({ icon: Icon, iconColor, title, items, onRowClick, tone }: {
  icon: React.ElementType; iconColor: string; title: string; items: StudentAvgItem[]; onRowClick: (id: string) => void; tone: "top" | "risk";
}) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
      <div className="px-5 py-3 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
        <Icon style={{ width: 13, height: 13, color: iconColor }} />
        <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{title}</p>
        {items.length > 0 && <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 800, padding: "1px 6px", borderRadius: 6, background: `${iconColor}18`, color: iconColor }}>{items.length}</span>}
      </div>
      <div style={{ background: "hsl(var(--background))" }}>
        {items.length === 0 ? (
          tone === "risk" ? (
            <div style={{ padding: "24px 20px", textAlign: "center" }}>
              <CheckCircle2 style={{ width: 24, height: 24, color: "hsl(142 71%34%)", margin: "0 auto 6px" }} />
              <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Хатари мушоҳида нашудааст</p>
            </div>
          ) : <p style={{ padding: "20px", fontSize: 12, color: "hsl(var(--muted-foreground))", textAlign: "center" }}>Маълумот нест</p>
        ) : items.map((a, i) => {
          const p = a.s?.profile;
          return (
            <button key={a.id} onClick={() => a.s && onRowClick(a.s.id)}
              className="w-full text-left transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
              style={{
                padding: "9px 16px", borderTop: "none", borderRight: "none",
                borderBottom: i < items.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none",
                display: "flex", alignItems: "center", gap: 10, cursor: "pointer", background: "transparent",
                borderLeft: tone === "risk" ? (a.hasF ? "3px solid hsl(0 84%52%/0.4)" : "3px solid hsl(38 92%44%/0.4)") : "none",
              }}>
              {tone === "top" && <span style={{ width: 18, fontSize: 11, fontWeight: 900, color: i === 0 ? "hsl(38 92%32%)" : "hsl(var(--muted-foreground))", flexShrink: 0 }}>{i + 1}</span>}
              <Avatar style={{ width: 28, height: 28, borderRadius: 9, flexShrink: 0 }}>
                <AvatarImage src={p?.avatar_url ?? undefined} />
                <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 9, background: tone === "top" ? "hsl(221 83%53%/0.10)" : "hsl(0 84%52%/0.10)", color: tone === "top" ? "hsl(221 83%53%)" : "hsl(0 84%42%)" }}>{sInit(p)}</AvatarFallback>
              </Avatar>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p?.last_name} {p?.first_name}</p>
                <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{a.g?.name ?? "—"}</p>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <p style={{ fontSize: tone === "top" ? 14 : 13, fontWeight: 900, color: tone === "top" ? "hsl(221 83%53%)" : a.hasF ? "hsl(0 84%42%)" : "hsl(38 92%32%)", lineHeight: 1 }}>{a.avg > 0 ? a.avg.toFixed(1) : "—"}</p>
                <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 5px", borderRadius: 5, background: tone === "top" ? "hsl(221 83%53%/0.10)" : a.hasF ? "hsl(0 84%52%/0.10)" : "hsl(38 92%44%/0.10)", color: tone === "top" ? "hsl(221 83%53%)" : a.hasF ? "hsl(0 84%42%)" : "hsl(38 92%32%)" }}>
                  {tone === "top" ? "A" : a.hasF ? "F" : "D"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
