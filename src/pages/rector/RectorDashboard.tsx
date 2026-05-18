import { useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  Building2, Users, GraduationCap, TrendingUp, Award, AlertTriangle,
  Megaphone, FileText, ChevronRight, Sparkles, Activity, Crown, BarChart3, Receipt, Plus,
  ArrowUpRight, Zap, Target, History, Star, ShieldAlert
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "react-i18next";

export default function RectorDashboard() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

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
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["rector-faculties-base"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: allDepts = [] } = useQuery({ queryKey: ["rector-batch-depts"], queryFn: async () => (await supabase.from("departments").select("faculty_id").is("deleted_at", null)).data ?? [] });
  const { data: allGroups = [] } = useQuery({ queryKey: ["rector-batch-groups"], queryFn: async () => (await supabase.from("groups").select("faculty_id").is("deleted_at", null)).data ?? [] });
  const { data: allStudents = [] } = useQuery({ queryKey: ["rector-batch-students"], queryFn: async () => (await supabase.from("students").select("id, faculty_id").is("deleted_at", null)).data ?? [] });
  const { data: allGrades = [] } = useQuery({ queryKey: ["rector-batch-grades"], queryFn: async () => (await supabase.from("final_results").select("student_id, final_score, is_passed").not("final_score", "is", null).limit(3000)).data ?? [] });
  const { data: allRisks = [] } = useQuery({ queryKey: ["rector-batch-risks"], queryFn: async () => (await supabase.from("risk_alerts").select("student_id, students!inner(faculty_id)").eq("is_resolved", false)).data as any[] ?? [] });
  const { data: allTeachers = [] } = useQuery({ queryKey: ["rector-batch-teachers"], queryFn: async () => (await supabase.from("user_roles").select("user_id").eq("role", "teacher").is("revoked_at", null)).data ?? [] });
  const { data: decrees = [], isLoading: loadingDecrees } = useQuery({ queryKey: ["rector-decrees"], queryFn: async () => (await supabase.from("announcements").select("id, title, category, created_at").order("created_at", { ascending: false }).limit(6)).data ?? [] });

  const facultyPerf = useMemo(() => {
    const riskMap = new Map<string, number>();
    allRisks.forEach((r: any) => {
      const facId = r.students?.faculty_id;
      if (facId) riskMap.set(facId, (riskMap.get(facId) || 0) + 1);
    });

    const gradeMap = new Map<string, any[]>();
    allGrades.forEach((g: any) => {
      const arr = gradeMap.get(g.student_id) ?? [];
      arr.push(g);
      gradeMap.set(g.student_id, arr);
    });

    return faculties.map((f: any) => {
      const studentIds = allStudents.filter((s: any) => s.faculty_id === f.id).map((s: any) => s.id);
      const grades = studentIds.flatMap((sid) => gradeMap.get(sid) ?? []);
      const valid = grades.filter((g) => g.final_score != null);
      const avgGpa = valid.length > 0 ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2) : null;
      const passRate = grades.length > 0 ? Math.round((grades.filter((g) => g.is_passed).length / grades.length) * 100) : null;
      return {
        id: f.id,
        name: f.name_tg,
        departments: allDepts.filter((d: any) => d.faculty_id === f.id).length,
        groups: allGroups.filter((g: any) => g.faculty_id === f.id).length,
        students: studentIds.length,
        avgGpa, passRate, atRisk: riskMap.get(f.id) || 0,
      };
    });
  }, [faculties, allDepts, allGroups, allStudents, allGrades, allRisks]);

  const totalAvgGpa = useMemo(() => {
    const v = facultyPerf.filter((f) => f.avgGpa != null);
    return v.length > 0 ? +(v.reduce((a, f) => a + (f.avgGpa ?? 0), 0) / v.length).toFixed(2) : 0;
  }, [facultyPerf]);

  const overallPassRate = useMemo(() => {
    const v = facultyPerf.filter((f) => f.passRate != null);
    return v.length > 0 ? Math.round(v.reduce((a, f) => a + (f.passRate ?? 0), 0) / v.length) : 0;
  }, [facultyPerf]);

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-700">

      {/* ── Aurora Hero ─────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl p-8 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('rector.portal')}</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight leading-none">
              {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
            </h1>
            <p className="text-slate-400 text-sm max-w-md">{t('rector.subtitle')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { l: t('rector.gpaLabel'), v: totalAvgGpa || "0.0", c: "#818cf8" },
                { l: t('rector.qualityLabel'), v: `${overallPassRate}%`, c: "#34d399" },
                { l: t('rector.riskLabel'), v: counts?.riskAlerts ?? 0, c: "#f87171" },
              ].map((m, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: m.c }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{m.l}</div>
                    <div className="text-lg font-black leading-none" style={{ color: m.c }}>{m.v}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Button asChild className="h-12 px-8 rounded-2xl font-black gap-2"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <Link to="/rector/performance">
                <BarChart3 className="h-4 w-4" /> {t('rector.reportsBtn')}
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-12 px-8 rounded-2xl font-black bg-white/5 border-white/20 text-white hover:bg-white/10">
              <Link to="/rector/faculties">
                <Building2 className="h-4 w-4 mr-2" /> {t('rector.facultiesBtn')}
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Faculty Performance */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <Building2 className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('rector.facultyPerf')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                 <Link to="/rector/results">{t('rector.details')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
              </Button>
             </div>
             <div className="overflow-x-auto">
                <table className="w-full">
                   <thead>
                      <tr className="bg-slate-50/50">
                         <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('rector.tableFaculty')}</th>
                         <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('rector.tableGpa')}</th>
                         <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('rector.tableQuality')}</th>
                         <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('rector.tableRisk')}</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {facultyPerf.map((f: any) => (
                         <tr key={f.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate("/rector/results")}>
                            <td className="py-5 px-8">
                               <div className="flex flex-col">
                                  <span className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{f.name}</span>
                                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{f.students} {t('rector.studentsCount')}</span>
                               </div>
                            </td>
                            <td className="py-5 text-center font-black text-indigo-600">{f.avgGpa || "—"}</td>
                            <td className="py-5 text-center">
                               <div className="flex flex-col items-center gap-1">
                                  <div className="w-16 h-1 bg-slate-100 rounded-full overflow-hidden">
                                     <div className={cn("h-full rounded-full", (f.passRate || 0) >= 75 ? "bg-emerald-500" : (f.passRate || 0) >= 50 ? "bg-amber-500" : "bg-rose-500")} style={{ width: `${f.passRate || 0}%` }} />
                                  </div>
                                  <span className="text-[10px] font-black text-slate-500">{f.passRate || 0}%</span>
                               </div>
                            </td>
                            <td className="py-5 px-8 text-right">
                               <Badge className={cn("rounded-lg font-black text-[10px] px-3 py-1", f.atRisk > 0 ? "bg-rose-50 text-rose-600 border-none" : "bg-emerald-50 text-emerald-600 border-none")}>
                                  {f.atRisk}
                               </Badge>
                            </td>
                         </tr>
                      ))}
                   </tbody>
                </table>
             </div>
          </PremiumCard>

          {/* Strategic Actions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Target className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">{t('rector.strategy2026Title')}</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('rector.strategy2026Desc')}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('rector.viewBtn')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Sparkles className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('rector.aiInsightsTitle')}</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('rector.aiInsightsDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('rector.analysisBtn')}</Button>
                </div>
             </PremiumCard>
          </div>
        </div>

        {/* ── Side panel ─────────────────────────────────────── */}
        <div className="space-y-8">
           <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <Zap className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">{t('dashboard.quickActions')}</h3>
              </div>
              <div className="space-y-3">
                 <QuickLink label={t('rector.orgStructure')} icon={Building2} href="/rector/faculties" color="blue" />
                 <QuickLink label={t('rector.reportsExport')} icon={BarChart3} href="/rector/performance" color="violet" />
                 <QuickLink label={t('rector.staff')} icon={Users} href="/rector/staff" color="emerald" />
                 <QuickLink label={t('rector.ordersLink')} icon={FileText} href="/rector/orders" color="rose" />
                 <QuickLink label={t('rector.curriculum')} icon={GraduationCap} href="/rector/curriculum" color="amber" />
                 <QuickLink label={t('rector.settings')} icon={History} href="/rector/settings" color="slate" />
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('rector.orders')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{decrees.length}</Badge>
              </div>
              <div className="space-y-4">
                 {loadingDecrees ? (
                   Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)
                 ) : (
                   decrees.map((d: any) => (
                     <div key={d.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-white transition-all group cursor-pointer border border-transparent hover:border-slate-100 hover:shadow-sm" onClick={() => navigate(`/rector/orders/${d.id}`)}>
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                              <Megaphone className="h-4 w-4" />
                           </div>
                           <div className="flex flex-col">
                             <span className="font-bold text-xs text-slate-700 truncate max-w-[120px]">{d.title}</span>
                             <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{new Date(d.created_at).toLocaleDateString()}</span>
                           </div>
                        </div>
                        <ArrowUpRight className="h-3 w-3 text-slate-300 group-hover:text-primary" />
                     </div>
                   ))
                 )}
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/rector/orders")}>
                 {t('rector.allOrders')}
              </Button>
           </PremiumCard>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ label, icon: Icon, href, color }: any) {
  return (
    <Link
      to={href}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all group border border-transparent hover:border-slate-100"
    >
      <div className="flex items-center gap-4">
        <div className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
          color === "blue" ? "bg-blue-50 text-blue-600" :
          color === "violet" ? "bg-violet-50 text-violet-600" :
          color === "emerald" ? "bg-emerald-50 text-emerald-600" :
          color === "rose" ? "bg-rose-50 text-rose-600" :
          color === "amber" ? "bg-amber-50 text-amber-600" :
          "bg-slate-100 text-slate-600"
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <span className="text-sm font-black text-slate-700">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-colors" />
    </Link>
  );
}
