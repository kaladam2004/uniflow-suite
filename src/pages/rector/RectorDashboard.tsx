import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { SmartCard, SmartStatCard, SmartTable, SmartBadge } from "@/components/smart";
import {
  Building2, Users, GraduationCap, TrendingUp, Award, AlertTriangle,
  Megaphone, FileText, ChevronRight, Sparkles, Activity, Crown, BarChart3, Receipt, Plus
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
      try {
        const [exams, finalResults, announcements, curriculum, risks, contracts, balanceData] = await Promise.all([
          supabase.from("exams").select("id", { count: "exact", head: true }),
          supabase.from("final_results").select("id", { count: "exact", head: true }),
          supabase.from("announcements").select("id", { count: "exact", head: true }),
          supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
          supabase.from("risk_alerts").select("id", { count: "exact", head: true }).eq("is_resolved", false),
          supabase.from("student_contracts").select("id", { count: "exact", head: true }).neq("status", "paid"),
          supabase.from("student_contracts").select("balance_amount"),
        ]);
        
        const totalBalance = (balanceData.data ?? []).reduce((acc, curr) => acc + (Number(curr.balance_amount) || 0), 0);

        return {
          exams: exams.count ?? 0,
          finalResults: finalResults.count ?? 0,
          riskAlerts: risks.count ?? 0,
          contracts: contracts.count ?? 0,
          announcements: announcements.count ?? 0,
          curriculum: curriculum.count ?? 0,
          totalBalance,
        };
      } catch (err) {
        console.error("Rector dashboard counts error:", err);
        return { exams: 0, finalResults: 0, riskAlerts: 0, contracts: 0, announcements: 0, curriculum: 0, totalBalance: 0 };
      }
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
        .select("student_id, final_score, is_passed")
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as { student_id: string; final_score: number | null; is_passed: boolean }[];
    },
  });

  const { data: allRisks = [] } = useQuery({
    queryKey: ["rector-batch-risks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("risk_alerts")
        .select("student_id, students!inner(faculty_id)")
        .eq("is_resolved", false);
      if (error) return [];
      return data as any[];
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
    const riskMap = new Map<string, number>();
    for (const r of allRisks) {
      const facId = (r.students as any)?.faculty_id;
      if (facId) riskMap.set(facId, (riskMap.get(facId) || 0) + 1);
    }

    const gradeMap = new Map<string, { final_score: number | null; is_passed: boolean }[]>();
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
      const valid = grades.filter((g) => g.final_score != null);
      const avgGpa =
        valid.length > 0
          ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2)
          : null;
      const passRate =
        grades.length > 0
          ? Math.round((grades.filter((g) => g.is_passed).length / grades.length) * 100)
          : null;
      const atRisk = riskMap.get(f.id) || 0;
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
      <section className="mb-6 rounded-[32px] border border-white/40 bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-8 text-white shadow-2xl relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32 group-hover:scale-125 transition-transform duration-1000" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-400/20 rounded-full blur-2xl -ml-24 -mb-24" />
        
        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg border border-white/30">
                <Crown className="h-4 w-4 text-amber-300" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/80">
                Strategic Oversight Center {semesterLabel ? ` · ${semesterLabel}` : ""}
              </span>
            </div>
            <h1 className="text-3xl font-black tracking-tight md:text-4xl">
              Хуш омадед, <span className="text-amber-200">{userName}</span>
            </h1>
            <p className="text-sm font-medium text-white/70 max-w-xl leading-relaxed">
              Мудирияти стратегӣ, назорати сифати таълим ва мониторинги фаъолияти тамоми сохторҳои донишгоҳ дар як платформаи зеҳнӣ.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate("/rector/strategic-reports")}
              className="h-12 px-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-[12px] font-black uppercase tracking-widest hover:bg-white/20 transition-all flex items-center gap-2 shadow-lg"
            >
              <BarChart3 className="h-4 w-4 text-indigo-200" /> Гузориши стратегӣ
            </button>
            <button
              onClick={() => navigate("/rector/orders")}
              className="h-12 px-5 rounded-2xl bg-white text-indigo-600 text-[12px] font-black uppercase tracking-widest hover:bg-white/90 transition-all shadow-xl flex items-center gap-2"
            >
              <Plus className="h-4 w-4" /> Фармони нав
            </button>
          </div>
        </div>
      </section>

      <section className="mb-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <SmartStatCard label="Факултетҳо"           value={faculties.length}              icon={Building2}     tone="indigo" />
          <SmartStatCard label="Донишҷӯён"            value={allStudents.length}            icon={Users}         tone="blue"   />
          <SmartStatCard label="GPA-и миёна"          value={totalAvgGpa || "—"}            icon={TrendingUp}    tone="amber"  />
          <SmartStatCard label="Муваффақият"          value={`${overallPassRate}%`}         icon={Activity}      tone="emerald" />
          <SmartStatCard label="Хатарҳо"              value={counts?.riskAlerts ?? 0}       icon={AlertTriangle} tone="rose"   />
          <SmartStatCard label="Бақияи пардохт"      value={`${(counts?.totalBalance ?? 0).toLocaleString()} TJS`} icon={Receipt} tone="orange" />
          <SmartStatCard label="Омӯзгорон"            value={allTeachers.length}            icon={Award}         tone="violet" />
          <SmartStatCard label="Эълонҳо"              value={counts?.announcements ?? 0}    icon={Megaphone}     tone="slate"  />
        </div>
      </section>

      <section className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SmartCard
          title="Нишондиҳандаҳои факултетҳо"
          flush
          className="lg:col-span-8 border-none shadow-2xl shadow-slate-200/40 rounded-[32px]"
          action={
            <button onClick={() => navigate("/rector/performance")} className="h-9 px-4 rounded-xl bg-slate-50 text-slate-600 text-[11px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all flex items-center gap-2">
              Тафсилот <ChevronRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          <SmartTable
            columns={[
              { key: "n",    header: "№",           width: "40px",  render: (_: any, i: number) => <span className="text-slate-400 font-mono text-[10px]">{i + 1}</span> },
              { key: "name", header: "Факултет",                    render: (r: any) => <span className="font-bold text-slate-800">{r.name}</span> },
              { key: "d",    header: "Кафедра",     numeric: true,  render: (r: any) => <span className="font-semibold text-slate-600">{r.departments}</span> },
              { key: "s",    header: "Донишҷӯ",     numeric: true,  render: (r: any) => <span className="font-semibold text-slate-600">{r.students}</span> },
              { key: "gpa",  header: "GPA",         numeric: true,  render: (r: any) => <span className="font-black text-indigo-600">{r.avgGpa ?? "—"}</span> },
              {
                key: "pass", header: "Сифат",
                render: (r: any) =>
                  r.passRate == null ? (
                    <span className="text-slate-300">—</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-1 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={cn("h-full rounded-full", r.passRate >= 75 ? "bg-emerald-500" : r.passRate >= 50 ? "bg-amber-500" : "bg-rose-500")}
                          style={{ width: `${r.passRate}%` }}
                        />
                      </div>
                      <span className={cn("text-[11px] font-black", r.passRate >= 75 ? "text-emerald-600" : r.passRate >= 50 ? "text-amber-600" : "text-rose-600")}>
                        {r.passRate}%
                      </span>
                    </div>
                  ),
              },
              {
                key: "risk", header: "Хатар", numeric: true,
                render: (r: any) => (
                  <SmartBadge variant={r.atRisk > 0 ? "danger" : "success"} className="rounded-lg font-black text-[10px]">
                    {r.atRisk}
                  </SmartBadge>
                )
              }
            ]}
            rows={facultyPerf}
            rowKey={(r: any) => r.id}
            emptyMessage={loading ? "Бор шуда истодааст..." : "Маълумот нест"}
          />
        </SmartCard>

        <SmartCard
          title="Фармонҳои охирин"
          className="lg:col-span-4 border-none shadow-2xl shadow-slate-200/40 rounded-[32px]"
          action={
            <button onClick={() => navigate("/rector/orders")} className="h-9 px-4 rounded-xl bg-slate-50 text-slate-600 text-[11px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all flex items-center gap-2">
              Ҳама <ChevronRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {decrees.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 italic">
              {loadingDecrees ? "Бор шуда истодааст..." : "Ҳоло фармон нест"}
            </div>
          ) : (
            <div className="space-y-4">
              {decrees.map((d: any) => (
                <button
                  key={d.id}
                  onClick={() => navigate(`/rector/orders/${d.id}`)}
                  className="w-full flex items-start gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-all border border-transparent hover:border-slate-200 group text-left"
                >
                  <div className="mt-1 h-8 w-8 rounded-xl bg-white flex items-center justify-center border border-slate-200 group-hover:scale-110 transition-transform">
                    <Megaphone className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-xs font-bold text-slate-800 leading-relaxed">{d.title}</div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                        {new Date(d.created_at).toLocaleDateString("ru-RU")}
                      </span>
                      {d.category && (
                        <SmartBadge variant="info" className="text-[8px] font-black uppercase px-1.5 py-0 rounded-md border-slate-200 text-slate-500">
                          {d.category}
                        </SmartBadge>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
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
