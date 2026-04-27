import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  SmartCard,
  SmartStatCard,
  SmartTable,
  SmartBadge,
} from "@/components/smart";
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
          supabase.from("exam_sessions").select("groups!inner(faculty_id)", { count: "exact", head: true }).eq("groups.faculty_id", facultyId),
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
      <SmartCard title="Факултет таъин нашудааст">
        <p className="text-sm text-[hsl(var(--sm-text-muted))]">
          Шумо ҳамчун декан вале ба ягон факултет таъин нашудаед. Лутфан бо администратор тамос гиред.
        </p>
      </SmartCard>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" />
              Деканат · {faculty?.code}
            </div>
            <h2 className="mt-1 text-2xl font-bold">{faculty?.name}</h2>
            <p className="text-sm opacity-80 mt-1">
              Идоракунии умумии факултет, кадрҳо, гурӯҳҳо ва натиҷаҳои таҳсил
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/dean/approvals" className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
              <ClipboardCheck className="h-3.5 w-3.5 mr-1" /> Тасдиқҳо
            </Link>
            <Link to="/dean/reports" className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20">
              <TrendingUp className="h-3.5 w-3.5 mr-1" /> Гузоришҳо
            </Link>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Кафедраҳо" value={counts?.departments ?? "—"} icon={Building2} tone="blue" />
        <SmartStatCard label="Гурӯҳҳо" value={counts?.groups ?? "—"} icon={Users2} tone="violet" />
        <SmartStatCard label="Донишҷӯён" value={counts?.students ?? "—"} icon={GraduationCap} tone="cyan" />
        <SmartStatCard label="Омӯзгорон" value={counts?.teachers ?? "—"} icon={BookOpen} tone="green" />
        <SmartStatCard label="Шартномаҳои интизорӣ" value={counts?.pendingContracts ?? "—"} icon={Receipt} tone="amber" />
        <SmartStatCard label="Донишҷӯёни хатарнок" value={counts?.riskAlerts ?? "—"} icon={AlertTriangle} tone="rose" />
        <SmartStatCard label="Нақшаҳои таълимӣ" value={counts?.curriculum ?? "—"} icon={BookOpen} tone="orange" />
        <SmartStatCard label="Имтиҳонҳо" value={counts?.exams ?? "—"} icon={TrendingUp} tone="slate" />
      </div>

      {/* Departments + groups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SmartCard
          title="Кафедраҳои факултет"
          number="01"
          action={
            <Link to="/dean/departments" className="text-xs font-semibold text-[hsl(var(--sm-blue))] hover:underline inline-flex items-center">
              Ҳамааш <ChevronRight className="h-3 w-3" />
            </Link>
          }
        >
          <SmartTable
            rows={departments}
            rowKey={(r) => r.id}
            emptyMessage={loading ? "Боргузорӣ…" : "Кафедраҳо нестанд"}
            columns={[
              { key: "code", header: "Рамз", render: (r) => <span className="font-mono text-xs">{r.code}</span>, width: "70px" },
              { key: "name", header: "Номи кафедра", render: (r) => <span className="font-medium">{r.name}</span> },
              { key: "stu", header: "Дон.", render: (r) => r.studentCount, numeric: true, width: "70px" },
              { key: "tea", header: "Ом.", render: (r) => r.teacherCount, numeric: true, width: "70px" },
            ]}
          />
        </SmartCard>

        <SmartCard
          title="Топ-гурӯҳҳо аз рӯи GPA"
          number="02"
          action={
            <Link to="/dean/performance" className="text-xs font-semibold text-[hsl(var(--sm-blue))] hover:underline inline-flex items-center">
              Натиҷаҳо <ChevronRight className="h-3 w-3" />
            </Link>
          }
        >
          <SmartTable
            rows={groupPerf}
            rowKey={(r) => r.id}
            emptyMessage={loading ? "Боргузорӣ…" : "Гурӯҳҳо нестанд"}
            columns={[
              { key: "name", header: "Гурӯҳ", render: (r) => <span className="font-medium">{r.name}</span> },
              { key: "course", header: "Курс", render: (r) => `${r.course}-курс`, width: "80px" },
              { key: "stu", header: "Дон.", render: (r) => r.students, numeric: true, width: "70px" },
              {
                key: "gpa",
                header: "GPA",
                numeric: true,
                width: "100px",
                render: (r) =>
                  r.avgGpa == null ? (
                    <SmartBadge variant="neutral">—</SmartBadge>
                  ) : (
                    <SmartBadge variant={r.avgGpa >= 76 ? "success" : r.avgGpa >= 70 ? "info" : r.avgGpa >= 50 ? "warn" : "danger"}>
                      {r.avgGpa.toFixed(1)}
                    </SmartBadge>
                  ),
              },
            ]}
          />
        </SmartCard>
      </div>

      {/* Quick links */}
      <SmartCard title="Амалҳои зуд" number="03">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { to: "/dean/approvals", label: "Тасдиқҳо", icon: ClipboardCheck },
            { to: "/dean/students", label: "Донишҷӯён", icon: GraduationCap },
            { to: "/dean/teachers", label: "Кадрҳо", icon: BookOpen },
            { to: "/dean/announcements", label: "Эълон сохтан", icon: Megaphone },
          ].map((q) => (
            <Link
              key={q.to}
              to={q.to}
              className="flex items-center gap-2 rounded-md border border-[hsl(var(--sm-border))] bg-white px-3 py-2 text-[13px] font-medium text-[hsl(var(--sm-text))] hover:bg-[hsl(var(--sm-blue-soft))] hover:border-[hsl(var(--sm-blue))] transition"
            >
              <q.icon className="h-4 w-4 text-[hsl(var(--sm-blue))]" />
              {q.label}
            </Link>
          ))}
        </div>
      </SmartCard>
    </div>
  );
}
