import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users, UserPlus, ClipboardList, FileCheck, Archive,
  ScrollText, ChevronRight, GraduationCap, Building2,
  TrendingUp, AlertCircle, ArrowUpRight, Zap, Target, History,
  Star, Activity, LayoutDashboard, Sparkles
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function RegistrarPage() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["registrar-dashboard-stats-premium"],
    queryFn: async () => {
      const [
        { count: totalStudents },
        { count: activeStudents },
        { count: pendingOrders },
        { count: totalContracts },
        { count: totalGroups },
        { data: recentStudents },
      ] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active").is("deleted_at", null),
        supabase.from("student_orders").select("id", { count: "exact", head: true }).eq("status", "draft").is("deleted_at", null),
        supabase.from("student_contracts").select("id", { count: "exact", head: true }),
        supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("is_active", true),
        supabase.from("students")
          .select("id, student_id_number, status, created_at, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name)")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      return {
        totalStudents: totalStudents ?? 0,
        activeStudents: activeStudents ?? 0,
        pendingOrders: pendingOrders ?? 0,
        totalContracts: totalContracts ?? 0,
        totalGroups: totalGroups ?? 0,
        recentStudents: recentStudents ?? [],
      };
    },
  });

  const STATUS_LABEL: Record<string, string> = {
    active: t('studentStatus.active'),
    graduated: t('studentStatus.graduated'),
    expelled: t('studentStatus.expelled'),
    applicant: t('studentStatus.applicant'),
    academic_leave: t('studentStatus.academic_leave'),
    transferred: t('studentStatus.transferred'),
  };

  const mainStats = [
    { label: t('registrarPage.statStudents'), value: stats?.totalStudents ?? 0, icon: Users, color: "blue", sub: t('registrarPage.statStudentsSub') },
    { label: t('registrarPage.statActive'), value: stats?.activeStudents ?? 0, icon: TrendingUp, color: "emerald", sub: t('registrarPage.statActiveSub') },
    { label: t('registrarPage.statOrders'), value: stats?.pendingOrders ?? 0, icon: ClipboardList, color: "violet", sub: t('registrarPage.statOrdersSub') },
    { label: t('registrarPage.statGroups'), value: stats?.totalGroups ?? 0, icon: Building2, color: "rose", sub: t('registrarPage.statGroupsSub') },
  ];

  const quickLinks = [
    { title: t('registrarPage.linkAdmission'), icon: UserPlus, path: "/registrar/admission", color: "blue" },
    { title: t('registrarPage.linkOrders'), icon: ClipboardList, path: "/registrar/orders", color: "violet" },
    { title: t('registrarPage.linkTranscripts'), icon: ScrollText, path: "/registrar/transcripts", color: "emerald" },
    { title: t('registrarPage.linkContracts'), icon: FileCheck, path: "/registrar/contracts", color: "rose" },
    { title: t('registrarPage.linkArchives'), icon: Archive, path: "/registrar/archives", color: "amber" },
    { title: t('registrarPage.linkGroups'), icon: GraduationCap, path: "/registrar/groups", color: "slate" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Registrar Office</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? t('registrarPage.greeting', { name: profile.first_name }) : t('registrarPage.defaultTitle')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{t('registrarPage.officeBadge')}</span>
             <span className="truncate max-w-[400px]">{t('registrarPage.subtitle')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/registrar/admission">
                <UserPlus className="h-5 w-5" />
                {t('registrarPage.newAdmissionBtn')}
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
          {/* Recent Students */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <Users className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('registrarPage.recentTitle')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/registrar/students">{t('registrarPage.viewAll')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="overflow-x-auto">
                {isLoading ? (
                  <div className="p-8 space-y-4">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                  </div>
                ) : !stats?.recentStudents?.length ? (
                  <div className="p-20 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-slate-300">
                      <Users className="h-8 w-8" />
                    </div>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">{t('registrarPage.noData')}</p>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead>
                        <tr className="bg-slate-50/50">
                          <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('registrarPage.colStudent')}</th>
                          <th className="py-5 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('registrarPage.colGroup')}</th>
                          <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('registrarPage.colStatus')}</th>
                          <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('registrarPage.colDate')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {stats.recentStudents.map((s: any) => (
                            <tr key={s.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate(`/registrar/students/${s.id}`)}>
                              <td className="py-5 px-8">
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{s.profile?.last_name} {s.profile?.first_name}</span>
                                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ID: {s.student_id_number}</span>
                                </div>
                              </td>
                              <td className="py-5">
                                <span className="font-bold text-slate-600 text-sm">{s.group?.name || "—"}</span>
                              </td>
                              <td className="py-5 text-center">
                                  <Badge className={cn(
                                    "border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest",
                                    s.status === "active" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-600"
                                  )}>
                                    {STATUS_LABEL[s.status] || s.status}
                                  </Badge>
                              </td>
                              <td className="py-5 px-8 text-right">
                                  <span className="text-xs font-black text-slate-400 uppercase">{new Date(s.created_at).toLocaleDateString()}</span>
                              </td>
                            </tr>
                        ))}
                    </tbody>
                  </table>
                )}
             </div>
          </PremiumCard>

          {/* Registrar Actions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Target className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">AI Admission</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('registrarPage.aiCardDesc')}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('registrarPage.aiStartBtn')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Sparkles className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('registrarPage.insightsTitle')}</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('registrarPage.insightsDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('registrarPage.analyzeBtn')}</Button>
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
                 <h3 className="text-xl font-black tracking-tight">{t('registrarPage.actionsTitle')}</h3>
              </div>
              <div className="space-y-3">
                 {quickLinks.map((a) => (
                    <QuickLink key={a.title} label={a.title} icon={a.icon} href={a.path} color={a.color} />
                 ))}
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('registrarPage.alertsTitle')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{stats?.pendingOrders || 0}</Badge>
              </div>
              <div className="space-y-4">
                 {isLoading ? (
                   Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)
                 ) : !stats?.pendingOrders ? (
                   <p className="text-center py-4 text-xs font-bold text-slate-400 italic">{t('registrarPage.noPendingOrders')}</p>
                 ) : (
                   <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-100">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      <span className="text-xs font-bold text-amber-700">{t('registrarPage.pendingOrdersAlert', { n: stats.pendingOrders })}</span>
                   </div>
                 )}
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/registrar/orders")}>
                 {t('registrarPage.allOrdersBtn')}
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
