import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Building2, Users, AlertTriangle, DollarSign, Wrench, FileText, Calendar, BedDouble,
  ClipboardList, ArrowUpRight, Zap, Target, History, Star, Activity, LayoutDashboard,
  ChevronRight, MapPin, Clock, ShieldCheck, AlertCircle
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { calcOccupancyRate } from "@/lib/dormitory";
import { useTranslation } from "react-i18next";

export default function DormitoryManagerDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["dormitory-manager-stats-premium"],
    queryFn: async () => {
      const [
        { count: totalRooms },
        { count: occupiedBeds },
        { count: freeBeds },
        { count: maintenanceBeds },
        { count: pendingApplications },
        { count: activeResidents },
      ] = await Promise.all([
        supabase.from("dorm_rooms").select("id", { count: "exact", head: true }),
        supabase.from("dorm_beds").select("id", { count: "exact", head: true }).eq("status", "occupied"),
        supabase.from("dorm_beds").select("id", { count: "exact", head: true }).eq("status", "free"),
        supabase.from("dorm_beds").select("id", { count: "exact", head: true }).eq("status", "maintenance"),
        supabase
          .from("dorm_applications")
          .select("id", { count: "exact", head: true })
          .in("status", ["submitted", "under_review", "waitlisted"])
          .is("deleted_at", null),
        supabase.from("dorm_allocations").select("id", { count: "exact", head: true }).eq("is_active", true),
      ]);
      return {
        totalRooms: totalRooms ?? 0,
        occupiedBeds: occupiedBeds ?? 0,
        freeBeds: freeBeds ?? 0,
        maintenanceBeds: maintenanceBeds ?? 0,
        pendingApplications: pendingApplications ?? 0,
        activeResidents: activeResidents ?? 0,
      };
    },
  });

  const mainStats = [
    { label: t('dormitoryManager.statRooms'), value: stats?.totalRooms ?? 0, icon: Building2, color: "blue", sub: t('dormitoryManager.statRoomsSub') },
    { label: t('dormitoryManager.statFree'), value: stats?.freeBeds ?? 0, icon: BedDouble, color: "emerald", sub: t('dormitoryManager.statFreeSub') },
    { label: t('dormitoryManager.statApplications'), value: stats?.pendingApplications ?? 0, icon: ClipboardList, color: "violet", sub: t('dormitoryManager.statApplicationsSub') },
    { label: t('dormitoryManager.statResidents'), value: stats?.activeResidents ?? 0, icon: Users, color: "rose", sub: t('dormitoryManager.statResidentsSub') },
  ];

  const quickLinks = [
    { title: t('dormitoryManager.roomsLink'), icon: Building2, path: "/dormitory-manager/rooms", color: "blue" },
    { title: t('dormitoryManager.residentsLink'), icon: Users, path: "/dormitory-manager/residents", color: "violet" },
    { title: t('dormitoryManager.applicationsLink'), icon: ClipboardList, path: "/dormitory-manager/applications", color: "emerald" },
    { title: t('dormitoryManager.paymentsLink'), icon: DollarSign, path: "/dormitory-manager/payments", color: "rose" },
    { title: t('dormitoryManager.buildingsLink'), icon: Calendar, path: "/dormitory-manager/buildings", color: "amber" },
    { title: t('dormitoryManager.reportsLink'), icon: FileText, path: "/dormitory-manager/waiting-list", color: "slate" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('dormitoryManager.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dormitoryManager.fallbackTitle')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{t('dormitoryManager.badgeLabel')}</span>
             <span className="truncate max-w-[400px]">{t('dormitoryManager.subtitle')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/dormitory-manager/applications">
                <ClipboardList className="h-5 w-5" />
                {t('dormitoryManager.newApplicationsBtn')}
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
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group h-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Activity className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">{t('dormitoryManager.statusTitle')}</h4>
                   </div>
                   <div className="space-y-4">
                     <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-black uppercase text-white/40">
                           <span>{t('dormitoryManager.occupied')}</span>
                           <span>{stats ? calcOccupancyRate(stats.occupiedBeds, stats.occupiedBeds + stats.freeBeds + stats.maintenanceBeds) : 0}%</span>
                        </div>
                        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                           <div className="h-full bg-primary" style={{ width: `${stats ? calcOccupancyRate(stats.occupiedBeds, stats.occupiedBeds + stats.freeBeds + stats.maintenanceBeds) : 0}%` }} />
                        </div>
                     </div>
                     <p className="text-white/60 text-xs leading-relaxed">
                        {t('dormitoryManager.freeBedsDesc', { count: stats?.freeBeds ?? 0 })}
                     </p>
                   </div>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('dormitoryManager.detailsBtn')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group h-full">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <ShieldCheck className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('dormitoryManager.securityTitle')}</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('dormitoryManager.securityDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('dormitoryManager.reportBtn')}</Button>
                </div>
             </PremiumCard>
          </div>

          {/* Maintenance / Rooms List Preview */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <Wrench className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('dormitoryManager.maintenanceTitle')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/dormitory-manager/rooms">{t('dormitoryManager.maintenanceMgmt')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="p-8">
                <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
                   <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                         <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div>
                         <p className="font-bold text-slate-900 text-sm">{t('dormitoryManager.maintenanceCount', { count: stats?.maintenanceBeds ?? 0 })}</p>
                         <p className="text-[10px] font-black text-slate-400 uppercase">{t('dormitoryManager.maintenanceNote')}</p>
                      </div>
                   </div>
                   <Button variant="secondary" className="font-black text-[10px] uppercase rounded-xl">{t('dormitoryManager.viewBtn')}</Button>
                </div>
             </div>
          </PremiumCard>
        </div>

        {/* ── Side panel ─────────────────────────────────────── */}
        <div className="space-y-8">
           <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <Zap className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">{t('dormitoryManager.quickActions')}</h3>
              </div>
              <div className="space-y-3">
                 {quickLinks.map((a) => (
                    <QuickLink key={a.title} label={a.title} icon={a.icon} href={a.path} color={a.color} />
                 ))}
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('dormitoryManager.applications')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{stats?.pendingApplications || 0}</Badge>
              </div>
              <div className="space-y-4">
                 {isLoading ? (
                   Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)
                 ) : !stats?.pendingApplications ? (
                   <p className="text-center py-4 text-xs font-bold text-slate-400 italic">{t('dormitoryManager.noApplications')}</p>
                 ) : (
                   <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-100">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      <span className="text-xs font-bold text-amber-700">{t('dormitoryManager.pendingApplications', { count: stats.pendingApplications })}</span>
                   </div>
                 )}
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/dormitory-manager/applications")}>
                 {t('dormitoryManager.allApplicationsBtn')}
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
