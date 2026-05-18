import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { SmartBadge } from "@/components/smart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  ClipboardList, GraduationCap, BookOpen, Clock,
  FlaskConical, Brain, ChevronDown, ChevronRight, BookMarked,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

const EXAM_KEYS: Record<string, string> = {
  exam: "hodCurriculumPage.examExam",
  diff_credit: "hodCurriculumPage.examDiffCredit",
  credit: "hodCurriculumPage.examCredit",
  coursework: "hodCurriculumPage.examCoursework",
};

const SEM_COLORS = [
  "from-indigo-500 to-violet-600",
  "from-violet-500 to-purple-600",
  "from-blue-500 to-indigo-600",
  "from-cyan-500 to-blue-600",
  "from-teal-500 to-cyan-600",
  "from-emerald-500 to-teal-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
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
    { label: t('hodCurriculumPage.statCredits'), value: totals.credits.toFixed(1), icon: GraduationCap, color: "bg-indigo-50 text-indigo-600" },
    { label: t('hodCurriculumPage.statLecture'), value: totals.lec, icon: BookOpen, color: "bg-violet-50 text-violet-600" },
    { label: t('hodCurriculumPage.statSeminar'), value: totals.sem, icon: Clock, color: "bg-emerald-50 text-emerald-600" },
    { label: t('hodCurriculumPage.statLab'), value: totals.lab, icon: FlaskConical, color: "bg-amber-50 text-amber-600" },
    { label: t('hodCurriculumPage.statSrs'), value: totals.srs, icon: Brain, color: "bg-rose-50 text-rose-600" },
  ];

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10 pb-20">

        {/* ── Header ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.4em] text-indigo-500">
              <div className="w-10 h-[2px] bg-indigo-500" />
              Academic Curriculum
            </div>
            <h1 className="text-5xl font-black text-slate-900 tracking-tight leading-none">
              {t('hodCurriculumPage.title')}
            </h1>
            <p className="text-slate-400 font-medium text-lg max-w-xl">
              {t('hodCurriculumPage.subtitle')}
            </p>
          </div>

          {/* Plan Selector */}
          <div className="shrink-0">
            <Select value={effectivePlanId} onValueChange={setPlanId} disabled={plansLoading || plans.length === 0}>
              <SelectTrigger className="h-14 w-[300px] rounded-2xl bg-white/80 backdrop-blur-sm border-slate-100 shadow-xl shadow-slate-200/30 font-bold text-sm hover:bg-white transition-colors">
                <SelectValue placeholder={plansLoading ? t('hodCurriculumPage.planSelectLoading') : t('hodCurriculumPage.planSelectPlaceholder')} />
              </SelectTrigger>
              <SelectContent className="rounded-2xl shadow-2xl border-none">
                {(plans as any[]).map(p => (
                  <SelectItem key={p.id} value={p.id} className="font-bold text-sm rounded-xl py-3">
                    {p.name} · {t('hodCurriculumPage.courseLabel', { n: p.course })} · {p.admission_year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Stats Row ── */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
          {statCards.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
            >
              <div className="bg-white/40 backdrop-blur-md border border-white/60 p-6 rounded-[32px] shadow-xl shadow-slate-200/40 flex items-center gap-4 group hover:bg-white/60 transition-all">
                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner shrink-0", s.color)}>
                  <s.icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-2xl font-black text-slate-900 leading-none">
                    {rowsLoading ? <Skeleton className="h-7 w-10 rounded-lg" /> : s.value}
                  </h4>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">{s.label}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Plan Info Banner ── */}
        {selectedPlan && (
          <div className="flex items-center gap-4 px-6 py-4 bg-indigo-50/60 rounded-[24px] border border-indigo-100/60">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-black text-slate-900 text-sm">{selectedPlan.name}</p>
              <p className="text-[11px] font-bold text-slate-400 mt-0.5 uppercase tracking-widest">
                {t('hodCurriculumPage.courseLabel', { n: selectedPlan.course })} · {selectedPlan.admission_year} · {selectedPlan.study_form}
              </p>
            </div>
            <Badge className={cn(
              "rounded-xl font-black text-[10px] uppercase tracking-widest border-none px-3 py-1",
              selectedPlan.status === "approved" ? "bg-emerald-100 text-emerald-700" :
              selectedPlan.status === "draft" ? "bg-amber-100 text-amber-700" :
              "bg-slate-100 text-slate-600"
            )}>
              {selectedPlan.status === "approved" ? t('hodCurriculumPage.statusApproved') :
               selectedPlan.status === "draft" ? t('hodCurriculumPage.statusDraft') : selectedPlan.status}
            </Badge>
            <div className="flex items-center gap-4 text-right shrink-0">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{t('hodCurriculumPage.planInfoSubjects')}</p>
                <p className="text-lg font-black text-slate-900">{(rows as any[]).length}</p>
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{t('hodCurriculumPage.planInfoSemesters')}</p>
                <p className="text-lg font-black text-slate-900">{bySemester.length}</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Content ── */}
        {rowsLoading ? (
          <div className="space-y-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white rounded-[40px] p-8 shadow-2xl shadow-slate-200/20 space-y-4">
                <Skeleton className="h-8 w-48 rounded-2xl" />
                {Array.from({ length: 4 }).map((_, j) => (
                  <div key={j} className="flex items-center gap-4">
                    <Skeleton className="h-10 w-full rounded-2xl" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : bySemester.length === 0 ? (
          <div className="py-32 text-center bg-slate-50/50 rounded-[48px] border-2 border-dashed border-slate-200/50">
            <div className="w-24 h-24 bg-white rounded-[32px] flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-slate-200/50">
              <BookMarked className="h-10 w-10 text-slate-200" />
            </div>
            <h3 className="text-2xl font-black text-slate-700">
              {!effectivePlanId ? t('hodCurriculumPage.emptySelectPlan') : t('hodCurriculumPage.emptyNoData')}
            </h3>
            <p className="text-slate-400 font-bold mt-2">
              {!effectivePlanId
                ? t('hodCurriculumPage.emptySelectPlanHint')
                : t('hodCurriculumPage.emptyNoDataHint')}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {bySemester.map(([semNum, semRows], idx) => {
              const isOpen = openSems.has(semNum);
              const gradClass = SEM_COLORS[(semNum - 1) % SEM_COLORS.length];
              const semCredits = semRows.reduce((acc: number, r: any) => acc + Number(r.credits ?? 0), 0);

              return (
                <motion.div
                  key={semNum}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                >
                  <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/20 bg-white">

                    {/* Semester Header */}
                    <button
                      onClick={() => toggleSem(semNum)}
                      className="w-full flex items-center justify-between px-8 py-6 hover:bg-slate-50/50 transition-colors group"
                    >
                      <div className="flex items-center gap-5">
                        <div className={cn(
                          "w-14 h-14 rounded-[20px] flex items-center justify-center text-white font-black text-xl shadow-lg",
                          `bg-gradient-to-br ${gradClass}`
                        )}>
                          {semNum}
                        </div>
                        <div className="text-left">
                          <p className="font-black text-slate-900 text-lg leading-none">
                            {t('hodCurriculumPage.semesterLabel', { n: semNum })}
                          </p>
                          <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest">
                            {t('hodCurriculumPage.semSubjectCount', { n: semRows.length })} · {t('hodCurriculumPage.semCreditsCount', { c: semCredits.toFixed(1) })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex gap-2">
                          {semRows.filter((r: any) => r.is_elective).length > 0 && (
                            <Badge className="bg-indigo-50 text-indigo-600 border-none rounded-xl font-black text-[9px] uppercase tracking-widest px-2.5">
                              {t('hodCurriculumPage.electiveCount', { n: semRows.filter((r: any) => r.is_elective).length })}
                            </Badge>
                          )}
                        </div>
                        <div className={cn(
                          "w-9 h-9 rounded-xl flex items-center justify-center border border-slate-100 transition-all",
                          isOpen ? "bg-indigo-50 border-indigo-100 text-indigo-600" : "bg-white text-slate-400 group-hover:border-slate-200"
                        )}>
                          {isOpen
                            ? <ChevronDown className="h-4 w-4" />
                            : <ChevronRight className="h-4 w-4" />}
                        </div>
                      </div>
                    </button>

                    {/* Subject Table */}
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: "easeInOut" }}
                          className="overflow-hidden"
                        >
                          <div className="border-t border-slate-50 overflow-x-auto">
                            <table className="w-full text-left">
                              <thead>
                                <tr className="bg-slate-50/70">
                                  <th className="px-8 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodCurriculumPage.colCode')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodCurriculumPage.colSubject')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodCurriculumPage.colCredits')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodCurriculumPage.colLecture')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodCurriculumPage.colSeminar')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodCurriculumPage.colLab')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodCurriculumPage.colSrs')}</th>
                                  <th className="px-4 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodCurriculumPage.colControl')}</th>
                                  <th className="px-8 py-3 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodCurriculumPage.colType')}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-50">
                                {semRows.map((r: any, ri: number) => (
                                  <motion.tr
                                    key={r.id}
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: ri * 0.04 }}
                                    className="group hover:bg-indigo-50/30 transition-colors"
                                  >
                                    <td className="px-8 py-4">
                                      <span className="font-mono text-[10px] font-black text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100 whitespace-nowrap">
                                        {r.subject?.code ?? "—"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-4 min-w-[220px]">
                                      <span className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                                        {r.subject?.name_tg ?? "—"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-4 text-center">
                                      <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 font-black text-xs border border-indigo-100 mx-auto">
                                        {Number(r.credits).toFixed(1)}
                                      </div>
                                    </td>
                                    {[r.lecture_hours, r.seminar_hours, r.lab_hours, r.srs_hours].map((h, hi) => (
                                      <td key={hi} className="px-4 py-4 text-center">
                                        <span className={cn(
                                          "text-sm font-black",
                                          h ? "text-slate-700" : "text-slate-200"
                                        )}>
                                          {h ?? "—"}
                                        </span>
                                      </td>
                                    ))}
                                    <td className="px-4 py-4 text-center">
                                      <Badge className={cn(
                                        "rounded-xl font-black text-[9px] uppercase tracking-wide border-none px-2.5 py-1",
                                        r.exam_type === "exam" ? "bg-rose-50 text-rose-600" :
                                        r.exam_type === "diff_credit" ? "bg-amber-50 text-amber-600" :
                                        r.exam_type === "credit" ? "bg-emerald-50 text-emerald-600" :
                                        "bg-indigo-50 text-indigo-600"
                                      )}>
                                        {EXAM_KEYS[r.exam_type] ? t(EXAM_KEYS[r.exam_type]) : r.exam_type}
                                      </Badge>
                                    </td>
                                    <td className="px-8 py-4">
                                      {r.is_elective
                                        ? <Badge className="bg-violet-50 text-violet-600 border-none rounded-xl font-black text-[9px] uppercase tracking-wide px-2.5 py-1">{t('hodCurriculumPage.typeElective')}</Badge>
                                        : <span className="text-[9px] text-slate-300 font-black uppercase tracking-wider">{t('hodCurriculumPage.typeMandatory')}</span>
                                      }
                                    </td>
                                  </motion.tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </PremiumCard>
                </motion.div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}
