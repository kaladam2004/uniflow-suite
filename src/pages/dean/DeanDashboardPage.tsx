import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard } from "@/components/smart/SmartCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Building2,
  Users2,
  GraduationCap,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  ChevronRight,
  Sparkles,
  Receipt,
  ClipboardCheck,
  Megaphone,
  Layers,
  FileText,
  Calendar,
} from "lucide-react";

interface FacultyInfo { id: string; name: string; code: string }

interface Counts {
  departments: number;
  groups: number;
  students: number;
  teachers: number;
  pendingContracts: number;
  riskAlerts: number;
  curriculum: number;
  exams: number;
}

interface DepartmentRow {
  id: string;
  name: string;
  code: string;
  studentCount: number;
  teacherCount: number;
}

interface GroupPerf {
  id: string;
  name: string;
  course: number;
  students: number;
  avgGpa: number | null;
}

export default function DeanDashboard() {
  const { roles, profile } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [faculty, setFaculty] = useState<FacultyInfo | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [groupPerf, setGroupPerf] = useState<GroupPerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data: fac } = await supabase
          .from("faculties").select("id, name_tg, code")
          .eq("id", facultyId).maybeSingle();

        const [
          { count: depCount }, { count: grpCount }, { count: stuCount },
          { count: teaCount }, { count: pendingC }, { count: riskC },
          { count: curC },    { count: examC },
        ] = await Promise.all([
          supabase.from("departments").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
          supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
          supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId),
          supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId),
          supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", facultyId),
          supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
          supabase.from("exams").select("groups!inner(faculty_id)", { count: "exact", head: true }).eq("groups.faculty_id", facultyId),
        ]);

        const { data: deps } = await supabase.from("departments").select("id, name_tg, code").eq("faculty_id", facultyId).is("deleted_at", null).limit(20);
        const depRows: DepartmentRow[] = await Promise.all(
          (deps ?? []).map(async (d) => {
            const [{ count: sc }, { count: tc }] = await Promise.all([
              supabase.from("students").select("*", { count: "exact", head: true }).eq("department_id", d.id),
              supabase.from("teacher_profiles").select("*", { count: "exact", head: true }).eq("department_id", d.id),
            ]);
            return { id: d.id, name: d.name_tg, code: d.code, studentCount: sc ?? 0, teacherCount: tc ?? 0 };
          })
        );

        const { data: grps } = await supabase.from("groups").select("id, name, course").eq("faculty_id", facultyId).is("deleted_at", null).limit(10);
        const groupRows: GroupPerf[] = await Promise.all(
          (grps ?? []).map(async (g) => {
            const { data: students } = await supabase.from("students").select("id").eq("group_id", g.id);
            const studentIds = (students ?? []).map((s) => s.id);
            let avgGpa: number | null = null;
            if (studentIds.length > 0) {
              const { data: results } = await supabase.from("final_results").select("final_score").in("student_id", studentIds);
              const valid = (results ?? []).filter((r) => r.final_score != null);
              if (valid.length > 0)
                avgGpa = valid.reduce((acc, r) => acc + Number(r.final_score), 0) / valid.length;
            }
            return { id: g.id, name: g.name, course: g.course, students: studentIds.length, avgGpa };
          })
        );

        if (cancelled) return;
        setFaculty(fac ? { id: fac.id, name: fac.name_tg, code: fac.code } : null);
        setCounts({ departments: depCount ?? 0, groups: grpCount ?? 0, students: stuCount ?? 0, teachers: teaCount ?? 0, pendingContracts: pendingC ?? 0, riskAlerts: riskC ?? 0, curriculum: curC ?? 0, exams: examC ?? 0 });
        setDepartments(depRows);
        setGroupPerf(groupRows.sort((a, b) => (b.avgGpa ?? 0) - (a.avgGpa ?? 0)));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [facultyId]);

  if (!facultyId) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="premium-card p-8 max-w-md text-center space-y-4">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h2 className="premium-h1 text-2xl">Факултет таъин нашудааст</h2>
          <p className="text-[hsl(var(--sm-text-muted))]">
            Шумо ҳамчун декан вале ба ягон факултет таъин нашудаед. Лутфан бо администратор тамос гиред.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header Section ─────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Layers className="h-3 w-3 mr-1" />
              Деканат · {faculty?.code || "UMS"}
            </div>
            <h1 className="premium-h1">
              Хуш омадед, {profile?.first_name || "Декан"}
            </h1>
            <p className="premium-subtitle">
              {faculty?.name || "Идоракунии факултет"}. Назорати умумии таълим, кадрҳо ва натиҷаҳо.
            </p>
          </div>
          <div className="flex gap-3">
            <Button asChild variant="outline" className="premium-glass">
              <Link to="/dean/reports">
                <TrendingUp className="h-4 w-4 mr-2" />
                Гузоришҳо
              </Link>
            </Button>
            <Button asChild className="premium-shadow">
              <Link to="/dean/approvals">
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Тасдиқҳо {counts?.pendingContracts ? `(${counts.pendingContracts})` : ""}
              </Link>
            </Button>
          </div>
        </div>

        {/* ── Stat Grid ────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Кафедраҳо", value: counts?.departments, icon: Building2, color: "blue", trend: "+2 дар ин моҳ" },
            { label: "Гурӯҳҳо", value: counts?.groups, icon: Users2, color: "violet", trend: "Фаъол" },
            { label: "Донишҷӯён", value: counts?.students, icon: GraduationCap, color: "green", trend: "98% ҳузур" },
            { label: "Омӯзгорон", value: counts?.teachers, icon: BookOpen, color: "amber", trend: "12 нав" },
          ].map((stat, i) => (
            <div key={i} className="premium-stat group hover:scale-[1.02] transition-all cursor-default">
              <div className={cn("premium-stat-icon-wrap bg-opacity-10", {
                "bg-blue-500 text-blue-600": stat.color === "blue",
                "bg-violet-500 text-violet-600": stat.color === "violet",
                "bg-emerald-500 text-emerald-600": stat.color === "green",
                "bg-amber-500 text-amber-600": stat.color === "amber",
              })}>
                <stat.icon className="h-5 w-5" />
              </div>
              <div className="premium-stat-label">{stat.label}</div>
              <div className="premium-stat-value">
                {loading ? <Skeleton className="h-9 w-16" /> : stat.value}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-widest mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                {stat.trend}
              </div>
            </div>
          ))}
        </div>

        {/* ── Second Stat Row (Urgent Items) ───────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
           <div className={cn("premium-card p-5 relative overflow-hidden group", counts?.pendingContracts ? "border-orange-200" : "")}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="premium-stat-label text-orange-600">Шартномаҳо</p>
                  <p className="premium-stat-value text-2xl">
                    {loading ? <Skeleton className="h-8 w-12" /> : counts?.pendingContracts}
                  </p>
                </div>
                <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
                  <Receipt className="h-5 w-5" />
                </div>
              </div>
              {!!counts?.pendingContracts && (
                <div className="mt-3 flex items-center text-[10px] font-bold text-orange-600 uppercase tracking-tighter">
                  <span className="w-1.5 h-1.5 bg-orange-500 rounded-full mr-1.5 animate-pulse" />
                  Дар интизори тасдиқ
                </div>
              )}
           </div>

           <div className={cn("premium-card p-5 relative overflow-hidden group", counts?.riskAlerts ? "border-rose-200" : "")}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="premium-stat-label text-rose-600">Хатарҳо</p>
                  <p className="premium-stat-value text-2xl">
                    {loading ? <Skeleton className="h-8 w-12" /> : counts?.riskAlerts}
                  </p>
                </div>
                <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>
              {!!counts?.riskAlerts && (
                <div className="mt-3 flex items-center text-[10px] font-bold text-rose-600 uppercase tracking-tighter">
                  <span className="w-1.5 h-1.5 bg-rose-500 rounded-full mr-1.5 animate-bounce" />
                  Диққати фаврӣ!
                </div>
              )}
           </div>

           <div className="premium-card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="premium-stat-label">Нақшаи таълим</p>
                  <p className="premium-stat-value text-2xl">
                    {loading ? <Skeleton className="h-8 w-12" /> : counts?.curriculum}
                  </p>
                </div>
                <div className="p-2 bg-cyan-50 text-cyan-600 rounded-lg">
                  <FileText className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 text-[10px] text-muted-foreground font-medium uppercase tracking-widest">
                Нақшаҳои тасдиқшуда
              </div>
           </div>

           <div className="premium-card p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="premium-stat-label">Имтиҳонҳо</p>
                  <p className="premium-stat-value text-2xl">
                    {loading ? <Skeleton className="h-8 w-12" /> : counts?.exams}
                  </p>
                </div>
                <div className="p-2 bg-slate-50 text-slate-600 rounded-lg">
                  <Calendar className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 text-[10px] text-muted-foreground font-medium uppercase tracking-widest">
                Сессияи ҷорӣ
              </div>
           </div>
        </div>

        {/* ── Data Tables ────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Departments Table */}
          <div className="premium-card overflow-hidden">
            <div className="p-5 border-b flex items-center justify-between bg-white/50 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Кафедраҳои факултет</h3>
                  <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Таҳлили кадрӣ ва донишҷӯӣ</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" asChild className="h-8 text-xs font-bold text-primary hover:bg-primary/5">
                <Link to="/dean/departments">Ҳамааш <ChevronRight className="h-4 w-4 ml-1" /></Link>
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Рамз</th>
                    <th>Номи кафедра</th>
                    <th className="text-center">Дон.</th>
                    <th className="text-center">Ом.</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td><Skeleton className="h-4 w-12" /></td>
                        <td><Skeleton className="h-4 w-48" /></td>
                        <td className="text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                        <td className="text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                      </tr>
                    ))
                  ) : (
                    departments.map((d) => (
                      <tr key={d.id} className="group transition-colors hover:bg-slate-50/50">
                        <td className="font-mono text-[10px] font-bold text-muted-foreground">{d.code}</td>
                        <td className="font-semibold text-sm group-hover:text-primary transition-colors">{d.name}</td>
                        <td className="text-center">
                           <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-50 text-xs font-bold">{d.studentCount}</span>
                        </td>
                        <td className="text-center">
                           <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-50 text-xs font-bold">{d.teacherCount}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Performance Table */}
          <div className="premium-card overflow-hidden">
            <div className="p-5 border-b flex items-center justify-between bg-white/50 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Топ-гурӯҳҳо (GPA)</h3>
                  <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Рейтинги натиҷаҳои таҳсил</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" asChild className="h-8 text-xs font-bold text-primary hover:bg-primary/5">
                <Link to="/dean/performance">Таҳлил <ChevronRight className="h-4 w-4 ml-1" /></Link>
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Гурӯҳ</th>
                    <th>Курс</th>
                    <th className="text-center">Дон.</th>
                    <th className="text-right">GPA</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td><Skeleton className="h-4 w-16" /></td>
                        <td><Skeleton className="h-4 w-12" /></td>
                        <td className="text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                        <td className="text-right"><Skeleton className="h-4 w-10 ml-auto" /></td>
                      </tr>
                    ))
                  ) : (
                    groupPerf.map((g) => (
                      <tr key={g.id} className="group transition-colors hover:bg-slate-50/50">
                        <td className="font-semibold text-sm group-hover:text-primary transition-colors">{g.name}</td>
                        <td className="text-[11px] font-bold text-muted-foreground uppercase">{g.course}-курс</td>
                        <td className="text-center">
                           <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-50 text-xs font-bold">{g.students}</span>
                        </td>
                        <td className="text-right">
                          {g.avgGpa == null ? (
                            <span className="text-muted-foreground text-[10px]">—</span>
                          ) : (
                            <div className={cn(
                              "inline-flex items-center justify-center h-8 px-3 rounded-xl font-black text-xs",
                              g.avgGpa >= 76 ? "bg-emerald-50 text-emerald-600" :
                              g.avgGpa >= 70 ? "bg-blue-50 text-blue-600" :
                              g.avgGpa >= 50 ? "bg-amber-50 text-amber-600" :
                              "bg-rose-50 text-rose-600",
                            )}>
                              {g.avgGpa.toFixed(1)}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* ── Quick Actions Grid ────────────────────────────────── */}
        <div className="premium-card p-6 bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/50">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-primary text-white rounded-xl shadow-lg shadow-primary/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Амалҳои зуд</h3>
              <p className="text-xs text-muted-foreground">Дастрасии фаврӣ ба қисмҳои асосӣ</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { to: "/dean/approvals",    label: "Тасдиқҳо",  icon: ClipboardCheck, desc: "Шартномаҳо", color: "blue" },
              { to: "/dean/students",     label: "Донишҷӯён", icon: GraduationCap,  desc: "Пойгоҳи додаҳо", color: "emerald" },
              { to: "/dean/teachers",     label: "Кадрҳо",    icon: BookOpen,       desc: "Ҳайати илмӣ", color: "violet" },
              { to: "/dean/announcements",label: "Эълон",     icon: Megaphone,      desc: "Ирсоли хабар", color: "amber" },
            ].map((q, i) => (
              <Link
                key={i}
                to={q.to}
                className="premium-card p-4 hover:scale-[1.03] hover:shadow-xl transition-all group border-transparent hover:border-primary/10"
              >
                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:rotate-12", {
                  "bg-blue-50 text-blue-600": q.color === "blue",
                  "bg-emerald-50 text-emerald-600": q.color === "emerald",
                  "bg-violet-50 text-violet-600": q.color === "violet",
                  "bg-amber-50 text-amber-600": q.color === "amber",
                })}>
                  <q.icon className="h-6 w-6" />
                </div>
                <div className="font-bold text-sm">{q.label}</div>
                <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest mt-1 group-hover:text-primary transition-colors">
                  {q.desc}
                </div>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
