import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, FileText, Users, Award, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

export default function TestCenterAnalyticsPage() {
  const { data: quizzes = [], isLoading: quizzesLoading } = useQuery({
    queryKey: ["tc-analytics-quizzes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status")
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: attempts = [], isLoading: attemptsLoading } = useQuery({
    queryKey: ["tc-analytics-attempts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_set_id, student_id, score, max_score, is_passed, submitted_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const isLoading = quizzesLoading || attemptsLoading;

  const stats = useMemo(() => {
    const submitted = (attempts as any[]).filter((a) => a.submitted_at);
    const passed = submitted.filter((a) => a.is_passed).length;
    const totalScore = submitted.reduce((acc, a) => {
      const pct = a.max_score > 0 ? (a.score / a.max_score) * 100 : 0;
      return acc + pct;
    }, 0);
    const avgPct = submitted.length > 0 ? Math.round(totalScore / submitted.length) : 0;
    const passRate = submitted.length > 0 ? Math.round((passed / submitted.length) * 100) : 0;
    return {
      total: (quizzes as any[]).length,
      attempts: submitted.length,
      avgPct,
      passRate,
    };
  }, [quizzes, attempts]);

  const mainStats = [
    { label: "Тестҳо", value: stats.total, icon: FileText, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Иштирокҳо", value: stats.attempts, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Миёна бал", value: `${stats.avgPct}%`, icon: Award, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: "Гузашт %", value: `${stats.passRate}%`, icon: TrendingUp, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  ];

  const topQuizzes = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const a of attempts as any[]) {
      if (a.submitted_at) countMap.set(a.quiz_set_id, (countMap.get(a.quiz_set_id) ?? 0) + 1);
    }
    return (quizzes as any[])
      .map((q) => ({ ...q, attemptCount: countMap.get(q.id) ?? 0 }))
      .filter((q) => q.attemptCount > 0)
      .sort((a, b) => b.attemptCount - a.attemptCount)
      .slice(0, 10);
  }, [quizzes, attempts]);

  const scoreDistribution = useMemo(() => {
    const submitted = (attempts as any[]).filter((a) => a.submitted_at && a.max_score > 0);
    const bands = [
      { label: "90–100%", min: 90, count: 0, color: "hsl(160,84%,42%)" },
      { label: "70–89%",  min: 70, count: 0, color: "hsl(217,91%,60%)" },
      { label: "50–69%",  min: 50, count: 0, color: "hsl(38,96%,54%)" },
      { label: "0–49%",   min: 0,  count: 0, color: "hsl(346,84%,61%)" },
    ];
    for (const a of submitted) {
      const pct = (a.score / a.max_score) * 100;
      if (pct >= 90) bands[0].count++;
      else if (pct >= 70) bands[1].count++;
      else if (pct >= 50) bands[2].count++;
      else bands[3].count++;
    }
    return bands;
  }, [attempts]);

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Таҳлили тестҳо</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Омори умумии маркази тестҳо ва иштирок</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              {isLoading ? (
                <Skeleton className="h-5 w-12 rounded" />
              ) : (
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              )}
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
              <FileText className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              Тестҳои серталаб
            </h3>
            <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>ТОП-10 аз рӯи иштирок</p>
          </div>

          {isLoading ? (
            <div className="p-5 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : topQuizzes.length === 0 ? (
            <div className="py-14 text-center">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Иштирок нест</p>
              <p className="text-[11.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз ягон иштирок дар тестҳо нашудааст</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    <th className="text-left px-5 py-2.5 font-semibold text-[11px]" style={{ width: 40, color: "hsl(var(--muted-foreground))" }}>#</th>
                    <th className="text-left px-2 py-2.5 font-semibold text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Тест</th>
                    <th className="text-right px-5 py-2.5 font-semibold text-[11px]" style={{ width: 100, color: "hsl(var(--muted-foreground))" }}>Иштирок</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                  {topQuizzes.map((q, i) => (
                    <tr key={q.id}>
                      <td className="px-5 py-2.5" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</td>
                      <td className="px-2 py-2.5 font-medium" style={{ color: "hsl(var(--foreground))" }}>{q.title}</td>
                      <td className="px-5 py-2.5 text-right font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{q.attemptCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
              <BarChart3 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              Тақсими натиҷаҳо
            </h3>
            <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Сатҳи донишҷӯён</p>
          </div>

          <div className="p-5">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-lg" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {scoreDistribution.map((band) => {
                  const total = scoreDistribution.reduce((a, b) => a + b.count, 0);
                  const pct = total > 0 ? Math.round((band.count / total) * 100) : 0;
                  return (
                    <div key={band.label} className="space-y-1.5">
                      <div className="flex justify-between text-[12.5px]">
                        <span className="font-medium" style={{ color: "hsl(var(--foreground))" }}>{band.label}</span>
                        <span className="font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{band.count} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: band.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
