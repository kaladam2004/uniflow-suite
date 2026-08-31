import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Users, GanttChartSquare, Download,
  FileSpreadsheet, TrendingUp,
  Target, Info,
  ArrowDownToLine, Activity, PieChart, ShieldCheck
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_PAL: Record<string, { bg: string; color: string; border: string }> = {
  regular: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  retake1: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", border: "hsl(38 84% 38% / 0.3)" },
  retake2: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  commission: { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)", border: "hsl(258 76% 50% / 0.3)" },
};
const sessionPal = (s: string) => SESSION_PAL[s] ?? { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))", border: "hsl(var(--border))" };

// No "passed" column exists on exam_results — a result counts as passing when
// the student was present and scored at/above the 60-point threshold used
// consistently elsewhere in this app (see StudentProfilePage.tsx).
const isPass = (r: any) => !r.is_absent && r.score != null && r.score >= 60;

// exams has no "title" column — the display title is always derived from the
// joined subject + group, same as ExamSessionsPage.tsx's displayTitle().
const displayTitle = (e: any) => `${e?.subject?.name_tg ?? "—"} — ${e?.group?.name ?? "—"}`;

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
  const { user } = useAuth();

  const { data: exams = [], isLoading: examsLoading } = useQuery({
    queryKey: ["exam-exports-exams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, session, exam_date, subject:subjects(name_tg), group:groups(name)");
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
          id, exam_id, score, is_absent, created_at, student_id,
          student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)),
          exam:exams(exam_date, session, subject:subjects(name_tg), group:groups(name))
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
    const passed = (results as any[]).filter(isPass).length;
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
      if (isPass(r)) sessionStats[session].passed += 1;
    }
    return Object.entries(sessionStats).map(([session, data]) => ({
      session,
      label: SESSION_LABELS[session] ?? session,
      ...data,
      passRate: data.total > 0 ? Math.round((data.passed / data.total) * 100) : 0,
    }));
  }, [exams, results]);

  const handleExportResults = async () => {
    const rows = (results as any[]).map((r) => ({
      "Донишҷӯ": `${(r.student as any)?.profile?.last_name ?? ""} ${(r.student as any)?.profile?.first_name ?? ""}`,
      "ID": (r.student as any)?.student_id_number ?? "",
      "Имтиҳон": displayTitle(r.exam),
      "Гурӯҳ": (r.exam as any)?.group?.name ?? "",
      "Сесия": SESSION_LABELS[(r.exam as any)?.session] ?? (r.exam as any)?.session ?? "",
      "Сана": (r.exam as any)?.exam_date ?? "",
      "Бал": r.score ?? "",
      "Натиҷа": r.is_absent ? "Ғоиб" : (isPass(r) ? "Гузашт" : "Нагузашт"),
    }));
    await logAudit({
      action: "exam_report.exported",
      resource_type: "exams",
      details: { format: "csv", filters: { report: "results", count: rows.length } },
      user_id: user?.id,
    });
    exportCsv(rows, `exam_results_${new Date().toISOString().slice(0,10)}.csv`);
  };

  const handleExportSummary = async () => {
    const rows = bySession.map((s) => ({
      "Навъи сесия": s.label,
      "Иштирок": s.total,
      "Гузашт": s.passed,
      "Нагузашт": s.total - s.passed,
      "Гузашт %": `${s.passRate}%`,
    }));
    await logAudit({
      action: "exam_report.exported",
      resource_type: "exams",
      details: { format: "csv", filters: { report: "summary", sessions: rows.length } },
      user_id: user?.id,
    });
    exportCsv(rows, `exam_summary_${new Date().toISOString().slice(0,10)}.csv`);
  };

  return (
    <div className="space-y-5 w-full">

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Омори имтиҳонот</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷаҳои ҷамъбастӣ, таҳлили нишондиҳандаҳо ва содироти маълумот</p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExportSummary} disabled={isLoading} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <FileSpreadsheet className="h-3.5 w-3.5" style={{ color: "hsl(160 68% 30%)" }} />
            Омор
          </Button>
          <Button onClick={handleExportResults} disabled={isLoading} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Download className="h-3.5 w-3.5" />
            Натиҷаҳо (CSV)
          </Button>
        </div>
      </div>

      {/* ── Stats ─────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: GanttChartSquare, label: "Ҷамъи имтиҳонҳо", value: isLoading ? null : stats.totalExams, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Users, label: "Донишҷӯён", value: isLoading ? null : stats.totalStudents, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: Target, label: "Иштирок", value: isLoading ? null : stats.totalResults, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: TrendingUp, label: "Нишондиҳанда", value: isLoading ? null : `${stats.passRate}%`, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              {s.value === null ? (
                <Skeleton className="h-6 w-10" />
              ) : (
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              )}
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Analytics ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
                <PieChart className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                Таҳлил аз рӯи навъи сессия
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    <th className="text-left px-5 py-2.5 font-semibold text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи сессия</th>
                    <th className="text-right px-5 py-2.5 font-semibold text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Иштирок</th>
                    <th className="text-right px-5 py-2.5 font-semibold text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Гузашт</th>
                    <th className="text-right px-5 py-2.5 font-semibold text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Нагузашт</th>
                    <th className="text-right px-5 py-2.5 font-semibold text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Нишондиҳанда %</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                  {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}><td colSpan={5} className="px-5 py-3"><Skeleton className="h-8 w-full" /></td></tr>
                    ))
                  ) : bySession.length === 0 ? (
                    <tr><td colSpan={5} className="py-12 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот мавҷуд нест</td></tr>
                  ) : (
                    bySession.map((row) => {
                      const pal = sessionPal(row.session);
                      const rateColor = row.passRate >= 70 ? "hsl(160 68% 30%)" : row.passRate >= 40 ? "hsl(38 84% 38%)" : "hsl(346 72% 42%)";
                      const rateBar = row.passRate >= 70 ? "hsl(160 70% 36%)" : row.passRate >= 40 ? "hsl(38 92% 50%)" : "hsl(346 78% 52%)";
                      return (
                        <tr key={row.session}>
                          <td className="px-5 py-3">
                            <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: pal.bg, color: pal.color }}>
                              {row.label}
                            </Badge>
                          </td>
                          <td className="text-right px-5 py-3 font-semibold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{row.total}</td>
                          <td className="text-right px-5 py-3 font-semibold tabular-nums" style={{ color: "hsl(160 68% 30%)" }}>{row.passed}</td>
                          <td className="text-right px-5 py-3 font-semibold tabular-nums" style={{ color: "hsl(346 72% 42%)" }}>{row.total - row.passed}</td>
                          <td className="text-right px-5 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-[12px] font-bold tabular-nums" style={{ color: rateColor }}>{row.passRate}%</span>
                              <div className="w-12 h-1 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                                <div className="h-full transition-all duration-700" style={{ width: `${row.passRate}%`, background: rateBar }} />
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-5 rounded-2xl flex gap-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
              <Info className="h-4 w-4" style={{ color: "hsl(217 80% 48%)" }} />
            </div>
            <div>
              <h4 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Маслиҳат барои содирот</h4>
              <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                Файлҳои CSV-ро дар Microsoft Excel ё Google Sheets барои таҳлили амиқтар кушоед.
                Барои чопи натиҷаҳо, аввал содирот кунед ва баъд аз барномаи ҷадвалӣ чоп намоед.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-5 space-y-4 h-fit" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[12px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Амалҳои фаврӣ</h3>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportResults}
              className="w-full h-14 rounded-xl transition-colors flex items-center justify-between px-4 group"
              style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.5)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.4)"; }}
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ background: "hsl(var(--primary)/0.12)", color: "hsl(var(--primary))" }}>
                  <ArrowDownToLine className="h-4 w-4" />
                </div>
                <div className="text-left">
                  <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Протоколи пурра</p>
                  <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>ФОРМАТИ CSV</p>
                </div>
              </div>
              <Download className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>

            <button
              type="button"
              onClick={handleExportSummary}
              className="w-full h-14 rounded-xl transition-colors flex items-center justify-between px-4 group"
              style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.5)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.4)"; }}
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                  <Activity className="h-4 w-4" />
                </div>
                <div className="text-left">
                  <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҳисоботи ҷамъбастӣ</p>
                  <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>БАРОИ EXCEL</p>
                </div>
              </div>
              <Download className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>
          </div>

          <div className="pt-3.5" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="h-4 w-4" style={{ color: "hsl(160 68% 30%)" }} />
              <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Системаи амният</span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              Ҳамаи маълумоти содиротшаванда танҳо барои истифодаи дохилӣ мебошанд.
              Аз паҳн кардани онҳо ба шахсони бегона худдорӣ намоед.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
