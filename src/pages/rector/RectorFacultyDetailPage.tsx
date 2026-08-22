import { useState, useCallback, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, GraduationCap, Users2, BookOpen, Users,
  Search, RefreshCw, Hash, ChevronRight, ExternalLink,
  Receipt, AlertTriangle, FileText, Calendar, Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { cn, initials } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";
import { useFacultyDetail } from "@/hooks/useFacultyDetail";

type AppRole = Database["public"]["Enums"]["app_role"];

// ─── Palette (айнан ҳамон рангҳои /super-admin/faculties/:id) ─────────────────

const PALETTE = [
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
  { bg: "hsl(142 64% 38% / 0.12)", color: "hsl(142 58% 30%)", border: "hsl(142 58% 30% / 0.3)" },
  { bg: "hsl(22  90% 52% / 0.12)", color: "hsl(22  82% 40%)",  border: "hsl(22  82% 40% / 0.3)"  },
];

interface Faculty {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null;
  created_at: string; updated_at: string;
}
interface Department {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
}
interface Group {
  id: string; code: string; name: string;
  course: number; enrollment_year: number | null;
  is_active: boolean; faculty_id: string;
}
interface StaffMember {
  user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  role: AppRole;
  dept_name?: string;
  role_entry_id: string;
}
interface Student {
  id: string; user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  course: number; status: string;
  group_name?: string;
  student_id_number: string;
}

const COURSE_COLOR: Record<number, { bg: string; color: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)"  },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)" },
};

const ROLE_LABEL: Partial<Record<AppRole, string>> = {
  teacher:            "Устод",
  head_of_department: "Мудири кафедра",
  dean:               "Декан",
  vice_dean:          "Муовини декан",
};

const STATUS_LABEL: Record<string, { label: string; bg: string; color: string }> = {
  active:         { label: "Фаъол",     bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  graduated:      { label: "Хатм кард", bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  expelled:       { label: "Хориҷ шуд", bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  academic_leave: { label: "Таътил",    bg: "hsl(38 92% 50% / 0.1)",   color: "hsl(38 84% 38%)"  },
};

// ─── DeptRow (танҳо намоиш) ─────────────────────────────────────────────────

function DeptRow({ dept, accentColor, accentBg, onNavigate }: { dept: Department; accentColor: string; accentBg: string; onNavigate: () => void }) {
  return (
    <div
      className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl cursor-pointer transition-all duration-150"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${accentColor}55`; e.currentTarget.style.boxShadow = `0 2px 12px ${accentBg}`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; }}
      onClick={onNavigate}
    >
      <div className="h-10 w-10 flex items-center justify-center rounded-xl text-[11px] font-bold flex-shrink-0" style={{ background: accentBg, color: accentColor }}>
        {dept.code.slice(0, 3).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13.5px] font-semibold leading-tight truncate" style={{ color: "hsl(var(--foreground))" }}>{dept.name_tg}</p>
        <p className="text-[11.5px] mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{dept.name_ru}</p>
        {dept.description && (
          <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: "hsl(var(--muted-foreground)/0.7)" }}>{dept.description}</p>
        )}
      </div>
      <span className="hidden sm:flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: accentBg, color: accentColor }}>
        <Hash className="h-2.5 w-2.5" />{dept.code}
      </span>
      <ChevronRight className="h-4 w-4 flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: accentColor }} />
    </div>
  );
}

// ─── GroupCard (танҳо намоиш) ───────────────────────────────────────────────

function GroupCard({ grp, facAccentColor, facAccentBg, onNavigate }: { grp: Group; facAccentColor: string; facAccentBg: string; onNavigate: () => void }) {
  const cc = COURSE_COLOR[grp.course] ?? COURSE_COLOR[1];
  return (
    <div
      className="group relative flex flex-col gap-3 p-4 rounded-2xl cursor-pointer transition-all duration-150"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${facAccentColor}55`; e.currentTarget.style.boxShadow = `0 3px 12px ${facAccentBg}`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; }}
      onClick={onNavigate}
    >
      <div>
        <p className="text-[14px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{grp.name}</p>
        <p className="text-[10.5px] mt-0.5 font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{grp.code}</p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: cc.bg, color: cc.color }}>
          {grp.course}-курс
        </span>
        {grp.enrollment_year && (
          <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{grp.enrollment_year} й.</span>
        )}
        {!grp.is_active && (
          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
            Ғайрифаъол
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: facAccentColor }}>
        Кушодан <ChevronRight className="h-3.5 w-3.5" />
      </div>
    </div>
  );
}

// ─── StaffRow ────────────────────────────────────────────────────────────────

function StaffRow({ member, accentBg, accentColor, onNavigate }: { member: StaffMember; accentBg: string; accentColor: string; onNavigate: () => void }) {
  const name = `${member.last_name ?? ""} ${member.first_name ?? ""}`.trim() || member.email || "Корбар";
  return (
    <div
      className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onClick={onNavigate}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${accentColor}44`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
    >
      <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
        <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: accentBg, color: accentColor }}>
          {initials(member.last_name, member.first_name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold leading-tight truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
        <p className="text-[11.5px] truncate mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          {member.email ?? "—"}
          {member.dept_name && <span className="ml-2 opacity-60">· {member.dept_name}</span>}
        </p>
      </div>
      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: accentBg, color: accentColor }}>
        {ROLE_LABEL[member.role] ?? member.role}
      </span>
      <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
    </div>
  );
}

