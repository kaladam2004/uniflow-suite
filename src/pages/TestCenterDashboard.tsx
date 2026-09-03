import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  Sparkles, FileText, Users, TrendingUp, ClipboardList, BarChart3,
  Activity, ArrowUpRight, CheckCircle, Timer,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

type QuizStatus = "draft" | "generating" | "ready" | "published" | "archived" | "failed";

const STATUS_LABEL: Record<QuizStatus, string> = {
  draft:      "Дастнавис",
  generating: "Тавлид...",
  ready:      "Тайёр",
  published:  "Нашр",
  archived:   "Архив",
  failed:     "Хато",
};

const STATUS_PILL: Record<QuizStatus, string> = {
  draft:      "hsl(215 14% 45% / 0.12)",
  generating: "hsl(217 91% 60% / 0.12)",
  ready:      "hsl(38 92% 50% / 0.12)",
  published:  "hsl(160 84% 39% / 0.12)",
  archived:   "hsl(215 14% 45% / 0.1)",
  failed:     "hsl(0 84% 60% / 0.12)",
};

const STATUS_TEXT: Record<QuizStatus, string> = {
  draft:      "hsl(215 14% 40%)",
  generating: "hsl(217 80% 48%)",
  ready:      "hsl(38 84% 38%)",
  published:  "hsl(160 68% 30%)",
  archived:   "hsl(215 14% 40%)",
  failed:     "hsl(0 72% 44%)",
};

