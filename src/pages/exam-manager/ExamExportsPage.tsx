import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Users, Award, GanttChartSquare, Download, FileSpreadsheet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

function exportCsv(rows: any[], filename: string) {
  if (!rows.length) { toast.error("Маълумот барои содирот нест"); return; }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((r) =>
      headers.map((h) => {
        const v = String(r[h] ?? "");
        return v.includes(",") ? `"${v}"` : v;
      }).join(",")
    ),
  ].join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Файл боргирӣ шуд");
}

export default function ExamExportsPage() {
  const { data: exams = [], isLoading: examsLoading } = useQuery({
    queryKey: ["exam-exports-exams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, session, title, exam_date, subject:subjects(name), group:groups(name)");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: results = [], isLoading: resultsLoading } = useQuery({
    queryKey: ["exam-exports-results"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_results")
        .select(`
          id, exam_id, score, passed, created_at,
          student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)),
          exam:exams(title, exam_date, session, subject:subjects(name), group:groups(name))
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const isLoading = examsLoading || resultsLoading;

  const stats = useMemo(() => {
    const totalExams = (exams as any[]).length;
    const totalStudents = new Set((results as any[]).map((r) => r.student_id)).size;
    const passed = (results as any[]).filter((r) => r.passed).length;
    const passRate = results.length > 0 ? Math.round((passed / results.length) * 100) : 0;
    return { totalExams, totalStudents, passed, passRate, totalResults: results.length };
  }, [exams, results]);

  const bySession = useMemo(() => {
    const examSessionMap = new Map<string, string>();
    for (const e of exams as any[]) examSessionMap.set(e.id, e.session);
    const sessionStats: Record<string, { total: number; passed: number }> = {};
    for (const r of results as any[]) {
      const session = examSessionMap.get(r.exam_id) ?? "unknown";
      if (!sessionStats[session]) sessionStats[session] = { total: 0, passed: 0 };
      sessionStats[session].total += 1;
      if (r.passed) sessionStats[session].passed += 1;
    }
    return Object.entries(sessionStats).map(([session, data]) => ({
      session,
      label: SESSION_LABELS[session] ?? session,
      ...data,
      passRate: data.total > 0 ? Math.round((data.passed / data.total) * 100) : 0,
    }));
  }, [exams, results]);

  const handleExportResults = () => {
    const rows = (results as any[]).map((r) => ({
      "Донишҷӯ": `${(r.student as any)?.profile?.last_name ?? ""} ${(r.student as any)?.profile?.first_name ?? ""}`,
      "ID": (r.student as any)?.student_id_number ?? "",
      "Имтиҳон": (r.exam as any)?.title ?? (r.exam as any)?.subject?.name ?? "",
      "Гурӯҳ": (r.exam as any)?.group?.name ?? "",
      "Сесия": SESSION_LABELS[(r.exam as any)?.session] ?? (r.exam as any)?.session ?? "",
      "Сана": (r.exam as any)?.exam_date ?? "",
      "Бал": r.score ?? "",
      "Натиҷа": r.passed ? "Гузашт" : "Нагузашт",
    }));
    exportCsv(rows, `exam_results_${new Date().toISOString().slice(0,10)}.csv`);
  };

  const handleExportSummary = () => {
    const rows = bySession.map((s) => ({
      "Навъи сесия": s.label,
      "Иштирок": s.total,
      "Гузашт": s.passed,
      "Нагузашт": s.total - s.passed,
      "Гузашт %": `${s.passRate}%`,
    }));
    exportCsv(rows, `exam_summary_${new Date().toISOString().slice(0,10)}.csv`);
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Омори имтиҳонот</h1>
            <p className="text-sm text-muted-foreground">Натиҷаҳои ҷамъбастӣ ва содирот</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportSummary} disabled={isLoading}>
            <FileSpreadsheet className="h-4 w-4 mr-1" />Омор (CSV)
          </Button>
          <Button onClick={handleExportResults} disabled={isLoading}>
            <Download className="h-4 w-4 mr-1" />Натиҷаҳо (CSV)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: GanttChartSquare, label: "Ҷамъи имтиҳонҳо", value: stats.totalExams },
          { icon: Users, label: "Донишҷӯён", value: stats.totalStudents },
          { icon: Award, label: "Иштирок", value: stats.totalResults },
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

      <Card>
        <div className="p-4 border-b flex items-center justify-between">
          <h2 className="font-semibold">Омор аз рӯи навъи сесия</h2>
          <Button variant="ghost" size="sm" onClick={handleExportSummary} disabled={isLoading}>
            <Download className="h-3.5 w-3.5 mr-1" />CSV
          </Button>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : bySession.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Навъи сесия</TableHead>
                <TableHead className="text-right">Иштирок</TableHead>
                <TableHead className="text-right">Гузашт</TableHead>
                <TableHead className="text-right">Нагузашт</TableHead>
                <TableHead className="text-right">Гузашт %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bySession.map((row) => (
                <TableRow key={row.session}>
                  <TableCell><Badge variant="outline">{row.label}</Badge></TableCell>
                  <TableCell className="text-right font-mono">{row.total}</TableCell>
                  <TableCell className="text-right font-mono text-green-600">{row.passed}</TableCell>
                  <TableCell className="text-right font-mono text-red-600">{row.total - row.passed}</TableCell>
                  <TableCell className="text-right font-semibold">
                    <span className={row.passRate >= 70 ? "text-green-600" : "text-red-600"}>
                      {row.passRate}%
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
