import { useState } from "react";
import { Loader2, Wand2, CheckCircle2, AlertTriangle, Save, Sparkles, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logAudit } from "@/lib/auditLog";
import { Button } from "@/components/ui/button";

interface Props {
  facultyId: string;
  semesterId: string;
  isRu?: boolean;
}

const ALL_WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
const DAY_SHORT: Record<string, string> = { mon: "Дш", tue: "Сш", wed: "Чш", thu: "Пш", fri: "Ҷм", sat: "Шн" };

interface PerGroupResult {
  group_id: string; group_name: string; group_code?: string;
  skipped: boolean; reason?: string;
  lessons: any[]; conflicts: any[]; conflict_messages: string[];
  summary: {
    requested: number; assigned: number; dropped: number; coverage_pct: number;
    unscheduled?: number; gap_total?: number; by_shift?: { shift1: number; shift2: number };
  };
  assigned_shift?: "shift1" | "shift2" | null;
  gap_report?: Array<{ weekday: string; gaps: number; occupied_slots: number[]; reason?: string }>;
}
interface FacultyResult {
  groups: PerGroupResult[];
  overall_summary: {
    requested: number; assigned: number; dropped: number; coverage_pct: number; groups_processed: number;
    required_hours?: number; scheduled_hours?: number; unscheduled?: number; gap_total?: number;
    by_shift?: { shift1: number; shift2: number }; shift_mode?: string;
    solution_status?: "FEASIBLE_COMPLETE" | "BEST_FOUND";
  };
  warnings: string[];
}
interface OptimizerResult {
  lessons: any[];
  initial_cost: number; final_cost: number; iterations_run: number; hard_violations_at_finish: number;
  ai_summary?: string;
  warnings?: string[];
}

