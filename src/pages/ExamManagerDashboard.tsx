import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  TestTube, Users, FileText, AlertCircle, CheckCircle,
  BarChart3, Calendar, Award, ChevronRight, RotateCcw,
  ClipboardCheck, Download, Sparkles, Clock, ArrowUpRight,
  TrendingUp, Search, Filter, ShieldCheck, BookOpen
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

export default function ExamManagerDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["exam-manager-stats"],
    queryFn: async () => {
      const [
        { count: totalExams },
        { data: upcoming },
        { count: totalResults },
        { count: nbStudents },
        { data: recentResults },
      ] = await Promise.all([
        supabase.from("exams").select("id", { count: "exact", head: true }),
        supabase
          .from("exams")
          .select("id, title, exam_date, session, group:groups(name), subject:subjects(name_tg)")
          .gte("exam_date", new Date().toISOString().split("T")[0])
          .order("exam_date")
          .limit(5),
        supabase.from("exam_results").select("id", { count: "exact", head: true }),
        supabase
          .from("nb_records")
          .select("id", { count: "exact", head: true })
          .eq("is_nb", true),
        supabase
          .from("exam_results")
          .select("id, score, passed, created_at, student:students(student_id_number, profile:profiles(first_name, last_name)), exam:exams(title)")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      return {
        totalExams: totalExams ?? 0,
        upcomingExams: upcoming ?? [],
        totalResults: totalResults ?? 0,
        nbStudents: nbStudents ?? 0,
        recentResults: recentResults ?? [],
      };
    },
  });

  const statCards = [
    { label: t('examManager.statTotal'), value: stats?.totalExams ?? 0, icon: TestTube, tone: "blue", desc: t('examManager.statTotalDesc') },
    { label: t('examManager.statUpcoming'), value: stats?.upcomingExams?.length ?? 0, icon: Calendar, tone: "amber", desc: t('examManager.statUpcomingDesc') },
    { label: t('examManager.statRecorded'), value: stats?.totalResults ?? 0, icon: CheckCircle, tone: "green", desc: t('examManager.statRecordedDesc') },
    { label: t('examManager.statNb'), value: stats?.nbStudents ?? 0, icon: AlertCircle, tone: "rose", desc: t('examManager.statNbDesc') },
  ];

  const SESSION_LABEL: Record<string, string> = {
    regular: t('examManager.sessionRegular'),
    retake1: t('examManager.sessionRetake1'),
    retake2: t('examManager.sessionRetake2'),
    commission: t('examManager.sessionCommission'),
  };

  const navCards = [
    { title: t('examManager.navSessions'), desc: t('examManager.navSessionsDesc'), path: "/exam-manager/sessions", icon: TestTube, tone: "blue" },
    { title: t('examManager.navEligibility'), desc: t('examManager.navEligibilityDesc'), path: "/exam-manager/eligibility", icon: ClipboardCheck, tone: "green" },
    { title: t('examManager.navOralEntry'), desc: t('examManager.navOralEntryDesc'), path: "/exam-manager/oral-entry", icon: FileText, tone: "violet" },
    { title: t('examManager.navRetakes'), desc: t('examManager.navRetakesDesc'), path: "/exam-manager/retakes", icon: RotateCcw, tone: "amber" },
    { title: t('examManager.navExports'), desc: t('examManager.navExportsDesc'), path: "/exam-manager/exports", icon: Download, tone: "indigo" },
    { title: t('examManager.navSchedule'), desc: t('examManager.navScheduleDesc'), path: "/exam-manager/schedule", icon: BarChart3, tone: "slate" },
  ];

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10">

        {/* ── Welcome Header ─────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
           <div className="space-y-2">
              <div className="premium-eyebrow">
                 <ShieldCheck className="h-3 w-3 mr-1 text-primary" />
                 {t('examManager.portal')}
              </div>
              <h1 className="premium-h1">{profile?.first_name ? t('examManager.welcome', { name: profile.first_name }) : t('dashboard.welcome')}</h1>
              <p className="premium-subtitle">{t('examManager.subtitle')}</p>
           </div>

           <div className="flex items-center gap-2 p-1.5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm shrink-0">
              <div className="flex items-center gap-2 px-4 py-2 bg-white/60 rounded-xl text-xs font-black text-slate-600">
                 <Clock className="h-3.5 w-3.5 text-primary" />
                 {t('examManager.currentSession')}
              </div>
           </div>
        </div>

        {/* ── Stats Grid ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           {statCards.map((stat) => (
              <div key={stat.label} className="premium-card p-6 group hover:border-primary/20 hover:shadow-2xl transition-all hover:-translate-y-1 relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                    <stat.icon className="h-16 w-16 text-primary" />
                 </div>

                 <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center mb-5 shadow-lg",
                    stat.tone === "blue" ? "bg-blue-500 text-white shadow-blue-500/20" :
                    stat.tone === "green" ? "bg-emerald-500 text-white shadow-emerald-500/20" :
                    stat.tone === "amber" ? "bg-amber-500 text-white shadow-amber-500/20" :
                    "bg-rose-500 text-white shadow-rose-500/20"
                 )}>
                    <stat.icon className="h-6 w-6" />
                 </div>

                 <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">{stat.label}</p>
                    <div className="flex items-baseline gap-2">
                       <h3 className="text-3xl font-black tracking-tight">{isLoading ? <Skeleton className="h-8 w-16" /> : stat.value}</h3>
                       <ArrowUpRight className="h-4 w-4 text-emerald-500 opacity-0 group-hover:opacity-100 transition-all" />
                    </div>
                    <p className="text-[11px] font-medium text-slate-400">{stat.desc}</p>
                 </div>
              </div>
           ))}
        </div>

        {/* ── Main Layout Grid ───────────────────────────────── */}
        <div className="grid lg:grid-cols-3 gap-8">

           {/* Upcoming Exams Section */}
           <div className="lg:col-span-2 space-y-6">
              <div className="flex items-center justify-between px-2">
                 <h3 className="font-black text-sm uppercase tracking-widest text-slate-700 flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    {t('examManager.upcomingExams')}
                 </h3>
                 <Button variant="ghost" size="sm" onClick={() => navigate("/exam-manager/sessions")} className="text-[10px] font-black uppercase tracking-tighter text-primary">
                    {t('examManager.viewAll')} <ChevronRight className="h-3 w-3 ml-1" />
                 </Button>
              </div>

              <div className="premium-card overflow-hidden">
                 {isLoading ? (
                    <div className="p-6 space-y-4">
                       {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
                    </div>
                 ) : stats?.upcomingExams?.length === 0 ? (
                    <div className="py-20 text-center">
                       <p className="text-sm text-muted-foreground italic">{t('examManager.noUpcomingExams')}</p>
                    </div>
                 ) : (
                    <div className="divide-y divide-slate-50">
                       {stats?.upcomingExams.map((e: any) => (
                          <div key={e.id} className="p-6 flex items-center justify-between hover:bg-slate-50/50 transition-colors group">
                             <div className="flex items-center gap-4 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                                   <BookOpen className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                   <p className="font-bold text-sm text-slate-800 truncate">{e.title || (e.subject as any)?.name_tg || "—"}</p>
                                   <p className="text-[11px] font-medium text-slate-400">{(e.group as any)?.name ?? "—"}</p>
                                </div>
                             </div>
                             <div className="flex items-center gap-4">
                                <SmartBadge variant={e.session === 'regular' ? 'info' : 'warn'} className="text-[9px] uppercase">
                                   {SESSION_LABEL[e.session] ?? e.session}
                                </SmartBadge>
                                <div className="text-right">
                                   <p className="text-xs font-black text-slate-700 tabular-nums">
                                      {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy") : "—"}
                                   </p>
                                   <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">{t('examManager.examDate')}</p>
                                </div>
                             </div>
                          </div>
                       ))}
                    </div>
                 )}
              </div>

              {/* Recent Activity */}
              {!!stats?.recentResults?.length && (
                 <div className="space-y-6 pt-4">
                    <h3 className="font-black text-sm uppercase tracking-widest text-slate-700 flex items-center gap-2 px-2">
                       <TrendingUp className="h-4 w-4 text-primary" />
                       {t('examManager.recentResults')}
                    </h3>
                    <div className="premium-card p-2">
                       <div className="space-y-1">
                          {stats.recentResults.map((r: any) => {
                             const p = (r.student as any)?.profile as any;
                             return (
                                <div key={r.id} className="flex items-center justify-between p-4 rounded-2xl hover:bg-slate-50 transition-colors group">
                                   <div className="flex items-center gap-3">
                                      <div className={cn(
                                         "w-8 h-8 rounded-full flex items-center justify-center text-white font-black text-[10px]",
                                         r.passed ? "bg-emerald-500" : "bg-rose-500"
                                      )}>
                                         {r.score}
                                      </div>
                                      <div>
                                         <p className="text-xs font-bold text-slate-800">{p?.last_name} {p?.first_name}</p>
                                         <p className="text-[10px] text-muted-foreground">{(r.exam as any)?.title ?? "—"}</p>
                                      </div>
                                   </div>
                                   <div className="flex items-center gap-3">
                                      <SmartBadge variant={r.passed ? "success" : "rose"} className="text-[8px] uppercase px-2">
                                         {r.passed ? t('examManager.passed') : t('examManager.failed')}
                                      </SmartBadge>
                                      <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                                         {format(new Date(r.created_at), "HH:mm")}
                                      </span>
                                   </div>
                                </div>
                             );
                          })}
                       </div>
                    </div>
                 </div>
              )}
           </div>

           {/* Quick Actions Sidebar */}
           <div className="space-y-6">
              <h3 className="font-black text-sm uppercase tracking-widest text-slate-700 flex items-center gap-2 px-2">
                 <Sparkles className="h-4 w-4 text-primary" />
                 {t('examManager.quickAccess')}
              </h3>

              <div className="grid grid-cols-1 gap-4">
                 {navCards.map((nav) => (
                    <button
                       key={nav.path}
                       onClick={() => navigate(nav.path)}
                       className="premium-card p-5 text-left group hover:border-primary/40 hover:shadow-xl transition-all active:scale-[0.98] flex items-center gap-4"
                    >
                       <div className={cn(
                          "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110",
                          nav.tone === "blue" ? "bg-blue-50 text-blue-600" :
                          nav.tone === "green" ? "bg-emerald-50 text-emerald-600" :
                          nav.tone === "violet" ? "bg-violet-50 text-violet-600" :
                          nav.tone === "amber" ? "bg-amber-50 text-amber-600" :
                          nav.tone === "indigo" ? "bg-indigo-50 text-indigo-600" :
                          "bg-slate-50 text-slate-600"
                       )}>
                          <nav.icon className="h-6 w-6" />
                       </div>
                       <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-sm group-hover:text-primary transition-colors">{nav.title}</h4>
                          <p className="text-[10px] text-muted-foreground font-medium leading-tight">{nav.desc}</p>
                       </div>
                       <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all" />
                    </button>
                 ))}
              </div>
           </div>

        </div>

      </div>
    </div>
  );
}
