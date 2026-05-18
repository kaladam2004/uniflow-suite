import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, TrendingUp, Award, BookOpen, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const LETTER_BADGE: Record<string, string> = {
  A: "nx-badge-emerald",
  B: "nx-badge-indigo",
  C: "nx-badge-amber",
  D: "nx-badge-amber",
  F: "nx-badge-rose",
};

export default function StudentResultsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["student-self-mini2", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["student-results-page", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select(`*, subject:subjects(name_tg, code, credits), semester:semesters(type, academic_year:academic_years(name))`)
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  const passed = results.filter((r: any) => r.is_passed).length;
  const failed = results.filter((r: any) => r.is_passed === false).length;
  const totalCredits = results.filter((r: any) => r.is_passed).reduce((s: number, r: any) => s + (r.subject?.credits ?? 0), 0);
  const validGrades = results.filter((r: any) => r.final_score != null);
  const gpa = validGrades.length > 0
    ? (validGrades.reduce((s: number, r: any) => s + r.final_score, 0) / validGrades.length).toFixed(2)
    : "0.00";

  const bySemester: Record<string, any[]> = {};
  results.forEach((r: any) => {
    const type = r.semester?.type;
    const semLabel = type === "autumn" ? t('semesterType.autumn') : t('semesterType.spring');
    const key = `${r.semester?.academic_year?.name ?? "—"} · ${semLabel}`;
    if (!bySemester[key]) bySemester[key] = [];
    bySemester[key].push(r);
  });

  const stats = [
    { icon: <TrendingUp className="h-5 w-5" />, label: t('studentResults.gpaLabel'), value: gpa, accent: parseFloat(gpa) >= 4.5 ? "nx-accent-emerald" : parseFloat(gpa) >= 3.5 ? "nx-accent-cyan" : "nx-accent-amber" },
    { icon: <Award className="h-5 w-5" />, label: t('studentResults.creditsLabel'), value: totalCredits, accent: "nx-accent-violet" },
    { icon: <BookOpen className="h-5 w-5" />, label: t('studentResults.passedLabel'), value: passed, accent: "nx-accent-emerald" },
    { icon: <XCircle className="h-5 w-5" />, label: t('studentResults.failedLabel'), value: failed, accent: failed > 0 ? "nx-accent-rose" : "nx-accent-indigo" },
  ];

  const tableHeaders = [
    t('studentResults.subjectCol'),
    t('studentResults.creditCol'),
    t('studentResults.r1Col'),
    t('studentResults.r2Col'),
    t('studentResults.examCol'),
    t('studentResults.finalCol'),
    t('studentResults.gradeCol'),
  ];

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-violet flex items-center justify-center">
          <FileSpreadsheet className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t('studentResults.title')}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('studentResults.subtitle')}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s, i) => (
          <div key={i} className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="flex items-start justify-between mb-4">
              <div className={cn("nx-stat-icon", s.accent)}>{s.icon}</div>
            </div>
            <div className="nx-stat-value mb-1">{s.value}</div>
            <div className="nx-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Results by semester */}
      {isLoading ? (
        <div className="nx-card p-8 flex items-center justify-center">
          <div className="w-8 h-8 rounded-xl nx-accent-indigo animate-pulse" />
        </div>
      ) : results.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          <FileSpreadsheet className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>{t('studentResults.empty')}</p>
          <p className="text-xs text-center" style={{ color: "hsl(var(--nx-t4))" }}>
            {t('studentResults.emptyDesc')}
          </p>
        </div>
      ) : (
        Object.entries(bySemester).map(([sem, items], idx) => (
          <div key={sem} className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: `${240 + idx * 80}ms` }}>
            <div
              className="px-5 py-3 flex items-center gap-2"
              style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--nx-indigo))" }} />
              <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t2))" }}>{sem}</p>
              <span className="ml-auto nx-badge nx-badge-indigo">{t('studentResults.subjectCount', { count: items.length })}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--nx-line))" }}>
                    {tableHeaders.map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest"
                        style={{ color: "hsl(var(--nx-t4))" }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((r: any, ri: number) => (
                    <tr
                      key={r.id}
                      style={{
                        borderBottom: ri < items.length - 1 ? "1px solid hsl(var(--nx-line))" : "none",
                        transition: "background 150ms",
                      }}
                      className="group hover:bg-[hsl(var(--nx-overlay)/0.3)]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>
                          {r.subject?.name_tg}
                        </p>
                        <p className="text-[10px] font-mono mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                          {r.subject?.code}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center text-[13px]" style={{ color: "hsl(var(--nx-t2))" }}>
                        {r.subject?.credits ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center text-[13px]" style={{ color: "hsl(var(--nx-t2))" }}>
                        {r.r1_score ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center text-[13px]" style={{ color: "hsl(var(--nx-t2))" }}>
                        {r.r2_score ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center text-[13px]" style={{ color: "hsl(var(--nx-t2))" }}>
                        {r.exam_score ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>
                        {r.final_score?.toFixed(1) ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {r.letter_grade ? (
                          <span className={cn("nx-badge font-bold", LETTER_BADGE[r.letter_grade] ?? "nx-badge-indigo")}>
                            {r.letter_grade} · {r.final_score}
                          </span>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
