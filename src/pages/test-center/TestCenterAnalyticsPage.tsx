import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, FileText, Users, Award } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
      { label: "90–100%", min: 90, count: 0 },
      { label: "70–89%", min: 70, count: 0 },
      { label: "50–69%", min: 50, count: 0 },
      { label: "0–49%", min: 0, count: 0 },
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
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Таҳлили тестҳо</h1>
          <p className="text-sm text-muted-foreground">Омори умумии маркази тестҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: FileText, label: "Тестҳо", value: stats.total },
          { icon: Users, label: "Иштирокҳо", value: stats.attempts },
          { icon: Award, label: "Миёна бал", value: `${stats.avgPct}%` },
          { icon: Award, label: "Гузашт %", value: `${stats.passRate}%` },
        ].map((s) => (
          <Card key={s.label} className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <s.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{isLoading ? "—" : s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="p-4 border-b">
            <h2 className="font-semibold">Тестҳои серталаб (топ-10)</h2>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
          ) : topQuizzes.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Тест</TableHead>
                  <TableHead className="text-right">Иштирок</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topQuizzes.map((q, i) => (
                  <TableRow key={q.id}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="font-medium">{q.title}</TableCell>
                    <TableCell className="text-right font-mono">{q.attemptCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card>
          <div className="p-4 border-b">
            <h2 className="font-semibold">Тақсими натиҷаҳо</h2>
          </div>
          <div className="p-4 space-y-3">
            {scoreDistribution.map((band) => {
              const total = scoreDistribution.reduce((a, b) => a + b.count, 0);
              const pct = total > 0 ? Math.round((band.count / total) * 100) : 0;
              return (
                <div key={band.label} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{band.label}</span>
                    <span className="font-mono text-muted-foreground">{band.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
