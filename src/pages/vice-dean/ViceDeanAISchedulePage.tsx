import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  Loader2,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Users2,
  Wand2,
} from "lucide-react";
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
import { RingGauge } from "@/components/profile360/primitives";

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
const DAY_SHORT: Record<WeekdayKey, string> = {
  mon: "Дш", tue: "Сш", wed: "Чш", thu: "Пш", fri: "Ҷм", sat: "Шн",
};

const KIND_TG = { lecture: "Лексия", seminar: "Семинар", lab: "Лаб" };

const SCHEDULE_RULES = [
  "Бархӯрди муаллимон санҷида мешавад",
  "Ишғоли синфхонаҳо санҷида мешавад",
  "Вақти холии устодон",
  "Маҳдудияти 50-дақ + 10-дақ танаффус",
  "Slot-ҳо аз DB динамик хонда мешаванд",
];

const LOADING_STEPS = [
  "Гирдоварии сарбории муаллимон...",
  "Санҷиши бархӯрди вақт ва синфхонаҳо...",
  "Ҳалли маҳдудиятҳо (CSP-ҳалкунанда)...",
  "Тартиб додани ҷадвали беихтилоф...",
  "AI сабабҳои эҳтимолии ихтилофро таҳлил мекунад...",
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
  const [loadingStep,   setLoadingStep]   = useState(0);
  const [saving,        setSaving]        = useState(false);
  const [result,        setResult]        = useState<ScheduleResult | null>(null);
  const [showConflicts, setShowConflicts] = useState(false);

  const toggleDay = (d: WeekdayKey) => setSelectedDays((s) => ({ ...s, [d]: !s[d] }));
  const selectedCount = WEEKDAYS.filter((d) => selectedDays[d]).length;

  useEffect(() => {
    if (!loading) { setLoadingStep(0); return; }
    const t = setInterval(() => setLoadingStep((i) => (i + 1) % LOADING_STEPS.length), 900);
    return () => clearInterval(t);
  }, [loading]);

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
  const SEMESTER_TG: Record<string, string> = { fall: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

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
    <div className="mx-auto max-w-[1400px] space-y-6 pb-10">

      {/* ── AI Hero ── */}
      <div className="relative overflow-hidden rounded-3xl p-7 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #a855f7, transparent)" }} />
        <div className="relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">AI Ҷадвалсоз</span>
          </div>
          <h1 className="text-2xl xl:text-3xl font-black tracking-tight leading-none">
            Генератори ҳушманди ҷадвал
          </h1>
          <p className="text-slate-400 text-[13px] max-w-xl">
            Ҳалкунандаи маҳдудиятҳо (CSP) дар як лаҳза ҷадвали беихтилоф месозад; агар дарсе ҳазф шавад, AI сабабро бо забони содда шарҳ медиҳад.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            {[
              { l: "Гурӯҳи фаъол", v: groups.length, c: "#818cf8" },
              { l: "Муаллими бор карда шуда", v: teachers.length, c: "#38bdf8" },
              { l: "Семестри ҷорӣ", v: semester ? (SEMESTER_TG[semester.type] ?? semester.type) : "—", c: "#34d399" },
            ].map((m, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: m.c }} />
                <div>
                  <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{m.l}</div>
                  <span className="text-base font-black leading-none" style={{ color: m.c }}>{m.v}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* ── Sidebar ── */}
        <aside className="space-y-4 lg:col-span-1">
          <div className="space-y-5 p-5 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            {/* Group */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Users2 className="h-3.5 w-3.5" />Гурӯҳ
              </Label>
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]">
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
                <div className="flex items-start gap-2 rounded-xl p-2.5" style={{ background: "hsl(258 83% 58% / 0.08)", border: "1px solid hsl(258 83% 58% / 0.2)" }}>
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "hsl(258 76% 50%)" }} />
                  <p className="text-[11px]" style={{ color: "hsl(var(--foreground))" }}>
                    {selectedGroup.name} · Курс {selectedGroup.course}
                  </p>
                </div>
              )}
            </div>

            {/* Slot group (dynamic — replaces hardcoded shift) */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Sun className="h-3.5 w-3.5" />Вақти дарс
              </Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: "morning",   label: "Субҳ",   desc: `${slotGroups.morning.length} слот`, icon: Sun },
                    { key: "afternoon", label: "Бегоҳ",  desc: `${slotGroups.afternoon.length} слот`, icon: Moon },
                    { key: "all",       label: "Ҳама",   desc: `${(allSlots as any[]).length} слот`, icon: Layers },
                  ] as const
                ).map(({ key, label, desc, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSlotGroup(key)}
                    className="rounded-xl px-2 py-2.5 text-xs font-medium transition-all"
                    style={slotGroup === key
                      ? { background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", border: "1px solid transparent" }
                      : { background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}
                  >
                    <Icon className="h-3.5 w-3.5 mx-auto mb-1" style={{ opacity: slotGroup === key ? 1 : 0.6 }} />
                    <div className="font-semibold text-center">{label}</div>
                    <div className="text-[9.5px] text-center opacity-75">{desc}</div>
                  </button>
                ))}
              </div>
              {slotGroups[slotGroup].length > 0 && (
                <p className="text-[10px] text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {slotGroups[slotGroup][0]?.start_time?.slice(0, 5)}–
                  {slotGroups[slotGroup].at(-1)?.end_time?.slice(0, 5)}
                </p>
              )}
            </div>

            {/* Mode toggle */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                <RotateCcw className="h-3.5 w-3.5" />Режим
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
                    type="button"
                    onClick={() => setMode(key)}
                    title={desc}
                    className="rounded-xl px-2 py-2.5 text-xs font-medium transition-all"
                    style={mode === key
                      ? { background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", border: "1px solid transparent" }
                      : { background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}
                  >
                    <div className="font-semibold">{label}</div>
                    <div className="text-[9.5px] opacity-75 truncate">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Weekday selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <CalendarDays className="h-3.5 w-3.5" />Рӯзҳои дарсӣ
                </Label>
                <button
                  type="button"
                  onClick={() => {
                    const all = selectedCount === WEEKDAYS.length;
                    const next = Object.fromEntries(WEEKDAYS.map((d) => [d, !all])) as Record<WeekdayKey, boolean>;
                    setSelectedDays(next);
                  }}
                  className="text-[10px] font-bold uppercase tracking-wider hover:underline"
                  style={{ color: "hsl(258 76% 50%)" }}
                >
                  {selectedCount === WEEKDAYS.length ? "Тоза" : "Ҳама"}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className="flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-all"
                    style={selectedDays[d]
                      ? { background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)", border: "1px solid hsl(258 83% 58% / 0.3)" }
                      : { background: "hsl(var(--muted)/0.5)", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}
                  >
                    {selectedDays[d] ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span className="h-3.5 w-3.5" />}
                    {DAY_SHORT[d]}
                  </button>
                ))}
              </div>
              <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                Интихоб: {selectedCount}/6
              </p>
            </div>

            {/* Constraints list */}
            <div className="space-y-1.5">
              <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                <ShieldCheck className="h-3.5 w-3.5" />Маҳдудиятҳо
              </h4>
              {SCHEDULE_RULES.map((r) => (
                <div
                  key={r}
                  className="flex items-start gap-2 rounded-xl px-2.5 py-1.5"
                  style={{ background: "hsl(var(--muted)/0.4)" }}
                >
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "hsl(160 68% 30%)" }} />
                  <span className="text-[11px] leading-snug" style={{ color: "hsl(var(--foreground))" }}>{r}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={generate}
              disabled={!groupId || loading || selectedCount === 0 || !semester}
              className="w-full h-12 rounded-2xl font-black gap-2 flex items-center justify-center text-[13px] text-white transition-opacity disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {loading ? "Генератсия..." : "AI генератсия кунад"}
            </button>
          </div>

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
          {loading ? (
            <div className="flex min-h-[500px] flex-col items-center justify-center rounded-2xl p-8" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl"
                style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                <Sparkles className="h-9 w-9 text-white animate-pulse" />
                <span className="absolute inset-0 rounded-3xl animate-ping" style={{ background: "hsl(258 83% 58% / 0.3)" }} />
              </div>
              <p className="mb-1.5 text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>AI ҷадвалро месозад…</p>
              <p className="text-[12.5px] transition-opacity" style={{ color: "hsl(var(--muted-foreground))" }}>{LOADING_STEPS[loadingStep]}</p>
              <div className="flex gap-1.5 mt-5">
                {LOADING_STEPS.map((_, i) => (
                  <span key={i} className="h-1.5 rounded-full transition-all" style={{ width: i === loadingStep ? 20 : 6, background: i === loadingStep ? "hsl(258 76% 50%)" : "hsl(var(--border))" }} />
                ))}
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4">
              {/* Report card */}
              <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="flex flex-wrap items-center gap-5">
                  {summary && (
                    <RingGauge pct={summary.coverage_pct} accent="violet" size={84} label="пӯшиш" />
                  )}
                  <div className="flex-1 min-w-[200px] space-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[22px] font-black" style={{ color: "hsl(var(--foreground))" }}>{summary?.assigned ?? result.lessons.length}</span>
                      <span className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>дарс тартиб дода шуд{summary ? ` / ${summary.requested} дархост` : ""}</span>
                    </div>
                    {summary && (
                      <div className="flex flex-wrap gap-1.5">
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
                        {summary.dropped > 0 ? (
                          <button
                            type="button"
                            className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg transition-colors"
                            style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", border: "1px solid hsl(38 84% 38% / 0.25)" }}
                            onClick={() => setShowConflicts((v) => !v)}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {summary.dropped} ҳазф
                            {showConflicts ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                            <CheckCircle className="h-3 w-3" /> Бархӯрд нест
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button type="button" onClick={() => setResult(null)} className="h-10 px-4 rounded-xl text-[12.5px] font-semibold transition-colors" style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--foreground))" }}>
                      Дубора
                    </button>
                    <button type="button" onClick={saveSchedule} disabled={saving} className="h-10 px-5 rounded-xl text-[12.5px] font-bold text-white flex items-center gap-1.5 disabled:opacity-50" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
                      {saving ? "Сабт..." : "Тасдиқ ва сабт"}
                    </button>
                  </div>
                </div>
              </div>

              {/* AI narrative — only rendered when the model actually produced one */}
              {result.ai_summary && (
                <div className="relative overflow-hidden rounded-[24px] p-5 text-white" style={{ background: "linear-gradient(135deg, #4338ca, #7c3aed)" }}>
                  <div className="absolute bottom-0 right-0 w-40 h-40 rounded-full opacity-15 blur-3xl pointer-events-none" style={{ background: "white" }} />
                  <div className="relative z-10 flex items-start gap-3">
                    <div className="h-9 w-9 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.15)" }}>
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-[13px] font-black">Шарҳи AI</h3>
                      <p className="text-[12.5px] leading-relaxed" style={{ color: "rgba(255,255,255,0.92)" }}>{result.ai_summary}</p>
                    </div>
                  </div>
                </div>
              )}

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
                      <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-md" style={{ border: "1px solid hsl(38 92% 50% / 0.3)", color: "hsl(38 84% 38%)" }}>
                        {KIND_TG[c.kind] ?? c.kind}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <InnovativeScheduleView days={dayLessons} />
            </div>
          ) : (
            <div className="flex min-h-[500px] flex-col items-center justify-center rounded-2xl p-8" style={{ background: "hsl(var(--card))", border: "2px dashed hsl(var(--border))" }}>
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Wand2 className="h-7 w-7" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <p className="mb-1 text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Интизори генератсия</p>
              <p className="mb-6 text-[12.5px] text-center max-w-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                Гурӯҳро интихоб кунед ва тугмаи «AI генератсия кунад»-ро пахш кунед
              </p>
              <div className="grid grid-cols-3 gap-3 max-w-lg w-full">
                {[
                  { n: "1", t: "Интихоб", d: "Гурӯҳ, рӯзҳо ва вақт" },
                  { n: "2", t: "CSP-ҳал", d: "Ҷадвали беихтилоф" },
                  { n: "3", t: "AI шарҳ", d: "Сабаби ҳар ҳазф" },
                ].map((s) => (
                  <div key={s.n} className="p-3 rounded-xl text-center" style={{ background: "hsl(var(--muted)/0.4)" }}>
                    <div className="h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-black mx-auto mb-1.5" style={{ background: "hsl(258 83% 58% / 0.15)", color: "hsl(258 76% 50%)" }}>{s.n}</div>
                    <p className="text-[11.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{s.t}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.d}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
