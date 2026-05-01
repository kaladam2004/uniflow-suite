import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";

interface FacultyInfo {
  id: string;
  name: string;
  code: string;
}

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
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [faculty, setFaculty] = useState<FacultyInfo | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [groupPerf, setGroupPerf] = useState<GroupPerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Faculty
        const { data: fac } = await supabase
          .from("faculties")
          .select("id, name_tg, code")
          .eq("id", facultyId)
          .maybeSingle();

        // Counts in parallel
        const [
          { count: depCount },
          { count: grpCount },
          { count: stuCount },
          { count: teaCount },
          { count: pendingC },
          { count: riskC },
          { count: curC },
          { count: examC },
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

        // Departments breakdown
        const { data: deps } = await supabase
          .from("departments")
          .select("id, name_tg, code")
          .eq("faculty_id", facultyId)
          .is("deleted_at", null)
          .limit(20);

        const depRows: DepartmentRow[] = await Promise.all(
          (deps ?? []).map(async (d) => {
            const [{ count: sc }, { count: tc }] = await Promise.all([
              supabase.from("students").select("*", { count: "exact", head: true }).eq("department_id", d.id),
              supabase.from("teacher_profiles").select("*", { count: "exact", head: true }).eq("department_id", d.id),
            ]);
            return {
              id: d.id,
              name: d.name_tg,
              code: d.code,
              studentCount: sc ?? 0,
              teacherCount: tc ?? 0,
            };
          })
        );

        // Groups performance
        const { data: grps } = await supabase
          .from("groups")
          .select("id, name, course")
          .eq("faculty_id", facultyId)
          .is("deleted_at", null)
          .limit(10);

        const groupRows: GroupPerf[] = await Promise.all(
          (grps ?? []).map(async (g) => {
            const { data: students } = await supabase
              .from("students")
              .select("id")
              .eq("group_id", g.id);
            const studentIds = (students ?? []).map((s) => s.id);
            let avgGpa: number | null = null;
            if (studentIds.length > 0) {
              const { data: results } = await supabase
                .from("final_results")
                .select("numeric_grade")
                .in("student_id", studentIds);
              const valid = (results ?? []).filter((r) => r.numeric_grade != null);
              if (valid.length > 0) {
                avgGpa = valid.reduce((acc, r) => acc + Number(r.numeric_grade), 0) / valid.length;
              }
            }
            return {
              id: g.id,
              name: g.name,
              course: g.course,
              students: studentIds.length,
              avgGpa,
            };
          })
        );

        if (cancelled) return;
        setFaculty(fac ? { id: fac.id, name: fac.name_tg, code: fac.code } : null);
        setCounts({
          departments: depCount ?? 0,
          groups: grpCount ?? 0,
          students: stuCount ?? 0,
          teachers: teaCount ?? 0,
          pendingContracts: pendingC ?? 0,
          riskAlerts: riskC ?? 0,
          curriculum: curC ?? 0,
          exams: examC ?? 0,
        });
        setDepartments(depRows);
        setGroupPerf(groupRows.sort((a, b) => (b.avgGpa ?? 0) - (a.avgGpa ?? 0)));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [facultyId]);

  if (!facultyId) {
    return (
      <PremiumCard title="Факултет таъин нашудааст" icon={AlertTriangle} iconColor="text-rose-500">
        <p className="text-sm text-muted-foreground">
          Шумо ҳамчун декан вале ба ягон факултет таъин нашудаед. Лутфан бо администратор тамос гиред.
        </p>
      </PremiumCard>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-800 to-slate-900 p-8 text-white shadow-xl">
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-2 text-slate-400 font-bold text-xs uppercase tracking-widest">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Деканат · {faculty?.code}
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-black tracking-tight">
              {faculty?.name || <Skeleton className="h-9 w-64 bg-slate-700" />}
            </h1>
            <p className="text-slate-400 text-sm font-medium max-w-xl">
              Идоракунии умумии факултет, кадрҳо, гурӯҳҳо ва натиҷаҳои таҳсил. Система дар ҳолати муқаррарӣ кор мекунад.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild className="premium-btn-primary">
              <Link to="/dean/approvals">
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Тасдиқҳо ({counts?.pendingContracts ?? 0})
              </Link>
            </Button>
            <Button asChild variant="outline" className="bg-white/5 border-white/10 hover:bg-white/10 text-white">
              <Link to="/dean/reports">
                <TrendingUp className="h-4 w-4 mr-2" />
                Гузоришҳо
              </Link>
            </Button>
          </div>
        </div>
        <div className="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      </div>

      {/* Primary Stats Grid */}
      <EightBlockGrid>
        <PremiumCard
          title="Кафедраҳо"
          icon={Building2}
          iconColor="text-blue-500"
          className="bg-blue-50/30 border-blue-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.departments}</span>
            <div className="text-xs font-bold text-blue-600 bg-blue-100/50 px-2 py-1 rounded">ACTIVE</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Гурӯҳҳо"
          icon={Users2}
          iconColor="text-violet-500"
          className="bg-violet-50/30 border-violet-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.groups}</span>
            <div className="text-xs font-bold text-violet-600 bg-violet-100/50 px-2 py-1 rounded">TOTAL</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Донишҷӯён"
          icon={GraduationCap}
          iconColor="text-emerald-500"
          className="bg-emerald-50/30 border-emerald-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.students}</span>
            <div className="text-xs font-bold text-emerald-600 bg-emerald-100/50 px-2 py-1 rounded">STUDENTS</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Омӯзгорон"
          icon={BookOpen}
          iconColor="text-amber-500"
          className="bg-amber-50/30 border-amber-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.teachers}</span>
            <div className="text-xs font-bold text-amber-600 bg-amber-100/50 px-2 py-1 rounded">STAFF</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Шартномаҳо"
          description="Интизори тасдиқ"
          icon={Receipt}
          iconColor="text-orange-500"
          className={cn(counts?.pendingContracts ? "bg-orange-50 border-orange-200 shadow-sm" : "bg-slate-50/50 border-slate-100")}
        >
          <div className="flex items-end justify-between">
            <span className={cn("text-3xl font-black", counts?.pendingContracts ? "text-orange-600" : "")}>
              {loading ? <Skeleton className="h-9 w-12" /> : counts?.pendingContracts}
            </span>
            {counts?.pendingContracts ? <Badge className="bg-orange-500 animate-pulse">PENDING</Badge> : null}
          </div>
        </PremiumCard>

        <PremiumCard
          title="Хатарҳо"
          description="Донишҷӯёни дар хатар"
          icon={AlertTriangle}
          iconColor="text-rose-500"
          className={cn(counts?.riskAlerts ? "bg-rose-50 border-rose-200" : "bg-slate-50/50 border-slate-100")}
        >
          <div className="flex items-end justify-between">
            <span className={cn("text-3xl font-black", counts?.riskAlerts ? "text-rose-600" : "")}>
              {loading ? <Skeleton className="h-9 w-12" /> : counts?.riskAlerts}
            </span>
            {counts?.riskAlerts ? <Badge variant="destructive">URGENT</Badge> : null}
          </div>
        </PremiumCard>

        <PremiumCard
          title="Нақшаи таълим"
          icon={BookOpen}
          iconColor="text-indigo-500"
          className="bg-indigo-50/30 border-indigo-100/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.curriculum}</span>
            <div className="text-[10px] uppercase font-black text-indigo-600 tracking-tighter">PLANS</div>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Имтиҳонҳо"
          icon={TrendingUp}
          iconColor="text-slate-500"
          className="bg-slate-50 border-slate-200/50"
        >
          <div className="flex items-end justify-between">
            <span className="text-3xl font-black">{loading ? <Skeleton className="h-9 w-12" /> : counts?.exams}</span>
            <div className="text-[10px] uppercase font-black text-slate-500 tracking-tighter">SESSIONS</div>
          </div>
        </PremiumCard>
      </EightBlockGrid>

      {/* Tables Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PremiumCard
          title="Кафедраҳои факултет"
          description="Таҳлили миқдории донишҷӯён ва омӯзгорон"
          icon={Building2}
          className="p-0 overflow-hidden"
          actions={
            <Button variant="ghost" size="sm" asChild className="text-xs font-bold text-primary hover:bg-primary/5">
              <Link to="/dean/departments">Ҳамааш <ChevronRight className="h-4 w-4 ml-1" /></Link>
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <table className="smart-table">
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
                ) : departments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-muted-foreground">Кафедраҳо ёфт нашуданд</td>
                  </tr>
                ) : (
                  departments.map((d) => (
                    <tr key={d.id}>
                      <td className="font-mono text-xs text-muted-foreground">{d.code}</td>
                      <td className="font-bold text-sm">{d.name}</td>
                      <td className="text-center font-medium">{d.studentCount}</td>
                      <td className="text-center font-medium">{d.teacherCount}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </PremiumCard>

        <PremiumCard
          title="Топ-гурӯҳҳо аз рӯи GPA"
          description="Натиҷаҳои баландтарини таҳсил"
          icon={TrendingUp}
          className="p-0 overflow-hidden"
          actions={
            <Button variant="ghost" size="sm" asChild className="text-xs font-bold text-primary hover:bg-primary/5">
              <Link to="/dean/performance">Натиҷаҳо <ChevronRight className="h-4 w-4 ml-1" /></Link>
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <table className="smart-table">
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
                ) : groupPerf.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-muted-foreground">Гурӯҳҳо ёфт нашуданд</td>
                  </tr>
                ) : (
                  groupPerf.map((g) => (
                    <tr key={g.id}>
                      <td className="font-bold text-sm">{g.name}</td>
                      <td className="text-xs text-muted-foreground font-medium">{g.course}-курс</td>
                      <td className="text-center font-medium">{g.students}</td>
                      <td className="text-right">
                        {g.avgGpa == null ? (
                          <span className="text-muted-foreground text-xs">—</span>
                        ) : (
                          <Badge 
                            variant="secondary"
                            className={cn(
                              "font-black tracking-tighter text-[11px] px-2",
                              g.avgGpa >= 76 ? "bg-emerald-100 text-emerald-700" : 
                              g.avgGpa >= 70 ? "bg-blue-100 text-blue-700" : 
                              g.avgGpa >= 50 ? "bg-amber-100 text-amber-700" : 
                              "bg-rose-100 text-rose-700"
                            )}
                          >
                            {g.avgGpa.toFixed(1)}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </PremiumCard>
      </div>

      {/* Quick Actions */}
      <PremiumCard title="Амалҳои зуд" icon={Sparkles} className="bg-slate-50/50">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { to: "/dean/approvals", label: "Тасдиқҳо", icon: ClipboardCheck, color: "text-blue-600", bg: "bg-blue-50" },
            { to: "/dean/students", label: "Донишҷӯён", icon: GraduationCap, color: "text-emerald-600", bg: "bg-emerald-50" },
            { to: "/dean/teachers", label: "Кадрҳо", icon: BookOpen, color: "text-violet-600", bg: "bg-violet-50" },
            { to: "/dean/announcements", label: "Эълон сохтан", icon: Megaphone, color: "text-amber-600", bg: "bg-amber-50" },
          ].map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="flex items-center gap-3 rounded-xl border border-border bg-white p-4 transition-all hover:shadow-md hover:border-primary/20 group"
            >
              <div className={cn("p-2 rounded-lg transition-colors group-hover:scale-110 duration-300", q.bg, q.color)}>
                <q.icon className="h-5 w-5" />
              </div>
              <span className="text-sm font-bold text-slate-700">{q.label}</span>
            </Link>
          ))}
        </div>
      </PremiumCard>
    </div>
  );
}
