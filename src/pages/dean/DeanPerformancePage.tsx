import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  TrendingUp, Users, Award, 
  Target, Search, Filter, 
  Download, Sparkles, ChevronRight,
  GraduationCap, BarChart3, PieChart,
  ArrowUpRight, Info, AlertTriangle
} from "lucide-react";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface GroupPerformance {
  id: string;
  name: string;
  course: number;
  totalStudents: number;
  withGrades: number;
  avgGpa: number | null;
  passRate: number | null;
}

export default function DeanPerformancePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  
  const [rows, setRows] = useState<GroupPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  useEffect(() => {
    if (!facultyId) return;
    void fetchPerformance();
  }, [facultyId]);

  const fetchPerformance = async () => {
    try {
      setLoading(true);
      const { data: groups } = await supabase
        .from("groups")
        .select("id, name, course")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("course")
        .order("name");

      const enriched: GroupPerformance[] = await Promise.all(
        (groups ?? []).map(async (g) => {
          const { data: students } = await supabase
            .from("students")
            .select("id")
            .eq("group_id", g.id);
          
          const sids = (students ?? []).map((s) => s.id);
          if (sids.length === 0) {
            return { id: g.id, name: g.name, course: g.course, totalStudents: 0, withGrades: 0, avgGpa: null, passRate: null };
          }

          const { data: results } = await supabase
            .from("final_results")
            .select("final_score")
            .in("student_id", sids);

          const valid = (results ?? []).filter((r) => r.final_score != null);
          let avgGpa: number | null = null;
          let passRate: number | null = null;

          if (valid.length > 0) {
            avgGpa = valid.reduce((a, r) => a + Number(r.final_score), 0) / valid.length;
            const passed = valid.filter((r) => Number(r.final_score) >= 50).length;
            passRate = (passed / valid.length) * 100;
          }

          return {
            id: g.id,
            name: g.name,
            course: g.course,
            totalStudents: sids.length,
            withGrades: valid.length,
            avgGpa,
            passRate,
          };
        })
      );
      setRows(enriched);
    } catch (error: any) {
      toast.error("Хатогӣ ҳангоми боргузории натиҷаҳо");
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = useMemo(() => {
    return rows.filter(r => {
      const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase());
      const matchesCourse = courseFilter === "all" || r.course.toString() === courseFilter;
      return matchesSearch && matchesCourse;
    });
  }, [rows, search, courseFilter]);

  const stats = useMemo(() => {
    const validRows = rows.filter(r => r.avgGpa !== null);
    if (!validRows.length) return { avgGpa: 0, avgPassRate: 0, topGroup: "—", atRisk: 0 };

    const avgGpa = validRows.reduce((acc, r) => acc + (r.avgGpa || 0), 0) / validRows.length;
    const avgPassRate = validRows.reduce((acc, r) => acc + (r.passRate || 0), 0) / validRows.length;
    const topGroup = [...validRows].sort((a, b) => (b.avgGpa || 0) - (a.avgGpa || 0))[0]?.name;
    const atRisk = validRows.filter(r => (r.passRate || 0) < 60).length;
    
    const totalStudents = rows.reduce((acc, r) => acc + r.totalStudents, 0);
    const gradedStudents = rows.reduce((acc, r) => acc + r.withGrades, 0);
    const gradedPercentage = totalStudents > 0 ? (gradedStudents / totalStudents) * 100 : 0;

    return { avgGpa, avgPassRate, topGroup, atRisk, gradedPercentage, atRiskCount: atRisk };
  }, [rows]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <TrendingUp className="h-3 w-3 mr-1 text-primary" />
              Таҳлили академикӣ
            </div>
            <h1 className="premium-h1">Натиҷаҳои таҳсил</h1>
            <p className="premium-subtitle">Мониторинги муваффақият ва GPA аз рӯи гурӯҳҳои факултет.</p>
          </div>

          <div className="flex items-center gap-3">
             <Button variant="outline" className="h-11 px-6 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 font-black text-[10px] uppercase tracking-widest gap-2">
                <Download className="h-4 w-4" />
                Ҳисобот
             </Button>
          </div>
        </div>

        {/* ── Stats Grid ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           <div className="premium-card p-6 flex items-center gap-5 group hover:border-indigo-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-110 transition-transform">
                 <Target className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.avgGpa.toFixed(1)}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 mt-1">GPA-и миёна</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-emerald-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-110 transition-transform">
                 <BarChart3 className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.avgPassRate.toFixed(0)}%</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mt-1">Муваффақият</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-amber-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
                 <Award className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-xl font-black tracking-tight text-slate-800 line-clamp-1">{loading ? <Skeleton className="h-8 w-24" /> : stats.topGroup}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 mt-1">Беҳтарин гурӯҳ</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-rose-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 group-hover:scale-110 transition-transform">
                 <AlertTriangle className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.atRisk}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 mt-1">Дар хатар (Гурӯҳ)</p>
              </div>
           </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                 placeholder="Ҷустуҷӯ бо номи гурӯҳ..."
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="h-8 w-px bg-slate-200 hidden lg:block" />

           <div className="flex items-center gap-3 w-full lg:w-auto">
              <Select value={courseFilter} onValueChange={setCourseFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder="Интихоби курс" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl">
                    <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
                    {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>)}
                 </SelectContent>
              </Select>

              <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
                 <Filter className="h-4 w-4" />
              </Button>
           </div>
        </div>

        {/* ── Results Table ──────────────────────────────────── */}
        <div className="premium-card overflow-hidden border-none shadow-2xl shadow-slate-200/40">
           <div className="overflow-x-auto">
              <table className="w-full">
                 <thead>
                    <tr className="bg-slate-50/50">
                       <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Гурӯҳи академикӣ</th>
                       <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Курс</th>
                       <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">Дон.</th>
                       <th className="py-5 px-8 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">GPA-и миёна</th>
                       <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Сатҳи муваффақият</th>
                       <th className="py-5 px-8 text-right"></th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {loading ? (
                       Array.from({ length: 5 }).map((_, i) => (
                          <tr key={i}><td colSpan={6} className="p-8"><Skeleton className="h-8 w-full rounded-lg" /></td></tr>
                       ))
                    ) : filteredRows.length === 0 ? (
                       <tr>
                          <td colSpan={6} className="p-20 text-center">
                             <div className="flex flex-col items-center gap-3">
                                <Users className="h-12 w-12 text-slate-200" />
                                <p className="text-sm font-bold text-slate-400">Маълумот ёфт нашуд</p>
                             </div>
                          </td>
                       </tr>
                    ) : (
                       filteredRows.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/50 transition-all group">
                             <td className="py-6 px-8">
                                <div className="flex items-center gap-4">
                                   <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-all">
                                      <Users className="h-5 w-5" />
                                   </div>
                                   <div>
                                      <p className="font-bold text-slate-800">{r.name}</p>
                                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-tighter">Факултети ҷорӣ</p>
                                   </div>
                                </div>
                             </td>
                             <td className="py-6 text-center">
                                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600 font-black text-xs">
                                   {r.course}
                                </span>
                             </td>
                             <td className="py-6 text-center">
                                <span className="font-bold text-slate-600 tabular-nums">{r.totalStudents}</span>
                             </td>
                             <td className="py-6 px-8 text-center">
                                {r.avgGpa == null ? (
                                   <SmartBadge variant="neutral">—</SmartBadge>
                                ) : (
                                   <div className={cn(
                                      "inline-flex items-center px-4 py-1.5 rounded-xl font-black text-sm",
                                      r.avgGpa >= 76 ? "bg-emerald-50 text-emerald-600" : 
                                      r.avgGpa >= 70 ? "bg-blue-50 text-blue-600" : 
                                      r.avgGpa >= 50 ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
                                   )}>
                                      {r.avgGpa.toFixed(1)}
                                   </div>
                                )}
                             </td>
                             <td className="py-6 px-8 min-w-[200px]">
                                <div className="space-y-2">
                                   <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{r.passRate?.toFixed(0) || 0}% Муваффақият</span>
                                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">{r.withGrades}/{r.totalStudents}</span>
                                   </div>
                                    <Progress 
                                       value={r.passRate || 0} 
                                       className={cn(
                                         "h-1.5 bg-slate-100 [&>div]:transition-all",
                                         (r.passRate || 0) >= 90 ? "[&>div]:bg-emerald-500" :
                                         (r.passRate || 0) >= 70 ? "[&>div]:bg-blue-500" : "[&>div]:bg-amber-500"
                                       )}
                                    />
                                </div>
                             </td>
                             <td className="py-6 px-8 text-right">
                                <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-white hover:shadow-lg transition-all text-slate-400 hover:text-primary">
                                   <ArrowUpRight className="h-5 w-5" />
                                </Button>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </div>

        {/* ── AI Insights ───────────────────────────────────── */}
        <div className="premium-card p-8 bg-gradient-to-br from-indigo-600 to-violet-700 text-white border-none relative overflow-hidden shadow-2xl shadow-indigo-500/20">
           <div className="absolute top-0 right-0 p-12 opacity-10 rotate-12">
              <Sparkles className="h-32 w-32" />
           </div>
           <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
              <div className="w-20 h-20 rounded-[30px] bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner">
                 <Sparkles className="h-10 w-10 text-white" />
              </div>
              <div className="space-y-3 flex-1">
                 <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-200">
                    <div className="w-8 h-px bg-indigo-200" />
                    AI Academic Advisor
                 </div>
                 <h3 className="text-2xl font-black tracking-tight">Хулосаи таҳлилӣ аз AI</h3>
                 <p className="text-indigo-100/80 text-sm font-medium leading-relaxed max-w-3xl">
                    Дар факултети шумо сатҳи миёнаи муваффақият {stats.avgPassRate.toFixed(0)}%-ро ташкил медиҳад. 
                    Гурӯҳи **{stats.topGroup}** натиҷаи беҳтаринро нишон дода истодааст. 
                    {stats.atRiskCount > 0 && `Аммо дар ${stats.atRiskCount} гурӯҳ сатҳи муваффақият аз 60% поён аст, ки ин диққати фаврии мудирони кафедраҳоро талаб мекунад.`}
                 </p>
                 <div className="flex gap-6 pt-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-200">
                       <Info className="h-4 w-4" /> {stats.gradedPercentage.toFixed(0)}% донишҷӯён баҳо гирифтанд
                    </div>
                    {stats.atRiskCount > 0 && (
                      <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                         <AlertTriangle className="h-4 w-4" /> {stats.atRiskCount} гурӯҳ дар хатари академикӣ
                      </div>
                    )}
                 </div>
              </div>
              <Button className="h-12 px-8 rounded-2xl bg-white text-indigo-600 hover:bg-white/90 font-black text-xs uppercase tracking-widest shadow-xl">
                 Таҳлили пурра
              </Button>
           </div>
        </div>

      </div>
    </div>
  );
}
