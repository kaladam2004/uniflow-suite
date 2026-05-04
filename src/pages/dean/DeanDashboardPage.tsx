import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard } from "@/components/smart/SmartCard";
import { SmartHero } from "@/components/smart/SmartHero";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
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
  const { roles } = useAuth();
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
              const { data: results } = await supabase.from("final_results").select("numeric_grade").in("student_id", studentIds);
              const valid = (results ?? []).filter((r) => r.numeric_grade != null);
              if (valid.length > 0)
                avgGpa = valid.reduce((acc, r) => acc + Number(r.numeric_grade), 0) / valid.length;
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
      <SmartCard title="Факултет таъин нашудааст" icon={AlertTriangle} tone="rose">
        <p className="text-sm text-[hsl(var(--sm-text-muted))]">
          Шумо ҳамчун декан вале ба ягон факултет таъин нашудаед. Лутфан бо администратор тамос гиред.
        </p>
      </SmartCard>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">

      {/* ── Hero ─────────────────────────────────────────────── */}
      <SmartHero
        eyebrow={`Деканат${faculty?.code ? ` · ${faculty.code}` : ""}`}
        title={faculty?.name ?? (loading ? "Бор шуда истодааст..." : "Факултет")}
        subtitle="Идоракунии умумии факултет, кадрҳо, гурӯҳҳо ва натиҷаҳои таҳсил."
        actions={
          <>
            <Button asChild>
              <Link to="/dean/approvals">
                <ClipboardCheck className="h-4 w-4" />
                Тасдиқҳо {counts?.pendingContracts ? `(${counts.pendingContracts})` : ""}
              </Link>
            </Button>
            <Button asChild variant="outline" className="border-white/25 bg-white/10 text-white hover:bg-white/20">
              <Link to="/dean/reports">
                <TrendingUp className="h-4 w-4" />
                Гузоришҳо
              </Link>
            </Button>
          </>
        }
      />

      {/* ── Stat cards ───────────────────────────────────────── */}
      <EightBlockGrid>
        <SmartCard title="Кафедраҳо" icon={Building2} tone="blue">
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {loading ? <Skeleton className="h-8 w-12" /> : counts?.departments}
          </div>
        </SmartCard>

        <SmartCard title="Гурӯҳҳо" icon={Users2} tone="violet">
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {loading ? <Skeleton className="h-8 w-12" /> : counts?.groups}
          </div>
        </SmartCard>

        <SmartCard title="Донишҷӯён" icon={GraduationCap} tone="green">
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {loading ? <Skeleton className="h-8 w-12" /> : counts?.students}
          </div>
        </SmartCard>

        <SmartCard title="Омӯзгорон" icon={BookOpen} tone="amber">
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {loading ? <Skeleton className="h-8 w-12" /> : counts?.teachers}
          </div>
        </SmartCard>

        <SmartCard
          title="Шартномаҳо"
          description="Дар интизори тасдиқ"
          icon={Receipt}
          tone={counts?.pendingContracts ? "orange" : "slate"}
        >
          <div className="mt-1 flex items-end justify-between">
            <div className="text-3xl font-bold tabular-nums">
              {loading ? <Skeleton className="h-8 w-12" /> : counts?.pendingContracts}
            </div>
            {!!counts?.pendingContracts && (
              <Badge className="animate-pulse border-0 bg-orange-500 text-white text-[10px]">
                Дар интизор
              </Badge>
            )}
          </div>
        </SmartCard>

        <SmartCard
          title="Хатарҳо"
          description="Донишҷӯёни дар хатар"
          icon={AlertTriangle}
          tone={counts?.riskAlerts ? "rose" : "slate"}
        >
          <div className="mt-1 flex items-end justify-between">
            <div className="text-3xl font-bold tabular-nums">
              {loading ? <Skeleton className="h-8 w-12" /> : counts?.riskAlerts}
            </div>
            {!!counts?.riskAlerts && (
              <Badge variant="destructive" className="text-[10px]">Фаврӣ</Badge>
            )}
          </div>
        </SmartCard>

        <SmartCard title="Нақшаи таълим" icon={BookOpen} tone="cyan">
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {loading ? <Skeleton className="h-8 w-12" /> : counts?.curriculum}
          </div>
        </SmartCard>

        <SmartCard title="Имтиҳонҳо" icon={TrendingUp} tone="slate">
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {loading ? <Skeleton className="h-8 w-12" /> : counts?.exams}
          </div>
        </SmartCard>
      </EightBlockGrid>

      {/* ── Tables ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SmartCard
          title="Кафедраҳои факултет"
          description="Таҳлили миқдории донишҷӯён ва омӯзгорон"
          icon={Building2}
          flush
          className="overflow-hidden"
          actions={
            <Button variant="ghost" size="sm" asChild className="text-xs font-bold text-primary hover:bg-primary/5">
              <Link to="/dean/departments">Ҳамааш <ChevronRight className="h-4 w-4 ml-1" /></Link>
            </Button>
          }
        >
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
                ) : departments.length === 0 ? (
                  <tr><td colSpan={4} className="py-10 text-center text-[hsl(var(--sm-text-muted))]">Кафедраҳо ёфт нашуданд</td></tr>
                ) : (
                  departments.map((d) => (
                    <tr key={d.id}>
                      <td className="font-mono text-xs text-[hsl(var(--sm-text-muted))]">{d.code}</td>
                      <td className="font-semibold text-sm">{d.name}</td>
                      <td className="text-center font-medium">{d.studentCount}</td>
                      <td className="text-center font-medium">{d.teacherCount}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SmartCard>

        <SmartCard
          title="Топ-гурӯҳҳо аз рӯи GPA"
          description="Натиҷаҳои баландтарини таҳсил"
          icon={TrendingUp}
          flush
          className="overflow-hidden"
          actions={
            <Button variant="ghost" size="sm" asChild className="text-xs font-bold text-primary hover:bg-primary/5">
              <Link to="/dean/performance">Натиҷаҳо <ChevronRight className="h-4 w-4 ml-1" /></Link>
            </Button>
          }
        >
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
                ) : groupPerf.length === 0 ? (
                  <tr><td colSpan={4} className="py-10 text-center text-[hsl(var(--sm-text-muted))]">Гурӯҳҳо ёфт нашуданд</td></tr>
                ) : (
                  groupPerf.map((g) => (
                    <tr key={g.id}>
                      <td className="font-semibold text-sm">{g.name}</td>
                      <td className="text-xs text-[hsl(var(--sm-text-muted))] font-medium">{g.course}-курс</td>
                      <td className="text-center font-medium">{g.students}</td>
                      <td className="text-right">
                        {g.avgGpa == null ? (
                          <span className="text-[hsl(var(--sm-text-muted))] text-xs">—</span>
                        ) : (
                          <Badge
                            variant="secondary"
                            className={cn(
                              "font-bold text-[11px] px-2",
                              g.avgGpa >= 76 ? "bg-emerald-100 text-emerald-700" :
                              g.avgGpa >= 70 ? "bg-blue-100 text-blue-700" :
                              g.avgGpa >= 50 ? "bg-amber-100 text-amber-700" :
                              "bg-rose-100 text-rose-700",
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
        </SmartCard>
      </div>

      {/* ── Quick actions ─────────────────────────────────────── */}
      <SmartCard title="Амалҳои зуд" icon={Sparkles} tone="slate">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { to: "/dean/approvals",    label: "Тасдиқҳо",  icon: ClipboardCheck, tone: "bg-blue-50    text-blue-600" },
            { to: "/dean/students",     label: "Донишҷӯён", icon: GraduationCap,  tone: "bg-emerald-50 text-emerald-600" },
            { to: "/dean/teachers",     label: "Кадрҳо",    icon: BookOpen,       tone: "bg-violet-50  text-violet-600" },
            { to: "/dean/announcements",label: "Эълон",     icon: Megaphone,      tone: "bg-amber-50   text-amber-600" },
          ].map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="flex items-center gap-3 rounded-xl border border-[hsl(var(--sm-border))] bg-white p-4 transition-all hover:shadow-sm hover:border-primary/20 group"
            >
              <div className={cn("p-2 rounded-lg transition-transform group-hover:scale-110 duration-200", q.tone)}>
                <q.icon className="h-5 w-5" />
              </div>
              <span className="text-sm font-semibold text-[hsl(var(--sm-text))]">{q.label}</span>
            </Link>
          ))}
        </div>
      </SmartCard>
    </div>
  );
}
