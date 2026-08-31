import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  BookOpen, ClipboardList, ShieldCheck, Zap, Activity, ArrowUpRight,
  CheckCircle, FileText, BarChart3, Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function AcademicCouncilDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["academic-council-stats-premium"],
    queryFn: async () => {
      const [
        { count: totalSubjects },
        { count: totalCurriculum },
        { data: ratings },
        { count: pendingSyllabi }
      ] = await Promise.all([
        supabase.from("subjects").select("*", { count: "exact", head: true }),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }),
        supabase.from("ratings").select("score"),
        supabase.from("syllabi").select("*", { count: "exact", head: true }).eq("status", "submitted")
      ]);

      const avgRating = ratings?.length ?
        ratings.reduce((sum, r) => sum + (r.score || 0), 0) / ratings.length : 0;

      return {
        totalSubjects: totalSubjects || 0,
        totalCurriculum: totalCurriculum || 0,
        avgRating: avgRating.toFixed(1),
        pendingSyllabi: pendingSyllabi || 0
      };
    }
  });

  const mainStats = [
    { label: t('academicCouncil.statSubjects'), value: stats?.totalSubjects ?? 0, icon: BookOpen, color: "hsl(243 70% 52%)", bg: "hsl(243 75% 59% / 0.12)" },
    { label: t('academicCouncil.statCurriculum'), value: stats?.totalCurriculum ?? 0, icon: ClipboardList, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('academicCouncil.statSyllabi'), value: stats?.pendingSyllabi ?? 0, icon: ShieldCheck, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: t('academicCouncil.statQuality'), value: `${stats?.avgRating ?? 0}%`, icon: Zap, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const quickLinks = [
    { label: t('academicCouncil.statSubjects'), icon: BookOpen, path: "/academic-council/subjects" },
    { label: t('academicCouncil.opCurriculum'), icon: FileText, path: "/academic-council/curriculum" },
    { label: t('academicCouncil.opSyllabus'), icon: CheckCircle, path: "/academic-council/syllabi" },
    { label: t('academicCouncil.opDeptRating'), icon: BarChart3, path: "/academic-council/results" },
    { label: t('academicCouncil.opAiSchedule'), icon: Sparkles, path: "/academic-council/calendar" },
  ];

  const quickInsights: QuickInsight[] = [];
  if (stats) {
    quickInsights.push({
      text: `${stats.totalSubjects} фан ва ${stats.totalCurriculum} нақшаи таълимӣ дар низом сабт шудаанд`,
      tone: "neutral",
    });
    if (stats.pendingSyllabi > 0) {
      quickInsights.push({
        text: `${stats.pendingSyllabi} силлабус интизори тасдиқ аст`,
        tone: stats.pendingSyllabi > 10 ? "critical" : "warning",
      });
    }
    const ratingNum = Number(stats.avgRating);
    quickInsights.push({
      text: `Сифати миёнаи таълим: ${stats.avgRating}%`,
      tone: ratingNum >= 80 ? "good" : ratingNum >= 60 ? "warning" : "critical",
    });
  }
  const aiPrompt = stats
    ? `Ту ёрдамчии Шӯрои Олимон ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${stats.totalSubjects} фан, ${stats.totalCurriculum} нақшаи таълимӣ, ${stats.pendingSyllabi} силлабуси интизори тасдиқ, сифати миёнаи таълим ${stats.avgRating}%. Танҳо матн, бе рӯйхат.`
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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('academicCouncil.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">{t('academicCouncil.title')}</h1>
            <p className="text-slate-400 text-sm">{t('academicCouncil.subtitle')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#fbbf24", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#fbbf24", "#f87171"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/academic-council/syllabi")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <CheckCircle className="h-4 w-4" />{t('academicCouncil.opSyllabus')}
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
        {/* ── Main column ── */}
        <div className="lg:col-span-2 space-y-5">
          {/* Education management operations */}
          <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(243 75% 59% / 0.12)" }}>
                  <Sparkles className="h-4.5 w-4.5" style={{ color: "hsl(243 70% 52%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('academicCouncil.educationMgmt')}</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/academic-council/syllabi")}>
                {t('academicCouncil.allActions')}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <OperationItem
                title={t('academicCouncil.opSyllabus')}
                desc={t('academicCouncil.opSyllabusDesc')}
                icon={CheckCircle}
                color="hsl(243 70% 52%)"
                bg="hsl(243 75% 59% / 0.12)"
                onClick={() => navigate("/academic-council/syllabi")}
              />
              <OperationItem
                title={t('academicCouncil.opCurriculum')}
                desc={t('academicCouncil.opCurriculumDesc')}
                icon={FileText}
                color="hsl(160 68% 30%)"
                bg="hsl(160 70% 36% / 0.12)"
                onClick={() => navigate("/academic-council/curriculum")}
              />
              <OperationItem
                title={t('academicCouncil.opDeptRating')}
                desc={t('academicCouncil.opDeptRatingDesc')}
                icon={BarChart3}
                color="hsl(38 84% 38%)"
                bg="hsl(38 92% 50% / 0.12)"
                onClick={() => navigate("/academic-council/results")}
              />
              <OperationItem
                title={t('academicCouncil.opAiSchedule')}
                desc={t('academicCouncil.opAiScheduleDesc')}
                icon={Sparkles}
                color="hsl(346 74% 48%)"
                bg="hsl(346 74% 58% / 0.12)"
                onClick={() => navigate("/academic-council/calendar")}
              />
            </div>
          </div>

          {/* Pending syllabi */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(38 92% 50% / 0.12)" }}>
                  <ShieldCheck className="h-4.5 w-4.5" style={{ color: "hsl(38 84% 38%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('academicCouncil.statSyllabi')}</h3>
              </div>
              {(stats?.pendingSyllabi ?? 0) > 0 && (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                  {stats?.pendingSyllabi} {t('academicCouncil.newBadge')}
                </span>
              )}
            </div>
            <div className="p-4">
              {isLoading ? (
                <div className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
              ) : (stats?.pendingSyllabi ?? 0) === 0 ? (
                <div className="py-8 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('academicCouncil.statSyllabiSub')}</div>
              ) : (
                <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(38 92% 50% / 0.15)" }}>
                    <ShieldCheck className="h-4.5 w-4.5" style={{ color: "hsl(38 84% 38%)" }} />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{stats?.pendingSyllabi} {t('academicCouncil.statSyllabi')}</p>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{t('academicCouncil.statSyllabiSub')}</p>
                  </div>
                </div>
              )}
              <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/academic-council/syllabi")}>
                {t('academicCouncil.fullReport')}
              </Button>
            </div>
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('academicCouncil.allActions')}</p>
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
            <div className="flex items-center gap-3 mb-3">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(346 74% 58% / 0.12)" }}>
                <Zap className="h-4.5 w-4.5" style={{ color: "hsl(346 74% 48%)" }} />
              </div>
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('academicCouncil.statQuality')}</h4>
            </div>
            <div className="flex justify-between text-[11px] font-semibold uppercase mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              <span>{t('academicCouncil.statQualitySub')}</span>
              <span>{stats?.avgRating ?? 0}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
              <div className="h-full rounded-full" style={{ width: `${stats?.avgRating ?? 0}%`, background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OperationItem({ title, desc, icon: Icon, color, bg, onClick }: {
  title: string; desc: string; icon: any; color: string; bg: string; onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="group p-4 rounded-xl cursor-pointer transition-colors"
      style={{ background: "hsl(var(--muted)/0.4)" }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.4)"; }}
    >
      <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: bg }}>
        <Icon className="h-4.5 w-4.5" style={{ color }} />
      </div>
      <h4 className="text-[13px] font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>{title}</h4>
      <p className="text-[11px] font-medium leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{desc}</p>
    </div>
  );
}
