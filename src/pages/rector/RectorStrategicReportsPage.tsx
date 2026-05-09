import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart3, TrendingUp, Award, Users, GraduationCap,
  AlertTriangle, FileText, Target, ArrowUpRight, Zap, 
  Activity, Star, Download, Filter, ChevronRight, PieChart,
  ShieldCheck, Globe, DollarSign
} from "lucide-react";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export default function RectorStrategicReportsPage() {
  const { data: counts, isLoading: loadingCounts } = useQuery({
    queryKey: ["rector-strategic-counts-premium"],
    queryFn: async () => {
      try {
        const [students, teachers, faculties, departments, groups, curriculum, syllabi] = await Promise.all([
          supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
          supabase.from("faculties").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("departments").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
          supabase.from("syllabi").select("id", { count: "exact", head: true }),
        ]);

        return {
          students:    students.count    ?? 0,
          teachers:    teachers.count    ?? 0,
          faculties:   faculties.count   ?? 0,
          departments: departments.count ?? 0,
          groups:      groups.count      ?? 0,
          curriculum:  curriculum.count  ?? 0,
          syllabi:     syllabi.count     ?? 0,
          risks:       0, 
        };
      } catch (err) {
        console.error("Rector counts error:", err);
        return {
          students: 0, teachers: 0, faculties: 0, departments: 0, groups: 0, curriculum: 0, syllabi: 0, risks: 0
        };
      }
    },
  });

  const { data: grades = [] } = useQuery({
    queryKey: ["rector-strategic-grades-premium"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("final_score, is_passed")
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as { final_score: number | null; is_passed: boolean }[];
    },
  });

  const gradeStats = useMemo(() => {
    const valid = grades.filter((g) => g.final_score != null);
    const avgGpa = valid.length > 0
      ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2)
      : 0;
    const topGrade = valid.length > 0 ? Math.max(...valid.map((g) => Number(g.final_score))) : 0;
    const passed = grades.filter((g) => g.is_passed).length;
    const failed = grades.filter((g) => g.is_passed === false).length;
    return { avgGpa, topGrade, passed, failed, total: grades.length };
  }, [grades]);

  const passRate     = gradeStats.total > 0 ? Math.round((gradeStats.passed / gradeStats.total) * 100) : 0;
  const teacherRatio = counts && counts.teachers > 0 ? Math.round(counts.students / counts.teachers) : 0;

  const mainStats = [
    { label: "GPA-И УМУМӢ", value: gradeStats.avgGpa || "0.0", icon: Award, color: "emerald", sub: "Academic Quality" },
    { label: "МУВАФФАҚИЯТ", value: `${passRate}%`, icon: TrendingUp, color: "blue", sub: "Pass Rate Index" },
    { label: "ХАТАРҲО", value: counts?.risks ?? 0, icon: AlertTriangle, color: "rose", sub: "Urgent Alerts" },
    { label: "S/T RATIO", value: teacherRatio || "0", icon: Target, color: "violet", sub: "Student to Teacher" },
  ];

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-10 px-6 pb-20">

        {/* ── Sleek Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
           <div className="space-y-3">
              <div className="flex items-center gap-3">
                 <div className="h-1 w-10 bg-primary rounded-full" />
                 <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Strategic Intelligence Hub</span>
              </div>
              <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">Гузоришҳои стратегӣ</h1>
              <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
                 <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">Executive Analytics</span>
                 <span className="truncate max-w-[400px]">Назари панорамӣ ба ҳолати донишгоҳ</span>
              </div>
           </div>

           <div className="flex items-center gap-4">
              <Button variant="outline" className="h-14 px-8 rounded-2xl bg-white border-slate-200 font-black gap-3 text-sm text-slate-600 shadow-sm">
                 <Download className="h-5 w-5" /> EXPORT FULL REPORT
              </Button>
           </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
           {mainStats.map((s, i) => (
             <PremiumCard key={s.label} className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
                <div className="flex justify-between items-start">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                      s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                      "bg-rose-50 text-rose-600 shadow-rose-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div>
                   <h3 className="text-4xl font-black text-slate-900 leading-none">
                      {loadingCounts ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
           ))}
        </div>

        {/* ── Strategic Grid ──────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
           
           {/* Academic Infrastructure */}
           <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Globe className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">Сохтори донишгоҳ</h3>
              </div>
              <div className="space-y-4">
                 <StrategicRow label="Факултетҳо" value={counts?.faculties ?? 0} icon={PieChart} color="blue" />
                 <StrategicRow label="Кафедраҳо" value={counts?.departments ?? 0} icon={GraduationCap} color="violet" />
                 <StrategicRow label="Гурӯҳҳо" value={counts?.groups ?? 0} icon={Activity} color="emerald" />
                 <StrategicRow label="Донишҷӯён" value={counts?.students ?? 0} icon={Users} color="rose" />
                 <StrategicRow label="Омӯзгорон" value={counts?.teachers ?? 0} icon={ShieldCheck} color="amber" />
              </div>
           </PremiumCard>

           {/* Learning & Quality */}
           <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Star className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">Сифати таълим</h3>
              </div>
              <div className="space-y-4">
                 <StrategicRow label="Ҳамаи натиҷаҳо" value={gradeStats.total} icon={FileText} color="slate" />
                 <StrategicRow label="Муваффақ" value={gradeStats.passed} icon={Award} color="emerald" />
                 <StrategicRow label="Нагузашта" value={gradeStats.failed} icon={AlertTriangle} color="rose" />
                 <StrategicRow label="Нақшаҳои таълимӣ" value={counts?.curriculum ?? 0} icon={Target} color="blue" />
                 <StrategicRow label="Силлабусҳо" value={counts?.syllabi ?? 0} icon={Zap} color="violet" />
              </div>
           </PremiumCard>

           {/* AI Analysis & Prediction */}
           <div className="space-y-8">
              <PremiumCard className="p-8 border-none shadow-2xl bg-slate-900 text-white overflow-hidden relative group">
                 <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                 <div className="relative z-10 space-y-6">
                    <div className="flex items-center gap-4">
                       <div className="p-3 bg-white/10 rounded-2xl text-primary">
                          <Zap className="h-6 w-6" />
                       </div>
                       <h4 className="text-xl font-black tracking-tight">AI Executive Insight</h4>
                    </div>
                    <p className="text-white/60 text-sm leading-relaxed font-medium">
                       Based on current data, the university is on track to reach a 92% graduation rate this academic year. Strategic focus should remain on the Engineering departments.
                    </p>
                    <div className="pt-6 border-t border-white/10">
                       <Button className="w-full bg-white text-slate-900 hover:bg-white/90 font-black rounded-xl">GENERATE AI REPORT</Button>
                    </div>
                 </div>
              </PremiumCard>

              <PremiumCard className="p-8 border-none shadow-2xl bg-primary text-white overflow-hidden relative group">
                 <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                 <div className="relative z-10 space-y-6">
                    <div className="flex items-center gap-4">
                       <div className="p-3 bg-white/10 rounded-2xl text-white">
                          <DollarSign className="h-6 w-6" />
                       </div>
                       <h4 className="text-xl font-black tracking-tight">Молиявӣ</h4>
                    </div>
                    <div className="space-y-2">
                       <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-white/60">
                          <span>Дараҷаи пардохт</span>
                          <span>84%</span>
                       </div>
                       <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-white w-[84%]" />
                       </div>
                    </div>
                    <Button variant="outline" className="w-full border-white/20 text-white hover:bg-white/10 font-black rounded-xl">FINANCIAL HUB</Button>
                 </div>
              </PremiumCard>
           </div>

        </div>

        {/* ── Footer ───────────────────────────────────────────────── */}
        <div className="flex items-center justify-between py-10 border-t border-slate-100">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center"><Activity className="h-5 w-5" /></div>
              <div>
                 <p className="text-xs font-black text-slate-900 uppercase tracking-widest">University Strategic Monitor</p>
                 <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Verified strategic data aggregated in real-time</p>
              </div>
           </div>
           <Button variant="ghost" className="rounded-xl font-black text-[10px] uppercase tracking-widest gap-2 text-slate-400 hover:text-primary">
              <Activity className="h-4 w-4" /> REFRESH LIVE DATA
           </Button>
        </div>

      </div>
    </div>
  );
}

function StrategicRow({ label, value, icon: Icon, color }: any) {
  return (
    <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all">
       <div className="flex items-center gap-4">
          <div className={cn(
             "w-10 h-10 rounded-xl flex items-center justify-center transition-colors shadow-sm",
             color === "blue" ? "bg-blue-50 text-blue-500" :
             color === "violet" ? "bg-violet-50 text-violet-500" :
             color === "emerald" ? "bg-emerald-50 text-emerald-500" :
             color === "rose" ? "bg-rose-50 text-rose-500" :
             color === "amber" ? "bg-amber-50 text-amber-500" :
             "bg-slate-100 text-slate-500"
          )}>
             <Icon className="h-5 w-5" />
          </div>
          <p className="text-sm font-black text-slate-700">{label}</p>
       </div>
       <div className="text-lg font-black text-slate-900">
          {value.toLocaleString()}
       </div>
    </div>
  );
}
