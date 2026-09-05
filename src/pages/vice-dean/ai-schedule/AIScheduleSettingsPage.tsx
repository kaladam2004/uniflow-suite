import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, Info, SlidersHorizontal, CalendarClock, Check } from "lucide-react";
import { toast } from "sonner";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface TimeSlot { id: string; slot_number: number; start_time: string; end_time: string }

interface RulesRow {
  id?: string;
  faculty_id: string | null;
  max_teacher_daily: number;
  max_group_daily: number;
  shift1_slot_ids: string[];
  shift2_slot_ids: string[];
  day_balance_weight: number;
  subject_spread_penalty: number;
  teacher_overload_penalty: number;
  morning_preference_weight: number;
  gap_penalty_weight: number;
  optimizer_time_budget_ms: number;
  optimizer_max_iterations: number;
  exact_room_match_bonus: number;
  optimizer_initial_temp_factor: number;
  optimizer_cooling_rate: number;
}

const NUMERIC_FIELDS: Array<{ key: keyof RulesRow; label: string; labelRu: string; hint: string; hintRu: string }> = [
  { key: "max_teacher_daily", label: "Ҳадди аксари дарс дар рӯз (омӯзгор)", labelRu: "Макс. занятий в день (преподаватель)", hint: "Дар як рӯз як омӯзгор аз ин зиёд дарс нахоҳад дошт", hintRu: "Преподаватель не получит больше занятий в день" },
  { key: "max_group_daily", label: "Ҳадди аксари дарс дар рӯз (гурӯҳ)", labelRu: "Макс. занятий в день (группа)", hint: "Барои мутавозинии сарбории донишҷӯён", hintRu: "Для баланса нагрузки студентов" },
  { key: "day_balance_weight", label: "Вазни мутавозинии рӯзҳо", labelRu: "Вес баланса дней", hint: "Ҳарчи баландтар — тақсимоти якхелаи дарсҳо дар ҳафта пуртар", hintRu: "Чем выше — тем равномернее распределение по неделе" },
  { key: "subject_spread_penalty", label: "Ҷарима барои такрори фан дар як рӯз", labelRu: "Штраф за повтор предмета в день", hint: "", hintRu: "" },
  { key: "teacher_overload_penalty", label: "Ҷарима барои рӯзи серкори омӯзгор", labelRu: "Штраф за перегруженный день преподавателя", hint: "", hintRu: "" },
  { key: "morning_preference_weight", label: "Афзалияти соатҳои субҳ", labelRu: "Предпочтение утренних часов", hint: "", hintRu: "" },
  { key: "exact_room_match_bonus", label: "Бонуси мутобиқати дақиқи синфхона", labelRu: "Бонус за точное совпадение типа аудитории", hint: "", hintRu: "" },
  { key: "gap_penalty_weight", label: "Ҷарима барои холигии байни дарсҳо", labelRu: "Штраф за окна между занятиями", hint: "Истифодаи AI Оптимизатсия (Генератори AI)", hintRu: "Используется AI-оптимизацией (Генератор AI)" },
  { key: "optimizer_time_budget_ms", label: "Вақти AI Оптимизатсия (мс)", labelRu: "Время AI-оптимизации (мс)", hint: "Истифодаи AI Оптимизатсия", hintRu: "Используется AI-оптимизацией" },
  { key: "optimizer_max_iterations", label: "Ҳадди аксари такрор (optimizer)", labelRu: "Макс. итераций оптимизатора", hint: "Истифодаи AI Оптимизатсия", hintRu: "Используется AI-оптимизацией" },
  { key: "optimizer_initial_temp_factor", label: "Омили ҳарорати ибтидоии SA", labelRu: "Коэффициент начальной температуры SA", hint: "0.01–0.2 маъмул аст — калонтар = ҷустуҷӯи васеътар дар ибтидо", hintRu: "Обычно 0.01–0.2 — больше = шире поиск в начале" },
  { key: "optimizer_cooling_rate", label: "Суръати хунуккунии SA", labelRu: "Скорость охлаждения SA", hint: "Бояд аз 0 то 1 бошад (масалан 0.995)", hintRu: "Должно быть от 0 до 1 (например 0.995)" },
];