export function AIScheduleFacultyGenerationPanel({ facultyId, semesterId, isRu }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<FacultyResult | null>(null);
  const [savedGroupIds, setSavedGroupIds] = useState<Set<string>>(new Set());
  const [shift, setShift] = useState<"shift1" | "shift2" | "both">("both");
  const [mode, setMode] = useState<"overwrite" | "incremental">("overwrite");
  const [selectedDays, setSelectedDays] = useState<Record<string, boolean>>({ mon: true, tue: true, wed: true, thu: true, fri: true, sat: false });
  const weekdays = ALL_WEEKDAYS.filter((d) => selectedDays[d]);
  const [optimizing, setOptimizing] = useState(false);
  const [optimized, setOptimized] = useState<OptimizerResult | null>(null);

  const generate = async () => {
    setLoading(true);
    setResult(null);
    setOptimized(null);
    setSavedGroupIds(new Set());
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-generate-faculty", {
        body: { faculty_id: facultyId, semester_id: semesterId, weekdays, shift, mode },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setResult(data as FacultyResult);
      for (const w of (data?.warnings as string[] | undefined) ?? []) toast.info(w);
      toast.success(
        isRu
          ? `${data.overall_summary.groups_processed} групп обработано · ${data.overall_summary.assigned} занятий`
          : `${data.overall_summary.groups_processed} гурӯҳ коркард шуд · ${data.overall_summary.assigned} дарс`,
      );
      void logAudit({ action: "schedule.faculty_generated", resource_type: "faculty", resource_id: facultyId, details: { semester_id: semesterId, groups_processed: data.overall_summary?.groups_processed, assigned: data.overall_summary?.assigned } });
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка генерации" : "Хатои генератсия"));
    } finally {
      setLoading(false);
    }
  };

  const optimize = async () => {
    if (!result) return;
    const lessons = result.groups.flatMap((g) => g.skipped ? [] : g.lessons.map((l: any) => ({ ...l, group_id: g.group_id })));
    if (lessons.length === 0) return;
    setOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-optimize", {
        body: { faculty_id: facultyId, semester_id: semesterId, shift, lessons },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setOptimized(data as OptimizerResult);
      setSavedGroupIds(new Set());
      toast.success(isRu ? `Арзиш: ${data.initial_cost} → ${data.final_cost}` : `Арзиш: ${data.initial_cost} → ${data.final_cost}`);
      for (const w of (data?.warnings as string[] | undefined) ?? []) toast.info(w);
      void logAudit({ action: "schedule.optimized", resource_type: "faculty", resource_id: facultyId, details: { semester_id: semesterId, initial_cost: data.initial_cost, final_cost: data.final_cost, iterations_run: data.iterations_run } });
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка оптимизации" : "Хатои оптимизатсия"));
    } finally {
      setOptimizing(false);
    }
  };

  const saveAll = async () => {
    if (!result) return;
    setSaving(true);
    const saved = new Set(savedGroupIds);
    try {
      // Prefer optimized lessons (re-grouped by group_id) when a run has happened.
      const lessonsByGroup = new Map<string, any[]>();
      if (optimized) {
        for (const l of optimized.lessons) (lessonsByGroup.get(l.group_id) ?? lessonsByGroup.set(l.group_id, []).get(l.group_id)!).push(l);
      }
      for (const g of result.groups) {
        if (g.skipped || saved.has(g.group_id)) continue;
        const groupLessons = optimized ? (lessonsByGroup.get(g.group_id) ?? []) : g.lessons;
        const rows = groupLessons.map((l: any) => ({
          weekday: l.weekday, time_slot_id: l.time_slot_id, subject_id: l.subject_id,
          teacher_id: l.teacher_id, classroom_id: l.classroom_id ?? null,
          lesson_kind: l.lesson_kind ?? "lecture", week_type: l.week_type ?? "weekly",
          subgroup: l.subgroup ?? null, notes: l.notes ?? "",
        }));
        if (rows.length === 0) { saved.add(g.group_id); continue; }
        // Saves as a DRAFT version — does NOT touch live schedule_lessons.
        // Publishing only happens after Тасдиқ ва мувофиқа approves it.
        const { data, error } = await supabase.rpc("create_schedule_version_draft", {
          p_group_id: g.group_id, p_semester_id: semesterId, p_lessons: rows,
          p_notes: optimized ? (isRu ? "Аз AI-оптимизатсия" : "Аз AI-оптимизатсия") : null,
        });
        if (error) { toast.error(`${g.group_name}: ${error.message}`); continue; }
        saved.add(g.group_id);
        setSavedGroupIds(new Set(saved));
        void logAudit({ action: "schedule_version.drafted", resource_type: "group", resource_id: g.group_id, details: { semester_id: semesterId, version_no: (data as any)?.version_no, lesson_count: rows.length, optimized: !!optimized } });
      }
      toast.success(isRu ? "Сохранено как черновик — отправьте на согласование" : "Ҳамчун лоиҳа сабт шуд — барои тасдиқ пешниҳод кунед");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? "Генерация по всему факультету" : "Генератсия барои тамоми факултет"}
        </p>
        <p className="mt-0.5 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu
            ? "Обрабатывает все группы факультета последовательно, с общим индексом занятости — конфликты между группами не создаются."
            : "Ҳамаи гурӯҳҳои факултетро паси ҳам коркард мекунад, бо як индекси умумии банд будан — байни гурӯҳҳо ихтилоф сохта намешавад."}
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div>
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Смена" : "Смена"}</p>
            <div className="flex gap-1">
              {(["shift1", "shift2", "both"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setShift(s)}
                  className="h-8 px-3 rounded-lg text-[11.5px] font-semibold"
                  style={shift === s ? { background: "hsl(217 91% 60%)", color: "white" } : { background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                  {s === "shift1" ? (isRu ? "1-я" : "Субҳ") : s === "shift2" ? (isRu ? "2-я" : "Бегоҳ") : (isRu ? "Обе" : "Ҳар ду")}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Режим" : "Режим"}</p>
            <div className="flex gap-1">
              {(["overwrite", "incremental"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className="h-8 px-3 rounded-lg text-[11.5px] font-semibold"
                  style={mode === m ? { background: "hsl(217 91% 60%)", color: "white" } : { background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                  {m === "overwrite" ? (isRu ? "Заново" : "Аз нав") : (isRu ? "Дополнить" : "Пур кун")}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Дни" : "Рӯзҳо"}</p>
            <div className="flex gap-1">
              {ALL_WEEKDAYS.map((d) => (
                <button key={d} type="button" onClick={() => setSelectedDays((s) => ({ ...s, [d]: !s[d] }))}
                  className="h-8 w-8 rounded-lg text-[11px] font-bold"
                  style={selectedDays[d] ? { background: "hsl(217 91% 60%)", color: "white" } : { background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                  {DAY_SHORT[d]}
                </button>
              ))}
            </div>
          </div>
          <Button onClick={generate} disabled={loading || weekdays.length === 0} className="ml-auto gap-1.5 rounded-xl flex-shrink-0" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            {isRu ? "Генерировать" : "Генератсия кунед"}
          </Button>
        </div>
      </div>

      {result && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { l: isRu ? "Групп обработано" : "Гурӯҳ коркардшуда", v: result.overall_summary.groups_processed },
              { l: isRu ? "Запрошено" : "Дархостшуда", v: result.overall_summary.requested },
              { l: isRu ? "Назначено" : "Тартибдодашуда", v: result.overall_summary.assigned },
              { l: isRu ? "Отклонено" : "Ҳазфшуда", v: result.overall_summary.dropped },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl p-3.5 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <p className="text-[20px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{s.v}</p>
                <p className="mt-0.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.l}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              <span>
                {isRu ? "Часы" : "Соатҳо"}:{" "}
                <b style={{ color: "hsl(var(--foreground))" }}>
                  {result.overall_summary.scheduled_hours ?? result.overall_summary.assigned}/{result.overall_summary.required_hours ?? result.overall_summary.requested}
                </b>
              </span>
              <span>
                {isRu ? "Без расписания" : "Бе ҷадвал"}:{" "}
                <b style={{ color: (result.overall_summary.unscheduled ?? result.overall_summary.dropped) > 0 ? "hsl(0 72% 45%)" : "hsl(160 68% 36%)" }}>
                  {result.overall_summary.unscheduled ?? result.overall_summary.dropped}
                </b>
              </span>
              <span>
                {isRu ? "Окна" : "Тирешаҳо"}:{" "}
                <b style={{ color: (result.overall_summary.gap_total ?? 0) > 0 ? "hsl(38 84% 38%)" : "hsl(160 68% 36%)" }}>
                  {result.overall_summary.gap_total ?? 0}
                </b>
              </span>
              <span>
                {isRu ? "Смены" : "Бастҳо"}:{" "}
                <b style={{ color: "hsl(var(--foreground))" }}>
                  {isRu ? "1-я" : "субҳ"} {result.overall_summary.by_shift?.shift1 ?? 0} · {isRu ? "2-я" : "бегоҳ"} {result.overall_summary.by_shift?.shift2 ?? 0}
                </b>
              </span>
              <span
                className="rounded-lg px-2 py-0.5 text-[10.5px] font-bold"
                style={result.overall_summary.solution_status === "FEASIBLE_COMPLETE"
                  ? { background: "hsl(160 68% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                  : { background: "hsl(38 84% 38% / 0.12)", color: "hsl(38 84% 32%)" }}
              >
                {result.overall_summary.solution_status === "FEASIBLE_COMPLETE" ? "FEASIBLE · COMPLETE" : "BEST FOUND"}
              </span>
            </div>
            <p className="mt-1.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {isRu
                ? "Оптимальность не заявляется, пока решатель её не доказал — показывается фактический статус решения."
                : "То он даме ки ҳалкунанда optimality-ро исбот накунад, «100% оптималӣ» нишон дода намешавад — ҳолати воқеии ҳал нишон дода мешавад."}
            </p>
          </div>

          {optimized && (
            <div className="rounded-2xl p-4" style={{ background: "hsl(258 83% 58% / 0.08)", border: "1px solid hsl(258 83% 58% / 0.25)" }}>
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                <span className="text-[12.5px] font-bold" style={{ color: "hsl(258 76% 50%)" }}>
                  {isRu ? "Оптимизация" : "Оптимизатсия"}: {optimized.initial_cost.toFixed(0)} → {optimized.final_cost.toFixed(0)}
                  {" · "}{optimized.iterations_run} {isRu ? "итераций" : "такрор"}
                  {optimized.hard_violations_at_finish > 0 && ` · ${optimized.hard_violations_at_finish} ${isRu ? "критичных нарушений" : "ихтилофи ҷиддӣ"}`}
                </span>
              </div>
              {optimized.ai_summary && <p className="mt-1.5 text-[11.5px]" style={{ color: "hsl(258 76% 50%)" }}>{optimized.ai_summary}</p>}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button onClick={optimize} disabled={optimizing} className="gap-1.5 rounded-xl" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              {optimizing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              AI {isRu ? "Оптимизация" : "Оптимизатсия"}
            </Button>
            <Button onClick={saveAll} disabled={saving} variant="outline" className="gap-1.5 rounded-xl">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {isRu ? "Сохранить как черновик" : "Сабт ҳамчун лоиҳа"}
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            {result.groups.map((g) => (
              <div key={g.group_id} className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{g.group_name}</span>
                {g.skipped ? (
                  <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "нет нагрузки" : "сарборӣ нест"}</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {g.summary.assigned}/{g.summary.requested} · {g.summary.coverage_pct}%
                      {typeof g.summary.gap_total === "number" && ` · ${isRu ? "окна" : "тиреша"} ${g.summary.gap_total}`}
                      {g.assigned_shift && ` · ${g.assigned_shift === "shift1" ? (isRu ? "1-я смена" : "субҳ") : (isRu ? "2-я смена" : "бегоҳ")}`}
                    </span>
                    {g.summary.dropped > 0 && <AlertTriangle className="h-3.5 w-3.5" style={{ color: "hsl(38 84% 38%)" }} />}
                    {savedGroupIds.has(g.group_id) && <CheckCircle2 className="h-3.5 w-3.5" style={{ color: "hsl(160 68% 36%)" }} />}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
