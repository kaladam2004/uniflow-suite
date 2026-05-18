import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { SmartBadge } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  TrendingUp, Search, Users, Award, Target, BarChart3, 
  ArrowUpRight, Star, Filter, Calendar, Zap, ShieldCheck
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials, cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";

export default function HodPerformancePage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const navigate = useNavigate();
  const hodRole = roles.find((r) => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;

  const [search, setSearch] = useState("");
  const [semesterId, setSemesterId] = useState<string>("all");

  // 1. Fetch Semesters
  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-perf-semesters"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("start_date", { ascending: false })
        .limit(8);
      return data ?? [];
    },
  });

  // 2. Fetch Teachers
  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["hod-perf-teachers-v2", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id, id, position, profile:profiles(first_name, last_name, email, avatar_url)")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  // 3. Fetch Loads & Results in parallel
  const { data: perfData, isLoading: loadingPerf } = useQuery({
    queryKey: ["hod-perf-matrix", departmentId, semesterId, teachers.length],
    enabled: !!departmentId && teachers.length > 0,
    queryFn: async () => {
      const tIds = teachers.map(t => t.user_id);
      
      // Fetch all loads for these teachers
      let loadQuery = supabase
        .from("teacher_loads")
        .select("id, teacher_id, subject_id, group_id, semester_id")
        .in("teacher_id", tIds)
        .is("deleted_at", null);
      if (semesterId !== "all") loadQuery = loadQuery.eq("semester_id", semesterId);
      const { data: loads } = await loadQuery;
      
      if (!loads?.length) return { teachersMap: {} };

      const subIds = Array.from(new Set(loads.map(l => l.subject_id)));
      const semIds = Array.from(new Set(loads.map(l => l.semester_id)));
      const grpIds = Array.from(new Set(loads.map(l => l.group_id)));

      // Fetch students in these groups
      const { data: students } = await supabase
        .from("students")
        .select("id, group_id")
        .in("group_id", grpIds)
        .is("deleted_at", null);
      
      const stdIds = students?.map(s => s.id) || [];
      const stdToGrp = new Map(students?.map(s => [s.id, s.group_id]));

      // Fetch results
      const { data: results } = await supabase
        .from("final_results")
        .select("student_id, subject_id, semester_id, final_score, is_passed")
        .in("student_id", stdIds)
        .in("subject_id", subIds)
        .in("semester_id", semIds);

      // Create a lookup for teacher -> [results]
      const loadLookup = new Map<string, string>(); // sub|sem|grp -> teacher
      loads.forEach(l => loadLookup.set(`${l.subject_id}|${l.semester_id}|${l.group_id}`, l.teacher_id));

      const teacherResults: Record<string, any[]> = {};
      results?.forEach(r => {
        const gid = stdToGrp.get(r.student_id);
        const tid = loadLookup.get(`${r.subject_id}|${r.semester_id}|${gid}`);
        if (tid) {
          if (!teacherResults[tid]) teacherResults[tid] = [];
          teacherResults[tid].push(r);
        }
      });

      return { teacherResults };
    }
  });

  const isLoading = loadingTeachers || loadingPerf;

  const rows = useMemo(() => {
    return teachers.map((t: any) => {
      const tr = perfData?.teacherResults?.[t.user_id] || [];
      const total = tr.length;
      const sum = tr.reduce((a, r: any) => a + (Number(r.final_score) || 0), 0);
      const avg = total ? sum / total : 0;
      const passed = tr.filter((r: any) => r.is_passed === true).length;
      const passRate = total ? Math.round((passed / total) * 100) : 0;
      
      return {
        ...t,
        name: `${t.profile?.last_name || ""} ${t.profile?.first_name || ""}`.trim(),
        total,
        avg: Number(avg.toFixed(1)),
        passRate,
      };
    });
  }, [teachers, perfData]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter(r => r.name.toLowerCase().includes(q) || r.profile?.email?.toLowerCase().includes(q));
  }, [rows, search]);

  const stats = useMemo(() => {
    const evaluated = rows.filter(r => r.total > 0);
    const overallAvg = evaluated.length ? evaluated.reduce((a, r) => a + r.avg, 0) / evaluated.length : 0;
    const overallPass = evaluated.length ? evaluated.reduce((a, r) => a + r.passRate, 0) / evaluated.length : 0;
    const totalGrades = rows.reduce((a, r) => a + r.total, 0);

    return [
      { label: t('hodPerformancePage.statQuality'), value: `${Math.round(overallAvg)}%`, icon: Award, color: "indigo", sub: t('hodPerformancePage.statQualitySub'), delay: 0 },
      { label: t('hodPerformancePage.statSuccess'), value: `${Math.round(overallPass)}%`, icon: Target, color: "emerald", sub: t('hodPerformancePage.statSuccessSub'), delay: 0.1 },
      { label: t('hodPerformancePage.statGrades'), value: totalGrades, icon: BarChart3, color: "violet", sub: t('hodPerformancePage.statGradesSub'), delay: 0.2 },
      { label: t('hodPerformancePage.statTeachers'), value: rows.length, icon: Users, color: "rose", sub: t('hodPerformancePage.statTeachersSub'), delay: 0.3 },
    ];
  }, [rows]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10 pb-20">
        {/* ── Header Section ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="premium-eyebrow">
               <ShieldCheck className="h-3 w-3 mr-1" />
               Academic Intelligence
            </div>
            <h1 className="premium-h1">{t('hodPerformancePage.title')}</h1>
            <p className="premium-subtitle">{t('hodPerformancePage.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <Select value={semesterId} onValueChange={setSemesterId}>
              <SelectTrigger className="h-10 w-[200px] bg-white/80 border-none rounded-xl font-bold text-[10px] uppercase tracking-widest">
                <SelectValue placeholder="Семестр" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-none shadow-2xl">
                <SelectItem value="all">{t('hodPerformancePage.semesterAll')}</SelectItem>
                {semesters.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.academic_year?.name} · {s.type === 'autumn' ? t('hodPerformancePage.semAutumn') : t('hodPerformancePage.semSpring')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <div className="relative">
               <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
               <Input 
                 placeholder={t('hodPerformancePage.searchPlaceholder')}
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
                 className="h-10 w-[220px] pl-10 bg-white/80 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-bold text-[10px]"
               />
            </div>
          </div>
        </div>

        {/* ── Strategic Performance Stats ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: s.delay, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
              className="premium-card p-5 group cursor-default relative overflow-hidden border-none shadow-[0_20px_50px_-20px_rgba(0,0,0,0.08)] hover:shadow-[0_40px_80px_-30px_rgba(0,0,0,0.12)]"
            >
              <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              
              <div className={cn(
                "absolute -right-6 -bottom-6 p-4 opacity-[0.03] group-hover:opacity-[0.08] group-hover:scale-110 transition-all duration-1000",
                s.color === "indigo" ? "text-indigo-600" :
                s.color === "emerald" ? "text-emerald-500" :
                s.color === "violet" ? "text-violet-500" :
                "text-rose-500"
              )}>
                 <s.icon className="h-24 w-24" />
              </div>

              <div className="relative z-10">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-xl mb-4 group-hover:rotate-6 transition-transform duration-500",
                  s.color === "indigo" ? "bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-indigo-500/30" :
                  s.color === "emerald" ? "bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-500/30" :
                  s.color === "violet" ? "bg-gradient-to-br from-violet-500 to-violet-700 shadow-violet-500/30" :
                  "bg-gradient-to-br from-rose-400 to-rose-600 shadow-rose-500/30"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 group-hover:text-slate-900 transition-colors duration-500">{s.label}</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-black text-slate-900 tracking-tighter leading-none">
                      {isLoading ? "—" : s.value}
                    </span>
                  </div>
                  <p className="text-[9px] font-bold text-slate-400 mt-3 uppercase tracking-tight group-hover:text-slate-500 transition-colors">{s.sub}</p>
                </div>
              </div>
              <div className="absolute bottom-0 left-0 h-[1.5px] bg-slate-100/50 w-full">
                 <motion.div 
                   initial={{ width: 0 }}
                   animate={{ width: "100%" }}
                   transition={{ delay: s.delay + 0.5, duration: 1.5 }}
                   className={cn(
                     "h-full",
                     s.color === "indigo" ? "bg-indigo-600" :
                     s.color === "emerald" ? "bg-emerald-500" :
                     s.color === "violet" ? "bg-violet-500" :
                     "bg-rose-500"
                   )}
                 />
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Main Analysis Grid ── */}
        <div className="grid grid-cols-1 gap-8">
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/30 bg-white/70 backdrop-blur-xl">
             <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xl shadow-indigo-500/20">
                      <TrendingUp className="h-5 w-5" />
                   </div>
                   <div>
                      <h3 className="text-lg font-black text-slate-900 leading-none">{t('hodPerformancePage.tableTitle')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest">{t('hodPerformancePage.tableSubtitle')}</p>
                   </div>
                </div>
                <SmartBadge variant="indigo" className="px-3 py-1 font-black text-[9px] uppercase tracking-wider">Department Analytics</SmartBadge>
             </div>

             <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                   <thead className="bg-slate-50/50">
                      <tr className="border-slate-100">
                         <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodPerformancePage.colTeacher')}</th>
                         <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodPerformancePage.colGrades')}</th>
                         <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodPerformancePage.colAvg')}</th>
                         <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodPerformancePage.colPassRate')}</th>
                         <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-right">{t('hodPerformancePage.colActions')}</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {isLoading ? (
                         Array.from({ length: 5 }).map((_, i) => (
                            <tr key={i} className="animate-pulse">
                               <td className="px-6 py-4"><Skeleton className="h-10 w-48 rounded-xl" /></td>
                               <td className="px-6 py-4"><Skeleton className="h-5 w-10 mx-auto rounded-lg" /></td>
                               <td className="px-6 py-4"><Skeleton className="h-6 w-14 mx-auto rounded-lg" /></td>
                               <td className="px-6 py-4"><Skeleton className="h-6 w-16 mx-auto rounded-lg" /></td>
                               <td className="px-6 py-4"><Skeleton className="h-8 w-8 ml-auto rounded-lg" /></td>
                            </tr>
                         ))
                      ) : filtered.length === 0 ? (
                         <tr>
                            <td colSpan={5} className="px-6 py-20 text-center">
                               <div className="flex flex-col items-center gap-4">
                                  <Users className="h-12 w-12 text-slate-100" />
                                  <p className="text-slate-400 font-bold text-sm">{t('hodPerformancePage.emptyState')}</p>
                               </div>
                            </td>
                         </tr>
                      ) : (
                         filtered.map((r) => (
                            <tr 
                              key={r.user_id} 
                              className="group hover:bg-indigo-50/30 transition-all cursor-pointer"
                              onClick={() => navigate(`/hod/teachers/${r.user_id}`)}
                            >
                               <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                     <Avatar className="h-10 w-10 rounded-xl border border-slate-100 shadow-sm group-hover:shadow-md transition-all">
                                        {r.profile?.avatar_url && <AvatarImage src={r.profile.avatar_url} className="object-cover" />}
                                        <AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-[10px] uppercase">
                                           {initials(r.profile?.last_name, r.profile?.first_name)}
                                        </AvatarFallback>
                                     </Avatar>
                                     <div>
                                        <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors text-xs">{r.name}</p>
                                        <p className="text-[9px] text-slate-400 font-bold mt-0.5 uppercase tracking-tighter">{r.position}</p>
                                     </div>
                                  </div>
                               </td>
                               <td className="px-6 py-4 text-center">
                                  <span className="font-mono text-[10px] font-black text-slate-500 bg-slate-50 px-2.5 py-0.5 rounded-lg border border-slate-100">
                                     {r.total}
                                  </span>
                               </td>
                               <td className="px-6 py-4 text-center">
                                  <div className="flex flex-col items-center gap-0.5">
                                     <span className="text-sm font-black text-slate-900 tabular-nums">{r.total ? r.avg : "—"}</span>
                                     <div className="flex gap-0.5">
                                        {Array.from({ length: Math.min(5, Math.ceil(r.avg / 20)) }).map((_, i) => (
                                           <Star key={i} className="h-2 w-2 text-amber-400 fill-amber-400" />
                                        ))}
                                     </div>
                                  </div>
                               </td>
                               <td className="px-6 py-4 text-center">
                                  <div className="flex items-center justify-center gap-3">
                                     <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden md:block">
                                        <motion.div 
                                          initial={{ width: 0 }}
                                          animate={{ width: `${r.passRate}%` }}
                                          className={cn(
                                            "h-full rounded-full",
                                            r.passRate >= 80 ? "bg-emerald-500" : 
                                            r.passRate >= 60 ? "bg-amber-500" : "bg-rose-500"
                                          )}
                                        />
                                     </div>
                                     <SmartBadge 
                                       variant={r.passRate >= 80 ? "success" : r.passRate >= 60 ? "info" : "warn"}
                                       className="font-black text-[9px] w-10 text-center px-1"
                                     >
                                        {r.total ? `${r.passRate}%` : "—"}
                                     </SmartBadge>
                                  </div>
                               </td>
                               <td className="px-6 py-4 text-right">
                                  <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-slate-50 text-slate-300 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm border border-slate-100/50">
                                     <ArrowUpRight className="h-4 w-4" />
                                  </div>
                               </td>
                            </tr>
                         ))
                      )}
                   </tbody>
                </table>
             </div>
          </PremiumCard>
        </div>
      </div>
    </div>
  );
}