// ─── StudentRow ──────────────────────────────────────────────────────────────

function StudentRow({ s, accentBg, accentColor, onNavigate }: { s: Student; accentBg: string; accentColor: string; onNavigate: () => void }) {
  const name = `${s.last_name ?? ""} ${s.first_name ?? ""}`.trim() || s.email || "Донишҷӯ";
  const st   = STATUS_LABEL[s.status] ?? { label: s.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  const cc   = COURSE_COLOR[s.course] ?? COURSE_COLOR[1];
  return (
    <div
      className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onClick={onNavigate}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${accentColor}44`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
    >
      <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
        <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: accentBg, color: accentColor }}>
          {initials(s.last_name, s.first_name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold leading-tight truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
        <p className="text-[11.5px] mt-0.5 flex items-center gap-2 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
          <span className="font-mono text-[10.5px]">{s.student_id_number}</span>
          {s.group_name && <span className="opacity-70">· {s.group_name}</span>}
        </p>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: cc.bg, color: cc.color }}>{s.course}-к</span>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span>
      </div>
      <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
    </div>
  );
}

// ─── RectorFacultyDetailPage ───────────────────────────────────────────────

export default function RectorFacultyDetailPage() {
  const { id }    = useParams<{ id: string }>();
  const navigate  = useNavigate();

  const { fac, departments, groups, staff, students, facIdx, loading, notFound, reload: load } = useFacultyDetail(id);
  const [activity,    setActivity]    = useState({ pendingContracts: 0, riskAlerts: 0, curriculum: 0, exams: 0, attendance: "—" });

  const [deptSearch, setDeptSearch] = useState("");
  const [grpSearch,  setGrpSearch]  = useState("");
  const [grpCourse,  setGrpCourse]  = useState("all");
  const [stuSearch,  setStuSearch]  = useState("");
  const [stuCourse,  setStuCourse]  = useState("all");
  const [staffSearch, setStaffSearch] = useState("");

  const a = PALETTE[facIdx % PALETTE.length];

  useEffect(() => { if (notFound) navigate("/rector/faculties"); }, [notFound, navigate]);

  // Activity-tab strategic KPIs — deliberately kept separate from
  // useFacultyDetail (see that hook's doc comment): this block is
  // duplicated with already-drifted formulas across 4 dashboards
  // (Dean/ViceDean dashboards + DeanReportsPage) and needs a business-rules
  // decision before it can be merged into a shared hook. Not touched here.
  const loadActivity = useCallback(async () => {
    if (!id) return;
    const [
      { count: pendingC }, { count: riskC }, { count: curC }, { count: examC },
    ] = await Promise.all([
      supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", id),
      supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", id),
      supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", id),
      supabase.from("exams").select("groups!inner(faculty_id)", { count: "exact", head: true }).eq("groups.faculty_id", id),
    ]);
    const { data: attendanceData } = await supabase.from("attendance").select("status, students!inner(faculty_id)").eq("students.faculty_id", id).limit(2000);
    let attendanceRate = "—";
    if (attendanceData && attendanceData.length > 0) {
      const present = attendanceData.filter(a => a.status === "present").length;
      attendanceRate = ((present / attendanceData.length) * 100).toFixed(1) + "%";
    }
    setActivity({ pendingContracts: pendingC ?? 0, riskAlerts: riskC ?? 0, curriculum: curC ?? 0, exams: examC ?? 0, attendance: attendanceRate });
  }, [id]);

  useEffect(() => { void loadActivity(); }, [loadActivity]);

  const filteredDepts = useMemo(() => {
    const q = deptSearch.toLowerCase();
    return departments.filter(d =>
      d.name_tg.toLowerCase().includes(q) || d.name_ru.toLowerCase().includes(q) || d.code.toLowerCase().includes(q),
    );
  }, [departments, deptSearch]);

  const filteredGrps = useMemo(() => {
    const q = grpSearch.toLowerCase();
    return groups.filter(g =>
      (g.name.toLowerCase().includes(q) || g.code.toLowerCase().includes(q)) &&
      (grpCourse === "all" || g.course === +grpCourse),
    );
  }, [groups, grpSearch, grpCourse]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.toLowerCase();
    return staff.filter(s => `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.email ?? ""}`.toLowerCase().includes(q));
  }, [staff, staffSearch]);

  const filteredStudents = useMemo(() => {
    const q = stuSearch.toLowerCase();
    return students.filter(s =>
      `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.student_id_number}`.toLowerCase().includes(q) &&
      (stuCourse === "all" || s.course === +stuCourse),
    );
  }, [students, stuSearch, stuCourse]);

  const courses = [...new Set(groups.map(g => g.course))].sort();
  const stuCourses = [...new Set(students.map(s => s.course))].sort();

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-5 w-4 rounded" />
          <Skeleton className="h-5 w-48 rounded" />
        </div>
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-12 rounded-xl w-96" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!fac) return null;

  return (
    <div className="space-y-5 w-full">

      {/* ── Breadcrumb ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        <button type="button" onClick={() => navigate("/rector/faculties")}
          className="flex items-center gap-1.5 text-[12.5px] font-medium px-3 py-1.5 rounded-xl transition-colors hover:bg-[hsl(var(--accent))]"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          <ArrowLeft className="h-4 w-4" />
          Факултетҳо
        </button>
        <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
        <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{fac.name_tg}</span>
      </div>

      {/* ── Faculty header ─────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-5 p-6 rounded-2xl flex-wrap"
        style={{ background: "hsl(var(--card))", border: `1px solid ${a.border}`, boxShadow: `0 2px 20px ${a.bg}` }}>
        <div className="flex items-start gap-5">
          <div className="h-16 w-16 flex items-center justify-center rounded-2xl flex-shrink-0 text-[18px] font-bold" style={{ background: a.bg, color: a.color }}>
            {fac.code.slice(0, 3).toUpperCase()}
          </div>
          <div>
            <h1 className="text-[20px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{fac.name_tg}</h1>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{fac.name_ru}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: a.bg, color: a.color }}>
                <Hash className="h-2.5 w-2.5" />{fac.code}
              </span>
              {fac.description && (
                <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>· {fac.description}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Button size="sm" variant="outline" onClick={() => { void load(); void loadActivity(); }} className="h-9 w-9 rounded-xl p-0">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: GraduationCap, label: "Кафедраҳо",  value: departments.length, hint: `${departments.length} фаъол` },
          { icon: Users2,        label: "Гурӯҳҳо",    value: groups.length,      hint: `${groups.filter(g => g.is_active).length} фаъол` },
          { icon: BookOpen,      label: "Кормандон",  value: staff.length,       hint: `${staff.filter(s => s.role === "teacher").length} устод` },
          { icon: Users,         label: "Донишҷӯён",  value: students.length,    hint: `${students.filter(s => s.status === "active").length} фаъол` },
        ].map(s => (
          <div key={s.label} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
              <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[24px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              <p className="text-[10.5px]" style={{ color: a.color }}>{s.hint}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────── */}
      <Tabs defaultValue="departments">
        <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          {[
            { val: "departments", label: "Кафедраҳо", count: departments.length },
            { val: "groups",      label: "Гурӯҳҳо",   count: groups.length },
            { val: "staff",       label: "Кормандон", count: staff.length },
            { val: "students",    label: "Донишҷӯён", count: students.length },
            { val: "activity",    label: "Фаъолият",  count: activity.pendingContracts + activity.riskAlerts },
          ].map(t => (
            <TabsTrigger key={t.val} value={t.val} className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
              {t.label}
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tabular-nums" style={{ background: a.bg, color: a.color }}>{t.count}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ── Departments ──────────────────────────────────────────── */}
        <TabsContent value="departments" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
                <input type="text" placeholder="Ҷустуҷӯ..." value={deptSearch} onChange={e => setDeptSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
              </div>
            </div>
          </div>
          {filteredDepts.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <GraduationCap className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {deptSearch ? "Кафедра ёфт нашуд" : "Кафедраҳо мавҷуд нестанд"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredDepts.map(d => (
                <DeptRow key={d.id} dept={d} accentColor={a.color} accentBg={a.bg} onNavigate={() => navigate(`/rector/departments/${d.id}`)} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Groups ───────────────────────────────────────────────── */}
        <TabsContent value="groups" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
                <input type="text" placeholder="Ҷустуҷӯ..." value={grpSearch} onChange={e => setGrpSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button type="button" onClick={() => setGrpCourse("all")}
                className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                style={grpCourse === "all"
                  ? { background: a.bg, color: a.color, border: `1px solid ${a.border}` }
                  : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                Ҳама
              </button>
              {courses.map(c => {
                const cc = COURSE_COLOR[c] ?? COURSE_COLOR[1];
                const isOn = grpCourse === String(c);
                return (
                  <button key={c} type="button" onClick={() => setGrpCourse(isOn ? "all" : String(c))}
                    className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                    style={isOn
                      ? { background: cc.bg, color: cc.color, border: `1px solid ${cc.color}44` }
                      : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                    {c}-курс
                  </button>
                );
              })}
            </div>
          </div>
          {filteredGrps.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <Users2 className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {grpSearch ? "Гурӯҳ ёфт нашуд" : "Гурӯҳҳо мавҷуд нестанд"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredGrps.map(g => (
                <GroupCard key={g.id} grp={g} facAccentColor={a.color} facAccentBg={a.bg} onNavigate={() => navigate(`/rector/groups/${g.id}`)} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Staff ────────────────────────────────────────────────── */}
        <TabsContent value="staff" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
                <input type="text" placeholder="Ҷустуҷӯ..." value={staffSearch} onChange={e => setStaffSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
              </div>
            </div>
          </div>
          {filteredStaff.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <BookOpen className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {staffSearch ? "Корманд ёфт нашуд" : "Кормандон таъин нашудаанд"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredStaff.map(m => (
                <StaffRow key={m.role_entry_id} member={m} accentBg={a.bg} accentColor={a.color} onNavigate={() => navigate(`/rector/staff/${m.user_id}`)} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Students ─────────────────────────────────────────────── */}
        <TabsContent value="students" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
                <input type="text" placeholder="Ном ё рақами студент..." value={stuSearch} onChange={e => setStuSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button type="button" onClick={() => setStuCourse("all")}
                className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg"
                style={stuCourse === "all"
                  ? { background: a.bg, color: a.color, border: `1px solid ${a.border}` }
                  : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                Ҳама
              </button>
              {stuCourses.map(c => {
                const cc = COURSE_COLOR[c] ?? COURSE_COLOR[1];
                const isOn = stuCourse === String(c);
                return (
                  <button key={c} type="button" onClick={() => setStuCourse(isOn ? "all" : String(c))}
                    className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg"
                    style={isOn
                      ? { background: cc.bg, color: cc.color, border: `1px solid ${cc.color}44` }
                      : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                    {c}-курс
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] ml-auto flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
              {filteredStudents.length} / {students.length}
            </p>
          </div>
          {filteredStudents.length === 0 ? (
            <div className="py-14 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <Users className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {stuSearch ? "Донишҷӯ ёфт нашуд" : "Донишҷӯён мавҷуд нестанд"}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredStudents.map(s => (
                <StudentRow key={s.id} s={s} accentBg={a.bg} accentColor={a.color} onNavigate={() => navigate(`/rector/students/${s.user_id}`)} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Activity (decan-level KPIs) ──────────────────────────── */}
        <TabsContent value="activity" className="mt-5 space-y-4">
          <p className="text-[11.5px] px-1" style={{ color: "hsl(var(--muted-foreground))" }}>
            Нишондиҳандаҳои воқеии кории декан — ҳамон маълумоте, ки декан дар панели худ мебинад.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: Receipt,       label: "Тасдиқи шартнома", value: activity.pendingContracts, hint: "Дар интизор" },
              { icon: AlertTriangle, label: "Хатари ҳалношуда", value: activity.riskAlerts,        hint: "Risk alerts" },
              { icon: FileText,      label: "Нақшаи таълимӣ",   value: activity.curriculum,        hint: "Дар барнома" },
              { icon: Calendar,      label: "Имтиҳонҳо",         value: activity.exams,             hint: "Ҷадвалшуда" },
            ].map(s => (
              <div key={s.label} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                  <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[22px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                  <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                  <p className="text-[10.5px]" style={{ color: a.color }}>{s.hint}</p>
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <Activity style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[22px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{activity.attendance}</p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳозирӣ</p>
                <p className="text-[10.5px]" style={{ color: a.color }}>Фоизи умумӣ</p>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
