import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users, GraduationCap, AlertTriangle, TrendingDown,
  CalendarDays, BookOpen, ClipboardCheck, ArrowUpRight, Zap, Target, User,
  Star, Activity, LayoutDashboard, ChevronRight, MapPin, Clock, ShieldCheck, Sparkles
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useCuratorGroup } from "./curator/useCuratorGroup";
import { useTranslation } from "react-i18next";

export default function CuratorDashboardPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { groupId, group, loading } = useCuratorGroup();

  const { data: students = [], isLoading: loadingStudents } = useQuery({
    queryKey: ["curator-dash-students-premium", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`id, student_id_number, status, course,
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)`)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const studentIds = students.map((s) => s.id);

  const { data: attendance = [] } = useQuery({
    queryKey: ["curator-dash-att-premium", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("student_id, status")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const { data: finals = [] } = useQuery({
    queryKey: ["curator-dash-finals-premium", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select("student_id, final_score")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const stats = students.map((s) => {
    const att = attendance.filter((a: any) => a.student_id === s.id);
    const present = att.filter((a: any) => a.status === "present" || a.status === "late").length;
    const pct = att.length > 0 ? Math.round((present / att.length) * 100) : null;
    const grades = finals.filter((g: any) => g.student_id === s.id && g.final_score != null);
    const avgGpa = grades.length > 0
      ? grades.reduce((a: number, g: any) => a + Number(g.final_score), 0) / grades.length
      : null;
    return { ...s, pct, avgGpa };
  });

  const avgAttendance = stats.filter((s) => s.pct !== null).length > 0
    ? Math.round(stats.filter((s) => s.pct !== null).reduce((a, s) => a + s.pct!, 0) / stats.filter((s) => s.pct !== null).length)
    : 0;

  const avgGpaVal = stats.filter((s) => s.avgGpa !== null).length > 0
    ? stats.filter((s) => s.avgGpa !== null).reduce((a, s) => a + s.avgGpa!, 0) / stats.filter((s) => s.avgGpa !== null).length
    : 0;

  const atRisk = stats.filter((s) =>
    (s.pct !== null && s.pct < 70) || (s.avgGpa !== null && s.avgGpa < 50)
  );

  const mainStats = [
    { label: t('curator.statStudents'), value: students.length, icon: Users, color: "blue", sub: t('curator.statStudentsSub') },
    { label: t('curator.statAttendance'), value: `${avgAttendance}%`, icon: ClipboardCheck, color: "emerald", sub: t('curator.statAttendanceSub') },
    { label: t('curator.statGpa'), value: avgGpaVal > 0 ? avgGpaVal.toFixed(1) : "0.0", icon: GraduationCap, color: "violet", sub: t('curator.statGpaSub') },
    { label: t('curator.statAtRisk'), value: atRisk.length, icon: AlertTriangle, color: "rose", sub: t('curator.statAtRiskSub') },
  ];

  if (loading) {
    return <div className="p-20 text-center text-slate-400 font-bold uppercase tracking-widest text-xs">{t('curator.loading')}</div>;
  }

  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-32 text-center space-y-6">
        <div className="w-20 h-20 bg-slate-50 rounded-[30px] flex items-center justify-center mx-auto text-slate-300">
           <ShieldCheck className="h-10 w-10" />
        </div>
        <div className="space-y-2">
           <h2 className="text-2xl font-black text-slate-900">{t('curator.noGroup')}</h2>
           <p className="text-slate-400 font-medium">{t('curator.noGroupDesc')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('curator.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {group?.name}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{t('curator.course', { num: group?.course })}</span>
             <span className="truncate max-w-[400px]">{group?.faculty?.name_tg}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/curator/students">
                <Users className="h-5 w-5" />
                {t('curator.groupListBtn')}
             </Link>
           </Button>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
             <PremiumCard className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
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
                      {loadingStudents ? <Skeleton className="h-10 w-20" /> : s.value}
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
        <div className="lg:col-span-2 space-y-8">
          {/* Risk Analysis */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20">
                      <AlertTriangle className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('curator.atRiskSection')}</h3>
                </div>
                <Badge variant={atRisk.length > 0 ? "destructive" : "secondary"} className="rounded-lg font-black text-[10px] px-3 py-1">
                   {t('curator.atRiskCount', { count: atRisk.length })}
                </Badge>
             </div>
             <div className="p-4 space-y-3">
                {atRisk.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 italic text-sm font-bold">
                     {t('curator.allGoodMsg')}
                  </div>
                ) : (
                  atRisk.slice(0, 5).map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all group cursor-pointer" onClick={() => navigate(`/shared/students/${s.id}`)}>
                       <div className="flex items-center gap-4">
                          <Avatar className="h-10 w-10 border-2 border-white shadow-sm">
                             <AvatarFallback className="bg-rose-100 text-rose-600 font-black text-xs">
                                {initials(s.profile?.first_name, s.profile?.last_name)}
                             </AvatarFallback>
                          </Avatar>
                          <div>
                             <p className="font-bold text-slate-900 text-sm group-hover:text-primary transition-colors">{s.profile?.last_name} {s.profile?.first_name}</p>
                             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ID: {s.student_id_number}</p>
                          </div>
                       </div>
                       <div className="flex items-center gap-8">
                          <div className="text-right">
                             <p className="text-[9px] font-black text-slate-400 uppercase">{t('curator.statAttendance')}</p>
                             <p className={cn("text-sm font-black", s.pct < 70 ? "text-rose-500" : "text-slate-900")}>{s.pct}%</p>
                          </div>
                          <div className="text-right min-w-[50px]">
                             <p className="text-[9px] font-black text-slate-400 uppercase">GPA</p>
                             <p className={cn("text-sm font-black", s.avgGpa < 50 ? "text-rose-500" : "text-slate-900")}>{s.avgGpa?.toFixed(1)}</p>
                          </div>
                          <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-all" />
                       </div>
                    </div>
                  ))
                )}
             </div>
             {atRisk.length > 5 && (
               <div className="p-4 pt-0">
                  <Button variant="ghost" className="w-full font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/curator/students")}>
                     {t('curator.allRiskList')}
                  </Button>
               </div>
             )}
          </PremiumCard>

          {/* Mentorship Insight */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Target className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">{t('curator.aiMentorTitle')}</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('curator.aiMentorDesc')}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('curator.viewBtn')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Sparkles className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('curator.achievementsTitle')}</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('curator.achievementsDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('curator.analysisBtn')}</Button>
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
                 <QuickLink label={t('curator.attendanceLink')} icon={ClipboardCheck} href="/curator/attendance" color="emerald" />
                 <QuickLink label={t('curator.journalLink')} icon={GraduationCap} href="/curator/journal" color="violet" />
                 <QuickLink label={t('curator.scheduleLink')} icon={CalendarDays} href="/curator/schedule" color="blue" />
                 <QuickLink label={t('curator.homeworkLink')} icon={BookOpen} href="/curator/homework" color="rose" />
                 <QuickLink label={t('curator.performanceLink')} icon={Star} href="/curator/performance" color="amber" />
                 <QuickLink label={t('curator.profileLink')} icon={User} href="/curator/profile" color="slate" />
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('curator.monitoring')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">LIVE</Badge>
              </div>
              <div className="space-y-4">
                 <div className="flex flex-col gap-2">
                    <div className="flex justify-between text-[10px] font-black uppercase text-slate-400">
                       <span>{t('curator.totalAttendance')}</span>
                       <span>{avgAttendance}%</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                       <div className={cn("h-full", avgAttendance > 80 ? "bg-emerald-500" : avgAttendance > 60 ? "bg-amber-500" : "bg-rose-500")} style={{ width: `${avgAttendance}%` }} />
                    </div>
                 </div>
                 <p className="text-[11px] font-bold text-slate-500 leading-relaxed italic text-center">
                    {t('curator.motto')}
                 </p>
              </div>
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
