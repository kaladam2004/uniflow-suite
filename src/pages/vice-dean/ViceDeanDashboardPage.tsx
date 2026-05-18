import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Inbox, Receipt, Users2, GraduationCap, AlertTriangle, TrendingUp,
  CalendarCheck, ChevronRight, Sparkles, Wallet, CheckCircle2,
  Clock, ArrowUpRight, ShieldAlert, Zap, BookOpen, Activity
} from "lucide-react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";

export default function ViceDeanDashboardPage() {
  const { roles, profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;

  const { data: faculty, isLoading: facLoading } = useQuery({
    queryKey: ["vd-faculty-info", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg, code").eq("id", facultyId!).maybeSingle();
      return data;
    },
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["vd-dashboard-strategic-metrics", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const [
        { count: pc }, { count: ts }, { count: tg }, { count: ra },
        { data: contracts }, { data: attendance },
      ] = await Promise.all([
        supabase.from("student_contracts").select("student:students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("student.faculty_id", facultyId!),
        supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!),
        supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!).is("deleted_at", null),
        supabase.from("risk_alerts").select("student:students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("student.faculty_id", facultyId!),
        supabase.from("student_contracts").select("balance_amount, student:students!inner(faculty_id)").eq("student.faculty_id", facultyId!),
        supabase.from("attendance").select("status, student:students!inner(faculty_id)").eq("student.faculty_id", facultyId!).limit(1500),
      ]);

      const totalDebt = ((contracts as any[]) ?? []).reduce((acc, c) => acc + (Number(c.balance_amount) || 0), 0);
      let attRate = "—";
      if (attendance && (attendance as any[]).length > 0) {
        const present = (attendance as any[]).filter((a) => a.status === "present").length;
        attRate = ((present / (attendance as any[]).length) * 100).toFixed(1) + "%";
      }

      const { data: pendingC } = await supabase
        .from("student_contracts")
        .select("id, amount, created_at, status, contract_number, student:students!inner(faculty_id, profile:profiles!students_user_id_fkey(first_name, last_name), group:groups(name))")
        .eq("status", "submitted")
        .eq("student.faculty_id", facultyId!)
        .order("created_at", { ascending: false })
        .limit(5);

      return {
        pendingContracts: pc ?? 0, totalStudents: ts ?? 0, totalGroups: tg ?? 0,
        riskAlerts: ra ?? 0, totalDebt, attendanceRate: attRate,
        recentPending: pendingC ?? []
      };
    },
  });

  if (!facultyId && !facLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <PremiumCard title={t('viceDean.noFaculty')} icon={ShieldAlert} className="max-w-md text-center p-12 border-none shadow-2xl">
          <p className="text-slate-500 font-medium mb-8 leading-relaxed">
            {t('viceDean.noFacultyDesc')}
          </p>
          <Button onClick={() => navigate("/")} variant="outline" className="h-12 w-full rounded-2xl font-black border-2">{t('viceDean.homeBtn')}</Button>
        </PremiumCard>
      </div>
    );
  }

  const tacticalStats = [
    { label: t('viceDean.statPending'), value: stats?.pendingContracts, icon: Clock, color: "amber", sub: t('viceDean.statPendingSub') },
    { label: t('viceDean.statDebt'), value: stats?.totalDebt != null ? `${(stats.totalDebt / 1000).toFixed(1)}k` : "—", icon: Wallet, color: "indigo", sub: t('viceDean.statDebtSub') },
    { label: t('viceDean.statStudents'), value: stats?.totalStudents, icon: Users2, color: "blue", sub: t('viceDean.statStudentsSub') },
    { label: t('viceDean.statAttendance'), value: stats?.attendanceRate, icon: Activity, color: "emerald", sub: t('viceDean.statAttendanceSub') },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-indigo-600 rounded-full" />
             <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">{t('viceDean.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {faculty?.name_tg || t('viceDean.defaultTitle')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-black uppercase tracking-widest">{faculty?.code}</span>
             <span className="truncate max-w-[400px]">{t('viceDean.viceDeanLabel')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4 bg-white/60 backdrop-blur-xl p-3 rounded-[30px] border border-white/40 shadow-2xl shadow-slate-200/50">
           <div className="px-5 border-r border-slate-100 hidden sm:block">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{t('viceDean.controlLabel')}</p>
              <p className="text-xs font-black text-slate-800 uppercase tracking-tight">{t('viceDean.operativeLabel')}</p>
           </div>
           <div className="flex gap-3">
              <Button size="icon" onClick={() => navigate("/vice-dean/approvals")} className="h-12 w-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-600/20 relative group transition-all">
                 <Inbox className="h-5 w-5 text-white transition-transform group-hover:scale-110" />
                 {stats?.pendingContracts > 0 && (
                   <span className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-rose-500 rounded-full border-2 border-white text-[10px] font-black flex items-center justify-center text-white shadow-lg animate-pulse">
                      {stats.pendingContracts}
                   </span>
                 )}
              </Button>
              <Button size="icon" onClick={() => navigate("/vice-dean/at-risk")} className="h-12 w-12 rounded-2xl bg-rose-500 hover:bg-rose-600 shadow-lg shadow-rose-500/20 group transition-all">
                 <AlertTriangle className="h-5 w-5 text-white transition-transform group-hover:rotate-12" />
              </Button>
           </div>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {tacticalStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
             <PremiumCard className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none relative overflow-hidden">
                <div className={cn(
                   "absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-[0.03] group-hover:opacity-[0.08] transition-opacity duration-500",
                   s.color === "amber" ? "bg-amber-600" : s.color === "indigo" ? "bg-indigo-600" : s.color === "blue" ? "bg-blue-600" : "bg-emerald-600"
                )} />
                <div className="flex justify-between items-start relative z-10">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "amber" ? "bg-amber-50 text-amber-600 shadow-amber-100" :
                      s.color === "indigo" ? "bg-indigo-50 text-indigo-600 shadow-indigo-100" :
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      "bg-emerald-50 text-emerald-600 shadow-emerald-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div className="relative z-10">
                   <h3 className="text-4xl font-black text-slate-900 leading-none tabular-nums">
                      {statsLoading ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ── Pending Approvals ── */}
        <div className="lg:col-span-2 space-y-6">
           <div className="flex items-center justify-between px-4">
              <h2 className="text-2xl font-black text-slate-800 flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
                    <Inbox className="h-5 w-5" />
                 </div>
                 {t('viceDean.urgentApprovals')}
              </h2>
              <Button variant="ghost" onClick={() => navigate("/vice-dean/approvals")} className="font-black text-[10px] uppercase tracking-[0.2em] text-indigo-600 hover:bg-indigo-50 px-6 rounded-xl">
                 {t('viceDean.viewAll')} <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
           </div>

           <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
              <div className="overflow-x-auto">
                 <table className="w-full">
                    <thead>
                       <tr className="bg-slate-50/50">
                          <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('viceDean.tableStudent')}</th>
                          <th className="py-5 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('viceDean.tableGroup')}</th>
                          <th className="py-5 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('viceDean.tableAmount')}</th>
                          <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('viceDean.tableStatus')}</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {statsLoading ? (
                          Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={4} className="p-6"><Skeleton className="h-6 w-full" /></td></tr>)
                       ) : stats?.recentPending.length === 0 ? (
                          <tr><td colSpan={4} className="py-20 text-center text-slate-400 italic text-sm">{t('viceDean.noPending')}</td></tr>
                       ) : (
                          stats?.recentPending.map((r: any) => (
                             <tr key={r.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate("/vice-dean/approvals")}>
                                <td className="py-5 px-8">
                                   <div className="flex items-center gap-4">
                                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xs">
                                         {r.student?.profile?.last_name?.[0]}{r.student?.profile?.first_name?.[0]}
                                      </div>
                                      <div>
                                         <p className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                                            {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                                         </p>
                                         <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-0.5">{r.contract_number || t('viceDean.noNumber')}</p>
                                      </div>
                                   </div>
                                </td>
                                <td className="py-5">
                                   <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none font-black text-[10px] px-3">{r.student?.group?.name || "—"}</Badge>
                                </td>
                                <td className="py-5 text-right font-black text-slate-900 tabular-nums text-sm">
                                   {Number(r.amount).toLocaleString()}
                                </td>
                                <td className="py-5 px-8 text-right">
                                   <Badge className="bg-amber-50 text-amber-600 border-none font-black text-[9px] uppercase tracking-widest px-3 py-1">{t('viceDean.statusPending')}</Badge>
                                </td>
                             </tr>
                          ))
                       )}
                    </tbody>
                 </table>
              </div>
           </PremiumCard>
        </div>

        {/* ── Status Monitoring ── */}
        <div className="space-y-6">
           <div className="flex items-center gap-3 px-2">
              <ShieldAlert className="h-6 w-6 text-rose-500" />
              <h2 className="text-2xl font-black text-slate-800">{t('viceDean.monitoring')}</h2>
           </div>

           <div className="space-y-4">
              <PremiumCard className="bg-slate-900 text-white border-none shadow-2xl p-8 relative overflow-hidden group cursor-pointer" onClick={() => navigate("/vice-dean/at-risk")}>
                 <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/20 rounded-full blur-2xl transition-transform group-hover:scale-150 duration-700" />
                 <div className="relative z-10">
                    <div className="flex justify-between items-start mb-8">
                       <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:bg-rose-500/20 group-hover:border-rose-500/50 transition-all">
                          <AlertTriangle className="h-6 w-6 text-rose-400" />
                       </div>
                       <ArrowUpRight className="h-5 w-5 text-white/20 group-hover:text-white transition-colors" />
                    </div>
                    <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">{t('viceDean.atRiskStudents')}</p>
                    <h3 className="text-5xl font-black mt-2 tabular-nums">{stats?.riskAlerts ?? 0}</h3>
                    <div className="mt-6 h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                       <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min((stats?.riskAlerts || 0) * 10, 100)}%` }} className="h-full bg-rose-500" />
                    </div>
                 </div>
              </PremiumCard>

              <div className="grid grid-cols-1 gap-4">
                 <QuickCard label={t('viceDean.avgIndicator')} value="92.8%" icon={TrendingUp} color="indigo" onClick={() => navigate("/vice-dean/performance")} />
                 <QuickCard label={t('viceDean.activeGroups')} value={stats?.totalGroups} icon={Users2} color="slate" onClick={() => navigate("/vice-dean/groups")} />
                 <QuickCard label={t('viceDean.totalAttendance')} value={stats?.attendanceRate} icon={Activity} color="emerald" onClick={() => navigate("/vice-dean/attendance")} />
              </div>

              <PremiumCard className="bg-indigo-600 text-white border-none shadow-2xl p-8 text-center relative overflow-hidden group">
                 <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-white/10 rounded-full blur-3xl transition-transform group-hover:scale-125 duration-1000" />
                 <div className="relative z-10 flex flex-col items-center">
                    <div className="w-16 h-16 rounded-[25px] bg-white/20 backdrop-blur-md flex items-center justify-center mb-6 border border-white/20 shadow-xl group-hover:scale-110 transition-all">
                       <Sparkles className="h-8 w-8 text-white" />
                    </div>
                    <h4 className="text-xl font-black mb-1">{t('viceDean.aiTacticalHub')}</h4>
                    <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest mb-8">{t('viceDean.aiTacticalSub')}</p>
                    <Button asChild className="w-full h-12 bg-white text-indigo-600 hover:bg-white/90 rounded-2xl font-black text-xs tracking-widest uppercase">
                       <Link to="/vice-dean/ai-assistant">{t('viceDean.aiAnalysisBtn')}</Link>
                    </Button>
                 </div>
              </PremiumCard>
           </div>
        </div>
      </div>
    </div>
  );
}

function QuickCard({ label, value, icon: Icon, color, onClick }: any) {
  return (
    <PremiumCard
      onClick={onClick}
      className={cn(
        "p-5 border-none shadow-xl transition-all cursor-pointer hover:shadow-2xl hover:-translate-y-1 group flex items-center justify-between",
        color === "indigo" ? "bg-indigo-50/50 text-indigo-700" :
        color === "emerald" ? "bg-emerald-50/50 text-emerald-700" :
        "bg-slate-50/50 text-slate-700"
      )}
    >
      <div className="flex items-center gap-4">
         <div className="w-10 h-10 rounded-xl bg-white/80 backdrop-blur-md flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
            <Icon className="h-5 w-5" />
         </div>
         <div>
            <p className="text-[9px] font-black uppercase tracking-widest opacity-60 leading-none mb-1">{label}</p>
            <p className="text-xl font-black tabular-nums leading-none">{value ?? "—"}</p>
         </div>
      </div>
      <ArrowUpRight className="h-4 w-4 opacity-20 group-hover:opacity-100 transition-opacity" />
    </PremiumCard>
  );
}
