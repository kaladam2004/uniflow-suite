import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Building2, Users, GraduationCap, AlertTriangle, Megaphone, FileText,
  ChevronRight, Sparkles, Activity, ScrollText, Wallet, UserCheck,
  ArrowUpRight, ArrowDownRight, Minus, ShieldAlert, BarChart3, TrendingUp, Package,
  Home, BookMarked, MessageSquareWarning, DoorOpen, ClipboardList,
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
  neutral:  { bg: "hsl(221 83% 53% / 0.1)", color: "hsl(221 83% 44%)" },
};

const SEMESTER_LABEL: Record<string, string> = { autumn: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

interface FacultyPerf {
  id: string; name: string; students: number; avgScore: number | null;
  passRate: number | null; atRisk: number;
}
interface TrendPoint { label: string; avgScore: number; passRate: number; semesterId: string }
interface AdmissionPoint { year: number; count: number }
interface Decree { id: string; title: string; created_at: string }
interface SemesterRow { id: string; type: string; start_date?: string; academic_year: { name: string } | null }
interface RiskAlertRow { id: string; risk_level: string; student_id: string; students: { faculty_id: string } | null }

const PENDING_ORDER_STATUSES = new Set(["draft", "submitted", "under_review", "pending", "not_submitted"]);
const EXPULSION_TYPES = new Set(["expulsion", "expel"]);
const COMPLAINT_PENDING_STATUSES = new Set(["submitted", "in_review"]);
const SUBMISSION_PENDING_STATUSES = new Set(["pending", "submitted", "under_review"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

function fmtMoney(n: number): string {
  return `${n.toLocaleString("tg-TJ", { maximumFractionDigits: 0 })} TJS`;
}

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

const CHART_TOOLTIP_STYLE = {
  contentStyle: { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 },
  labelStyle: { color: "hsl(var(--foreground))", fontWeight: 600 },
};

/* ══════════════════════════════════════════════════════════════ */
export default function RectorDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [ctx, setCtx] = useState<{ year: string; semester: string } | null>(null);
  const [faculties, setFaculties] = useState<FacultyPerf[]>([]);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionPoint[]>([]);
  const [finance, setFinance] = useState<{ contracted: number; paid: number; balance: number } | null>(null);
  const [teacherCount, setTeacherCount] = useState(0);
  const [pendingExpulsions, setPendingExpulsions] = useState(0);
  const [highRisk, setHighRisk] = useState(0);
  const [debtorContracts, setDebtorContracts] = useState(0);
  const [decrees, setDecrees] = useState<Decree[]>([]);
  const [disciplineOpen, setDisciplineOpen] = useState(0);
  const [assetsUnderRepair, setAssetsUnderRepair] = useState(0);
  const [pendingCurricula, setPendingCurricula] = useState(0);
  const [activeStudents, setActiveStudents] = useState(0);
  const [dormStats, setDormStats] = useState({ capacity: 0, allocated: 0, pending: 0 });
  const [libraryStats, setLibraryStats] = useState({ books: 0, pending: 0 });
  const [classroomCount, setClassroomCount] = useState(0);
  const [complaintsStats, setComplaintsStats] = useState({ unresolved: 0, overdue: 0 });

  const [aiNarrative, setAiNarrative] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: semRow } = await supabase.from("semesters")
          .select("id, type, academic_year:academic_years(name)")
          .eq("is_current", true).maybeSingle() as { data: SemesterRow | null };
        const currentSemesterId = semRow?.id;

        const { data: recentSemesters } = await supabase.from("semesters")
          .select("id, type, start_date, academic_year:academic_years(name)")
          .order("start_date", { ascending: false }).limit(6) as { data: SemesterRow[] | null };
        const semList = (recentSemesters ?? []).slice().reverse();
        const semIds = semList.map(s => s.id);

        const [
          facData, deptData, groupData, studentData,
          resultsData, riskData, teacherData,
          contractsData, ordersData, decreeData,
          disciplineData, assetsData,
          curriculaData, dormRoomsData, dormAppsData,
          booksData, submissionsData, classroomsData, complaintsData,
        ] = await Promise.all([
          supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg"),
          supabase.from("departments").select("faculty_id").is("deleted_at", null),
          supabase.from("groups").select("faculty_id").is("deleted_at", null),
          supabase.from("students").select("id, faculty_id, admission_year, status").is("deleted_at", null).limit(20000),
          supabase.from("final_results").select("student_id, semester_id, final_score, is_passed")
            .not("final_score", "is", null).in("semester_id", semIds.length ? semIds : ["00000000-0000-0000-0000-000000000000"]).limit(20000),
          supabase.from("risk_alerts").select("id, risk_level, student_id, students!inner(faculty_id)").eq("is_resolved", false),
          supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
          supabase.from("student_contracts").select("amount, paid_amount, balance_amount").is("deleted_at", null),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (supabase as any).from("student_orders").select("id, order_type, status").is("deleted_at", null).limit(5000),
          supabase.from("announcements").select("id, title, created_at").order("created_at", { ascending: false }).limit(6),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (supabase as any).from("discipline_cases").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (supabase as any).from("assets").select("id", { count: "exact", head: true }).eq("status", "under_repair"),
          supabase.from("curriculum_plans").select("id", { count: "exact", head: true }).eq("status", "draft").is("deleted_at", null),
          supabase.from("dorm_rooms").select("capacity"),
          supabase.from("dorm_applications").select("status").is("deleted_at", null),
          supabase.from("books").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("is_published", true),
          supabase.from("teacher_book_submissions").select("status"),
          supabase.from("classrooms").select("id", { count: "exact", head: true }).is("deleted_at", null),
          fromTable("complaints").select("status, due_date"),
        ]);
        if (cancelled) return;

        setCtx({
          year: semRow?.academic_year?.name ?? "—",
          semester: (semRow && SEMESTER_LABEL[semRow.type]) ?? semRow?.type ?? "—",
        });

        const faculties_ = facData.data ?? [];
        const students_ = studentData.data ?? [];
        const results_ = resultsData.data ?? [];
        const risks_ = (riskData.data ?? []) as unknown as RiskAlertRow[];

        /* ── Тренди балл/муваффақият дар семестрҳои охир ── */
        const bySemester = new Map<string, { scores: number[]; passed: number; total: number }>();
        for (const r of results_) {
          const bucket = bySemester.get(r.semester_id) ?? { scores: [], passed: 0, total: 0 };
          bucket.scores.push(Number(r.final_score));
          bucket.total++;
          if (r.is_passed) bucket.passed++;
          bySemester.set(r.semester_id, bucket);
        }
        /* Семестрҳое, ки натиҷаи воқеӣ доранд — семестри ҷорӣ то анҷоми аттестатсия
         * метавонад ҳанӯз 0 сабт дошта бошад; онро ҳамчун "коҳиши 100%" нишон додан
         * гумроҳкунанда мешуд, бинобар ин танҳо семестрҳои дорои маълумот дар тренд
         * ва ҳамчун нуқтаи истинод барои KPI-и сарлавҳа истифода мешаванд. */
        const trendPoints: TrendPoint[] = semList
          .filter(s => (bySemester.get(s.id)?.total ?? 0) > 0)
          .map(s => {
            const b = bySemester.get(s.id)!;
            const avgScore = +(b.scores.reduce((a, x) => a + x, 0) / b.scores.length).toFixed(1);
            const passRate = Math.round((b.passed / b.total) * 100);
            return { label: `${SEMESTER_LABEL[s.type] ?? s.type} ${(s.academic_year?.name ?? "").slice(0, 9)}`, avgScore, passRate, semesterId: s.id };
          });
        setTrend(trendPoints);

        /* ── Самаранокӣ аз рӯи факултет (охирин семестри дорои натиҷаи воқеӣ) ── */
        const referenceSemesterId = trendPoints.length ? trendPoints[trendPoints.length - 1].semesterId : currentSemesterId;
        const currentResults = referenceSemesterId ? results_.filter(r => r.semester_id === referenceSemesterId) : results_;
        const scoreByStudent = new Map<string, number[]>();
        const passByStudent = new Map<string, { p: number; t: number }>();
        for (const r of currentResults) {
          const arr = scoreByStudent.get(r.student_id) ?? [];
          arr.push(Number(r.final_score));
          scoreByStudent.set(r.student_id, arr);
          const pt = passByStudent.get(r.student_id) ?? { p: 0, t: 0 };
          pt.t++; if (r.is_passed) pt.p++;
          passByStudent.set(r.student_id, pt);
        }
        const riskByFaculty = new Map<string, number>();
        for (const r of risks_) {
          const facId = r.students?.faculty_id;
          if (facId) riskByFaculty.set(facId, (riskByFaculty.get(facId) ?? 0) + 1);
        }
        const facultyPerf: FacultyPerf[] = faculties_.map(f => {
          const ids = students_.filter(s => s.faculty_id === f.id).map(s => s.id);
          const scores = ids.flatMap(id => scoreByStudent.get(id) ?? []);
          let passed = 0, total = 0;
          ids.forEach(id => { const pt = passByStudent.get(id); if (pt) { passed += pt.p; total += pt.t; } });
          return {
            id: f.id, name: f.name_tg, students: ids.length,
            avgScore: scores.length ? +(scores.reduce((a, x) => a + x, 0) / scores.length).toFixed(1) : null,
            passRate: total ? Math.round((passed / total) * 100) : null,
            atRisk: riskByFaculty.get(f.id) ?? 0,
          };
        }).sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
        setFaculties(facultyPerf);

        /* ── Қабул аз рӯи сол ── */
        const admByYear = new Map<number, number>();
        for (const s of students_) {
          if (s.admission_year) admByYear.set(s.admission_year, (admByYear.get(s.admission_year) ?? 0) + 1);
        }
        setAdmissions([...admByYear.entries()].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year).slice(-6));

        /* ── Молия ── */
        const cRows = contractsData.data ?? [];
        setFinance({
          contracted: cRows.reduce((a, c) => a + Number(c.amount ?? 0), 0),
          paid: cRows.reduce((a, c) => a + Number(c.paid_amount ?? 0), 0),
          balance: cRows.reduce((a, c) => a + Number(c.balance_amount ?? 0), 0),
        });
        setDebtorContracts(cRows.filter(c => Number(c.balance_amount ?? 0) > 0).length);

        setTeacherCount(teacherData.count ?? 0);
        const pendingExpul = ((ordersData.data ?? []) as { order_type: string; status: string }[])
          .filter(o => EXPULSION_TYPES.has(o.order_type) && PENDING_ORDER_STATUSES.has(o.status));
        setPendingExpulsions(pendingExpul.length);
        setHighRisk(risks_.filter(r => r.risk_level === "high" || r.risk_level === "critical").length);
        setDecrees(decreeData.data ?? []);
        setDisciplineOpen(disciplineData.count ?? 0);
        setAssetsUnderRepair(assetsData.count ?? 0);
        setActiveStudents(students_.filter((s: { status?: string }) => s.status === "active").length);
        setPendingCurricula(curriculaData.count ?? 0);

        const dormRooms_ = dormRoomsData.data ?? [];
        const dormApps_ = (dormAppsData.data ?? []) as { status: string }[];
        setDormStats({
          capacity: dormRooms_.reduce((a, r) => a + (r.capacity ?? 0), 0),
          allocated: dormApps_.filter(a => a.status === "allocated").length,
          pending: dormApps_.filter(a => a.status === "submitted" || a.status === "under_review").length,
        });

        const submissions_ = (submissionsData.data ?? []) as { status: string }[];
        setLibraryStats({
          books: booksData.count ?? 0,
          pending: submissions_.filter(s => SUBMISSION_PENDING_STATUSES.has(s.status)).length,
        });

        setClassroomCount(classroomsData.count ?? 0);

        const complaints_ = (complaintsData.error ? [] : (complaintsData.data ?? [])) as { status: string; due_date: string | null }[];
        const unresolvedComplaints = complaints_.filter(c => COMPLAINT_PENDING_STATUSES.has(c.status));
        setComplaintsStats({
          unresolved: unresolvedComplaints.length,
          overdue: unresolvedComplaints.filter(c => c.due_date && new Date(c.due_date) < new Date()).length,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const totalAvgScore = useMemo(() => {
    const v = faculties.filter(f => f.avgScore != null);
    return v.length ? +(v.reduce((a, f) => a + (f.avgScore ?? 0), 0) / v.length).toFixed(1) : 0;
  }, [faculties]);
  const overallPassRate = useMemo(() => {
    const v = faculties.filter(f => f.passRate != null);
    return v.length ? Math.round(v.reduce((a, f) => a + (f.passRate ?? 0), 0) / v.length) : 0;
  }, [faculties]);
  const prevPoint = trend.length >= 2 ? trend[trend.length - 2] : null;
  const collectionRate = finance && finance.contracted > 0 ? Math.round((finance.paid / finance.contracted) * 100) : 0;
  const atRiskFaculties = faculties.filter(f => (f.avgScore != null && f.avgScore < 60) || (f.passRate != null && f.passRate < 70)).length;
  const studentTeacherRatio = teacherCount > 0 ? Math.round(faculties.reduce((a, f) => a + f.students, 0) / teacherCount) : 0;
  const dormRate = dormStats.capacity > 0 ? Math.round((dormStats.allocated / dormStats.capacity) * 100) : 0;

  /* ── Хулосаи таҳлилии детерминистӣ (ҳамеша дастрас, аз рӯи рақамҳои воқеӣ) ── */
  const insights = useMemo(() => {
    if (loading || faculties.length === 0) return [];
    const out: { text: string; tone: "good" | "warning" | "critical" }[] = [];
    const best = faculties.filter(f => f.avgScore != null)[0];
    const worst = [...faculties].filter(f => f.avgScore != null).sort((a, b) => (a.avgScore ?? 0) - (b.avgScore ?? 0))[0];
    if (best && worst && best.id !== worst.id) {
      out.push({ text: `Факултети "${best.name}" самараноктарин аст (${best.avgScore} балл), дар ҳоле ки "${worst.name}" бо ${worst.avgScore} балл ақибтар мемонад.`, tone: "warning" });
    }
    if (prevPoint) {
      const diff = +(totalAvgScore - prevPoint.avgScore).toFixed(1);
      if (diff <= -2) out.push({ text: `Балли миёнаи умумидонишгоҳӣ нисбат ба семестри гузашта ${Math.abs(diff)} балл поин рафтааст — тамоюли манфӣ.`, tone: "critical" });
      else if (diff >= 2) out.push({ text: `Балли миёнаи умумидонишгоҳӣ нисбат ба семестри гузашта ${diff} балл боло рафтааст — тамоюли мусбат.`, tone: "good" });
    }
    if (highRisk > 0) out.push({ text: `${highRisk} донишҷӯ дар зинаи хатари баланд/критикӣ қарор дорад — назорати фаврии деканҳо лозим аст.`, tone: "critical" });
    if (pendingExpulsions > 0) out.push({ text: `${pendingExpulsions} фармони хориҷкунӣ дар интизори тасдиқи Шумо мондааст.`, tone: "warning" });
    if (collectionRate > 0 && collectionRate < 60) out.push({ text: `Фоизи ситонии маблағи шартномавӣ танҳо ${collectionRate}% аст — хатари молиявӣ.`, tone: "critical" });
    if (admissions.length >= 2) {
      const last = admissions[admissions.length - 1], prevY = admissions[admissions.length - 2];
      if (prevY.count > 0) {
        const pct = Math.round(((last.count - prevY.count) / prevY.count) * 100);
        if (pct <= -15) out.push({ text: `Қабули донишҷӯён дар соли ${last.year} нисбат ба ${prevY.year} ${Math.abs(pct)}% коҳиш ёфтааст.`, tone: "warning" });
        else if (pct >= 15) out.push({ text: `Қабули донишҷӯён дар соли ${last.year} нисбат ба ${prevY.year} ${pct}% афзоиш ёфтааст.`, tone: "good" });
      }
    }
    if (dormStats.capacity > 0 && dormRate >= 90) out.push({ text: `Хобгоҳ ${dormRate}% пур аст — ҷои холӣ кам мондааст.`, tone: "warning" });
    if (complaintsStats.overdue > 0) out.push({ text: `${complaintsStats.overdue} шикоят аз мӯҳлати SLA гузаштааст — таваҷҷуҳи фаврӣ лозим аст.`, tone: "critical" });
    if (pendingCurricula > 0) out.push({ text: `${pendingCurricula} нақшаи таълимӣ дар лоиҳа мондааст — тасдиқ ё бозгашт лозим аст.`, tone: "warning" });
    if (out.length === 0) out.push({ text: "Ҳама нишондиҳандаҳои асосии донишгоҳ дар доираи мӯътадил қарор доранд.", tone: "good" });
    return out.slice(0, 5);
  }, [loading, faculties, prevPoint, totalAvgScore, highRisk, pendingExpulsions, collectionRate, admissions, dormStats.capacity, dormRate, complaintsStats.overdue, pendingCurricula]);

  /* ── Тавзеҳи AI (даъвати воқеии ai-assistant, беошиб — агар ноком шавад чизе намоён намешавад) ── */
  useEffect(() => {
    if (loading || insights.length === 0 || aiNarrative || aiLoading) return;
    setAiLoading(true);
    const dataSummary = [
      `Балли миёнаи умумидонишгоҳӣ: ${totalAvgScore} аз 100`,
      `Фоизи муваффақият: ${overallPassRate}%`,
      `Факултети беҳтарин: ${faculties[0]?.name ?? "—"} (${faculties[0]?.avgScore ?? "—"})`,
      `Донишҷӯёни дар хатари баланд/критикӣ: ${highRisk}`,
      `Фоизи ситонии маблағи шартномавӣ: ${collectionRate}%`,
      `Фармонҳои хориҷкунии дар интизор: ${pendingExpulsions}`,
    ].join("\n");
    const prompt = `Ту ёрдамчии таҳлилии ректори донишгоҳ ҳастӣ. Бе даъвати ягон tool, танҳо дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис — муҳимтарин масъала ва як тавсияи амалӣ. Бе сарлавҳа, бе рӯйхат, танҳо матни равон:\n\n${dataSummary}`;
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 9000));
    Promise.race([
      supabase.functions.invoke("ai-assistant", { body: { messages: [{ role: "user", content: prompt }] } }).then(r => r.data?.reply ?? null),
      timeout,
    ]).then(reply => { if (typeof reply === "string" && reply.trim()) setAiNarrative(reply.trim()); })
      .catch(() => {})
      .finally(() => setAiLoading(false));
  }, [loading, insights.length, aiNarrative, aiLoading, totalAvgScore, overallPassRate, faculties, highRisk, collectionRate, pendingExpulsions]);

  const maxFacultyScore = Math.max(1, ...faculties.map(f => f.avgScore ?? 0));
  const primaryColor = "hsl(258 83% 58%)";

  const DECISIONS = [
    { label: "Хориҷкунии дар интизор", val: pendingExpulsions, icon: ScrollText, href: "/rector/orders",
      status: pendingExpulsions > 5 ? STATUS.critical : pendingExpulsions > 0 ? STATUS.warning : STATUS.good,
      hint: "Фармонҳое, ки тасдиқи ректорро талаб мекунанд" },
    { label: "Факултетҳои дар хатар", val: atRiskFaculties, icon: Building2, href: "/rector/faculties",
      status: atRiskFaculties > faculties.length / 2 ? STATUS.critical : atRiskFaculties > 0 ? STATUS.warning : STATUS.good,
      hint: "Балли миёна <60 ё муваффақият <70%" },
    { label: "Хатарҳои баланд/критикӣ", val: highRisk, icon: ShieldAlert, href: "/rector/results",
      status: highRisk > 0 ? STATUS.critical : STATUS.good,
      hint: "Донишҷӯёни ҳанӯз ҳалнашуда" },
    { label: "Шартномаҳои қарздор", val: debtorContracts, icon: Wallet, href: "/rector/contracts",
      status: debtorContracts > 0 ? STATUS.warning : STATUS.good,
      hint: "Бақияи пардохт боқӣ мондааст" },
    { label: "Парвандаҳои интизомии кушода", val: disciplineOpen, icon: ShieldAlert, href: "/rector/performance?pillar=risk",
      status: disciplineOpen > 3 ? STATUS.critical : disciplineOpen > 0 ? STATUS.warning : STATUS.good,
      hint: "Пеш аз фармони расмии хориҷкунӣ" },
    { label: "Нақшаҳои таълимӣ дар лоиҳа", val: pendingCurricula, icon: ClipboardList, href: "/rector/curriculum",
      status: pendingCurricula > 3 ? STATUS.critical : pendingCurricula > 0 ? STATUS.warning : STATUS.good,
      hint: "Ҳанӯз тасдиқ нашудааст" },
    { label: "Шикоятҳои гузашта аз мӯҳлат", val: complaintsStats.overdue, icon: MessageSquareWarning, href: "/rector/complaints",
      status: complaintsStats.overdue > 0 ? STATUS.critical : STATUS.good,
      hint: "SLA гузаштааст" },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-56 w-full rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">Панели иҷроияи Ректор</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              Хайр омадед, {profile?.first_name ?? ""}
            </h1>
            <p className="text-slate-400 text-sm">Соли таҳсили {ctx?.year} · Семестри {ctx?.semester}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { l: "Балли миёна", v: totalAvgScore || "0", delta: <DeltaBadge curr={totalAvgScore} prev={prevPoint?.avgScore ?? null} />, c: "#818cf8" },
                { l: "Муваффақият", v: `${overallPassRate}%`, delta: <DeltaBadge curr={overallPassRate} prev={prevPoint?.passRate ?? null} suffix="%" />, c: "#34d399" },
                { l: "Хатари баланд", v: highRisk, delta: null, c: "#f87171" },
                { l: "Ситонии маблағ", v: `${collectionRate}%`, delta: null, c: "#fbbf24" },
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
            <button onClick={() => navigate("/rector/strategic-reports")}
              className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <BarChart3 className="h-4 w-4" /> Гузоришҳои стратегӣ
            </button>
            <button onClick={() => navigate("/rector/orders")}
              className="h-12 px-8 rounded-2xl font-black bg-white/5 border border-white/20 text-white hover:bg-white/10 text-sm flex items-center justify-center">
              <ScrollText className="h-4 w-4 mr-2" /> Тасдиқоти ректорӣ
            </button>
          </div>
        </div>
      </div>

      {/* ── Қарорҳои фаврӣ ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          Ниёз ба қарори Шумо
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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

      {/* ── Донишгоҳ дар як назар ── */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          Донишгоҳ дар як назар
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          {[
            { label: "Факултетҳо", val: faculties.length, icon: Building2, href: "/rector/faculties" },
            { label: "Донишҷӯёни фаъол", val: activeStudents, icon: GraduationCap, href: "/rector/faculties" },
            { label: "Кадрҳо", val: teacherCount, icon: UserCheck, href: "/rector/staff" },
            { label: "Хобгоҳ", val: `${dormRate}%`, icon: Home, href: "/rector/dormitory", warn: dormRate >= 90 },
            { label: "Китобхона", val: libraryStats.books, icon: BookMarked, href: "/rector/library" },
            { label: "Аудиторияҳо", val: classroomCount, icon: DoorOpen, href: "/rector/auditoriums" },
            { label: "Шикоятҳои ҳалнашуда", val: complaintsStats.unresolved, icon: MessageSquareWarning, href: "/rector/complaints", warn: complaintsStats.unresolved > 0 },
            { label: "Амволи дар таъмир", val: assetsUnderRepair, icon: Package, warn: assetsUnderRepair > 0 },
          ].map((g, i) => (
            <button key={i} onClick={() => g.href && navigate(g.href)}
              disabled={!g.href}
              className={`rounded-xl p-3 text-left transition-all duration-200 ${g.href ? "hover:-translate-y-0.5 hover:shadow-md cursor-pointer" : "cursor-default"}`}
              style={{ background: "hsl(var(--card))", border: `1px solid ${g.warn ? "hsl(38 92% 50% / 0.35)" : "hsl(var(--border))"}` }}>
              <g.icon className="h-3.5 w-3.5 mb-1.5" style={{ color: g.warn ? "hsl(38 92% 40%)" : "hsl(var(--muted-foreground))" }} />
              <div className="text-[16px] font-black leading-none mb-1" style={{ color: g.warn ? "hsl(38 92% 40%)" : "hsl(var(--foreground))" }}>{g.val}</div>
              <p className="text-[10px] leading-tight" style={{ color: "hsl(var(--muted-foreground))" }}>{g.label}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* ── Сутуни асосӣ: аналитика ── */}
        <div className="xl:col-span-2 space-y-5">

          {/* Муқоисаи факултетҳо */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Муқоисаи самаранокии факултетҳо</h2>
              </div>
              <Link to="/rector/faculties" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-5">
              {faculties.length === 0 ? (
                <p className="text-center py-8 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(180, faculties.length * 42)}>
                  <BarChart data={faculties.map(f => ({ name: f.name.length > 18 ? f.name.slice(0, 18) + "…" : f.name, avgScore: f.avgScore ?? 0 }))}
                    layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                    <CartesianGrid horizontal={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }} axisLine={false} tickLine={false} />
                    <ChartTooltip {...CHART_TOOLTIP_STYLE} formatter={(v: number) => [`${v} балл`, "Миёна"]} cursor={{ fill: "hsl(var(--muted))" }} />
                    <Bar dataKey="avgScore" radius={[0, 4, 4, 0]} maxBarSize={18}>
                      {faculties.map((f, i) => (
                        <Cell key={i} fill={(f.avgScore ?? 0) < 60 ? "hsl(0 84% 60%)" : primaryColor} />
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
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={trend} margin={{ left: -12, right: 16, top: 8, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <ChartTooltip {...CHART_TOOLTIP_STYLE} formatter={(v: number) => [`${v}`, "Балли миёна"]} />
                  <Line type="monotone" dataKey="avgScore" stroke={primaryColor} strokeWidth={2} dot={{ r: 4, fill: primaryColor }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Қабул аз рӯи сол */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <GraduationCap className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Қабули донишҷӯён аз рӯи сол</h2>
            </div>
            <div className="p-5">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={admissions.map(a => ({ ...a, year: String(a.year) }))} margin={{ left: -12, right: 16, top: 8, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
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

          {/* Молия */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Саломатии молиявӣ</h3>
              </div>
              <Link to="/rector/contracts" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фоизи ситонии маблағ</span>
                  <span className="text-[13px] font-black" style={{ color: collectionRate < 60 ? "hsl(0 84% 48%)" : "hsl(160 84% 30%)" }}>{collectionRate}%</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full" style={{ width: `${collectionRate}%`, background: collectionRate < 60 ? "hsl(0 84% 60%)" : "hsl(160 84% 39%)" }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Шартномашуда</p>
                  <p className="text-[13px] font-black" style={{ color: "hsl(var(--foreground))" }}>{fmtMoney(finance?.contracted ?? 0)}</p>
                </div>
                <div>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохтшуда</p>
                  <p className="text-[13px] font-black" style={{ color: "hsl(160 84% 30%)" }}>{fmtMoney(finance?.paid ?? 0)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Бақияи умумӣ</p>
                  <p className="text-[13px] font-black" style={{ color: (finance?.balance ?? 0) > 0 ? "hsl(38 92% 40%)" : "hsl(var(--foreground))" }}>{fmtMoney(finance?.balance ?? 0)}</p>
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
              <Link to="/rector/staff" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[20px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>{teacherCount}</p>
                <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгорон</p>
              </div>
              <div>
                <p className="text-[20px] font-black leading-none" style={{ color: "hsl(var(--foreground))" }}>1:{studentTeacherRatio || "—"}</p>
                <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Нисбати ом./дон.</p>
              </div>
            </div>
          </div>

          {/* Фармонҳои охирин */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Эълону фармонҳои охирин</h3>
              </div>
              <Link to="/rector/orders" className="text-[11px] font-semibold flex items-center gap-0.5 hover:opacity-70" style={{ color: "hsl(var(--primary))" }}>
                Ҳама <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-3">
              {decrees.length === 0 ? (
                <p className="text-center py-6 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ягон сабт нест</p>
              ) : decrees.map(d => (
                <div key={d.id} className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-[hsl(var(--accent)/0.5)] transition-colors cursor-pointer"
                  onClick={() => navigate("/rector/announcements")}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                    <FileText className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{d.title}</p>
                    <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(d.created_at).toLocaleDateString("tg-TJ")}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
