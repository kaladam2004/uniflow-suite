import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCheck, Loader2, CheckCircle2, AlertTriangle, XCircle,
  Settings2, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface Props {
  groupId: string;
  facultyId: string | null;
  semesterId: string;
  isRu?: boolean;
}

interface CoverageRow {
  subject_id: string;
  subject_name: string | null;
  lecture_hours: number; seminar_hours: number; lab_hours: number;
  required: { lecture_hours: number; seminar_hours: number; lab_hours: number } | null;
  status: "ok" | "under" | "over" | "misallocated" | "not_in_curriculum";
}
interface GroupReadiness {
  group_id: string; curriculum_configured: boolean;
  curriculum_plan_id: string | null; curriculum_semester_number: number | null;
  coverage: CoverageRow[]; coverage_ok: boolean;
}
interface TeacherWorkloadRow {
  teacher_id: string; teacher_name: string | null;
  assigned_hours_per_week: number; weekly_hours_limit: number | null;
  status: "ok" | "over" | "no_limit_configured";
}
interface ReadinessResult {
  groups: GroupReadiness[];
  teacher_workload: TeacherWorkloadRow[];
  teachers_without_availability: { teacher_id: string; teacher_name: string | null }[];
}

const STUDY_FORM_LABEL: Record<string, string> = { full_time: "Рӯзона", part_time: "Ғоибона", evening: "Шабона", distance: "Фосилавӣ" };

const STATUS_STYLE: Record<string, { bg: string; color: string; icon: typeof CheckCircle2 }> = {
  ok:               { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 28%)", icon: CheckCircle2 },
  under:            { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 36%)",  icon: AlertTriangle },
  over:             { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 76% 42%)", icon: XCircle },
  misallocated:     { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)", icon: AlertTriangle },
  not_in_curriculum:{ bg: "hsl(var(--muted))",        color: "hsl(var(--muted-foreground))", icon: AlertTriangle },
  no_limit_configured: { bg: "hsl(var(--muted))",     color: "hsl(var(--muted-foreground))", icon: AlertTriangle },
};

