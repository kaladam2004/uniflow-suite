import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users, UserPlus, ClipboardList, FileCheck, Archive,
  ScrollText, ChevronRight, GraduationCap, Building2,
  TrendingUp, ArrowUpRight, Target, Activity, AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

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
    { label: t('registrarPage.statStudents'), sub: t('registrarPage.statStudentsSub'), value: stats?.totalStudents ?? 0, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('registrarPage.statActive'), sub: t('registrarPage.statActiveSub'), value: stats?.activeStudents ?? 0, icon: TrendingUp, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('registrarPage.statOrders'), sub: t('registrarPage.statOrdersSub'), value: stats?.pendingOrders ?? 0, icon: ClipboardList, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: t('registrarPage.statGroups'), sub: t('registrarPage.statGroupsSub'), value: stats?.totalGroups ?? 0, icon: Building2, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const quickLinks = [
    { label: t('registrarPage.linkAdmission'), icon: UserPlus, path: "/registrar/admission", color: "hsl(217 80% 48%)" },
    { label: t('registrarPage.linkOrders'), icon: ClipboardList, path: "/registrar/orders", color: "hsl(258 76% 50%)" },
    { label: t('registrarPage.linkTranscripts'), icon: ScrollText, path: "/registrar/transcripts", color: "hsl(160 68% 30%)" },
    { label: t('registrarPage.linkContracts'), icon: FileCheck, path: "/registrar/contracts", color: "hsl(346 74% 48%)" },
    { label: t('registrarPage.linkArchives'), icon: Archive, path: "/registrar/archives", color: "hsl(38 84% 38%)" },
    { label: t('registrarPage.linkGroups'), icon: GraduationCap, path: "/registrar/groups", color: "hsl(215 16% 47%)" },
  ];

  const activeRate = stats && stats.totalStudents > 0 ? Math.round((stats.activeStudents / stats.totalStudents) * 100) : 0;

  const quickInsights: QuickInsight[] = [];
  if (stats) {
    quickInsights.push({ text: `Дараҷаи фаъолнокии донишҷӯён: ${activeRate}% (${stats.activeStudents}/${stats.totalStudents})`, tone: activeRate >= 75 ? "good" : activeRate >= 50 ? "warning" : "critical" });
    if (stats.pendingOrders > 0) quickInsights.push({ text: `${stats.pendingOrders} фармон дар интизории тасдиқ`, tone: stats.pendingOrders > 10 ? "critical" : "warning" });
    if (stats.totalContracts > 0) quickInsights.push({ text: `${stats.totalContracts} шартнома дар низом сабт шудааст`, tone: "good" });
  }
  const aiPrompt = stats
    ? `Ту ёрдамчии дафтари сабти донишгоҳ ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${stats.totalStudents} донишҷӯи умумӣ, ${activeRate}% фаъол, ${stats.pendingOrders} фармони интизори тасдиқ, ${stats.totalGroups} гурӯҳ, ${stats.totalContracts} шартнома. Танҳо матн, бе рӯйхат.`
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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('registrarPage.officeBadge')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              {profile?.first_name ? t('registrarPage.greeting', { name: profile.first_name }) : t('registrarPage.defaultTitle')}
            </h1>
            <p className="text-slate-400 text-sm">{t('registrarPage.subtitle')}</p>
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
          <button onClick={() => navigate("/registrar/admission")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <UserPlus className="h-4 w-4" />{t('registrarPage.newAdmissionBtn')}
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
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label} · {s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Recent Students */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                  <Users className="h-4.5 w-4.5" style={{ color: "hsl(217 80% 48%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('registrarPage.recentTitle')}</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/registrar/students")}>
                {t('registrarPage.viewAll')} <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="overflow-x-auto">
              {isLoading ? (
                <div className="p-5 space-y-3">
                  <div className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
                  <div className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
                </div>
              ) : !stats?.recentStudents?.length ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                    <Users className="h-6 w-6" />
                  </div>
                  <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.noData')}</p>
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr style={{ background: "hsl(var(--muted)/0.5)" }}>
                      <th className="py-3 px-5 text-left text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.colStudent')}</th>
                      <th className="py-3 text-left text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.colGroup')}</th>
                      <th className="py-3 text-center text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.colStatus')}</th>
                      <th className="py-3 px-5 text-right text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.colDate')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentStudents.map((s: any) => (
                      <tr key={s.id} className="cursor-pointer transition-colors"
                        style={{ borderTop: "1px solid hsl(var(--border))" }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                        onClick={() => navigate(`/registrar/students/${s.id}`)}>
                        <td className="py-3.5 px-5">
                          <div className="flex flex-col">
                            <span className="font-semibold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{s.profile?.last_name} {s.profile?.first_name}</span>
                            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>ID: {s.student_id_number}</span>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <span className="font-semibold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{s.group?.name || "—"}</span>
                        </td>
                        <td className="py-3.5 text-center">
                          <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg uppercase tracking-widest"
                            style={{
                              background: s.status === "active" ? "hsl(160 70% 36% / 0.12)" : "hsl(var(--muted))",
                              color: s.status === "active" ? "hsl(160 68% 30%)" : "hsl(var(--muted-foreground))",
                            }}>
                            {STATUS_LABEL[s.status] || s.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(s.created_at).toLocaleDateString()}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Registrar quick-feature cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="relative overflow-hidden rounded-2xl p-6 text-white flex flex-col"
              style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)" }}>
              <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-25 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
              <div className="relative z-10 space-y-4 flex-1">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-white/10">
                    <Target className="h-4.5 w-4.5" style={{ color: "#a5b4fc" }} />
                  </div>
                  <h4 className="text-[15px] font-bold">{t('registrarPage.admissionCardTitle')}</h4>
                </div>
                <p className="text-white/60 text-[12.5px] leading-relaxed">{t('registrarPage.admissionCardDesc')}</p>
              </div>
              <Button variant="outline" className="w-full bg-white/5 border-white/15 hover:bg-white/15 text-white font-semibold rounded-xl h-9 text-[12.5px] mt-4" onClick={() => navigate("/registrar/admission")}>
                {t('registrarPage.admissionCardBtn')}
              </Button>
            </div>

            <div className="relative overflow-hidden rounded-2xl p-6 text-white flex flex-col"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #fff, transparent)" }} />
              <div className="relative z-10 space-y-4 flex-1">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-white/15">
                    <Archive className="h-4.5 w-4.5 text-white" />
                  </div>
                  <h4 className="text-[15px] font-bold">{t('registrarPage.archiveCardTitle')}</h4>
                </div>
                <p className="text-white/80 text-[12.5px] leading-relaxed">{t('registrarPage.archiveCardDesc')}</p>
              </div>
              <Button className="w-full bg-white text-indigo-700 hover:bg-white/90 font-semibold rounded-xl h-9 text-[12.5px] mt-4" onClick={() => navigate("/registrar/archives")}>
                {t('registrarPage.archiveCardBtn')}
              </Button>
            </div>
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.actionsTitle')}</p>
            <div className="space-y-1.5">
              {quickLinks.map((l) => (
                <button key={l.path} type="button" onClick={() => navigate(l.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="flex items-center gap-2.5">
                    <l.icon className="h-4 w-4" style={{ color: l.color }} />
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.label}</span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('registrarPage.alertsTitle')}</h4>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: (stats?.pendingOrders ?? 0) > 0 ? "hsl(0 78% 52% / 0.1)" : "hsl(var(--muted))", color: (stats?.pendingOrders ?? 0) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>
                {stats?.pendingOrders ?? 0}
              </span>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}</div>
            ) : !stats?.pendingOrders ? (
              <p className="text-center py-4 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('registrarPage.noPendingOrders')}</p>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
                <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(38 84% 38%)" }} />
                <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('registrarPage.pendingOrdersAlert', { n: stats.pendingOrders })}</span>
              </div>
            )}
            <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/registrar/orders")}>
              {t('registrarPage.allOrdersBtn')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
