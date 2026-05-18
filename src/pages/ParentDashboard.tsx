import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  User, BookOpen, DollarSign, Calendar, MessageSquare, Award, AlertTriangle,
  TrendingUp, ArrowUpRight, Zap, Target, History, Star, Activity, LayoutDashboard,
  ChevronRight, MapPin, Clock, ShieldCheck, Heart, Users
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

export default function ParentDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["parent-stats-premium"],
    queryFn: async () => {
      const { data: children } = await supabase
        .from("parent_students")
        .select("student_id, student:students(id, group_id, profile:profiles(first_name, last_name))")
        .eq("parent_id", profile?.id);

      const studentIds = children?.map(c => c.student_id) || [];
      const groupIds = children?.map(c => (c.student as any)?.group_id).filter(Boolean) || [];

      const [
        { count: upcomingExams },
        { count: recentGrades },
        { count: announcements }
      ] = await Promise.all([
        groupIds.length > 0
          ? supabase.from("exams").select("id", { count: "exact", head: true }).in("group_id", groupIds).gte("exam_date", new Date().toISOString().split('T')[0])
          : Promise.resolve({ count: 0 }),
        studentIds.length > 0
          ? supabase.from("current_grades").select("id", { count: "exact", head: true }).in("student_id", studentIds)
          : Promise.resolve({ count: 0 }),
        supabase.from("announcements").select("id", { count: "exact", head: true }).eq("target_role", "parent").eq("is_published", true)
      ]);

      return {
        childrenCount: children?.length || 0,
        upcomingExams: upcomingExams || 0,
        recentGrades: recentGrades || 0,
        announcements: announcements || 0,
        children: children || []
      };
    }
  });

  const mainStats = [
    { label: t('parent.statChildren'), value: stats?.childrenCount ?? 0, icon: Heart, color: "blue", sub: t('parent.statChildrenSub') },
    { label: t('parent.statExams'), value: stats?.upcomingExams ?? 0, icon: Calendar, color: "emerald", sub: t('parent.statExamsSub') },
    { label: t('parent.statAnnouncements'), value: stats?.announcements ?? 0, icon: MessageSquare, color: "violet", sub: t('parent.statAnnouncementsSub') },
    { label: t('parent.statActivity'), value: stats?.recentGrades ?? 0, icon: Activity, color: "rose", sub: t('parent.statActivitySub') },
  ];

  const quickLinks = [
    { title: t('parent.childrenLink'), icon: User, path: "/parent/children", color: "blue" },
    { title: t('parent.scheduleLink'), icon: Calendar, path: "/parent/schedule", color: "violet" },
    { title: t('parent.attendanceLink'), icon: Activity, path: "/parent/attendance", color: "emerald" },
    { title: t('parent.performanceLink'), icon: Award, path: "/parent/performance", color: "rose" },
    { title: t('parent.contractsLink'), icon: DollarSign, path: "/parent/contracts", color: "amber" },
    { title: t('parent.announcementsLink'), icon: MessageSquare, path: "/announcements", color: "slate" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('parent.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{t('parent.cabinet')}</span>
             <span className="truncate max-w-[400px]">{t('parent.cabinetSub')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/parent/performance">
                <TrendingUp className="h-5 w-5" />
                {t('parent.performanceBtn')}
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
                      {isLoading ? <Skeleton className="h-10 w-20" /> : s.value}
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
          {/* Children List */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <Users className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('parent.myChildren')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/parent/children">{t('dashboard.viewAll')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="p-4 space-y-3">
                {isLoading ? (
                  <div className="p-8 space-y-4">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                  </div>
                ) : !stats?.children?.length ? (
                  <div className="p-20 text-center space-y-4 text-slate-300">
                    <User className="h-12 w-12 mx-auto opacity-20" />
                    <p className="font-bold uppercase text-xs tracking-widest">{t('parent.noData')}</p>
                  </div>
                ) : (
                  stats.children.map((c: any) => (
                    <div key={c.student?.id} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all group cursor-pointer" onClick={() => navigate(`/parent/performance?studentId=${c.student?.id}`)}>
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xs">
                             {c.student?.profile?.first_name?.[0]}{c.student?.profile?.last_name?.[0]}
                          </div>
                          <div>
                             <p className="font-bold text-slate-900 text-sm group-hover:text-primary transition-colors">{c.student?.profile?.last_name} {c.student?.profile?.first_name}</p>
                             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('roles.student')}</p>
                          </div>
                       </div>
                       <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-all" />
                    </div>
                  ))
                )}
             </div>
          </PremiumCard>

          {/* Parental Insight Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group h-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Target className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">{t('parent.aiAnalysisTitle')}</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('parent.aiAnalysisDesc')}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('parent.detailsBtn')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group h-full">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Star className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('parent.achievementsTitle')}</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('parent.achievementsDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('parent.viewBtn')}</Button>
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
                 {quickLinks.map((a) => (
                    <QuickLink key={a.title} label={a.title} icon={a.icon} href={a.path} color={a.color} />
                 ))}
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('parent.schoolAnnouncements')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{stats?.announcements || 0}</Badge>
              </div>
              <div className="space-y-4">
                 <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 border border-blue-100">
                    <MessageSquare className="h-4 w-4 text-blue-600" />
                    <span className="text-xs font-bold text-blue-700">{t('parent.newAnnouncementsNotice')}</span>
                 </div>
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/announcements")}>
                 {t('parent.allAnnouncements')}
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