export default function AIScheduleSettingsPage() {
  const isRu = i18n.language === "ru";
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id ?? null;

  const [form, setForm] = useState<RulesRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [existingRowId, setExistingRowId] = useState<string | null>(null);
  const [usingGlobalDefault, setUsingGlobalDefault] = useState(false);

  const { data: slots = [] } = useQuery({
    queryKey: ["ai-schedule-time-slots"],
    queryFn: async (): Promise<TimeSlot[]> => {
      const { data } = await supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number");
      return data ?? [];
    },
  });

  const { data: rulesRows, isLoading, error: rulesError } = useQuery({
    queryKey: ["scheduling-rules", facultyId],
    queryFn: async (): Promise<RulesRow[]> => {
      const { data, error } = await supabase
        .from("scheduling_rules")
        .select("id, faculty_id, max_teacher_daily, max_group_daily, shift1_slot_ids, shift2_slot_ids, day_balance_weight, subject_spread_penalty, teacher_overload_penalty, morning_preference_weight, gap_penalty_weight, exact_room_match_bonus, optimizer_time_budget_ms, optimizer_max_iterations, optimizer_initial_temp_factor, optimizer_cooling_rate")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`);
      if (error) throw error;
      return (data ?? []) as unknown as RulesRow[];
    },
    enabled: !!facultyId,
    retry: false,
  });

  useEffect(() => {
    if (!rulesRows) return;
    const own = rulesRows.find((r) => r.faculty_id === facultyId);
    const globalRow = rulesRows.find((r) => r.faculty_id === null);
    const source = own ?? globalRow;
    if (source) {
      setForm({ ...source, faculty_id: facultyId });
      setExistingRowId(own?.id ?? null);
      setUsingGlobalDefault(!own);
    }
  }, [rulesRows, facultyId]);

  const shift1Set = useMemo(() => new Set(form?.shift1_slot_ids ?? []), [form]);
  const shift2Set = useMemo(() => new Set(form?.shift2_slot_ids ?? []), [form]);

  const toggleShift = (shift: 1 | 2, slotId: string) => {
    setForm((f) => {
      if (!f) return f;
      const key = shift === 1 ? "shift1_slot_ids" : "shift2_slot_ids";
      const current = new Set(f[key]);
      if (current.has(slotId)) current.delete(slotId); else current.add(slotId);
      return { ...f, [key]: [...current] };
    });
  };

  const setNumeric = (key: keyof RulesRow, value: string) => {
    const n = Number(value);
    setForm((f) => (f ? { ...f, [key]: Number.isFinite(n) ? n : 0 } : f));
  };

  const save = async () => {
    if (!form || !facultyId) return;
    setSaving(true);
    try {
      const payload = {
        faculty_id: facultyId,
        max_teacher_daily: form.max_teacher_daily,
        max_group_daily: form.max_group_daily,
        shift1_slot_ids: form.shift1_slot_ids,
        shift2_slot_ids: form.shift2_slot_ids,
        day_balance_weight: form.day_balance_weight,
        subject_spread_penalty: form.subject_spread_penalty,
        teacher_overload_penalty: form.teacher_overload_penalty,
        morning_preference_weight: form.morning_preference_weight,
        gap_penalty_weight: form.gap_penalty_weight,
        exact_room_match_bonus: form.exact_room_match_bonus,
        optimizer_time_budget_ms: form.optimizer_time_budget_ms,
        optimizer_max_iterations: form.optimizer_max_iterations,
        optimizer_initial_temp_factor: form.optimizer_initial_temp_factor,
        optimizer_cooling_rate: form.optimizer_cooling_rate,
      };
      if (existingRowId) {
        const { error } = await supabase.from("scheduling_rules").update(payload).eq("id", existingRowId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("scheduling_rules").insert(payload).select("id").single();
        if (error) throw error;
        setExistingRowId(data.id);
      }
      setUsingGlobalDefault(false);
      await qc.invalidateQueries({ queryKey: ["scheduling-rules", facultyId] });
      toast.success(isRu ? "Правила сохранены" : "Қоидаҳо сабт шуданд");
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка сохранения" : "Хатои сабт"));
    } finally {
      setSaving(false);
    }
  };

  if (!facultyId) {
    return (
      <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Факультет не определён для вашей роли" : "Факултет барои нақши шумо муайян нашудааст"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? "Настройки расписания" : "Танзимоти ҷадвал"}
        </h1>
        <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu
            ? "Конфигурация ограничений и весов генератора/оптимизатора — без жёстко заданных значений в коде."
            : "Танзими маҳдудиятҳо ва вазнҳои генератор/оптимизатор — бе рақами сохта дар код."}
        </p>
      </div>

      {usingGlobalDefault && (
        <div className="flex items-center gap-2.5 rounded-xl px-4 py-2.5" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 91% 60% / 0.25)" }}>
          <Info className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(217 80% 48%)" }} />
          <p className="text-[12px]" style={{ color: "hsl(217 80% 40%)" }}>
            {isRu
              ? "Показаны глобальные значения по умолчанию — для вашего факультета отдельные правила ещё не настроены. Сохранение создаст правила именно для вашего факультета."
              : "Қоидаҳои глобалии пешфарз нишон дода мешаванд — барои факултети шумо ҳанӯз танзим нашудааст. Сабт кардан қоидаҳои махсуси факултети шуморо месозад."}
          </p>
        </div>
      )}

      {rulesError ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? "Не удалось загрузить правила: " : "Қоидаҳо бор нашуданд: "}{(rulesError as Error).message}
          </p>
        </div>
      ) : isLoading || !form ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
        </div>
      ) : (
        <>
          <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.04)" }}>
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                {isRu ? "Веса и ограничения" : "Вазнҳо ва маҳдудиятҳо"}
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {NUMERIC_FIELDS.map((f) => (
                <div key={f.key}>
                  <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? f.labelRu : f.label}</Label>
                  <Input
                    type="number"
                    className="h-9 rounded-xl text-[13px]"
                    value={form[f.key] as number}
                    onChange={(e) => setNumeric(f.key, e.target.value)}
                  />
                  {(isRu ? f.hintRu : f.hint) && (
                    <p className="mt-1 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? f.hintRu : f.hint}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.04)" }}>
            <div className="mb-1 flex items-center gap-2">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: "hsl(38 92% 50% / 0.12)" }}>
                <CalendarClock className="h-3.5 w-3.5" style={{ color: "hsl(38 84% 38%)" }} />
              </div>
              <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                {isRu ? "Слоты смен" : "Слот-ҳои сменаҳо"}
              </h3>
            </div>
            <p className="mb-4 ml-10 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {isRu
                ? "Без этого генератор временно определяет смену по времени (до/после 13:00) — настройте явно, чтобы убрать это допущение."
                : "Бидуни ин, генератор муваққатан сменаро аз рӯи вақт (то/баъд аз 13:00) муайян мекунад — барои бартараф кардани ин тахмин, дақиқ танзим кунед."}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {([1, 2] as const).map((shift) => (
                <div key={shift} className="rounded-xl p-3.5" style={{ background: "hsl(var(--muted)/0.35)" }}>
                  <p className="mb-2 text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {isRu ? `Смена ${shift}` : `Сменаи ${shift}`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {slots.map((s) => {
                      const active = (shift === 1 ? shift1Set : shift2Set).has(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleShift(shift, s.id)}
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all"
                          style={active
                            ? { background: "hsl(217 91% 60%)", color: "white", boxShadow: "0 1px 2px hsl(217 91% 60% / 0.35)" }
                            : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}
                        >
                          {active && <Check className="h-3 w-3" strokeWidth={3} />}
                          {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={save} disabled={saving} className="gap-1.5 rounded-xl">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {isRu ? "Сохранить" : "Сабт кардан"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
