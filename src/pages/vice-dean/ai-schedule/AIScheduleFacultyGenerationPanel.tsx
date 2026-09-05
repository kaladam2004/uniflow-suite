import { useState } from "react";
import { Loader2, Wand2, CheckCircle2, AlertTriangle, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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
  summary: { requested: number; assigned: number; dropped: number; coverage_pct: number };
}
interface FacultyResult {
  groups: PerGroupResult[];
  overall_summary: { requested: number; assigned: number; dropped: number; coverage_pct: number; groups_processed: number };
  warnings: string[];
}

export function AIScheduleFacultyGenerationPanel({ facultyId, semesterId, isRu }: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<FacultyResult | null>(null);
  const [savedGroupIds, setSavedGroupIds] = useState<Set<string>>(new Set());
  const [shift, setShift] = useState<"shift1" | "shift2">("shift1");
  const [mode, setMode] = useState<"overwrite" | "incremental">("overwrite");
  const [selectedDays, setSelectedDays] = useState<Record<string, boolean>>({ mon: true, tue: true, wed: true, thu: true, fri: true, sat: false });
  const weekdays = ALL_WEEKDAYS.filter((d) => selectedDays[d]);

  const generate = async () => {
    setLoading(true);
    setResult(null);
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
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка генерации" : "Хатои генератсия"));
    } finally {
      setLoading(false);
    }
  };

  const saveAll = async () => {
    if (!result) return;
    setSaving(true);
    const saved = new Set(savedGroupIds);
    try {
      for (const g of result.groups) {
        if (g.skipped || saved.has(g.group_id)) continue;
        const rows = g.lessons.map((l: any) => ({
          weekday: l.weekday, time_slot_id: l.time_slot_id, subject_id: l.subject_id,
          teacher_id: l.teacher_id, classroom_id: l.classroom_id ?? null,
          lesson_kind: l.lesson_kind ?? "lecture", week_type: l.week_type ?? "weekly",
          subgroup: l.subgroup ?? null, notes: l.notes ?? "",
        }));
        if (rows.length === 0) { saved.add(g.group_id); continue; }
        const { error } = await supabase.rpc("save_schedule_transaction", {
          p_group_id: g.group_id, p_semester_id: semesterId, p_mode: mode, p_lessons: rows,
        });
        if (error) { toast.error(`${g.group_name}: ${error.message}`); continue; }
        saved.add(g.group_id);
        setSavedGroupIds(new Set(saved));
      }
      toast.success(isRu ? "Сохранение завершено" : "Сабт анҷом ёфт");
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
              {(["shift1", "shift2"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setShift(s)}
                  className="h-8 px-3 rounded-lg text-[11.5px] font-semibold"
                  style={shift === s ? { background: "hsl(217 91% 60%)", color: "white" } : { background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                  {s === "shift1" ? (isRu ? "1-я" : "Субҳ") : (isRu ? "2-я" : "Бегоҳ")}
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

          <div className="flex justify-end">
            <Button onClick={saveAll} disabled={saving} variant="outline" className="gap-1.5 rounded-xl">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {isRu ? "Сохранить все группы" : "Сабти ҳамаи гурӯҳҳо"}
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
