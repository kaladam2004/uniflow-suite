import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ClipboardList, GraduationCap, BookOpen, Clock,
  FlaskConical, Brain, ChevronDown, ChevronRight, BookMarked, Download,
} from "lucide-react";
import * as XLSX from "xlsx";

const EXAM_KEYS: Record<string, string> = {
  exam: "hodCurriculumPage.examExam",
  diff_credit: "hodCurriculumPage.examDiffCredit",
  credit: "hodCurriculumPage.examCredit",
  coursework: "hodCurriculumPage.examCoursework",
};

const EXAM_STYLES: Record<string, { bg: string; color: string }> = {
  exam: { bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" },
  diff_credit: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
  credit: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  coursework: { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
};

const SEM_ACCENTS = [
  { bg: "hsl(258 83% 58% / 0.14)", color: "hsl(258 76% 50%)" },
  { bg: "hsl(217 91% 60% / 0.14)", color: "hsl(217 80% 48%)" },
  { bg: "hsl(160 70% 36% / 0.14)", color: "hsl(160 68% 30%)" },
  { bg: "hsl(38 92% 50% / 0.14)", color: "hsl(38 84% 38%)" },
];

export default function HodCurriculumPage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const [planId, setPlanId] = useState<string>("");
  const [openSems, setOpenSems] = useState<Set<number>>(new Set([1, 2]));

  const hodRole = roles.find(r => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;
  const facultyId = hodRole?.faculty_id ?? null;

  const { data: deptSubjectIds = [] } = useQuery({
    queryKey: ["hod-curr-dept-subjects", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id").eq("department_id", departmentId!).is("deleted_at", null);
      return (data ?? []).map(s => s.id as string);
    },
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ["hod-curr-plans", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("curriculum_plans")
        .select("id, name, course, study_form, admission_year, status")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("admission_year", { ascending: false });
      return data ?? [];
    },
  });

  const effectivePlanId = planId || (plans[0] as any)?.id || "";
  const selectedPlan = (plans as any[]).find(p => p.id === effectivePlanId);

  const { data: rows = [], isLoading: rowsLoading } = useQuery({
    queryKey: ["hod-curr-rows", effectivePlanId, deptSubjectIds.length],
    enabled: !!effectivePlanId && deptSubjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("curriculum_subjects")
        .select("id, semester_number, credits, lecture_hours, seminar_hours, lab_hours, srs_hours, total_hours, weeks, exam_type, is_elective, subject:subjects(name_tg, code)")
        .eq("curriculum_plan_id", effectivePlanId)
        .in("subject_id", deptSubjectIds)
        .order("semester_number");
      return data ?? [];
    },
  });

  const totals = useMemo(() => {
    const acc = { credits: 0, lec: 0, sem: 0, lab: 0, srs: 0 };
    for (const r of rows as any[]) {
      acc.credits += Number(r.credits ?? 0);
      acc.lec += r.lecture_hours ?? 0;
      acc.sem += r.seminar_hours ?? 0;
      acc.lab += r.lab_hours ?? 0;
      acc.srs += r.srs_hours ?? 0;
    }
    return acc;
  }, [rows]);

  const bySemester = useMemo(() => {
    const map = new Map<number, any[]>();
    for (const r of rows as any[]) {
      const sem = r.semester_number ?? 0;
      if (!map.has(sem)) map.set(sem, []);
      map.get(sem)!.push(r);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  }, [rows]);

  const toggleSem = (sem: number) => {
    setOpenSems(prev => {
      const next = new Set(prev);
      next.has(sem) ? next.delete(sem) : next.add(sem);
      return next;
    });
  };

  const statCards = [
    { label: t('hodCurriculumPage.statCredits'), value: totals.credits.toFixed(1), icon: GraduationCap, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: t('hodCurriculumPage.statLecture'), value: totals.lec, icon: BookOpen, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('hodCurriculumPage.statSeminar'), value: totals.sem, icon: Clock, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('hodCurriculumPage.statLab'), value: totals.lab, icon: FlaskConical, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: t('hodCurriculumPage.statSrs'), value: totals.srs, icon: Brain, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
  ];

  const exportPlan = () => {
    if (!selectedPlan || !(rows as any[]).length) return;
    const data = (rows as any[]).map((r) => ({
      Семестр: r.semester_number,
      Рамз: r.subject?.code ?? "",
      Фан: r.subject?.name_tg ?? "",
      Кредит: Number(r.credits ?? 0),
      Лексия: r.lecture_hours ?? 0,
      Семинар: r.seminar_hours ?? 0,
      Лаборатория: r.lab_hours ?? 0,
      КМД: r.srs_hours ?? 0,
      Назорат: EXAM_KEYS[r.exam_type] ? t(EXAM_KEYS[r.exam_type]) : r.exam_type,
      Намуд: r.is_elective ? t('hodCurriculumPage.typeElective') : t('hodCurriculumPage.typeMandatory'),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Нақшаи таълимӣ");
    XLSX.writeFile(wb, `naqshai_taalimi_${selectedPlan.name.replace(/\s+/g, "_")}.xlsx`);
  };

  const statusStyle = selectedPlan?.status === "approved"
    ? { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
    : selectedPlan?.status === "draft"
    ? { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }
    : { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };

  return (
    <div className="space-y-5 w-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t('hodCurriculumPage.title')}
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('hodCurriculumPage.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={effectivePlanId} onValueChange={setPlanId} disabled={plansLoading || plans.length === 0}>
            <SelectTrigger className="h-9 w-full sm:w-[280px] rounded-xl text-[12.5px] font-semibold">
              <SelectValue placeholder={plansLoading ? t('hodCurriculumPage.planSelectLoading') : t('hodCurriculumPage.planSelectPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {(plans as any[]).map(p => (
                <SelectItem key={p.id} value={p.id} className="text-[13px]">
                  {p.name} · {t('hodCurriculumPage.courseLabel', { n: p.course })} · {p.admission_year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={exportPlan} disabled={!selectedPlan || !(rows as any[]).length} className="h-9 px-3 gap-1.5 text-[12.5px] rounded-xl flex-shrink-0">
            <Download className="h-3.5 w-3.5" />Excel
          </Button>
        </div>
      </div>

      {/* ── Stats Row ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {statCards.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              {rowsLoading ? (
                <Skeleton className="h-5 w-10 rounded-md" />
              ) : (
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              )}
              <p className="text-[11px] mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Plan Info Banner ── */}
      {selectedPlan && (
        <div className="flex items-center gap-4 px-4 py-3.5 rounded-2xl flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
            <ClipboardList className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{selectedPlan.name}</p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              {t('hodCurriculumPage.courseLabel', { n: selectedPlan.course })} · {selectedPlan.admission_year} · {selectedPlan.study_form}
            </p>
          </div>
          <Badge className="rounded-lg font-bold text-[10px] uppercase tracking-widest border-none px-2.5 py-1" style={{ background: statusStyle.bg, color: statusStyle.color }}>
            {selectedPlan.status === "approved" ? t('hodCurriculumPage.statusApproved') :
             selectedPlan.status === "draft" ? t('hodCurriculumPage.statusDraft') : selectedPlan.status}
          </Badge>
          <div className="flex items-center gap-4 text-right flex-shrink-0">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.planInfoSubjects')}</p>
              <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{(rows as any[]).length}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.planInfoSemesters')}</p>
              <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{bySemester.length}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Content ── */}
      {rowsLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-2xl p-5 space-y-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <Skeleton className="h-6 w-40 rounded-lg" />
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          ))}
        </div>
      ) : bySemester.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-3">
          <BookMarked className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            {!effectivePlanId ? t('hodCurriculumPage.emptySelectPlan') : t('hodCurriculumPage.emptyNoData')}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {!effectivePlanId ? t('hodCurriculumPage.emptySelectPlanHint') : t('hodCurriculumPage.emptyNoDataHint')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {bySemester.map(([semNum, semRows]) => {
            const isOpen = openSems.has(semNum);
            const accent = SEM_ACCENTS[(semNum - 1) % SEM_ACCENTS.length];
            const semCredits = semRows.reduce((acc: number, r: any) => acc + Number(r.credits ?? 0), 0);
            const electiveCount = semRows.filter((r: any) => r.is_elective).length;

            return (
              <div key={semNum} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>

                {/* Semester Header */}
                <button
                  onClick={() => toggleSem(semNum)}
                  className="w-full flex items-center justify-between px-5 py-4 transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center font-bold text-[15px] flex-shrink-0" style={{ background: accent.bg, color: accent.color }}>
                      {semNum}
                    </div>
                    <div className="text-left">
                      <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                        {t('hodCurriculumPage.semesterLabel', { n: semNum })}
                      </p>
                      <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {t('hodCurriculumPage.semSubjectCount', { n: semRows.length })} · {t('hodCurriculumPage.semCreditsCount', { c: semCredits.toFixed(1) })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    {electiveCount > 0 && (
                      <Badge className="rounded-lg font-bold text-[9.5px] uppercase tracking-widest border-none px-2" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                        {t('hodCurriculumPage.electiveCount', { n: electiveCount })}
                      </Badge>
                    )}
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ background: isOpen ? "hsl(258 83% 58% / 0.12)" : "hsl(var(--muted))", color: isOpen ? "hsl(258 76% 50%)" : "hsl(var(--muted-foreground))" }}>
                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </div>
                  </div>
                </button>

                {/* Subject Table */}
                {isOpen && (
                  <div className="overflow-x-auto" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                          <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colCode')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colSubject')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colCredits')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colLecture')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colSeminar')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colLab')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colSrs')}</th>
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colControl')}</th>
                          <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodCurriculumPage.colType')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {semRows.map((r: any) => {
                          const examStyle = EXAM_STYLES[r.exam_type] ?? EXAM_STYLES.coursework;
                          return (
                            <tr
                              key={r.id}
                              style={{ borderBottom: "1px solid hsl(var(--border))" }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                              className="transition-colors"
                            >
                              <td className="px-5 py-3.5">
                                <span className="font-mono text-[10px] font-bold px-2 py-1 rounded-md whitespace-nowrap" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                                  {r.subject?.code ?? "—"}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 min-w-[220px]">
                                <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                                  {r.subject?.name_tg ?? "—"}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                <span className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                                  {Number(r.credits).toFixed(1)}
                                </span>
                              </td>
                              {[r.lecture_hours, r.seminar_hours, r.lab_hours, r.srs_hours].map((h, hi) => (
                                <td key={hi} className="px-4 py-3.5 text-center">
                                  <span className="text-[12.5px] font-bold" style={{ color: h ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))" }}>
                                    {h ?? "—"}
                                  </span>
                                </td>
                              ))}
                              <td className="px-4 py-3.5 text-center">
                                <Badge className="rounded-lg font-bold text-[9px] uppercase tracking-wide border-none px-2.5 py-1" style={{ background: examStyle.bg, color: examStyle.color }}>
                                  {EXAM_KEYS[r.exam_type] ? t(EXAM_KEYS[r.exam_type]) : r.exam_type}
                                </Badge>
                              </td>
                              <td className="px-5 py-3.5">
                                {r.is_elective ? (
                                  <Badge className="rounded-lg font-bold text-[9px] uppercase tracking-wide border-none px-2.5 py-1" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                                    {t('hodCurriculumPage.typeElective')}
                                  </Badge>
                                ) : (
                                  <span className="text-[9.5px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                                    {t('hodCurriculumPage.typeMandatory')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
