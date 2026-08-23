import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Settings2,
  ShieldCheck,
  Target,
} from "lucide-react";
import { Badge }          from "@/components/ui/badge";
import { Button }         from "@/components/ui/button";
import { Card }           from "@/components/ui/card";
import { Checkbox }       from "@/components/ui/checkbox";
import { Label }          from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase }       from "@/integrations/supabase/client";
import { useQuery }       from "@tanstack/react-query";
import { toast }          from "sonner";
import { InnovativeScheduleView } from "@/components/schedule/InnovativeScheduleView";

// ── Types ──────────────────────────────────────────────────────────
type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
type SlotGroup  = "morning" | "afternoon" | "all";
type Mode       = "overwrite" | "incremental";

interface ConflictDetail {
  unit_id:      string;
  subject_name: string | null;
  teacher_name: string | null;
  kind:         "lecture" | "seminar" | "lab";
  message_tg:   string;
}

interface ScheduleSummary {
  requested:    number;
  assigned:     number;
  dropped:      number;
  coverage_pct: number;
  by_kind:      { lecture: number; seminar: number; lab: number };
}

interface ScheduleResult {
  lessons:           any[];
  conflicts:         ConflictDetail[];
  conflict_messages: string[];
  summary:           ScheduleSummary;
  ai_summary?:       string;
}

// ── Constants ───────────────────────────────────────────────────────
const WEEKDAYS: WeekdayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat"];

const DAY_NAMES: Record<WeekdayKey, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const KIND_TG = { lecture: "Лексия", seminar: "Семинар", lab: "Лаб" };

const SCHEDULE_RULES = [
  "Бархӯрди муаллимон санҷида мешавад",
  "Ишғоли синфхонаҳо санҷида мешавад",
  "Вақти холии устодон",
  "Маҳдудияти 50-дақ + 10-дақ танаффус",
  "Slot-ҳо аз DB динамик хонда мешаванд",
];