export default function TestCenterDashboard() {
  const navigate = useNavigate();

  const { data: quizzes = [], isLoading: quizzesLoading } = useQuery({
    queryKey: ["tc-dashboard-quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status, created_at, total_questions, time_limit_min, subject:subjects(name_tg), group:groups(name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: allQuizzes = [] } = useQuery({
    queryKey: ["tc-dashboard-all-quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quiz_sets").select("id, status").is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: attempts = [], isLoading: attemptsLoading } = useQuery({
    queryKey: ["tc-dashboard-attempts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quiz_attempts").select("id, is_passed, submitted_at");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const isLoading = quizzesLoading || attemptsLoading;

  const stats = useMemo(() => {
    const submitted = attempts.filter((a) => a.submitted_at);
    const passed = submitted.filter((a) => a.is_passed === true).length;
    return {
      total: allQuizzes.length,
      published: allQuizzes.filter((q) => q.status === "published").length,
      attempts: submitted.length,
      passRate: submitted.length > 0 ? Math.round((passed / submitted.length) * 100) : 0,
    };
  }, [allQuizzes, attempts]);

  const mainStats = [
    { label: "Ҳамаи тестҳо", value: stats.total, icon: FileText, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Нашршуда", value: stats.published, icon: CheckCircle, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Умумии кӯшишҳо", value: stats.attempts, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Фоизи гузаштан", value: `${stats.passRate}%`, icon: TrendingUp, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const quickLinks = [
    { label: "Санҷиши нав (AI)", icon: Sparkles, path: "/test-center/ai-builder" },
    { label: "Сесияҳо", icon: ClipboardList, path: "/test-center/sessions" },
    { label: "Иштирокчиён", icon: Users, path: "/test-center/students" },
    { label: "Таҳлилҳо", icon: BarChart3, path: "/test-center/analytics" },
  ];

  const aiPrompt = useMemo(() => {
    if (isLoading) return null;
    const dataSummary = [
      `Ҳамаи тестҳо: ${stats.total}`,
      `Нашршуда: ${stats.published}`,
      `Умумии кӯшишҳо: ${stats.attempts}`,
      `Фоизи гузаштан: ${stats.passRate}%`,
    ].join("\n");
    return `Ту ёрдамчии таҳлилии маркази тестии донишгоҳ ҳастӣ. Бе даъвати ягон tool, танҳо дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис — муҳимтарин масъала ва як тавсияи амалӣ. Бе сарлавҳа, бе рӯйхат, танҳо матни равон:\n\n${dataSummary}`;
  }, [isLoading, stats]);

  const quickInsights: QuickInsight[] = useMemo(() => {
    if (isLoading) return [];
    const out: QuickInsight[] = [];
    if (stats.total > 0 && stats.published === 0) out.push({ text: "Ягон тест то ҳол нашр нашудааст.", tone: "warning" });
    if (stats.attempts > 0 && stats.passRate < 50) out.push({ text: `Фоизи гузаштан танҳо ${stats.passRate}% аст — тестҳо шояд душвор бошанд.`, tone: "warning" });
    if (stats.attempts === 0 && stats.published > 0) out.push({ text: "Тестҳо нашр шудаанд, вале ҳанӯз ягон кӯшиш сабт нашудааст.", tone: "neutral" });
    if (out.length === 0 && stats.total > 0) out.push({ text: "Нишондиҳандаҳои маркази тестӣ дар доираи мӯътадил қарор доранд.", tone: "good" });
    return out;
  }, [isLoading, stats]);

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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">AI-POWERED TEST CENTER</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">Маркази тестӣ</h1>
            <p className="text-slate-400 text-sm max-w-md">Идоракунии тестҳои AI, сесияҳо ва мониторинги натиҷаҳои донишҷӯён</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#60a5fa", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#60a5fa", "#f87171"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/test-center/ai-builder")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <Sparkles className="h-4 w-4" />Санҷиши нав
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Recent quizzes ── */}
        <div className="lg:col-span-2 rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <FileText className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тестҳои охирин</h3>
            </div>
            <button
              onClick={() => navigate("/test-center/analytics")}
              className="text-[12px] font-semibold flex items-center gap-1"
              style={{ color: "hsl(258 76% 50%)" }}
            >
              Ҳисоботи умумӣ <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {isLoading ? (
            <div className="p-5 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}
            </div>
          ) : quizzes.length === 0 ? (
            <div className="py-16 text-center">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз тест сохта нашудааст</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {quizzes.map((q: any) => {
                const status = q.status as QuizStatus;
                return (
                  <div
                    key={q.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[hsl(var(--accent))] transition-colors"
                    onClick={() => navigate(`/test-center/quizzes/${q.id}`)}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{q.title}</p>
                      <div className="flex items-center gap-2 mt-1 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {q.subject?.name_tg && <span>{q.subject.name_tg}</span>}
                        {q.group?.name && <span>· {q.group.name}</span>}
                        <span className="flex items-center gap-1"><Timer className="h-3 w-3" />{q.time_limit_min ?? "—"} дақ</span>
                      </div>
                    </div>
                    <span
                      className={cn("text-[10.5px] font-bold px-2.5 py-1 rounded-full flex-shrink-0")}
                      style={{ background: STATUS_PILL[status] ?? "hsl(var(--muted))", color: STATUS_TEXT[status] ?? "hsl(var(--muted-foreground))" }}
                    >
                      {STATUS_LABEL[status] ?? status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Дастрасии зуд</p>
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

          <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(160 70% 36% / 0.12)" }}>
                <BarChart3 className="h-4.5 w-4.5" style={{ color: "hsl(160 68% 30%)" }} />
              </div>
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Фоизи гузаштан</h4>
            </div>
            <div className="flex justify-between text-[11px] font-semibold uppercase mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              <span>Донишҷӯён</span>
              <span>{isLoading ? "—" : `${stats.passRate}%`}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden mb-1" style={{ background: "hsl(var(--muted))" }}>
              <div className="h-full rounded-full" style={{ width: `${stats.passRate}%`, background: stats.passRate >= 70 ? "hsl(160 84% 39%)" : stats.passRate >= 50 ? "hsl(38 92% 50%)" : "hsl(0 84% 60%)" }} />
            </div>
            <p className="text-[11px] mt-2" style={{ color: "hsl(var(--muted-foreground))" }}>{stats.attempts} кӯшиши анҷомёфта дар маҷмӯъ</p>
          </div>
        </div>
      </div>
    </div>
  );
}
