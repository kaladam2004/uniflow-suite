import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  BarChart3, Users, Award, GanttChartSquare, Download, 
  FileSpreadsheet, FileJson, Share2, TrendingUp, 
  Target, Activity, Sparkles, Layers, Info, 
  ArrowDownToLine, PieChart, ShieldCheck
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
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
        .select("id, session, title, exam_date, subject:subjects(name_tg), group:groups(name)");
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
          id, exam_id, score, passed, created_at, student_id,
          student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)),
          exam:exams(title, exam_date, session, subject:subjects(name_tg), group:groups(name))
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
      "Имтиҳон": (r.exam as any)?.title ?? (r.exam as any)?.subject?.name_tg ?? "",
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
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <BarChart3 className="h-3 w-3 mr-1" />
              Таҳлил ва содирот
            </div>
            <h1 className="premium-h1">Омори имтиҳонот</h1>
            <p className="premium-subtitle">Натиҷаҳои ҷамъбастӣ, таҳлили нишондиҳандаҳо ва содироти маълумот.</p>
          </div>
          
          <div className="flex items-center gap-3">
             <Button variant="outline" onClick={handleExportSummary} disabled={isLoading} className="h-11 px-6 rounded-xl border-slate-200 hover:bg-slate-50 transition-all font-black text-[10px] uppercase tracking-widest gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                Омор
             </Button>
             <Button onClick={handleExportResults} disabled={isLoading} className="h-11 px-8 rounded-xl premium-shadow transition-all font-black text-[10px] uppercase tracking-widest gap-2">
                <Download className="h-4 w-4" />
                Натиҷаҳо (CSV)
             </Button>
          </div>
        </div>

        {/* ── Stats ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-blue-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
                 <GanttChartSquare className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : stats.totalExams}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5 italic">Ҷамъи имтиҳонҳо</p>
              </div>
           </div>

           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-violet-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-violet-500 text-white flex items-center justify-center shadow-lg shadow-violet-500/20">
                 <Users className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : stats.totalStudents}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5 italic">Донишҷӯён</p>
              </div>
           </div>

           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-amber-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20">
                 <Target className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-slate-800 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : stats.totalResults}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5 italic">Иштирок</p>
              </div>
           </div>

           <div className="premium-card p-6 flex flex-col gap-4 group hover:border-emerald-200 transition-all border-l-4 border-l-emerald-500">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
                 <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black tracking-tight text-emerald-600 tabular-nums">{isLoading ? <Skeleton className="h-8 w-12" /> : `${stats.passRate}%`}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mt-0.5 italic">Нишондиҳанда</p>
              </div>
           </div>
        </div>

        {/* ── Analytics Table ───────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
           <div className="lg:col-span-2 space-y-6">
              <div className="premium-card overflow-hidden">
                 <div className="p-5 border-b bg-white/50 flex items-center justify-between">
                    <h3 className="font-bold text-sm flex items-center gap-2 text-slate-700">
                       <PieChart className="h-4 w-4 text-primary" />
                       Таҳлил аз рӯи навъи сессия
                    </h3>
                    <Badge className="bg-violet-50 text-violet-700 border border-violet-200 font-black rounded-lg text-[8px]">СЕМЕСТРИ 2</Badge>
                 </div>

                 <div className="overflow-x-auto">
                    <table className="smart-table w-full">
                       <thead>
                          <tr>
                             <th>Навъи сессия</th>
                             <th className="text-right">Иштирок</th>
                             <th className="text-right">Гузашт</th>
                             <th className="text-right">Нагузашт</th>
                             <th className="text-right">Нишондиҳанда %</th>
                          </tr>
                       </thead>
                       <tbody>
                          {isLoading ? (
                             Array.from({ length: 4 }).map((_, i) => (
                                <tr key={i}><td colSpan={5}><Skeleton className="h-12 w-full" /></td></tr>
                             ))
                          ) : bySession.length === 0 ? (
                             <tr><td colSpan={5} className="py-12 text-center text-muted-foreground italic">Маълумот мавҷуд нест</td></tr>
                          ) : (
                             bySession.map((row) => (
                                <tr key={row.session} className="group hover:bg-slate-50/50 transition-colors">
                                   <td>
                                      <Badge className={cn(
                                        "font-black rounded-lg text-[9px] uppercase border",
                                        row.session === "commission" ? "bg-rose-50 text-rose-700 border-rose-200" :
                                        row.session === "regular" ? "bg-indigo-50 text-indigo-700 border-indigo-200" :
                                        "bg-amber-50 text-amber-700 border-amber-200"
                                      )}>
                                        {row.label}
                                      </Badge>
                                   </td>
                                   <td className="text-right font-mono text-slate-600 font-bold">{row.total}</td>
                                   <td className="text-right font-mono text-emerald-600 font-bold">{row.passed}</td>
                                   <td className="text-right font-mono text-rose-500 font-bold">{row.total - row.passed}</td>
                                   <td className="text-right font-black">
                                      <div className="flex items-center justify-end gap-2">
                                         <span className={cn(
                                            "text-xs tabular-nums",
                                            row.passRate >= 70 ? "text-emerald-600" : row.passRate >= 40 ? "text-amber-600" : "text-rose-500"
                                         )}>
                                            {row.passRate}%
                                         </span>
                                         <div className="w-12 h-1 bg-slate-100 rounded-full overflow-hidden">
                                            <div 
                                               className={cn(
                                                  "h-full transition-all duration-1000",
                                                  row.passRate >= 70 ? "bg-emerald-500" : row.passRate >= 40 ? "bg-amber-500" : "bg-rose-500"
                                               )}
                                               style={{ width: `${row.passRate}%` }}
                                            />
                                         </div>
                                      </div>
                                   </td>
                                </tr>
                             ))
                          )}
                       </tbody>
                    </table>
                 </div>
              </div>

              <div className="p-6 bg-slate-50 rounded-[32px] border border-slate-200/50 flex gap-4">
                 <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-primary shadow-sm shrink-0 border border-slate-100">
                    <Info className="h-6 w-6" />
                 </div>
                 <div>
                    <h4 className="font-black text-xs text-slate-800 uppercase tracking-widest mb-1">Маслиҳат барои содирот</h4>
                    <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                       Файлҳои CSV-ро дар Microsoft Excel ё Google Sheets барои таҳлили амиқтар кушоед. 
                       Барои чопи натиҷаҳо, аввал содирот кунед ва баъд аз барномаи ҷадвалӣ чоп намоед.
                    </p>
                 </div>
              </div>
           </div>

           <div className="space-y-6">
              <div className="premium-card p-6 space-y-6">
                 <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Амалҳои фаврӣ</h3>
                 
                 <div className="space-y-3">
                    <Button onClick={handleExportResults} className="w-full h-14 rounded-2xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-primary/20 shadow-none transition-all flex items-center justify-between px-5 group">
                       <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                             <ArrowDownToLine className="h-4 w-4" />
                          </div>
                          <div className="text-left">
                             <p className="font-bold text-xs">Протоколи пурра</p>
                             <p className="text-[9px] text-muted-foreground uppercase font-black">ФОРМАТИ CSV</p>
                          </div>
                       </div>
                       <Download className="h-4 w-4 text-slate-300" />
                    </Button>

                    <Button onClick={handleExportSummary} className="w-full h-14 rounded-2xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-emerald-200 shadow-none transition-all flex items-center justify-between px-5 group">
                       <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                             <Activity className="h-4 w-4" />
                          </div>
                          <div className="text-left">
                             <p className="font-bold text-xs">Ҳисоботи ҷамъбастӣ</p>
                             <p className="text-[9px] text-muted-foreground uppercase font-black">БАРОИ EXCEL</p>
                          </div>
                       </div>
                       <Download className="h-4 w-4 text-slate-300" />
                    </Button>

                    <Button variant="outline" className="w-full h-14 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-slate-50 shadow-none transition-all flex items-center justify-between px-5 cursor-not-allowed grayscale">
                       <div className="flex items-center gap-3 opacity-50">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
                             <FileJson className="h-4 w-4" />
                          </div>
                          <div className="text-left">
                             <p className="font-bold text-xs italic">JSON API Export</p>
                             <p className="text-[9px] uppercase font-black tracking-tighter">Навсозӣ мешавад</p>
                          </div>
                       </div>
                       <Share2 className="h-4 w-4" />
                    </Button>
                 </div>

                 <div className="pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-2 mb-3">
                       <ShieldCheck className="h-4 w-4 text-emerald-500" />
                       <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Системаи амният</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-relaxed italic">
                       Ҳамаи маълумоти содиротшаванда танҳо барои истифодаи дохилӣ мебошанд. 
                       Аз паҳн кардани онҳо ба шахсони бегона худдорӣ намоед.
                    </p>
                 </div>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