// ── Component ────────────────────────────────────────────────────────
export default function ViceDeanAISchedulePage() {
  const [groupId,       setGroupId]       = useState("");
  const [slotGroup,     setSlotGroup]     = useState<SlotGroup>("morning");
  const [mode,          setMode]          = useState<Mode>("overwrite");
  const [selectedDays,  setSelectedDays]  = useState<Record<WeekdayKey, boolean>>({
    mon: true, tue: true, wed: true, thu: true, fri: true, sat: false,
  });
  const [loading,       setLoading]       = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [result,        setResult]        = useState<ScheduleResult | null>(null);
  const [showConflicts, setShowConflicts] = useState(false);

  const toggleDay = (d: WeekdayKey) => setSelectedDays((s) => ({ ...s, [d]: !s[d] }));
  const selectedCount = WEEKDAYS.filter((d) => selectedDays[d]).length;

  // ── Data queries ────────────────────────────────────────────────
  const { data: groups = [] } = useQuery({
    queryKey: ["groups-schedule"],
    queryFn: async () => {
      const { data } = await supabase
        .from("groups").select("id, code, name, course")
        .is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });

  const { data: allSlots = [] } = useQuery({
    queryKey: ["time-slots-all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number");
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects").select("id, name_tg, code").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["teacher-profiles"],
    queryFn: async () => {
      const { data: loads } = await supabase
        .from("teacher_loads").select("teacher_id").is("deleted_at", null)
        .not("teacher_id", "is", null);
      const ids = [...new Set((loads ?? []).map((l: any) => l.teacher_id).filter(Boolean))];
      if (!ids.length) return [];
      const { data } = await supabase
        .from("profiles").select("user_id, first_name, last_name, middle_name")
        .in("user_id", ids).is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: classrooms = [] } = useQuery({
    queryKey: ["classrooms-all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  // ── Computed slot groups (dynamic, no hardcode) ─────────────────
  const slotGroups = useMemo(() => {
    const morning   = (allSlots as any[]).filter((s) => s.start_time < "13:00:00");
    const afternoon = (allSlots as any[]).filter((s) => s.start_time >= "13:00:00");
    return { morning, afternoon, all: allSlots as any[] };
  }, [allSlots]);

  const selectedSlotIds = useMemo((): string[] => {
    return slotGroups[slotGroup].map((s: any) => s.id);
  }, [slotGroups, slotGroup]);

  // Maps for enriching UI display
  const subjectMap  = useMemo(() => new Map((subjects as any[]).map((s: any) => [s.id, s])), [subjects]);
  const teacherMap  = useMemo(() => new Map((teachers as any[]).map((t: any) => [t.user_id, t])), [teachers]);
  const classroomMap = useMemo(() => new Map((classrooms as any[]).map((c: any) => [c.id, c])), [classrooms]);
  const selectedGroup = useMemo(() => (groups as any[]).find((g: any) => g.id === groupId), [groups, groupId]);
  const semester      = (semesters as any[])[0] ?? null;

  // ── Generate ────────────────────────────────────────────────────
  const generate = async () => {
    if (!groupId || !semester) { toast.error("Гурӯҳ ва семестрро интихоб кунед"); return; }
    const days = WEEKDAYS.filter((d) => selectedDays[d]);
    if (days.length === 0) { toast.error("Ҳадди ақал як рӯзро интихоб кунед"); return; }
    if (selectedSlotIds.length === 0) { toast.error("Барои баст слот нест"); return; }

    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-generate", {
        body: {
          group_id:    groupId,
          semester_id: semester.id,
          weekdays:    days,
          slot_ids:    selectedSlotIds,
          mode,
        },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }

      setResult(data as ScheduleResult);
      setShowConflicts(false);
      const s = data?.summary as ScheduleSummary | undefined;
      if (s) {
        toast.success(
          `${s.assigned} дарс сохта шуд${s.dropped > 0 ? ` · ${s.dropped} ҳазф` : ""}`,
        );
      }
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ рӯй дод");
    } finally {
      setLoading(false);
    }
  };

  // ── Save (RPC transaction) ──────────────────────────────────────
  const saveSchedule = async () => {
    if (!result?.lessons?.length || !semester) return;
    setSaving(true);
    try {
      const rows = result.lessons.map((l: any) => ({
        weekday:       l.weekday,
        time_slot_id:  l.time_slot_id,
        subject_id:    l.subject_id,
        teacher_id:    l.teacher_id,
        classroom_id:  l.classroom_id ?? null,
        lesson_kind:   l.lesson_kind ?? "lecture",
        week_type:     l.week_type   ?? "weekly",
        subgroup:      l.subgroup    ?? null,
        notes:         l.notes       ?? "",
      }));

      const { data, error } = await supabase.rpc("save_schedule_transaction", {
        p_group_id:    groupId,
        p_semester_id: semester.id,
        p_mode:        mode,
        p_lessons:     rows,
      });

      if (error) throw error;
      toast.success(
        `Ҷадвал сабт шуд — ${(data as any)?.inserted ?? rows.length} дарс`,
      );
      setResult(null);
    } catch (e: any) {
      toast.error(e.message ?? "Хатои сабт");
    } finally {
      setSaving(false);
    }
  };

  // ── Day lessons for InnovativeScheduleView ──────────────────────
  const dayLessons = useMemo(() => {
    if (!result?.lessons) return [];
    return WEEKDAYS.filter((d) => selectedDays[d]).map((dayKey) => ({
      name: DAY_NAMES[dayKey],
      lessons: result.lessons
        .filter((l: any) => l.weekday === dayKey)
        .map((l: any) => {
          const subj = subjectMap.get(l.subject_id);
          const teach = teacherMap.get(l.teacher_id);
          const room  = l.classroom_id ? classroomMap.get(l.classroom_id) : null;
          return {
            id:           l.time_slot_id || Math.random().toString(),
            subject_name: subj
              ? `${subj.code} — ${subj.name_tg}`
              : (l.subject_name ?? l.subject_id ?? "—"),
            teacher_name: l.teacher_name
              || (teach
                ? [teach.last_name, teach.first_name, teach.middle_name]
                    .filter(Boolean).join(" ")
                : "—"),
            room_number:  room
              ? `${room.building}-${room.number}`
              : (l.classroom_label ?? l.classroom_id ?? "TBD"),
            building:     room?.building ?? l.classroom_label?.split("-")[0] ?? "—",
            start_time:   l.start_time ?? "08:00",
            end_time:     l.end_time   ?? "09:30",
            type:         l.lesson_kind ?? "lecture",
          };
        }),
    }));
  }, [result, subjectMap, teacherMap, classroomMap, selectedDays]);

  const summary    = result?.summary ?? null;
  const conflictCount = result?.conflicts?.length ?? 0;

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-foreground">
          Генератори ҷадвал
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Генератсияи детерминистии ҷадвали дарсӣ бо назардошти маҳдудиятҳо
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* ── Sidebar ── */}
        <aside className="space-y-4 lg:col-span-1">
          <Card className="space-y-5 p-5 rounded-2xl">
            {/* Group */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Гурӯҳ
              </Label>
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger>
                  <SelectValue placeholder="Гурӯҳро интихоб кунед" />
                </SelectTrigger>
                <SelectContent>
                  {(groups as any[]).map((g: any) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name} ({g.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedGroup && (
                <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/50 p-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <p className="text-[11px] text-muted-foreground">
                    {selectedGroup.name} · Курс {selectedGroup.course}
                  </p>
                </div>
              )}
            </div>

            {/* Slot group (dynamic — replaces hardcoded shift) */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Вақти дарс
              </Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: "morning",   label: "Субҳ",   desc: `${slotGroups.morning.length} слот` },
                    { key: "afternoon", label: "Бегоҳ",  desc: `${slotGroups.afternoon.length} слот` },
                    { key: "all",       label: "Ҳама",   desc: `${(allSlots as any[]).length} слот` },
                  ] as const
                ).map(({ key, label, desc }) => (
                  <button
                    key={key}
                    onClick={() => setSlotGroup(key)}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                      slotGroup === key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    <div className="font-semibold">{label}</div>
                    <div className="text-[10px] opacity-75">{desc}</div>
                  </button>
                ))}
              </div>
              {slotGroups[slotGroup].length > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  {slotGroups[slotGroup][0]?.start_time?.slice(0, 5)}–
                  {slotGroups[slotGroup].at(-1)?.end_time?.slice(0, 5)}
                </p>
              )}
            </div>

            {/* Mode toggle */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Режим
              </Label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: "overwrite",    label: "Аз нав",  desc: "Ҷадвали қаблӣ ҳазф мешавад" },
                    { key: "incremental",  label: "Пур кун", desc: "Танҳо холигӣ пур мешавад" },
                  ] as const
                ).map(({ key, label, desc }) => (
                  <button
                    key={key}
                    onClick={() => setMode(key)}
                    title={desc}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                      mode === key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    <div className="font-semibold">{label}</div>
                    <div className="text-[10px] opacity-75 truncate">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Weekday selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Рӯзҳои дарсӣ
                </Label>
                <button
                  type="button"
                  onClick={() => {
                    const all = selectedCount === WEEKDAYS.length;
                    const next = Object.fromEntries(WEEKDAYS.map((d) => [d, !all])) as Record<WeekdayKey, boolean>;
                    setSelectedDays(next);
                  }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  {selectedCount === WEEKDAYS.length ? "Тоза" : "Ҳама"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WEEKDAYS.map((d) => (
                  <label
                    key={d}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedDays[d]
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Checkbox
                      checked={selectedDays[d]}
                      onCheckedChange={() => toggleDay(d)}
                    />
                    {DAY_NAMES[d]}
                  </label>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Интихоб: {selectedCount}/6
              </p>
            </div>

            {/* Constraints list */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Маҳдудиятҳо
              </h4>
              {SCHEDULE_RULES.map((r) => (
                <div
                  key={r}
                  className="flex items-start gap-2 rounded-xl bg-muted/40 px-2.5 py-1.5"
                >
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="text-[11px] leading-snug text-foreground">{r}</span>
                </div>
              ))}
            </div>

            <Button
              className="w-full"
              size="lg"
              onClick={generate}
              disabled={!groupId || loading || selectedCount === 0 || !semester}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? "Генератсия..." : "Генератсия"}
            </Button>
          </Card>

          {mode === "overwrite" && (
            <div className="rounded-2xl p-4" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 84% 38% / 0.25)", borderLeft: "4px solid hsl(38 84% 38%)" }}>
              <h5 className="mb-1 flex items-center gap-2 text-[13px] font-bold" style={{ color: "hsl(38 84% 38%)" }}>
                <AlertTriangle className="h-4 w-4" /> Эҳтиёт
              </h5>
              <p className="text-xs leading-relaxed" style={{ color: "hsl(38 84% 38% / 0.85)" }}>
                Режими «Аз нав»: ҷадвали мавҷуда пурра ҳазф мешавад. Пеш аз тасдиқ санҷед.
              </p>
            </div>
          )}
        </aside>

        {/* ── Preview Area ── */}
        <section className="lg:col-span-3">
          {result ? (
            <div className="space-y-4">
              {/* Stats bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    <span className="text-base font-semibold text-foreground">
                      {summary?.assigned ?? result.lessons.length} дарс
                    </span>
                  </div>

                  {summary && (
                    <span className="text-xs text-muted-foreground">
                      {summary.coverage_pct}% пӯшиш
                    </span>
                  )}

                  {summary && (
                    <div className="flex gap-1">
                      {summary.by_kind.lecture > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                          {summary.by_kind.lecture} лекс
                        </span>
                      )}
                      {summary.by_kind.seminar > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                          {summary.by_kind.seminar} сем
                        </span>
                      )}
                      {summary.by_kind.lab > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                          {summary.by_kind.lab} лаб
                        </span>
                      )}
                    </div>
                  )}

                  {summary?.dropped && summary.dropped > 0 ? (
                    <button
                      type="button"
                      className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors"
                      style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", border: "1px solid hsl(38 84% 38% / 0.25)" }}
                      onClick={() => setShowConflicts((v) => !v)}
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {summary.dropped} ҳазф
                      {showConflicts ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                      <CheckCircle className="h-3 w-3" /> Бархӯрд нест
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setResult(null)}>
                    Дубора
                  </Button>
                  <Button size="sm" onClick={saveSchedule} disabled={saving}>
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle className="mr-2 h-4 w-4" />
                    )}
                    {saving ? "Сабт..." : "Тасдиқ ва сабт"}
                  </Button>
                </div>
              </div>

              {/* Dropped lessons — structured conflict list */}
              {showConflicts && conflictCount > 0 && (
                <div className="rounded-2xl p-3 space-y-1" style={{ border: "1px solid hsl(38 92% 50% / 0.3)", background: "hsl(38 92% 50% / 0.08)" }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: "hsl(38 84% 38%)" }}>
                    Ҳазфшудаҳо ({conflictCount}):
                  </p>
                  {result.conflicts.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5"
                      style={{ background: "hsl(var(--card)/0.7)" }}
                    >
                      <span className="text-xs" style={{ color: "hsl(38 84% 38%)" }}>{c.message_tg}</span>
                      <Badge
                        variant="outline"
                        className="shrink-0 text-[10px]"
                        style={{ borderColor: "hsl(38 92% 50% / 0.3)", color: "hsl(38 84% 38%)" }}
                      >
                        {KIND_TG[c.kind] ?? c.kind}
                      </Badge>
                    </div>
                  ))}
                  {result.ai_summary && (
                    <p className="mt-2 pt-2 text-[11px] italic" style={{ color: "hsl(38 84% 38%)", borderTop: "1px solid hsl(38 84% 38% / 0.2)" }}>
                      {result.ai_summary}
                    </p>
                  )}
                </div>
              )}

              <InnovativeScheduleView days={dayLessons} />
            </div>
          ) : (
            <div className="flex min-h-[500px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-muted/20">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <Settings2 className="h-7 w-7 text-muted-foreground" />
              </div>
              <p className="mb-1 text-sm font-semibold text-foreground">Интизори генератсия</p>
              <p className="text-xs text-muted-foreground">
                Гурӯҳро интихоб кунед ва «Генератсия»-ро пахш кунед
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
