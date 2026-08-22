import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Building2, Users2, GraduationCap, Megaphone, FileText,
  ChevronRight, Sparkles, Activity, ScrollText, UserCheck,
  ArrowUpRight, ArrowDownRight, Minus, ShieldAlert, TrendingUp,
  Receipt, ClipboardList, BookOpen, CalendarCheck,
} from "lucide-react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as ChartTooltip, ResponsiveContainer, Cell,
} from "recharts";

/* ─── статуси семантикӣ (сабз/зард/сурх — ҳамеша аз рӯи арзиши воқеӣ) ─── */
const STATUS = {
  good:     { bg: "hsl(160 84% 39% / 0.1)", color: "hsl(160 84% 30%)" },
  warning:  { bg: "hsl(38 92% 50% / 0.1)",  color: "hsl(38 92% 40%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.1)",   color: "hsl(0 84% 48%)"   },
};

const SEMESTER_LABEL: Record<string, string> = { autumn: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

const SEVERITY_OPTIONS = [
  { value: "warning", label: "Огоҳӣ" },
  { value: "probation", label: "Санҷиши озмоишӣ" },
  { value: "hearing", label: "Ҷаласаи баррасӣ" },
  { value: "expulsion_recommended", label: "Тавсияи хориҷкунӣ" },
];

interface GroupPerf { id: string; name: string; students: number; avgScore: number | null; passRate: number | null; atRisk: number }
interface TrendPoint { label: string; avgScore: number; passRate: number; semesterId: string }
interface CourseDist { course: number; count: number }
interface FeedItem { id: string; title: string; created_at: string }
interface SemesterRow { id: string; type: string; start_date?: string; academic_year: { name: string } | null }

const CHART_TOOLTIP_STYLE = {
  contentStyle: { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 },
  labelStyle: { color: "hsl(var(--foreground))", fontWeight: 600 },
};

function DeltaBadge({ curr, prev, suffix = "" }: { curr: number; prev: number | null; suffix?: string }) {
  if (prev == null) return null;
  const diff = +(curr - prev).toFixed(1);
  if (Math.abs(diff) < 0.05) {
    return <span className="flex items-center gap-0.5 text-[10.5px] font-bold" style={{ color: "rgba(255,255,255,0.4)" }}><Minus className="h-3 w-3" />0{suffix}</span>;
  }
  const up = diff > 0;
  return (
    <span className="flex items-center gap-0.5 text-[10.5px] font-bold" style={{ color: up ? "#34d399" : "#f87171" }}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {up ? "+" : ""}{diff}{suffix}
    </span>
  );
}

/* ══════════════════════════════════════════════════════════════ */
export default function DeanDashboardPage() {
  const { user, roles, profile } = useAuth();
  const navigate = useNavigate();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [loading, setLoading] = useState(true);
  const [faculty, setFaculty] = useState<{ id: string; name_tg: string; code: string } | null>(null);
  const [ctx, setCtx] = useState<{ year: string; semester: string } | null>(null);

  const [groupsPerf, setGroupsPerf] = useState<GroupPerf[]>([]);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [courseDist, setCourseDist] = useState<CourseDist[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);

  const [counts, setCounts] = useState({
    departments: 0, groups: 0, activeGroups: 0, students: 0, activeStudents: 0, teachers: 0,
    curators: 0, vacantCurators: 0, pendingContracts: 0, riskAlerts: 0, highRisk: 0,
    curriculum: 0, curriculumDraft: 0, exams: 0, disciplineOpen: 0, lowAttendanceGroups: 0,
  });
  const [attendanceRate, setAttendanceRate] = useState<number | null>(null);

  const [aiNarrative, setAiNarrative] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  /* ── Кейси интизомӣ (сабти зинаи пеш аз фармони расмӣ) ── */
  const [caseDialogOpen, setCaseDialogOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<{ id: string; name: string } | null>(null);
  const [caseForm, setCaseForm] = useState({ category: "", severity: "warning", description: "" });
  const [caseSaving, setCaseSaving] = useState(false);
  const [studentResults, setStudentResults] = useState<{ id: string; user_id: string; student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null }[]>([]);

  useEffect(() => {
    if (!caseDialogOpen || studentSearch.trim().length < 2 || !facultyId) { setStudentResults([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("students").select("id, user_id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("faculty_id", facultyId).ilike("student_id_number", `%${studentSearch}%`).limit(8);
      if (!cancelled) setStudentResults((data ?? []) as typeof studentResults);
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [caseDialogOpen, studentSearch, facultyId]);

  async function createCase() {
    if (!selectedStudent) return toast.error("Донишҷӯро интихоб кунед");
    if (!caseForm.category.trim() || !caseForm.description.trim()) return toast.error("Категория ва тавзеҳ ҳатмианд");
    setCaseSaving(true);
    try {
      const { error } = await supabase.from("discipline_cases").insert({
        student_id: selectedStudent.id, category: caseForm.category.trim(), severity: caseForm.severity,
        description: caseForm.description.trim(), reported_by: user!.id, status: "open",
      });
      if (error) throw error;
      toast.success("Кейси интизомӣ сабт шуд");
      setCaseDialogOpen(false); setSelectedStudent(null); setStudentSearch(""); setCaseForm({ category: "", severity: "warning", description: "" });
      setCounts(c => ({ ...c, disciplineOpen: c.disciplineOpen + 1 }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатогӣ рух дод");
    } finally { setCaseSaving(false); }
  }

  /* ── Боргирии асосӣ ── */
  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const { data: semRow } = await supabase.from("semesters")
          .select("id, type, academic_year:academic_years(name)")
          .eq("is_current", true).maybeSingle() as { data: SemesterRow | null };

        const { data: recentSemesters } = await supabase.from("semesters")
          .select("id, type, start_date, academic_year:academic_years(name)")
          .order("start_date", { ascending: false }).limit(6) as { data: SemesterRow[] | null };
        const semList = (recentSemesters ?? []).slice().reverse();
        const semIds = semList.map(s => s.id);

        const [
          facData, deptCount, groupsData, studentsData, teacherCount,
          curatorRoles, contractsCount, riskData, curriculumCount, curriculumDraftCount,
          examsCount, disciplineCount, attendanceData, resultsData, announcementsData,
        ] = await Promise.all([
          supabase.from("faculties").select("id, name_tg, code").eq("id", facultyId).maybeSingle(),
          supabase.from("departments").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("groups").select("id, name, course, is_active").eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("students").select("id, group_id, course, status").eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId).is("revoked_at", null),
          supabase.from("user_roles").select("group_id").eq("role", "curator").eq("faculty_id", facultyId).is("revoked_at", null),
          supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId),
          supabase.from("risk_alerts").select("id, risk_level, student_id, students!inner(faculty_id)").eq("is_resolved", false).eq("students.faculty_id", facultyId),
          supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
          supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).eq("status", "draft"),
          supabase.from("exams").select("groups!inner(faculty_id)", { count: "exact", head: true }).eq("groups.faculty_id", facultyId),
          supabase.from("discipline_cases").select("students!inner(faculty_id)", { count: "exact", head: true }).in("status", ["open", "investigating"]).eq("students.faculty_id", facultyId),
          supabase.from("attendance").select("status, students!inner(faculty_id)").eq("students.faculty_id", facultyId).limit(2000),
          supabase.from("final_results").select("student_id, semester_id, final_score, is_passed, students!inner(faculty_id, group_id)")
            .eq("students.faculty_id", facultyId).not("final_score", "is", null)
            .in("semester_id", semIds.length ? semIds : ["00000000-0000-0000-0000-000000000000"]).limit(20000),
          supabase.from("announcements").select("id, title, created_at")
            .or(`faculty_id.eq.${facultyId},faculty_id.is.null`).eq("is_published", true)
            .order("created_at", { ascending: false }).limit(6),
        ]);
        if (cancelled) return;

        setFaculty(facData.data ?? null);
        setCtx({
          year: semRow?.academic_year?.name ?? "—",
          semester: (semRow && SEMESTER_LABEL[semRow.type]) ?? semRow?.type ?? "—",
        });

        const groups_ = groupsData.data ?? [];
        const students_ = studentsData.data ?? [];
        const activeGroupIds = new Set(groups_.filter(g => g.is_active).map(g => g.id));
        const curatedGroupIds = new Set((curatorRoles.data ?? []).map(r => r.group_id).filter(Boolean));
        const vacantCurators = [...activeGroupIds].filter(id => !curatedGroupIds.has(id)).length;

        const results_ = (resultsData.data ?? []) as unknown as { student_id: string; semester_id: string; final_score: number; is_passed: boolean; students: { faculty_id: string; group_id: string | null } | null }[];

        /* ── Тренди балл/муваффақият дар семестрҳои охир ── */
        const bySemester = new Map<string, { scores: number[]; passed: number; total: number }>();
        for (const r of results_) {
          const bucket = bySemester.get(r.semester_id) ?? { scores: [], passed: 0, total: 0 };
          bucket.scores.push(Number(r.final_score)); bucket.total++;
          if (r.is_passed) bucket.passed++;
          bySemester.set(r.semester_id, bucket);
        }
        const trendPoints: TrendPoint[] = semList
          .filter(s => (bySemester.get(s.id)?.total ?? 0) > 0)
          .map(s => {
            const b = bySemester.get(s.id)!;
            const avgScore = +(b.scores.reduce((a, x) => a + x, 0) / b.scores.length).toFixed(1);
            const passRate = Math.round((b.passed / b.total) * 100);
            return { label: `${SEMESTER_LABEL[s.type] ?? s.type} ${(s.academic_year?.name ?? "").slice(0, 9)}`, avgScore, passRate, semesterId: s.id };
          });
        setTrend(trendPoints);

        /* ── Самаранокӣ аз рӯи гурӯҳ (охирин семестри дорои натиҷаи воқеӣ) ── */
        const referenceSemesterId = trendPoints.length ? trendPoints[trendPoints.length - 1].semesterId : semRow?.id;
        const currentResults = referenceSemesterId ? results_.filter(r => r.semester_id === referenceSemesterId) : results_;
        const scoreByStudent = new Map<string, number[]>();
        const passByStudent = new Map<string, { p: number; t: number }>();
        const groupByStudent = new Map<string, string | null>();
        for (const r of currentResults) {
          const arr = scoreByStudent.get(r.student_id) ?? []; arr.push(Number(r.final_score)); scoreByStudent.set(r.student_id, arr);
          const pt = passByStudent.get(r.student_id) ?? { p: 0, t: 0 }; pt.t++; if (r.is_passed) pt.p++; passByStudent.set(r.student_id, pt);
          groupByStudent.set(r.student_id, r.students?.group_id ?? null);
        }
        const riskByStudent = new Set(((riskData.data ?? []) as unknown as { student_id: string }[]).map(r => r.student_id));
        const groupPerf: GroupPerf[] = groups_.map(g => {
          const ids = students_.filter(s => s.group_id === g.id).map(s => s.id);
          const scores = ids.flatMap(id => scoreByStudent.get(id) ?? []);
          let passed = 0, total = 0;
          ids.forEach(id => { const pt = passByStudent.get(id); if (pt) { passed += pt.p; total += pt.t; } });
          return {
            id: g.id, name: g.name, students: ids.length,
            avgScore: scores.length ? +(scores.reduce((a, x) => a + x, 0) / scores.length).toFixed(1) : null,
            passRate: total ? Math.round((passed / total) * 100) : null,
            atRisk: ids.filter(id => riskByStudent.has(id)).length,
          };
        }).filter(g => g.students > 0).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
        setGroupsPerf(groupPerf);

        /* ── Тақсимот аз рӯи курс ── */
        const byCourse = new Map<number, number>();
        for (const s of students_) if (s.status === "active") byCourse.set(s.course, (byCourse.get(s.course) ?? 0) + 1);
        setCourseDist([...byCourse.entries()].map(([course, count]) => ({ course, count })).sort((a, b) => a.course - b.course));

        /* ── Ҳозирӣ (умумӣ ва аз рӯи гурӯҳ) ── */
        const attRows = (attendanceData.data ?? []) as unknown as { status: string }[];
        setAttendanceRate(attRows.length ? Math.round((attRows.filter(a => a.status === "present").length / attRows.length) * 100) : null);
        // барои "гурӯҳҳои ҳозирии паст" — ҳозирӣ аз рӯи donishju на дастрас аст бе group_id дар ин select, бинобар ин танҳо умумӣ истифода мешавад.

        setFeed((announcementsData.data ?? []) as FeedItem[]);

        setCounts({
          departments: deptCount.count ?? 0,
          groups: groups_.length, activeGroups: activeGroupIds.size,
          students: students_.length, activeStudents: students_.filter(s => s.status === "active").length,
          teachers: teacherCount.count ?? 0,
          curators: curatedGroupIds.size, vacantCurators,
          pendingContracts: contractsCount.count ?? 0,
          riskAlerts: riskByStudent.size,
          highRisk: ((riskData.data ?? []) as unknown as { risk_level: string }[]).filter(r => r.risk_level === "high" || r.risk_level === "critical").length,
          curriculum: curriculumCount.count ?? 0, curriculumDraft: curriculumDraftCount.count ?? 0,
          exams: examsCount.count ?? 0,
          disciplineOpen: disciplineCount.count ?? 0,
          lowAttendanceGroups: 0,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facultyId]);

  const prevPoint = trend.length >= 2 ? trend[trend.length - 2] : null;
  const lastPoint = trend.length ? trend[trend.length - 1] : null;

  /* ── Хулосаи таҳлилии детерминистӣ ── */
  const insights = useMemo(() => {
    if (loading) return [];
    const out: { text: string; tone: "good" | "warning" | "critical" }[] = [];
    if (lastPoint && prevPoint) {
      const diff = +(lastPoint.avgScore - prevPoint.avgScore).toFixed(1);
      if (diff <= -2) out.push({ text: `Балли миёнаи факултет нисбат ба семестри гузашта ${Math.abs(diff)} балл поин рафтааст.`, tone: "critical" });
      else if (diff >= 2) out.push({ text: `Балли миёнаи факултет нисбат ба семестри гузашта ${diff} балл боло рафтааст.`, tone: "good" });
    }
    if (counts.highRisk > 0) out.push({ text: `${counts.highRisk} донишҷӯ дар зинаи хатари баланд/критикӣ қарор дорад.`, tone: "critical" });
    if (counts.vacantCurators > 0) out.push({ text: `${counts.vacantCurators} гурӯҳи фаъол куратор надорад.`, tone: "warning" });
    if (counts.disciplineOpen > 0) out.push({ text: `${counts.disciplineOpen} парвандаи интизомӣ кушода мондааст.`, tone: "warning" });
    if (attendanceRate != null && attendanceRate < 75) out.push({ text: `Ҳозирии умумии факултет ${attendanceRate}% — поинтар аз меъёр.`, tone: "critical" });
    if (counts.curriculumDraft > 0) out.push({ text: `${counts.curriculumDraft} нақшаи таълимӣ дар лоиҳа мондааст.`, tone: "warning" });
    const worst = [...groupsPerf].filter(g => g.avgScore != null).sort((a, b) => (a.avgScore ?? 0) - (b.avgScore ?? 0))[0];
    if (worst && worst.avgScore != null && worst.avgScore < 60) out.push({ text: `Гурӯҳи "${worst.name}" бо балли миёнаи ${worst.avgScore} ақибтарин аст.`, tone: "warning" });
    if (out.length === 0) out.push({ text: "Ҳама нишондиҳандаҳои асосии факултет дар доираи мӯътадил қарор доранд.", tone: "good" });
    return out.slice(0, 5);
  }, [loading, lastPoint, prevPoint, counts, attendanceRate, groupsPerf]);

  useEffect(() => {
    if (loading || insights.length === 0 || aiNarrative || aiLoading || !faculty) return;
    setAiLoading(true);
    const dataSummary = [
      `Факултет: ${faculty.name_tg}`,
      `Балли миёнаи семестри охир: ${lastPoint?.avgScore ?? "—"}`,
      `Донишҷӯёни фаъол: ${counts.activeStudents}`,
      `Хатари баланд/критикӣ: ${counts.highRisk}`,
      `Гурӯҳҳои бе куратор: ${counts.vacantCurators}`,
      `Ҳозирии умумӣ: ${attendanceRate ?? "—"}%`,
      `Парвандаҳои интизомии кушода: ${counts.disciplineOpen}`,
    ].join("\n");
    const prompt = `Ту ёрдамчии таҳлилии декани факултет ҳастӣ. Бе даъвати ягон tool, танҳо дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис — муҳимтарин масъала ва як тавсияи амалӣ. Бе сарлавҳа, бе рӯйхат, танҳо матни равон:\n\n${dataSummary}`;
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 9000));
    Promise.race([
      supabase.functions.invoke("ai-assistant", { body: { messages: [{ role: "user", content: prompt }] } }).then(r => r.data?.reply ?? null),
      timeout,
    ]).then(reply => { if (typeof reply === "string" && reply.trim()) setAiNarrative(reply.trim()); })
      .catch(() => {})
      .finally(() => setAiLoading(false));
  }, [loading, insights.length, aiNarrative, aiLoading, faculty, lastPoint, counts, attendanceRate]);

  const primaryColor = "hsl(258 83% 58%)";

  const DECISIONS = [
    { label: "Тасдиқи шартнома", val: counts.pendingContracts, icon: Receipt, href: "/dean/contracts",
      status: counts.pendingContracts > 5 ? STATUS.critical : counts.pendingContracts > 0 ? STATUS.warning : STATUS.good,
      hint: "Дар интизори тасдиқ" },
    { label: "Хатари баланд/критикӣ", val: counts.highRisk, icon: ShieldAlert, href: "/dean/blocked",
      status: counts.highRisk > 0 ? STATUS.critical : STATUS.good,
      hint: "Донишҷӯёни ҳанӯз ҳалнашуда" },
    { label: "Парвандаҳои интизомии кушода", val: counts.disciplineOpen, icon: ShieldAlert, href: "/dean/blocked",
      status: counts.disciplineOpen > 3 ? STATUS.critical : counts.disciplineOpen > 0 ? STATUS.warning : STATUS.good,
      hint: "Пеш аз фармони расмии хориҷкунӣ" },
    { label: "Гурӯҳҳои бе куратор", val: counts.vacantCurators, icon: UserCheck, href: "/dean/curators",
      status: counts.vacantCurators > 2 ? STATUS.critical : counts.vacantCurators > 0 ? STATUS.warning : STATUS.good,
      hint: "Гурӯҳҳои фаъол бе таъиноти куратор" },
    { label: "Нақшаҳои таълимии лоиҳавӣ", val: counts.curriculumDraft, icon: ClipboardList, href: "/dean/curriculum",
      status: counts.curriculumDraft > 2 ? STATUS.critical : counts.curriculumDraft > 0 ? STATUS.warning : STATUS.good,
      hint: "Ҳанӯз тасдиқ нашудааст" },
    { label: "Ҳозирии факултет", val: attendanceRate != null ? `${attendanceRate}%` : "—", icon: Activity, href: "/dean/attendance",
      status: attendanceRate == null ? STATUS.good : attendanceRate < 75 ? STATUS.critical : attendanceRate < 90 ? STATUS.warning : STATUS.good,
      hint: "Фоизи умумии ҳозирӣ" },
  ];

  if (!facultyId && !loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="max-w-md text-center p-10 rounded-3xl space-y-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto" style={{ background: STATUS.critical.bg, color: STATUS.critical.color }}>
            <Building2 className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-black" style={{ color: "hsl(var(--foreground))" }}>Факултет пайваст нашудааст</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Ба нақши шумо факултет таъин нашудааст. Бо маъмур тамос гиред.
          </p>
          <Button variant="outline" onClick={() => navigate("/")} className="w-full rounded-xl font-bold">Бозгашт</Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-56 w-full rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-500">

      {/* ── Aurora Hero ── */}
      <div className="relative overflow-hidden rounded-3xl p-8 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">Панели декан</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              Хайр омадед, {profile?.first_name ?? ""}
            </h1>
            <p className="text-slate-400 text-sm">
              {faculty?.name_tg ?? "—"} · Соли таҳсили {ctx?.year} · Семестри {ctx?.semester}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { l: "Балли миёна", v: lastPoint?.avgScore ?? "—", delta: lastPoint ? <DeltaBadge curr={lastPoint.avgScore} prev={prevPoint?.avgScore ?? null} /> : null, c: "#818cf8" },
                { l: "Муваффақият", v: lastPoint ? `${lastPoint.passRate}%` : "—", delta: lastPoint ? <DeltaBadge curr={lastPoint.passRate} prev={prevPoint?.passRate ?? null} suffix="%" /> : null, c: "#34d399" },
                { l: "Донишҷӯёни фаъол", v: counts.activeStudents, delta: null, c: "#38bdf8" },
                { l: "Хатари баланд", v: counts.highRisk, delta: null, c: "#f87171" },
              ].map((m, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: m.c }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{m.l}</div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-black leading-none" style={{ color: m.c }}>{m.v}</span>
                      {m.delta}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 flex-shrink-0">
            <button onClick={() => navigate("/dean/reports")}
              className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <TrendingUp className="h-4 w-4" /> Гузоришҳо
            </button>
            <button onClick={() => setCaseDialogOpen(true)}
              className="h-12 px-8 rounded-2xl font-black bg-white/5 border border-white/20 text-white hover:bg-white/10 text-sm flex items-center justify-center">
              <ShieldAlert className="h-4 w-4 mr-2" /> Кейси интизомии нав
            </button>
          </div>
        </div>
      </div>

      {/* ── Қарорҳои фаврӣ ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          Ниёз ба қарори Шумо
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DECISIONS.map((d, i) => (
            <button key={i} onClick={() => navigate(d.href)}
              className="group rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              style={{ background: "hsl(var(--card))", border: `1px solid ${d.status === STATUS.critical ? "hsl(0 84% 60% / 0.35)" : "hsl(var(--border))"}` }}>
              <div className="flex items-start justify-between mb-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: d.status.bg }}>
                  <d.icon className="h-4.5 w-4.5" style={{ color: d.status.color }} />
                </div>
                <ChevronRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: d.status.color }} />
              </div>
              <div className="text-[22px] font-black leading-none mb-1" style={{ color: d.status.color }}>{d.val}</div>
              <p className="text-[12px] font-medium mb-1" style={{ color: "hsl(var(--foreground))" }}>{d.label}</p>
              <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{d.hint}</p>
            </button>
          ))}
        </div>
      </div>

      {/* ── Факултет дар як назар ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          Факултет дар як назар
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "Кафедраҳо", val: counts.departments, icon: Building2, href: "/dean/departments" },
            { label: "Гурӯҳҳо", val: counts.groups, icon: Users2, href: "/dean/groups" },
            { label: "Омӯзгорон", val: counts.teachers, icon: BookOpen, href: "/dean/teachers" },
            { label: "Кураторҳо", val: counts.curators, icon: UserCheck, href: "/dean/curators" },
            { label: "Нақшаи таълимӣ", val: counts.curriculum, icon: FileText, href: "/dean/curriculum" },
            { label: "Имтиҳонҳо", val: counts.exams, icon: ClipboardList, href: "/dean/exams" },
          ].map((g, i) => (
            <button key={i} onClick={() => navigate(g.href)}
              className="rounded-xl p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <g.icon className="h-3.5 w-3.5 mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <div className="text-[16px] font-black leading-none mb-1" style={{ color: "hsl(var(--foreground))" }}>{g.val}</div>
              <p className="text-[10px] leading-tight" style={{ color: "hsl(var(--muted-foreground))" }}>{g.label}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* ── Сутуни асосӣ: аналитика ── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Муқоисаи гурӯҳҳо */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <Users2 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Муқоисаи самаранокии гурӯҳҳо</h2>
              </div>
              <Link to="/dean/groups" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-5">
              {groupsPerf.length === 0 ? (
                <p className="text-center py-8 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(180, groupsPerf.length * 38)}>
                  <BarChart data={groupsPerf.map(g => ({ name: g.name, avgScore: g.avgScore ?? 0 }))}
                    layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                    <CartesianGrid horizontal={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }} axisLine={false} tickLine={false} />
                    <ChartTooltip {...CHART_TOOLTIP_STYLE} formatter={(v: number) => [`${v} балл`, "Миёна"]} cursor={{ fill: "hsl(var(--muted))" }} />
                    <Bar dataKey="avgScore" radius={[0, 4, 4, 0]} maxBarSize={18}>
                      {groupsPerf.map((g, i) => (
                        <Cell key={i} fill={(g.avgScore ?? 0) < 60 ? "hsl(0 84% 60%)" : primaryColor} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Тренди балл/муваффақият */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <TrendingUp className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тамоюли балли миёна аз рӯи семестрҳо</h2>
            </div>
            <div className="p-5">
              {trend.length === 0 ? (
                <p className="text-center py-8 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={trend} margin={{ left: -12, right: 16, top: 8, bottom: 4 }}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <ChartTooltip {...CHART_TOOLTIP_STYLE} formatter={(v: number) => [`${v}`, "Балли миёна"]} />
                    <Line type="monotone" dataKey="avgScore" stroke={primaryColor} strokeWidth={2} dot={{ r: 4, fill: primaryColor }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Тақсимоти донишҷӯён аз рӯи курс */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <GraduationCap className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тақсимоти донишҷӯёни фаъол аз рӯи курс</h2>
            </div>
            <div className="p-5">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={courseDist.map(c => ({ ...c, course: `${c.course}-курс` }))} margin={{ left: -12, right: 16, top: 8, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="course" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <ChartTooltip {...CHART_TOOLTIP_STYLE} formatter={(v: number) => [`${v}`, "Донишҷӯ"]} cursor={{ fill: "hsl(var(--muted))" }} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={40} fill="hsl(200 98% 39%)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* ── Сутуни ёрирасон ── */}
        <div className="space-y-5">

          {/* AI Insight */}
          <div className="rounded-2xl p-6 text-white relative overflow-hidden" style={{ background: "linear-gradient(135deg, #4338ca, #7c3aed)" }}>
            <div className="absolute bottom-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-white/15 rounded-xl"><Sparkles className="h-5 w-5" /></div>
                <h3 className="text-[15px] font-black">Хулосаи таҳлилӣ</h3>
              </div>
              {aiLoading && !aiNarrative && (
                <div className="space-y-2">
                  <div className="h-3 w-full rounded-full bg-white/15 animate-pulse" />
                  <div className="h-3 w-4/5 rounded-full bg-white/15 animate-pulse" />
                </div>
              )}
              {aiNarrative && (
                <p className="text-[12.5px] leading-relaxed text-white/90 border-l-2 border-white/30 pl-3">{aiNarrative}</p>
              )}
              <div className="space-y-2.5 pt-1">
                {insights.map((ins, i) => (
                  <div key={i} className="flex items-start gap-2 text-[12px] leading-snug text-white/85">
                    <span className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0" style={{
                      background: ins.tone === "critical" ? "#f87171" : ins.tone === "warning" ? "#fbbf24" : "#34d399",
                    }} />
                    {ins.text}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Ҳозирӣ */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҳозирии факултет</h3>
              </div>
              <Link to="/dean/attendance" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фоизи ҳозирии умумӣ</span>
                  <span className="text-[13px] font-black" style={{ color: (attendanceRate ?? 100) < 75 ? "hsl(0 84% 48%)" : "hsl(160 84% 30%)" }}>{attendanceRate ?? "—"}%</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full" style={{ width: `${attendanceRate ?? 0}%`, background: (attendanceRate ?? 100) < 75 ? "hsl(0 84% 60%)" : "hsl(160 84% 39%)" }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯёни фаъол</p>
                  <p className="text-[13px] font-black" style={{ color: "hsl(var(--foreground))" }}>{counts.activeStudents}</p>
                </div>
                <div>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Хатари ҳалношуда</p>
                  <p className="text-[13px] font-black" style={{ color: counts.riskAlerts > 0 ? "hsl(38 92% 40%)" : "hsl(var(--foreground))" }}>{counts.riskAlerts}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Кадрҳо */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Кадрҳо</h3>
              </div>
              <Link to="/dean/teachers" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[20px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>{counts.teachers}</p>
                <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгорон</p>
              </div>
              <div>
                <p className="text-[20px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>1:{counts.teachers > 0 ? Math.round(counts.activeStudents / counts.teachers) : "—"}</p>
                <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Нисбати ом./дон.</p>
              </div>
            </div>
          </div>

          {/* Эълонҳои охирин */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Эълонҳои охирин</h3>
              </div>
              <Link to="/dean/announcements" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-3">
              {feed.length === 0 ? (
                <p className="text-center py-6 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ягон сабт нест</p>
              ) : feed.map(a => (
                <div key={a.id} className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-[hsl(var(--accent)/0.5)] transition-colors cursor-pointer"
                  onClick={() => navigate("/dean/announcements")}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                    <ScrollText className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{a.title}</p>
                    <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(a.created_at).toLocaleDateString("tg-TJ")}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Диалоги кейси интизомӣ ── */}
      <Dialog open={caseDialogOpen} onOpenChange={o => { setCaseDialogOpen(o); if (!o) { setSelectedStudent(null); setStudentSearch(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" style={{ color: "hsl(0 84% 48%)" }} />Кейси нави интизомӣ</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {selectedStudent ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl" style={{ background: "hsl(var(--muted))" }}>
                <span className="text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{selectedStudent.name}</span>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelectedStudent(null)}>Иваз кардан</Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Input value={studentSearch} onChange={e => setStudentSearch(e.target.value)} placeholder="Рақами донишҷӯӣ..." className="h-9 rounded-lg" />
                {studentResults.length > 0 && (
                  <div className="rounded-lg max-h-32 overflow-y-auto divide-y" style={{ border: "1px solid hsl(var(--border))" }}>
                    {studentResults.map(s => {
                      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || s.student_id_number;
                      return (
                        <button key={s.id} onClick={() => setSelectedStudent({ id: s.id, name })} className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-[hsl(var(--accent))]">
                          {name} <span style={{ color: "hsl(var(--muted-foreground))" }}>· {s.student_id_number}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <Input value={caseForm.category} onChange={e => setCaseForm(f => ({ ...f, category: e.target.value }))} placeholder="Категория (масалан: интизоми таълимӣ)" className="h-9 rounded-lg" />
            <Select value={caseForm.severity} onValueChange={v => setCaseForm(f => ({ ...f, severity: v }))}>
              <SelectTrigger className="h-9 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent>{SEVERITY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            <Textarea value={caseForm.description} onChange={e => setCaseForm(f => ({ ...f, description: e.target.value }))} placeholder="Тавзеҳи ҳодиса" rows={3} className="rounded-lg" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setCaseDialogOpen(false)}>Бекор</Button>
            <Button className="rounded-lg" onClick={createCase} disabled={caseSaving || !selectedStudent}>Сабт</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
