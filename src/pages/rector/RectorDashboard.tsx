import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  SmartShell,
  SmartCard,
  SmartStatCard,
  SmartTable,
  SmartBadge,
} from "@/components/smart";
import {
  Building2,
  Users,
  GraduationCap,
  TrendingUp,
  Award,
  AlertTriangle,
  Megaphone,
  FileText,
  ChevronRight,
  Sparkles,
  Activity,
  Crown,
  BarChart3,
} from "lucide-react";
import { RECTOR_NAV } from "./_rectorNav";

interface Counts {
  faculties: number;
  departments: number;
  groups: number;
  students: number;
  teachers: number;
  staff: number;
  exams: number;
  finalResults: number;
  riskAlerts: number;
  contracts: number;
  announcements: number;
  curriculum: number;
}

interface FacultyPerf {
  id: string;
  name: string;
  departments: number;
  groups: number;
  students: number;
  avgGpa: number | null;
  passRate: number | null;
}

interface DecreeRow {
  id: string;
  title: string;
  category: string | null;
  created_at: string;
}

export default function RectorDashboard() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();

  const [counts, setCounts] = useState<Counts | null>(null);
  const [facultyPerf, setFacultyPerf] = useState<FacultyPerf[]>([]);
  const [decrees, setDecrees] = useState<DecreeRow[]>([]);
  const [activeSemester, setActiveSemester] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // ===== Active semester / academic year =====
        const { data: sem } = await supabase
          .from("semesters")
          .select("type, academic_year:academic_years(name)")
          .eq("is_current", true)
          .maybeSingle();
        if (sem && !cancelled) {
          const ay = (sem as any).academic_year?.name ?? "";
          const typeLabel = sem.type === "autumn" ? "Тирамоҳ" : sem.type === "spring" ? "Баҳор" : "Тобистон";
          setActiveSemester(`${ay} • ${typeLabel}`);
        }

        // ===== Counts (parallel) =====
        const [
          faculties, departments, groups, students, teachers, staff,
          exams, finalResults, riskAlerts, contracts, announcements, curriculum,
        ] = await Promise.all([
          supabase.from("faculties").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("departments").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
          supabase.from("profiles").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("exams").select("id", { count: "exact", head: true }),
          supabase.from("final_results").select("id", { count: "exact", head: true }),
          supabase.from("risk_alerts").select("id", { count: "exact", head: true }).eq("is_resolved", false),
          supabase.from("student_contracts").select("id", { count: "exact", head: true }),
          supabase.from("announcements").select("id", { count: "exact", head: true }),
          supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
        ]);

        if (cancelled) return;

        setCounts({
          faculties: faculties.count ?? 0,
          departments: departments.count ?? 0,
          groups: groups.count ?? 0,
          students: students.count ?? 0,
          teachers: teachers.count ?? 0,
          staff: staff.count ?? 0,
          exams: exams.count ?? 0,
          finalResults: finalResults.count ?? 0,
          riskAlerts: riskAlerts.count ?? 0,
          contracts: contracts.count ?? 0,
          announcements: announcements.count ?? 0,
          curriculum: curriculum.count ?? 0,
        });

        // ===== Faculty performance =====
        const { data: facData } = await supabase
          .from("faculties")
          .select("id, name_tg")
          .is("deleted_at", null);

        if (facData && !cancelled) {
          const perf: FacultyPerf[] = await Promise.all(
            facData.map(async (f) => {
              const [{ count: dCount }, { count: gCount }, { data: studentRows }] = await Promise.all([
                supabase.from("departments").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
                supabase.from("groups").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
                supabase.from("students").select("id").eq("faculty_id", f.id).is("deleted_at", null),
              ]);
              const studentIds = (studentRows ?? []).map((s: any) => s.id);
              let avgGpa: number | null = null;
              let passRate: number | null = null;
              if (studentIds.length > 0) {
                const { data: grades } = await supabase
                  .from("final_results")
                  .select("numeric_grade, is_passed")
                  .in("student_id", studentIds);
                if (grades && grades.length > 0) {
                  const valid = grades.filter((g: any) => g.numeric_grade != null);
                  if (valid.length > 0) {
                    avgGpa = +(valid.reduce((a: number, g: any) => a + Number(g.numeric_grade), 0) / valid.length).toFixed(2);
                  }
                  const passed = grades.filter((g: any) => g.is_passed).length;
                  passRate = +((passed / grades.length) * 100).toFixed(0);
                }
              }
              return {
                id: f.id,
                name: f.name_tg,
                departments: dCount ?? 0,
                groups: gCount ?? 0,
                students: studentIds.length,
                avgGpa,
                passRate,
              };
            })
          );
          if (!cancelled) setFacultyPerf(perf);
        }

        // ===== Decrees / announcements =====
        const { data: annData } = await supabase
          .from("announcements")
          .select("id, title, category, created_at")
          .order("created_at", { ascending: false })
          .limit(6);
        if (!cancelled && annData) setDecrees(annData as any);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "Ректор";

  const totalAvgGpa = facultyPerf.length > 0
    ? +(facultyPerf.filter(f => f.avgGpa != null).reduce((a, f) => a + (f.avgGpa ?? 0), 0) /
       Math.max(1, facultyPerf.filter(f => f.avgGpa != null).length)).toFixed(2)
    : 0;

  const overallPassRate = facultyPerf.length > 0
    ? Math.round(facultyPerf.filter(f => f.passRate != null).reduce((a, f) => a + (f.passRate ?? 0), 0) /
       Math.max(1, facultyPerf.filter(f => f.passRate != null).length))
    : 0;

  return (
    <SmartShell
      brand="SMART UMS · Ректорат"
      user={{ name: userName, role: "Ректори донишгоҳ", avatarUrl: profile?.avatar_url }}
      items={RECTOR_NAV}
      pageTitle="Панели иҷроияи Ректор"
      pageSubtitle={activeSemester ? `Семестри ҷорӣ: ${activeSemester}` : "Идоракунии стратегии донишгоҳ"}
    >
      {/* ============ Hero strip ============ */}
      <section className="mb-5 rounded-xl border border-[hsl(var(--sm-border))] bg-gradient-to-r from-[hsl(218_60%_22%)] via-[hsl(218_60%_28%)] to-[hsl(354_78%_42%)] p-5 text-white shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-300" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Дафтари ректор
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight md:text-2xl">
              Хуш омадед, {userName}
            </h2>
            <p className="text-[13px] text-white/75">
              Шумо тамоми факултетҳо, кадрҳо ва натиҷаҳои донишгоҳро дар як ҷой назорат мекунед.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate("/rector/strategic-reports")}
              className="rounded-md bg-white/15 px-3 py-1.5 text-[12px] font-medium backdrop-blur hover:bg-white/25 transition"
            >
              <BarChart3Inline /> Гузориши стратегӣ
            </button>
            <button
              onClick={() => navigate("/rector/orders")}
              className="rounded-md bg-amber-300 px-3 py-1.5 text-[12px] font-semibold text-[hsl(218_60%_22%)] hover:bg-amber-200 transition"
            >
              + Фармони нав
            </button>
          </div>
        </div>
      </section>

      {/* ============ ROW 1 : 8 KPI ============ */}
      <section className="mb-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <SmartStatCard label="Факултетҳо" value={counts?.faculties ?? "—"} icon={Building2} tone="rose" />
          <SmartStatCard label="Кафедраҳо" value={counts?.departments ?? "—"} icon={GraduationCap} tone="amber" />
          <SmartStatCard label="Донишҷӯён" value={counts?.students ?? "—"} icon={Users} tone="blue" delta={{ value: "+12 ин ҳафта", direction: "up" }} />
          <SmartStatCard label="Профессорон" value={counts?.teachers ?? "—"} icon={Users} tone="violet" />
          <SmartStatCard label="GPA-и миёна" value={totalAvgGpa || "—"} icon={Award} tone="green" />
          <SmartStatCard label="Дараҷаи муваффақият" value={`${overallPassRate}%`} icon={TrendingUp} tone="cyan" />
          <SmartStatCard label="Хатарҳои таҳсилӣ" value={counts?.riskAlerts ?? 0} icon={AlertTriangle} tone="orange" />
          <SmartStatCard label="Имтиҳонҳо" value={counts?.exams ?? 0} icon={FileText} tone="slate" />
        </div>
      </section>

      {/* ============ ROW 2 : Faculty performance + Decrees ============ */}
      <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <SmartCard
          number={1}
          title="Натиҷаи факултетҳо"
          flush
          className="lg:col-span-8"
          action={
            <button onClick={() => navigate("/rector/performance")} className="smart-btn smart-btn-ghost">
              Тафсилот <ChevronRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          <SmartTable
            columns={[
              { key: "n", header: "№", width: "40px", render: (_: any, i: number) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
              { key: "name", header: "Факултет", render: (r: FacultyPerf) => <span className="font-medium text-[hsl(var(--sm-text))]">{r.name}</span> },
              { key: "d", header: "Кафедра", numeric: true, render: (r: FacultyPerf) => r.departments },
              { key: "g", header: "Гурӯҳ", numeric: true, render: (r: FacultyPerf) => r.groups },
              { key: "s", header: "Донишҷӯ", numeric: true, render: (r: FacultyPerf) => r.students },
              { key: "gpa", header: "GPA", numeric: true, render: (r: FacultyPerf) => r.avgGpa ?? "—" },
              {
                key: "pass",
                header: "Муваффақият",
                render: (r: FacultyPerf) =>
                  r.passRate == null ? (
                    <span className="text-[hsl(var(--sm-text-muted))]">—</span>
                  ) : (
                    <SmartBadge variant={r.passRate >= 75 ? "success" : r.passRate >= 50 ? "warn" : "danger"}>
                      {r.passRate}%
                    </SmartBadge>
                  ),
              },
            ]}
            rows={facultyPerf}
            rowKey={(r) => r.id}
            emptyMessage={loading ? "Бор шуда истодааст..." : "Маълумот нест"}
          />
        </SmartCard>

        <SmartCard
          number={2}
          title="Фармонҳо ва эълонҳо"
          className="lg:col-span-4"
          action={
            <button onClick={() => navigate("/rector/orders")} className="smart-btn smart-btn-ghost">
              Ҳама <ChevronRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {decrees.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-[hsl(var(--sm-text-muted))]">
              {loading ? "Бор шуда..." : "Ҳоло фармон нест"}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {decrees.map((d) => (
                <li key={d.id} className="flex items-start gap-2.5 rounded-md border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))] p-2.5 hover:bg-[hsl(var(--sm-surface-hover))] transition">
                  <Megaphone className="mt-0.5 h-4 w-4 text-[hsl(218_60%_35%)]" />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[12.5px] font-medium text-[hsl(var(--sm-text))]">
                      {d.title}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[10.5px] text-[hsl(var(--sm-text-muted))]">
                      {d.category && <SmartBadge variant="info">{d.category}</SmartBadge>}
                      <span>{new Date(d.created_at).toLocaleDateString("ru-RU")}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SmartCard>
      </section>

      {/* ============ ROW 3 : 4 strategic shortcuts ============ */}
      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ShortcutCard
          n={3}
          icon={Building2}
          title="Сохтори донишгоҳ"
          desc="Факултетҳо, кафедраҳо, гурӯҳҳо"
          stat={`${counts?.faculties ?? 0} факултет · ${counts?.departments ?? 0} кафедра`}
          onClick={() => navigate("/rector/faculties")}
        />
        <ShortcutCard
          n={4}
          icon={Users}
          title="Кадрҳо"
          desc="Профессорон ва кормандон"
          stat={`${counts?.teachers ?? 0} муаллим · ${counts?.staff ?? 0} корманд`}
          onClick={() => navigate("/rector/staff")}
        />
        <ShortcutCard
          n={5}
          icon={Activity}
          title="Натиҷаҳои таҳсил"
          desc="GPA, имтиҳонҳо, хатарҳо"
          stat={`${counts?.finalResults ?? 0} натиҷа · ${counts?.riskAlerts ?? 0} хатар`}
          onClick={() => navigate("/rector/performance")}
        />
        <ShortcutCard
          n={6}
          icon={Sparkles}
          title="Стратегия"
          desc="Гузоришҳои тулонимуддат"
          stat={`${counts?.curriculum ?? 0} нақшаи таълимӣ`}
          onClick={() => navigate("/rector/strategic-reports")}
        />
      </section>
    </SmartShell>
  );
}

function ShortcutCard({
  n, icon: Icon, title, desc, stat, onClick,
}: {
  n: number;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  stat: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col gap-2 rounded-xl border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))] p-4 text-left transition hover:border-[hsl(354_78%_42%)] hover:shadow-md"
    >
      <div className="flex items-center justify-between">
        <span className="rounded-md bg-[hsl(354_78%_42%/0.1)] p-2 text-[hsl(354_78%_42%)]">
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-[10.5px] font-mono text-[hsl(var(--sm-text-muted))]">#{n}</span>
      </div>
      <div className="space-y-0.5">
        <div className="text-[13px] font-semibold text-[hsl(var(--sm-text))]">{title}</div>
        <div className="text-[11.5px] text-[hsl(var(--sm-text-muted))]">{desc}</div>
      </div>
      <div className="mt-auto pt-1 text-[11.5px] font-medium text-[hsl(218_60%_30%)] group-hover:text-[hsl(354_78%_42%)] transition">
        {stat}
      </div>
    </button>
  );
}

function BarChart3Inline() {
  return <BarChart3 className="mr-1 inline h-3.5 w-3.5" />;
}
