import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, FileText, Users, Award, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard, SmartEmptyState } from "@/components/smart";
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
        .select("id, quiz_set_id, student_id, score, max_score, passed, submitted_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const isLoading = quizzesLoading || attemptsLoading;

  const stats = useMemo(() => {
    const submitted = (attempts as any[]).filter((a) => a.submitted_at);
    const passed = submitted.filter((a) => a.passed).length;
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
    <div className="space-y-5">
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
            <BarChart3 className="h-3.5 w-3.5" /> Маркази тестҳо · Таҳлил
          </div>
          <h2 className="mt-1 text-2xl font-bold">Таҳлили тестҳо</h2>
          <p className="text-sm opacity-80 mt-1">Омори умумии маркази тестҳо ва иштирок</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Тестҳо" value={stats.total} icon={FileText} tone="blue" loading={isLoading} />
        <SmartStatCard label="Иштирокҳо" value={stats.attempts} icon={Users} tone="violet" loading={isLoading} />
        <SmartStatCard label="Миёна бал" value={`${stats.avgPct}%`} icon={Award} tone="amber" loading={isLoading} />
        <SmartStatCard label="Гузашт %" value={`${stats.passRate}%`} icon={TrendingUp} tone="emerald" loading={isLoading} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SmartCard title="Тестҳои серталаб" number="01" description="ТОП-10 аз рӯи иштирок">
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : topQuizzes.length === 0 ? (
            <SmartEmptyState icon={FileText} title="Иштирок нест" description="Ҳанӯз ягон иштирок дар тестҳо нашудааст" />
          ) : (
            <div className="overflow-x-auto">
              <table className="smart-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>#</th>
                    <th>Тест</th>
                    <th className="text-right" style={{ width: 100 }}>Иштирок</th>
                  </tr>
                </thead>
                <tbody>
                  {topQuizzes.map((q, i) => (
                    <tr key={q.id}>
                      <td className="text-[hsl(var(--sm-text-muted))]">{i + 1}</td>
                      <td className="font-medium">{q.title}</td>
                      <td className="smart-table-num"><strong>{q.attemptCount}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SmartCard>

        <SmartCard title="Тақсими натиҷаҳо" number="02" description="Сатҳи донишҷӯён">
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
                      <span className="font-medium">{band.label}</span>
                      <span className="font-mono text-[hsl(var(--sm-text-muted))]">{band.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-[hsl(var(--sm-line))] overflow-hidden">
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
        </SmartCard>
      </div>
    </div>
  );
}
