import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  TestTube, Calendar, CheckCircle, AlertCircle, ClipboardCheck, FileText,
  RotateCcw, Download, BarChart3, Activity, ArrowUpRight, BookOpen,
  TrendingUp, AlertTriangle, ChevronRight,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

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

  const mainStats = [
    { label: t('examManager.statTotal'), value: stats?.totalExams ?? 0, icon: TestTube, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('examManager.statUpcoming'), value: stats?.upcomingExams?.length ?? 0, icon: Calendar, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: t('examManager.statRecorded'), value: stats?.totalResults ?? 0, icon: CheckCircle, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('examManager.statNb'), value: stats?.nbStudents ?? 0, icon: AlertCircle, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const SESSION_LABEL: Record<string, string> = {
    regular: t('examManager.sessionRegular'),
    retake1: t('examManager.sessionRetake1'),
    retake2: t('examManager.sessionRetake2'),
    commission: t('examManager.sessionCommission'),
  };

  const quickLinks = [
    { title: t('examManager.navSessions'), desc: t('examManager.navSessionsDesc'), path: "/exam-manager/sessions", icon: TestTube },
    { title: t('examManager.navEligibility'), desc: t('examManager.navEligibilityDesc'), path: "/exam-manager/eligibility", icon: ClipboardCheck },
    { title: t('examManager.navOralEntry'), desc: t('examManager.navOralEntryDesc'), path: "/exam-manager/oral-entry", icon: FileText },
    { title: t('examManager.navRetakes'), desc: t('examManager.navRetakesDesc'), path: "/exam-manager/retakes", icon: RotateCcw },
    { title: t('examManager.navExports'), desc: t('examManager.navExportsDesc'), path: "/exam-manager/exports", icon: Download },
    { title: t('examManager.navSchedule'), desc: t('examManager.navScheduleDesc'), path: "/exam-manager/schedule", icon: BarChart3 },
  ];

  const recentFailedCount = (stats?.recentResults ?? []).filter((r: any) => r.passed === false).length;

  const quickInsights: QuickInsight[] = [];
  if (stats) {
    if (stats.upcomingExams.length > 0) {
      quickInsights.push({ text: `${stats.upcomingExams.length} имтиҳон дар наздиктарин рӯзҳо баргузор мешавад`, tone: stats.upcomingExams.length > 3 ? "warning" : "neutral" });
    }
    if (stats.nbStudents > 0) {
      quickInsights.push({ text: `${stats.nbStudents} донишҷӯ бе иҷозат ба имтиҳон (НБ) мондаанд`, tone: stats.nbStudents > 5 ? "critical" : "warning" });
    }
    if (stats.recentResults.length > 0 && recentFailedCount > 0) {
      quickInsights.push({ text: `${recentFailedCount} аз ${stats.recentResults.length} натиҷаи охирин "Нагузашт" аст`, tone: recentFailedCount >= stats.recentResults.length / 2 ? "critical" : "warning" });
    }
  }
  const aiPrompt = stats
    ? `Ту ёрдамчии идоракунии имтиҳонот ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${stats.totalExams} имтиҳони умумӣ, ${stats.upcomingExams.length} имтиҳони наздикшаванда, ${stats.totalResults} натиҷаи сабтшуда, ${stats.nbStudents} донишҷӯи НБ. Танҳо матн, бе рӯйхат.`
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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('examManager.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              {profile?.first_name ? t('examManager.welcome', { name: profile.first_name }) : t('dashboard.welcome')}
            </h1>
            <p className="text-slate-400 text-sm">{t('examManager.subtitle')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#fbbf24", "#34d399", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#fbbf24", "#34d399", "#f87171"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/exam-manager/sessions")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <TestTube className="h-4 w-4" />{t('examManager.heroCta')}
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
          {/* Upcoming exams */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                  <Calendar className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('examManager.upcomingExams')}</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/exam-manager/sessions")}>
                {t('examManager.viewAll')} <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
            <div className="p-2">
              {isLoading ? (
                <div className="p-3 space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}
                </div>
              ) : stats?.upcomingExams?.length === 0 ? (
                <p className="text-center py-10 text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('examManager.noUpcomingExams')}</p>
              ) : (
                <div className="space-y-1">
                  {stats?.upcomingExams.map((e: any) => (
                    <div key={e.id} className="flex items-center justify-between p-3 rounded-xl transition-colors hover:bg-[hsl(var(--accent)/0.4)]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                          <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{e.title || (e.subject as any)?.name_tg || "—"}</p>
                          <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(e.group as any)?.name ?? "—"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <SmartBadge variant={e.session === 'regular' ? 'info' : 'warn'} className="text-[9px] uppercase">
                          {SESSION_LABEL[e.session] ?? e.session}
                        </SmartBadge>
                        <div className="text-right">
                          <p className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                            {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy") : "—"}
                          </p>
                          <p className="text-[9px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{t('examManager.examDate')}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent results */}
          {!!stats?.recentResults?.length && (
            <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="px-5 py-4 flex items-center gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(160 70% 36% / 0.12)" }}>
                  <TrendingUp className="h-4.5 w-4.5" style={{ color: "hsl(160 68% 30%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('examManager.recentResults')}</h3>
              </div>
              <div className="p-2">
                <div className="space-y-1">
                  {stats.recentResults.map((r: any) => {
                    const p = (r.student as any)?.profile as any;
                    return (
                      <div key={r.id} className="flex items-center justify-between p-3 rounded-xl transition-colors hover:bg-[hsl(var(--accent)/0.4)]">
                        <div className="flex items-center gap-3">
                          <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-[10px] flex-shrink-0")}
                            style={{ background: r.passed ? "hsl(160 84% 39%)" : "hsl(0 72% 51%)" }}>
                            {r.score}
                          </div>
                          <div>
                            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{p?.last_name} {p?.first_name}</p>
                            <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(r.exam as any)?.title ?? "—"}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <SmartBadge variant={r.passed ? "success" : "rose"} className="text-[8px] uppercase px-2">
                            {r.passed ? t('examManager.passed') : t('examManager.failed')}
                          </SmartBadge>
                          <span className="text-[10px] font-medium tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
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

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('examManager.quickAccess')}</p>
            <div className="space-y-1.5">
              {quickLinks.map((l) => (
                <button key={l.path} type="button" onClick={() => navigate(l.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <l.icon className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(258 76% 50%)" }} />
                    <div className="min-w-0 text-left">
                      <span className="block text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.title}</span>
                      <span className="block text-[10px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.desc}</span>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('examManager.nbAlertTitle')}</h4>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: (stats?.nbStudents ?? 0) > 0 ? "hsl(0 78% 52% / 0.1)" : "hsl(var(--muted))", color: (stats?.nbStudents ?? 0) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>
                {stats?.nbStudents ?? 0}
              </span>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}</div>
            ) : !stats?.nbStudents ? (
              <p className="text-center py-4 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('examManager.noNbStudents')}</p>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "hsl(0 78% 52% / 0.08)", border: "1px solid hsl(0 78% 52% / 0.2)" }}>
                <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(0 72% 44%)" }} />
                <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('examManager.statNbDesc')} ({stats.nbStudents})</span>
              </div>
            )}
            <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/exam-manager/eligibility")}>
              {t('examManager.nbAlertCta')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
