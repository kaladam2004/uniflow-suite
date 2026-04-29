import { useState, useMemo } from "react";
import { Sparkles, Loader2, Target, Settings2, ShieldCheck, Zap, Info, CheckCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { InnovativeScheduleView } from "@/components/schedule/InnovativeScheduleView";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];
const DAY_NAMES: Record<WeekdayKey, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};
const DAY_SHORT: Record<WeekdayKey, string> = {
  mon: "Дш", tue: "Сш", wed: "Чш", thu: "Пш", fri: "Ҷм", sat: "Шб",
};

const AI_RULES = [
  { label: "Бархӯрди муаллимон санҷида мешавад", ok: true },
  { label: "Ишғоли синфхонаҳо санҷида мешавад", ok: true },
  { label: "Вақти холии устодон", ok: true },
  { label: "Маҳдудияти 50-дақиқа + 10-дақиқа танаффус", ok: true },
  { label: "Баст 1: 08:00–13:00 / Баст 2: 13:00–18:00", ok: true },
];

export default function ViceDeanAISchedulePage() {
  const [groupId, setGroupId] = useState("");
  const [shift, setShift] = useState<"shift1" | "shift2">("shift1");
  const [selectedDays, setSelectedDays] = useState<Record<WeekdayKey, boolean>>({
    mon: true, tue: true, wed: true, thu: true, fri: true, sat: true,
  });
  const [overwrite, setOverwrite] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<any>(null);

  const toggleDay = (d: WeekdayKey) =>
    setSelectedDays((s) => ({ ...s, [d]: !s[d] }));
  const selectAllDays = () =>
    setSelectedDays({ mon: true, tue: true, wed: true, thu: true, fri: true, sat: true });
  const clearAllDays = () =>
    setSelectedDays({ mon: false, tue: false, wed: false, thu: false, fri: false, sat: false });

  const selectedCount = WEEKDAYS.filter((d) => selectedDays[d]).length;

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-extended"],
    queryFn: async () => {
      const { data, error } = await supabase.from("groups").select("id, code, name, course").is("deleted_at", null).eq("is_active", true).order("name");
      if (error) { console.error("groups load error", error); throw error; }
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-all"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["teacher-profiles-from-loads"],
    queryFn: async () => {
      const { data: loads } = await supabase
        .from("teacher_loads")
        .select("teacher_id")
        .is("deleted_at", null)
        .not("teacher_id", "is", null);
      const ids = Array.from(new Set((loads ?? []).map((l: any) => l.teacher_id).filter(Boolean)));
      if (!ids.length) return [];
      const { data } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, middle_name")
        .in("user_id", ids)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: classrooms = [] } = useQuery({
    queryKey: ["classrooms-all"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  const subjectMap = useMemo(() => new Map((subjects as any[]).map((s: any) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map((teachers as any[]).map((t: any) => [t.user_id, t])), [teachers]);
  const classroomMap = useMemo(() => new Map((classrooms as any[]).map((c: any) => [c.id, c])), [classrooms]);
  const selectedGroup = useMemo(() => (groups as any[]).find((g: any) => g.id === groupId), [groups, groupId]);

  const generate = async () => {
    if (!groupId || !semesters[0]) { toast.error("Гурӯҳ ва семестрро интихоб кунед"); return; }
    const days = WEEKDAYS.filter((d) => selectedDays[d]);
    if (days.length === 0) { toast.error("Ҳадди ақал як рӯзи ҳафтаро интихоб кунед"); return; }
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-generate", {
        body: {
          group_id: groupId,
          semester_id: (semesters[0] as any).id,
          shift,
          weekdays: days,
        },
      });
      if (error) throw error;
      if (data?.error) {
        toast.error(data.error);
      } else {
        setResult(data);
        toast.success(`${(data?.lessons ?? []).length} дарс сохта шуд`);
      }
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ рӯй дод");
    } finally {
      setLoading(false);
    }
  };

  const saveSchedule = async () => {
    if (!result?.lessons?.length || !semesters[0]) return;
    setSaving(true);
    try {
      if (overwrite) {
        await supabase.from("schedule_lessons").delete()
          .eq("group_id", groupId)
          .eq("semester_id", (semesters[0] as any).id);
      }

      // Insert new lessons
      const rows = (result.lessons as any[]).map((l: any) => ({
        group_id: groupId,
        semester_id: (semesters[0] as any).id,
        weekday: l.weekday,
        time_slot_id: l.time_slot_id,
        subject_id: l.subject_id,
        teacher_id: l.teacher_id,
        classroom_id: l.classroom_id ?? null,
        lesson_kind: l.lesson_kind ?? "lecture",
        week_type: l.week_type ?? "weekly",
        subgroup: l.subgroup ?? null,
        notes: l.notes ?? "",
      }));

      const { error } = await supabase.from("schedule_lessons").insert(rows);
      if (error) throw error;
      toast.success("Ҷадвал бо муваффақият сабт шуд!");
      setResult(null);
    } catch (e: any) {
      toast.error(e.message ?? "Хатои сабт");
    } finally {
      setSaving(false);
    }
  };

  const dayLessons = useMemo(() => {
    if (!result?.lessons) return [];
    return WEEKDAYS.filter((d) => selectedDays[d]).map((dayKey) => ({
      name: DAY_NAMES[dayKey],
      lessons: (result.lessons as any[])
        .filter((l: any) => l.weekday === dayKey)
        .map((l: any) => {
          const subj = subjectMap.get(l.subject_id);
          const teach = teacherMap.get(l.teacher_id);
          const room = l.classroom_id ? classroomMap.get(l.classroom_id) : null;
          return {
            id: l.id || Math.random().toString(),
            subject_name: subj ? `${subj.code} — ${subj.name_tg}` : (l.subject_id ?? "—"),
            teacher_name: l.teacher_name || (teach ? [teach.last_name, teach.first_name, teach.middle_name].filter(Boolean).join(" ") : "—"),
            room_number: room ? `${room.building}-${room.number}` : (l.classroom_id ? l.classroom_id : "TBD"),
            building: room?.building ?? "—",
            start_time: l.start_time ?? "08:00",
            end_time: l.end_time ?? "08:50",
            type: l.lesson_kind ?? "lecture",
          };
        }),
    }));
  }, [result, subjectMap, teacherMap, classroomMap, selectedDays]);

  const totalLessons = result?.lessons?.length ?? 0;
  const conflicts = (result?.lessons ?? []).filter((l: any) => l.conflict).length;

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">AI Генератори ҷадвал</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Генератсияи интеллектуалии ҷадвали дарсӣ бо назардошти маҳдудиятҳо
          </p>
        </div>
        <Badge className="gap-1.5 bg-primary text-primary-foreground">
          <Zap className="h-3 w-3" /> POWERED BY AI
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Sidebar */}
        <aside className="space-y-4 lg:col-span-1">
          <Card className="space-y-5 p-5">
            {/* Group select */}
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
            </div>

            {/* Shift select */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Баст
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {(["shift1", "shift2"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setShift(s)}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                      shift === s
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    <div className="font-semibold">{s === "shift1" ? "Басти 1" : "Басти 2"}</div>
                    <div className="text-[10px] opacity-80">
                      {s === "shift1" ? "08:00–13:00" : "13:00–18:00"}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Group info */}
            {selectedGroup && (
              <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {selectedGroup.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {shift === "shift1" ? "08:00 – 13:00" : "13:00 – 18:00"}
                  </p>
                </div>
              </div>
            )}

            {/* Weekday Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Рӯзҳои дарсӣ
                </Label>
                <button
                  type="button"
                  onClick={selectedCount === WEEKDAYS.length ? clearAllDays : selectAllDays}
                  className="text-[10px] font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  {selectedCount === WEEKDAYS.length ? "Тоза" : "Ҳама"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WEEKDAYS.map((d) => (
                  <label
                    key={d}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedDays[d]
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Checkbox
                      checked={selectedDays[d]}
                      onCheckedChange={() => toggleDay(d)}
                    />
                    <span>{DAY_NAMES[d]}</span>
                  </label>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Интихоб: {selectedCount}/6
              </p>
            </div>

            {/* AI Rules */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                AI маҳдудиятҳо
              </h4>
              <div className="space-y-1">
                {AI_RULES.map((r) => (
                  <div
                    key={r.label}
                    className="flex items-start gap-2 rounded-md bg-muted/40 px-2.5 py-1.5"
                  >
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="text-[11px] leading-snug text-foreground">{r.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <Button
              className="w-full"
              size="lg"
              onClick={generate}
              disabled={!groupId || loading || selectedCount === 0 || !(semesters as any[]).length}
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {loading ? "Генератсия..." : "AI Генератсия"}
            </Button>
          </Card>

          <Card className="border-l-4 border-l-accent bg-accent/5 p-4">
            <h5 className="mb-1 flex items-center gap-2 text-sm font-semibold text-foreground">
              <AlertTriangle className="h-4 w-4 text-accent" /> Эҳтиёт
            </h5>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Пеш аз сабт ҷадвалро бодиққат санҷед. Пас аз тасдиқ ҷадвали қаблӣ ҳазф мешавад.
            </p>
          </Card>
        </aside>

        {/* Preview Area */}
        <section className="lg:col-span-3">
          {result ? (
            <div className="space-y-4">
              {/* Stats bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    <span className="text-base font-semibold text-foreground">
                      {totalLessons} дарс
                    </span>
                  </div>
                  {conflicts > 0 ? (
                    <Badge variant="destructive">{conflicts} конфликт</Badge>
                  ) : (
                    <Badge className="gap-1 bg-primary/10 text-primary hover:bg-primary/15">
                      <CheckCircle className="h-3 w-3" /> Конфликт нест
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setResult(null)}>
                    Дубора
                  </Button>
                  <Button
                    size="sm"
                    onClick={saveSchedule}
                    disabled={saving || conflicts > 0}
                  >
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle className="mr-2 h-4 w-4" />
                    )}
                    {saving ? "Сабт..." : "Тасдиқ ва сабт"}
                  </Button>
                </div>
              </div>

              <InnovativeScheduleView days={dayLessons} />
            </div>
          ) : (
            <div className="flex min-h-[500px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/20">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <Settings2 className="h-7 w-7 text-muted-foreground" />
              </div>
              <p className="mb-1 text-sm font-semibold text-foreground">Интизори генератсия</p>
              <p className="text-xs text-muted-foreground">
                Гурӯҳро интихоб кунед ва «AI Генератсия»-ро пахш кунед
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

