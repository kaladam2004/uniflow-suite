import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartTable, SmartBadge } from "@/components/smart";
import {
  Building2, Users, GraduationCap, TrendingUp, Award, AlertTriangle,
  Megaphone, FileText, ChevronRight, Sparkles, Activity, Crown, BarChart3,
} from "lucide-react";

export default function RectorDashboard() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();

  const { data: semester } = useQuery({
    queryKey: ["rector-semester"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("type, academic_year:academic_years(name)")
        .eq("is_current", true)
        .maybeSingle();
      return data as any;
    },
  });

  const { data: counts } = useQuery({
    queryKey: ["rector-counts"],
    queryFn: async () => {
      const [exams, finalResults, riskAlerts, contracts, announcements, curriculum] = await Promise.all([
        supabase.from("exams").select("id", { count: "exact", head: true }),
        supabase.from("final_results").select("id", { count: "exact", head: true }),
        supabase.from("risk_alerts").select("id", { count: "exact", head: true }).eq("is_resolved", false),
        supabase.from("student_contracts").select("id", { count: "exact", head: true }),
        supabase.from("announcements").select("id", { count: "exact", head: true }),
        supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
      ]);
      return {
        exams: exams.count ?? 0,
        finalResults: finalResults.count ?? 0,
        riskAlerts: riskAlerts.count ?? 0,
        contracts: contracts.count ?? 0,
        announcements: announcements.count ?? 0,
        curriculum: curriculum.count ?? 0,
      };
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["rector-faculties-base"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("faculties")
        .select("id, name_tg")
        .is("deleted_at", null)
        .order("name_tg");
      if (error) throw error;
      return (data ?? []) as { id: string; name_tg: string }[];
    },
  });

  const { data: allDepts = [] } = useQuery({
    queryKey: ["rector-batch-depts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const { data: allGroups = [] } = useQuery({
    queryKey: ["rector-batch-groups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("groups").select("faculty_id").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { faculty_id: string }[];
    },
  });

  const { data: allStudents = [] } = useQuery({
    queryKey: ["rector-batch-students"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, faculty_id")
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as { id: string; faculty_id: string }[];
    },
  });

  const { data: allGrades = [] } = useQuery({
    queryKey: ["rector-batch-grades"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("student_id, numeric_grade, is_passed")
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as { student_id: string; numeric_grade: number | null; is_passed: boolean }[];
    },
  });

  const { data: allRisks = [] } = useQuery({
    queryKey: ["rector-batch-risks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("risk_alerts")
        .select("student_id")
        .eq("is_resolved", false);
      if (error) throw error;
      return (data ?? []) as { student_id: string }[];
    },
  });

  const { data: allTeachers = [] } = useQuery({
    queryKey: ["rector-batch-teachers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher")
        .is("revoked_at", null);
      if (error) throw error;
      return (data ?? []) as { user_id: string }[];
    },
  });

  const { data: decrees = [], isLoading: loadingDecrees } = useQuery({
    queryKey: ["rector-decrees"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, category, created_at")
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const facultyPerf = useMemo(() => {
    const riskSet = new Set(allRisks.map((r) => r.student_id));
    const gradeMap = new Map<string, { numeric_grade: number | null; is_passed: boolean }[]>();
    for (const g of allGrades) {
      const arr = gradeMap.get(g.student_id) ?? [];
      arr.push(g);
      gradeMap.set(g.student_id, arr);
    }
    return faculties.map((f) => {
      const deptCount = allDepts.filter((d) => d.faculty_id === f.id).length;
      const groupCount = allGroups.filter((g) => g.faculty_id === f.id).length;
      const studentIds = allStudents.filter((s) => s.faculty_id === f.id).map((s) => s.id);
      const grades = studentIds.flatMap((sid) => gradeMap.get(sid) ?? []);
      const valid = grades.filter((g) => g.numeric_grade != null);
      const avgGpa =
        valid.length > 0
          ? +(valid.reduce((a, g) => a + Number(g.numeric_grade), 0) / valid.length).toFixed(2)
          : null;
      const passRate =
        grades.length > 0
          ? Math.round((grades.filter((g) => g.is_passed).length / grades.length) * 100)
          : null;
      const atRisk = studentIds.filter((sid) => riskSet.has(sid)).length;
      return {
        id: f.id,
        name: f.name_tg,
        departments: deptCount,
        groups: groupCount,
        students: studentIds.length,
        avgGpa,
        passRate,
        atRisk,
      };
    });
  }, [faculties, allDepts, allGroups, allStudents, allGrades, allRisks]);

  const totalAvgGpa = useMemo(() => {
    const v = facultyPerf.filter((f) => f.avgGpa != null);
    return v.length > 0
      ? +(v.reduce((a, f) => a + (f.avgGpa ?? 0), 0) / v.length).toFixed(2)
      : 0;
  }, [facultyPerf]);

  const overallPassRate = useMemo(() => {
    const v = facultyPerf.filter((f) => f.passRate != null);
    return v.length > 0
      ? Math.round(v.reduce((a, f) => a + (f.passRate ?? 0), 0) / v.length)
      : 0;
  }, [facultyPerf]);

  const semesterLabel = useMemo(() => {
    if (!semester) return null;
    const ay = (semester as any).academic_year?.name ?? "";
    const typeLabel =
      semester.type === "autumn" ? "Тирамоҳ" : semester.type === "spring" ? "Баҳор" : "Тобистон";
    return `${ay} • ${typeLabel}`;
  }, [semester]);

  const loading = faculties.length === 0 && allStudents.length === 0;
  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "Ректор";

  return (
    <>
      <section className="mb-5 rounded-xl border border-[hsl(var(--sm-border))] bg-gradient-to-r from-[hsl(218_60%_22%)] via-[hsl(218_60%_28%)] to-[hsl(354_78%_42%)] p-5 text-white shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-300" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Дафтари ректор{semesterLabel ? ` · ${semesterLabel}` : ""}
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight md:text-2xl">Хуш омадед, {userName}</h2>
            <p className="text-[13px] text-white/75">
              Шумо тамоми факултетҳо, кадрҳо ва натиҷаҳои донишгоҳро дар як ҷой назорат мекунед.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate("/rector/strategic-reports")}
              className="rounded-md bg-white/15 px-3 py-1.5 text-[12px] font-medium backdrop-blur hover:bg-white/25 transition"
            >
              <BarChart3 className="mr-1 inline h-3.5 w-3.5" /> Гузориши стратегӣ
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

      <section className="mb-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <SmartStatCard label="Факултетҳо"           value={faculties.length}              icon={Building2}     tone="rose"   />
          <SmartStatCard label="Кафедраҳо"            value={allDepts.length}               icon={GraduationCap} tone="amber"  />
          <SmartStatCard label="Донишҷӯён"            value={allStudents.length}            icon={Users}         tone="blue"   />
          <SmartStatCard label="Профессорон"          value={allTeachers.length}            icon={Users}         tone="violet" />
          <SmartStatCard label="GPA-и миёна"          value={totalAvgGpa || "—"}            icon={Award}         tone="green"  />
          <SmartStatCard label="Дараҷаи муваффақият"  value={`${overallPassRate}%`}         icon={TrendingUp}    tone="cyan"   />
          <SmartStatCard label="Хатарҳои таҳсилӣ"    value={counts?.riskAlerts ?? 0}       icon={AlertTriangle} tone="orange" />
          <SmartStatCard label="Имтиҳонҳо"            value={counts?.exams ?? 0}            icon={FileText}      tone="slate"  />
        </div>
      </section>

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
              { key: "n",    header: "№",           width: "40px",  render: (_: any, i: number) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
              { key: "name", header: "Факултет",                    render: (r: any) => <span className="font-medium text-[hsl(var(--sm-text))]">{r.name}</span> },
              { key: "d",    header: "Кафедра",     numeric: true,  render: (r: any) => r.departments },
              { key: "g",    header: "Гурӯҳ",       numeric: true,  render: (r: any) => r.groups },
              { key: "s",    header: "Донишҷӯ",     numeric: true,  render: (r: any) => r.students },
              { key: "gpa",  header: "GPA",         numeric: true,  render: (r: any) => r.avgGpa ?? "—" },
              {
                key: "pass", header: "Муваффақият",
                render: (r: any) =>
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
            rowKey={(r: any) => r.id}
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
              {loadingDecrees ? "Бор шуда..." : "Ҳоло фармон нест"}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {decrees.map((d: any) => (
                <li
                  key={d.id}
                  className="flex items-start gap-2.5 rounded-md border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))] p-2.5 hover:bg-[hsl(var(--sm-surface-hover))] transition"
                >
                  <Megaphone className="mt-0.5 h-4 w-4 text-[hsl(218_60%_35%)]" />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[12.5px] font-medium text-[hsl(var(--sm-text))]">{d.title}</div>
                    <div className="mt-1 flex items-center gap-2 text-[10.5px] text-[hsl(var(--sm-text-muted))]">
                      {d.category && <SmartBadge variant="info">{d.category}</SmartBadge>}
                      <span>{new Date(d.created_at).toLocaleDateString("tg-TJ")}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SmartCard>
      </section>

      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ShortcutCard n={3} icon={Building2}  title="Сохтори донишгоҳ" desc="Факултетҳо, кафедраҳо, гурӯҳҳо" stat={`${faculties.length} факултет · ${allDepts.length} кафедра`}          onClick={() => navigate("/rector/faculties")} />
        <ShortcutCard n={4} icon={Users}      title="Кадрҳо"           desc="Профессорон ва кормандон"        stat={`${allTeachers.length} муаллим`}                                        onClick={() => navigate("/rector/staff")} />
        <ShortcutCard n={5} icon={Activity}   title="Натиҷаҳои таҳсил" desc="GPA, имтиҳонҳо, хатарҳо"        stat={`${counts?.finalResults ?? 0} натиҷа · ${counts?.riskAlerts ?? 0} хатар`} onClick={() => navigate("/rector/performance")} />
        <ShortcutCard n={6} icon={Sparkles}   title="Стратегия"        desc="Гузоришҳои тулонимуддат"         stat={`${counts?.curriculum ?? 0} нақшаи таълимӣ`}                            onClick={() => navigate("/rector/strategic-reports")} />
      </section>
    </>
  );
}

function ShortcutCard({ n, icon: Icon, title, desc, stat, onClick }: {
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