export function AIScheduleReadinessPanel({ groupId, facultyId, semesterId, isRu }: Props) {
  const qc = useQueryClient();
  const [configOpen, setConfigOpen] = useState(false);
  const [planId, setPlanId] = useState<string>("");
  const [semNumber, setSemNumber] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ReadinessResult | null>(null);

  const { data: config, isLoading: configLoading } = useQuery({
    queryKey: ["group-schedule-config", groupId, semesterId],
    queryFn: async () => {
      const { data } = await supabase
        .from("group_schedule_configs")
        .select("id, curriculum_plan_id, curriculum_semester_number")
        .eq("group_id", groupId).eq("semester_id", semesterId).maybeSingle();
      return data ?? null;
    },
    enabled: !!groupId && !!semesterId,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["curriculum-plans-for-faculty", facultyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("curriculum_plans")
        .select("id, name, course, admission_year, study_form")
        .eq("faculty_id", facultyId!).eq("status", "approved").is("deleted_at", null)
        .order("admission_year", { ascending: false });
      return data ?? [];
    },
    enabled: configOpen && !!facultyId,
  });

  useEffect(() => {
    setPlanId(config?.curriculum_plan_id ?? "");
    setSemNumber(config?.curriculum_semester_number ? String(config.curriculum_semester_number) : "");
    setResult(null);
  }, [config, groupId, semesterId]);

  const saveConfig = async () => {
    if (!planId || !semNumber) { toast.error(isRu ? "Выберите план и семестр" : "Нақша ва семестрро интихоб кунед"); return; }
    setSaving(true);
    try {
      const payload = { group_id: groupId, semester_id: semesterId, curriculum_plan_id: planId, curriculum_semester_number: Number(semNumber) };
      if (config?.id) {
        const { error } = await supabase.from("group_schedule_configs").update(payload).eq("id", config.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("group_schedule_configs").insert({ ...payload, shift: "shift1", selected_weekdays: ["mon", "tue", "wed", "thu", "fri"] });
        if (error) throw error;
      }
      await qc.invalidateQueries({ queryKey: ["group-schedule-config", groupId, semesterId] });
      setConfigOpen(false);
      toast.success(isRu ? "Учебный план привязан" : "Нақшаи таълимӣ пайваст шуд");
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка" : "Хатогӣ"));
    } finally {
      setSaving(false);
    }
  };

  const runCheck = async () => {
    if (!facultyId) return;
    setChecking(true);
    try {
      const { data, error } = await supabase.functions.invoke("schedule-readiness", {
        body: { faculty_id: facultyId, semester_id: semesterId, group_id: groupId },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setResult(data as ReadinessResult);
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка проверки" : "Хатои санҷиш"));
    } finally {
      setChecking(false);
    }
  };

  const groupResult = result?.groups?.[0] ?? null;

  return (
    <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4" style={{ color: "hsl(217 80% 48%)" }} />
          <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "Проверка готовности" : "Санҷиши омодагӣ"}
          </p>
          {configLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
          ) : config?.curriculum_plan_id ? (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 28%)" }}>
              {isRu ? `семестр ${config.curriculum_semester_number}` : `семестри ${config.curriculum_semester_number}`}
            </span>
          ) : (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 36%)" }}>
              {isRu ? "план не привязан" : "нақша пайваст нашуд"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-[11.5px]" onClick={() => setConfigOpen(true)}>
            <Settings2 className="h-3 w-3" /> {isRu ? "Уч. план" : "Нақшаи таълимӣ"}
          </Button>
          <Button size="sm" className="h-8 gap-1.5 rounded-lg text-[11.5px]" onClick={runCheck} disabled={checking || !config?.curriculum_plan_id}>
            {checking ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            {isRu ? "Проверить" : "Санҷидан"}
          </Button>
        </div>
      </div>

      {groupResult && (
        <div className="mt-3 space-y-3 border-t pt-3" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="space-y-1">
            <p className="text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
              {isRu ? "Покрытие учебного плана" : "Пӯшиши нақшаи таълимӣ"}
            </p>
            {groupResult.coverage.length === 0 ? (
              <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нет данных" : "Маълумот нест"}</p>
            ) : groupResult.coverage.map((c) => {
              const st = STATUS_STYLE[c.status];
              const Icon = st.icon;
              return (
                <div key={c.subject_id} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5" style={{ background: st.bg }}>
                  <span className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: st.color }}>
                    <Icon className="h-3 w-3" />{c.subject_name ?? c.subject_id}
                  </span>
                  <span className="text-[10.5px]" style={{ color: st.color }}>
                    {c.lecture_hours}/{c.required?.lecture_hours ?? "—"}л · {c.seminar_hours}/{c.required?.seminar_hours ?? "—"}с · {c.lab_hours}/{c.required?.lab_hours ?? "—"}лаб
                  </span>
                </div>
              );
            })}
          </div>

          {result.teacher_workload.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10.5px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                {isRu ? "Нагрузка преподавателей" : "Сарбории омӯзгорон"}
              </p>
              {result.teacher_workload.filter((t) => t.status !== "ok").map((t) => {
                const st = STATUS_STYLE[t.status];
                return (
                  <div key={t.teacher_id} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5" style={{ background: st.bg }}>
                    <span className="text-[11.5px] font-semibold" style={{ color: st.color }}>{t.teacher_name ?? t.teacher_id}</span>
                    <span className="text-[10.5px]" style={{ color: st.color }}>
                      {t.assigned_hours_per_week} / {t.weekly_hours_limit ?? (isRu ? "лимит не задан" : "ҳадд танзим нашуд")}
                    </span>
                  </div>
                );
              })}
              {result.teacher_workload.every((t) => t.status === "ok") && (
                <p className="text-[11px]" style={{ color: "hsl(160 68% 28%)" }}>{isRu ? "Все преподаватели в пределах нормы" : "Ҳамаи омӯзгорон дар ҳадди меъёр"}</p>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>{isRu ? "Учебный план группы" : "Нақшаи таълимии гурӯҳ"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Учебный план" : "Нақшаи таълимӣ"}</Label>
              <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб кунед"} /></SelectTrigger>
                <SelectContent>
                  {plans.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} ({p.course}-курс, {p.admission_year}, {STUDY_FORM_LABEL[p.study_form] ?? p.study_form})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Номер семестра в плане" : "Рақами семестр дар нақша"}</Label>
              <Select value={semNumber} onValueChange={setSemNumber}>
                <SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб кунед"} /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setConfigOpen(false)}>{isRu ? "Отмена" : "Бекор кардан"}</Button>
            <Button className="rounded-xl" onClick={saveConfig} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (isRu ? "Сохранить" : "Сабт кардан")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
