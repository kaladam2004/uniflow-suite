import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import {
  Building2, Users, DollarSign, Wrench, Calendar, BedDouble,
  ClipboardList, ArrowUpRight, Activity, ShieldCheck, Clock, AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { calcOccupancyRate } from "@/lib/dormitory";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function DormitoryManagerDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["dormitory-manager-stats"],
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
        supabase.from("dorm_applications").select("id", { count: "exact", head: true }).in("status", ["submitted", "under_review", "waitlisted"]).is("deleted_at", null),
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

  const totalBeds = (stats?.occupiedBeds ?? 0) + (stats?.freeBeds ?? 0) + (stats?.maintenanceBeds ?? 0);
  const occupancyRate = stats ? calcOccupancyRate(stats.occupiedBeds, totalBeds) : 0;

  const mainStats = [
    { label: t('dormitoryManager.statRooms'), value: stats?.totalRooms ?? 0, icon: Building2, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('dormitoryManager.statFree'), value: stats?.freeBeds ?? 0, icon: BedDouble, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('dormitoryManager.statApplications'), value: stats?.pendingApplications ?? 0, icon: ClipboardList, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: t('dormitoryManager.statResidents'), value: stats?.activeResidents ?? 0, icon: Users, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const quickLinks = [
    { label: t('dormitoryManager.roomsLink'), icon: Building2, path: "/dormitory-manager/rooms" },
    { label: t('dormitoryManager.residentsLink'), icon: Users, path: "/dormitory-manager/residents" },
    { label: t('dormitoryManager.applicationsLink'), icon: ClipboardList, path: "/dormitory-manager/applications" },
    { label: t('dormitoryManager.paymentsLink'), icon: DollarSign, path: "/dormitory-manager/payments" },
    { label: t('dormitoryManager.buildingsLink'), icon: Calendar, path: "/dormitory-manager/buildings" },
    { label: "Рӯйхати интизорӣ", icon: Clock, path: "/dormitory-manager/waiting-list" },
  ];

  const quickInsights: QuickInsight[] = [];
  if (stats) {
    quickInsights.push({ text: `Дараҷаи ишғол: ${occupancyRate}% (${stats.occupiedBeds}/${totalBeds} ҷой)`, tone: occupancyRate >= 90 ? "critical" : occupancyRate >= 75 ? "warning" : "good" });
    if (stats.maintenanceBeds > 0) quickInsights.push({ text: `${stats.maintenanceBeds} ҷой дар ҳолати таъмир аст`, tone: "warning" });
    if (stats.pendingApplications > 0) quickInsights.push({ text: `${stats.pendingApplications} дархост дар интизории баррасӣ`, tone: stats.pendingApplications > 10 ? "critical" : "warning" });
  }
  const aiPrompt = stats
    ? `Ту ёрдамчии идоракунии хобгоҳ ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${totalBeds} ҷои умумӣ, дараҷаи ишғол ${occupancyRate}%, ${stats.freeBeds} ҷои холӣ, ${stats.maintenanceBeds} ҷой дар таъмир, ${stats.pendingApplications} дархости баррасинашуда. Танҳо матн, бе рӯйхат.`
    : null;

  return (
    <div className="space-y-5 w-full pb-6">
      {/* ── Aurora Hero ── */}
      <div className="relative overflow-hidden rounded-3xl p-7 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('dormitoryManager.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">{t('dormitoryManager.badgeLabel')}</h1>
            <p className="text-slate-400 text-sm">{t('dormitoryManager.subtitle')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#a78bfa", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#a78bfa", "#f87171"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/dormitory-manager/applications")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <ClipboardList className="h-4 w-4" />{t('dormitoryManager.newApplicationsBtn')}
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Occupancy */}
          <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <ShieldCheck className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('dormitoryManager.statusTitle')}</h3>
            </div>
            <div className="flex justify-between text-[11px] font-semibold uppercase mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              <span>{t('dormitoryManager.occupied')}</span>
              <span>{occupancyRate}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden mb-3" style={{ background: "hsl(var(--muted))" }}>
              <div className="h-full rounded-full" style={{ width: `${occupancyRate}%`, background: occupancyRate > 90 ? "hsl(0 84% 60%)" : occupancyRate > 70 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)" }} />
            </div>
            <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dormitoryManager.freeBedsDesc', { count: stats?.freeBeds ?? 0 })}</p>
          </div>

          {/* Maintenance */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(38 92% 50% / 0.12)" }}>
                  <Wrench className="h-4.5 w-4.5" style={{ color: "hsl(38 84% 38%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('dormitoryManager.maintenanceTitle')}</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/dormitory-manager/rooms")}>
                {t('dormitoryManager.maintenanceMgmt')}
              </Button>
            </div>
            <div className="p-4">
              {isLoading ? (
                <div className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
              ) : (stats?.maintenanceBeds ?? 0) === 0 ? (
                <div className="py-8 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷои дар таъмир нест</div>
              ) : (
                <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(38 92% 50% / 0.15)" }}>
                    <AlertTriangle className="h-4.5 w-4.5" style={{ color: "hsl(38 84% 38%)" }} />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('dormitoryManager.maintenanceCount', { count: stats?.maintenanceBeds ?? 0 })}</p>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dormitoryManager.maintenanceNote')}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dormitoryManager.quickActions')}</p>
            <div className="space-y-1.5">
              {quickLinks.map((l) => (
                <button key={l.path} type="button" onClick={() => navigate(l.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="flex items-center gap-2.5">
                    <l.icon className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.label}</span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('dormitoryManager.applications')}</h4>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: (stats?.pendingApplications ?? 0) > 0 ? "hsl(0 78% 52% / 0.1)" : "hsl(var(--muted))", color: (stats?.pendingApplications ?? 0) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>
                {stats?.pendingApplications ?? 0}
              </span>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}</div>
            ) : !stats?.pendingApplications ? (
              <p className="text-center py-4 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dormitoryManager.noApplications')}</p>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
                <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(38 84% 38%)" }} />
                <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('dormitoryManager.pendingApplications', { count: stats.pendingApplications })}</span>
              </div>
            )}
            <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/dormitory-manager/applications")}>
              {t('dormitoryManager.allApplicationsBtn')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
