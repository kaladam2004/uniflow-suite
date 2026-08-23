import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TrendingUp, Search, Users, Award, Target, BarChart3, ArrowUpRight, Star,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import { useTeacherPerformanceMatrix } from "@/hooks/useTeacherPerformanceMatrix";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function HodPerformancePage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const navigate = useNavigate();
  const hodRole = roles.find((r) => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;

  const [search, setSearch] = useState("");
  const [semesterId, setSemesterId] = useState<string>("all");

  const { semesters, rows, stats: matrixStats, isLoading } = useTeacherPerformanceMatrix(departmentId, semesterId);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return rows;
    return rows.filter(r => r.name.toLowerCase().includes(q) || r.profile?.email?.toLowerCase().includes(q));
  }, [rows, search]);

  const stats = useMemo(() => ([
    { label: t('hodPerformancePage.statQuality'), value: `${Math.round(matrixStats.overallAvg)}%`, sub: t('hodPerformancePage.statQualitySub'), icon: Award, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: t('hodPerformancePage.statSuccess'), value: `${Math.round(matrixStats.overallPass)}%`, sub: t('hodPerformancePage.statSuccessSub'), icon: Target, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('hodPerformancePage.statGrades'), value: matrixStats.totalGrades, sub: t('hodPerformancePage.statGradesSub'), icon: BarChart3, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('hodPerformancePage.statTeachers'), value: matrixStats.teacherCount, sub: t('hodPerformancePage.statTeachersSub'), icon: Users, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  ]), [matrixStats, t]);

  // Distribution of teachers by evaluated-quality tier — computed purely from
  // already-fetched `rows`, no extra query (same idea as DeanPerformancePage).
  const tierCounts = useMemo(() => {
    const evaluated = rows.filter(r => r.total > 0);
    return {
      excellent: evaluated.filter(r => r.avg >= 75).length,
      normal: evaluated.filter(r => r.avg >= 50 && r.avg < 75).length,
      risk: evaluated.filter(r => r.avg < 50).length,
      noData: rows.length - evaluated.length,
      total: rows.length,
    };
  }, [rows]);

  // Deterministic quick facts (always instant) + a real AI-generated summary
  // (via AIInsightCard, same component/pattern used on teacher/student
  // profiles) — this page is titled "Analysis of Results" but previously had
  // no actual analysis, just raw stat cards.
  const evaluated = useMemo(() => rows.filter(r => r.total > 0), [rows]);
  const best = useMemo(() => evaluated.length ? [...evaluated].sort((a, b) => b.avg - a.avg)[0] : null, [evaluated]);
  const worst = useMemo(() => evaluated.length ? [...evaluated].sort((a, b) => a.avg - b.avg)[0] : null, [evaluated]);

  const quickInsights: QuickInsight[] = useMemo(() => {
    const out: QuickInsight[] = [];
    if (tierCounts.total === 0) return out;
    if (tierCounts.risk > 0) out.push({ text: `${tierCounts.risk} омӯзгор дар зинаи хатарнок (сифат <50%) — дастгирии иловагӣ лозим аст`, tone: "critical" });
    if (tierCounts.excellent > 0) out.push({ text: `${tierCounts.excellent} омӯзгор дар зинаи аъло (сифат ≥75%)`, tone: "good" });
    if (best) out.push({ text: `Беҳтарин натиҷа: ${best.name} — ${best.avg}%`, tone: "good" });
    if (worst && worst.user_id !== best?.user_id) out.push({ text: `Пасттарин натиҷа: ${worst.name} — ${worst.avg}%`, tone: worst.avg < 50 ? "critical" : "warning" });
    if (tierCounts.noData > 0) out.push({ text: `${tierCounts.noData} омӯзгор ҳанӯз баҳо надорад`, tone: "neutral" });
    return out;
  }, [tierCounts, best, worst]);

  const aiPrompt = useMemo(() => {
    if (isLoading || tierCounts.total === 0) return null;
    return `Ту ёрдамчии таҳлили сифати таълим барои сарвари кафедра ҳастӣ. Дар асоси ин рақамҳо дар 2-3 ҷумлаи кӯтоҳ бо забони тоҷикӣ хулосаи амалӣ пешниҳод кун: ${tierCounts.total} омӯзгор арзёбӣ шудааст, миёнаи сифат ${Math.round(matrixStats.overallAvg)}%, муваффақият ${Math.round(matrixStats.overallPass)}%. ${tierCounts.excellent} нафар дар зинаи аъло, ${tierCounts.risk} нафар дар зинаи хатарнок. Беҳтарин: ${best?.name ?? "—"} (${best?.avg ?? 0}%). Пасттарин: ${worst?.name ?? "—"} (${worst?.avg ?? 0}%). Танҳо матн, бе рӯйхат.`;
  }, [isLoading, tierCounts, matrixStats, best, worst]);

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodPerformancePage.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPerformancePage.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder={t('hodPerformancePage.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-9 pr-3 w-[180px] text-[12.5px] rounded-xl outline-none"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}
            />
          </div>
          <Select value={semesterId} onValueChange={setSemesterId}>
            <SelectTrigger className="h-9 w-[200px] rounded-xl text-[12.5px]">
              <SelectValue placeholder={t('hodPerformancePage.semesterAll')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('hodPerformancePage.semesterAll')}</SelectItem>
              {semesters.map((s: any) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.academic_year?.name} · {s.type === 'autumn' ? t('hodPerformancePage.semAutumn') : t('hodPerformancePage.semSpring')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!isLoading && quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[20px] font-bold tabular-nums leading-none truncate" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {!isLoading && tierCounts.total > 0 && (
        <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тақсимоти сифати омӯзгорон</h2>
            <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{tierCounts.total} {t('hodPerformancePage.statTeachers').toLowerCase()}</span>
          </div>
          <div className="h-3 w-full rounded-full overflow-hidden flex" style={{ background: "hsl(var(--muted))" }}>
            {tierCounts.excellent > 0 && <div style={{ width: `${(tierCounts.excellent / tierCounts.total) * 100}%`, background: "hsl(160 84% 39%)" }} />}
            {tierCounts.normal > 0 && <div style={{ width: `${(tierCounts.normal / tierCounts.total) * 100}%`, background: "hsl(258 83% 58%)" }} />}
            {tierCounts.risk > 0 && <div style={{ width: `${(tierCounts.risk / tierCounts.total) * 100}%`, background: "hsl(0 84% 60%)" }} />}
            {tierCounts.noData > 0 && <div style={{ width: `${(tierCounts.noData / tierCounts.total) * 100}%`, background: "hsl(var(--border))" }} />}
          </div>
          <div className="flex items-center gap-4 flex-wrap mt-3 text-[11.5px]">
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(160 84% 39%)" }} />Аъло (≥75): <b>{tierCounts.excellent}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(258 83% 58%)" }} />Мӯътадил (50–74): <b>{tierCounts.normal}</b></span>
            <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(0 84% 60%)" }} />Хатарнок (&lt;50): <b>{tierCounts.risk}</b></span>
            {tierCounts.noData > 0 && <span className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}><span className="h-2 w-2 rounded-full" style={{ background: "hsl(var(--border))" }} />Бе баҳо: <b>{tierCounts.noData}</b></span>}
          </div>
        </div>
      )}

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <TrendingUp className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <div>
            <h3 className="text-[14px] font-bold leading-none" style={{ color: "hsl(var(--foreground))" }}>{t('hodPerformancePage.tableTitle')}</h3>
            <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPerformancePage.tableSubtitle')}</p>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodPerformancePage.emptyState')}</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((r) => (
              <div
                key={r.user_id}
                onClick={() => navigate(`/hod/teachers/${r.user_id}`)}
                className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer flex-wrap sm:flex-nowrap"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <div className="h-10 w-10 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[12px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                  {r.profile?.avatar_url ? <img src={r.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{(r.profile?.first_name?.[0] ?? "")}{(r.profile?.last_name?.[0] ?? "")}</span>}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.name}</p>
                  <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{r.position || "—"}</p>
                </div>

                <div className="flex-shrink-0 text-center min-w-[64px]">
                  <p className="text-[13px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{r.total}</p>
                  <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPerformancePage.colGrades')}</p>
                </div>

                <div className="flex-shrink-0 text-center min-w-[56px]">
                  <p className="text-[15px] font-bold tabular-nums" style={{ color: !r.total ? "hsl(var(--muted-foreground))" : r.avg >= 75 ? "hsl(160 68% 30%)" : r.avg >= 50 ? "hsl(258 76% 50%)" : "hsl(0 72% 44%)" }}>
                    {r.total ? r.avg : "—"}
                  </p>
                  <div className="flex gap-0.5 justify-center mt-0.5">
                    {Array.from({ length: Math.min(5, Math.ceil(r.avg / 20)) }).map((_, i) => (
                      <Star key={i} className="h-2 w-2" style={{ color: "hsl(38 84% 38%)", fill: "hsl(38 84% 38%)" }} />
                    ))}
                  </div>
                </div>

                <div className="flex-1 min-w-[120px]">
                  <div className="flex justify-between text-[10px] font-semibold uppercase tracking-widest mb-1">
                    <span style={{ color: "hsl(var(--foreground))" }}>{r.total ? `${r.passRate}%` : "—"}</span>
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPerformancePage.colPassRate')}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${r.passRate}%`, background: r.passRate >= 80 ? "hsl(160 84% 39%)" : r.passRate >= 60 ? "hsl(38 92% 50%)" : "hsl(0 84% 60%)" }} />
                  </div>
                </div>

                <ArrowUpRight className="h-4 w-4 flex-shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
