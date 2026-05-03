// EduPage-inspired Grade Journal — students × lesson dates grid
// - Sticky student column + sticky date header
// - Color-coded attendance cells (P / A / L / E)
// - Click cycles status; keyboard arrows + P/A/L/E shortcuts
// - Autosave on every change (debounced)
// - No grades — attendance + topic only
import { useEffect, useMemo, useRef, useState, KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, addMonths, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight, BookOpen, Users, Save, CheckCircle2, Loader2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AttStatus = Database["public"]["Enums"]["attendance_status"];

const STATUS_CYCLE: (AttStatus | null)[] = [null, "present", "absent", "late", "excused"];
const STATUS_META: Record<AttStatus, { label: string; short: string; cell: string; dot: string }> = {
  present: { label: "Ҳозир",  short: "Ҳ", cell: "bg-emerald-500 text-white", dot: "bg-emerald-500" },
  absent:  { label: "Ғоиб",   short: "Ғ", cell: "bg-rose-500 text-white",    dot: "bg-rose-500" },
  late:    { label: "Дер",    short: "Д", cell: "bg-amber-400 text-white",   dot: "bg-amber-400" },
  excused: { label: "Узрнок", short: "У", cell: "bg-sky-500 text-white",     dot: "bg-sky-500" },
};
const KEY_TO_STATUS: Record<string, AttStatus> = { p: "present", h: "present", a: "absent", g: "absent", l: "late", d: "late", e: "excused", u: "excused" };
const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

interface Cell { studentId: string; date: string; }

export default function TeacherJournalPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const teacherId = user?.id;

  const [monthDate, setMonthDate] = useState(new Date());
  const [loadId, setLoadId] = useState<string>("");
  const [topics, setTopics] = useState<Record<string, string>>({});
  const [att, setAtt] = useState<Record<string, AttStatus>>({}); // key = studentId|date
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [focus, setFocus] = useState<Cell | null>(null);

  // Active semester
  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  // Teacher's loads (group + subject combos)
  const { data: loads = [] } = useQuery({
    queryKey: ["tj-loads", teacherId, semesterId],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, group:groups(id,name), subject:subjects(id,name_tg)")
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  useEffect(() => { if (!loadId && loads[0]) setLoadId(loads[0].id); }, [loads, loadId]);
  const currentLoad = loads.find((l: any) => l.id === loadId);
  const groupId = (currentLoad as any)?.group?.id;
  const subjectId = (currentLoad as any)?.subject?.id;

  // Schedule lessons for this group+subject → which weekdays have lessons
  const { data: scheduleLessons = [] } = useQuery({
    queryKey: ["tj-sched", teacherId, semesterId, groupId, subjectId],
    enabled: !!teacherId && !!semesterId && !!groupId && !!subjectId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday")
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId)
        .eq("subject_id", subjectId);
      return data ?? [];
    },
  });

  // Compute lesson dates inside the visible month based on weekdays
  const lessonDates = useMemo(() => {
    if (!scheduleLessons.length) return [];
    const weekdays = new Set(scheduleLessons.map((l: any) => l.weekday));
    const start = startOfMonth(monthDate);
    const end = endOfMonth(monthDate);
    return eachDayOfInterval({ start, end }).filter(d => weekdays.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);
  const dateKeys = lessonDates.map(d => format(d, "yyyy-MM-dd"));

  // Students of group
  const { data: students = [] } = useQuery({
    queryKey: ["tj-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data: studs } = await supabase
        .from("students").select("id, user_id, student_id_number")
        .eq("group_id", groupId).is("deleted_at", null);
      const ids = (studs ?? []).map(s => s.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase
        .from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
      const merged = (studs ?? []).map(s => {
        const p = profs?.find(p => p.user_id === s.user_id);
        return { ...s, first_name: p?.first_name ?? "", last_name: p?.last_name ?? "" };
      });
      merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
      return merged;
    },
  });

  // Load instances + attendance for visible date range
  useEffect(() => {
    if (!groupId || !subjectId || !semesterId || !dateKeys.length) {
      setTopics({}); setAtt({}); return;
    }
    let cancelled = false;
    (async () => {
      const lessonIds = scheduleLessons.map((l: any) => l.id);
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic, schedule_lesson_id")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", dateKeys[0])
        .lte("lesson_date", dateKeys[dateKeys.length - 1]);
      if (cancelled) return;
      const tMap: Record<string, string> = {};
      (insts ?? []).forEach(i => { if (i.topic) tMap[i.lesson_date] = i.topic; });
      setTopics(tMap);

      const instIds = (insts ?? []).map(i => i.id);
      if (!instIds.length) { setAtt({}); return; }
      const { data: attRows } = await supabase
        .from("attendance").select("student_id, status, lesson_instance_id")
        .in("lesson_instance_id", instIds);
      const instById = Object.fromEntries((insts ?? []).map(i => [i.id, i.lesson_date]));
      const aMap: Record<string, AttStatus> = {};
      (attRows ?? []).forEach((r: any) => {
        const d = instById[r.lesson_instance_id];
        if (d) aMap[`${r.student_id}|${d}`] = r.status;
      });
      setAtt(aMap);
    })();
    return () => { cancelled = true; };
  }, [groupId, subjectId, semesterId, monthDate, scheduleLessons]);

  // Ensure / get a lesson_instance for date — uses the matching weekday lesson
  const ensureInstance = async (date: string): Promise<string | null> => {
    const dayOfWeek = new Date(date + "T00:00:00").getDay();
    const weekday = WEEKDAY_KEYS[dayOfWeek];
    const matchingLesson = (scheduleLessons as any[]).find(l => l.weekday === weekday);
    const lessonId = matchingLesson?.id ?? (scheduleLessons as any[])[0]?.id;
    if (!lessonId) return null;
    const { data: ex } = await supabase
      .from("lesson_instances").select("id")
      .eq("schedule_lesson_id", lessonId).eq("lesson_date", date).maybeSingle();
    if (ex) return ex.id;
    const { data, error } = await supabase
      .from("lesson_instances").insert({ schedule_lesson_id: lessonId, lesson_date: date }).select("id").single();
    if (error) { toast.error(error.message); return null; }
    return data.id;
  };

  const setCell = async (studentId: string, date: string, status: AttStatus | null) => {
    const key = `${studentId}|${date}`;
    setAtt(prev => {
      const n = { ...prev };
      if (status) n[key] = status; else delete n[key];
      return n;
    });
    setSavingKey(key);
    const instId = await ensureInstance(date);
    if (!instId) { setSavingKey(null); return; }
    if (status) {
      await supabase.from("attendance").upsert(
        { lesson_instance_id: instId, student_id: studentId, status, recorded_by: user?.id },
        { onConflict: "lesson_instance_id,student_id" }
      );
    } else {
      await supabase.from("attendance").delete().eq("lesson_instance_id", instId).eq("student_id", studentId);
    }
    setSavingKey(null);
    setSavedKey(key);
    setTimeout(() => setSavedKey(k => (k === key ? null : k)), 900);
  };

  const cycle = (studentId: string, date: string) => {
    const key = `${studentId}|${date}`;
    const cur = att[key] ?? null;
    const idx = STATUS_CYCLE.indexOf(cur);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    setCell(studentId, date, next);
  };

  // Topic save
  const saveTopic = async (date: string, topic: string) => {
    const instId = await ensureInstance(date);
    if (!instId) return;
    await supabase.from("lesson_instances").update({ topic: topic || null }).eq("id", instId);
  };

  // Keyboard navigation
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!focus) return;
    const sIdx = students.findIndex(s => s.id === focus.studentId);
    const dIdx = dateKeys.indexOf(focus.date);
    if (sIdx < 0 || dIdx < 0) return;
    const move = (ds: number, dd: number) => {
      const ns = Math.max(0, Math.min(students.length - 1, sIdx + ds));
      const nd = Math.max(0, Math.min(dateKeys.length - 1, dIdx + dd));
      setFocus({ studentId: students[ns].id, date: dateKeys[nd] });
      e.preventDefault();
    };
    if (e.key === "ArrowUp") move(-1, 0);
    else if (e.key === "ArrowDown") move(1, 0);
    else if (e.key === "ArrowLeft") move(0, -1);
    else if (e.key === "ArrowRight") move(0, 1);
    else if (e.key === " " || e.key === "Enter") { cycle(focus.studentId, focus.date); e.preventDefault(); }
    else if (e.key === "Backspace" || e.key === "Delete") { setCell(focus.studentId, focus.date, null); e.preventDefault(); }
    else if (KEY_TO_STATUS[e.key.toLowerCase()]) { setCell(focus.studentId, focus.date, KEY_TO_STATUS[e.key.toLowerCase()]); e.preventDefault(); }
  };

  // Per-student stats
  const stats = useMemo(() => {
    const out: Record<string, { p: number; a: number; l: number; e: number; pct: number }> = {};
    students.forEach(s => {
      let p = 0, a = 0, l = 0, ex = 0;
      dateKeys.forEach(d => {
        const v = att[`${s.id}|${d}`];
        if (v === "present") p++; else if (v === "absent") a++; else if (v === "late") l++; else if (v === "excused") ex++;
      });
      const total = p + a + l + ex;
      out[s.id] = { p, a, l, e: ex, pct: total ? Math.round(((p + l + ex) / total) * 100) : 0 };
    });
    return out;
  }, [students, dateKeys, att]);

  return (
    <div className="space-y-5" onKeyDown={onKey} tabIndex={0}>
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Журнали электронӣ</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Иштироки донишҷӯёнро бо як клик қайд кунед — захира худкор иҷро мешавад.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={loadId} onValueChange={setLoadId}>
            <SelectTrigger className="h-10 w-[280px]"><SelectValue placeholder="Гурӯҳ ва фан" /></SelectTrigger>
            <SelectContent>
              {loads.map((l: any) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.group?.name} · {l.subject?.name_tg}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center rounded-lg border border-border bg-card">
            <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => setMonthDate(d => subMonths(d, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[140px] px-2 text-center text-sm font-semibold tabular-nums">
              {format(monthDate, "LLLL yyyy")}
            </span>
            <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => setMonthDate(d => addMonths(d, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="outline" size="sm" className="h-10" onClick={() => setMonthDate(new Date())}>Имрӯз</Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/30 px-4 py-2.5 text-xs">
        <span className="font-semibold text-muted-foreground">Аломатҳо:</span>
        {(Object.keys(STATUS_META) as AttStatus[]).map(s => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn("h-3 w-3 rounded-sm", STATUS_META[s].dot)} />
            {STATUS_META[s].label} ({STATUS_META[s].short})
          </span>
        ))}
        <span className="ml-auto inline-flex items-center gap-1.5 text-muted-foreground">
          <Info className="h-3.5 w-3.5" /> Тугмаҳои зуд: <kbd className="rounded border bg-background px-1">P</kbd> <kbd className="rounded border bg-background px-1">A</kbd> <kbd className="rounded border bg-background px-1">L</kbd> <kbd className="rounded border bg-background px-1">E</kbd>
        </span>
      </div>

      {/* Grid */}
      {!loadId ? (
        <EmptyHint icon={BookOpen} title="Фан ва гурӯҳро интихоб кунед" hint="Аз рӯйхати болотарин дарси худро интихоб кунед." />
      ) : !students.length ? (
        <EmptyHint icon={Users} title="Гурӯҳ донишҷӯ надорад" hint="Дар ин гурӯҳ ягон донишҷӯи фаъол сабт нашудааст." />
      ) : !dateKeys.length ? (
        <EmptyHint icon={BookOpen} title="Дар ин моҳ дарс нест" hint="Барои моҳи дигар гузаред ё ҷадвалро тафтиш кунед." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="relative max-h-[68vh] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 top-0 z-30 min-w-[240px] border-b border-r border-border bg-muted/80 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                    Донишҷӯ
                  </th>
                  {lessonDates.map(d => {
                    const k = format(d, "yyyy-MM-dd");
                    return (
                      <th key={k} className={cn(
                        "sticky top-0 z-20 min-w-[52px] border-b border-r border-border bg-muted/80 px-1 py-2 text-center backdrop-blur",
                        !isSameMonth(d, monthDate) && "opacity-40"
                      )}>
                        <TooltipProvider delayDuration={200}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="cursor-help">
                                <div className="text-[10px] font-semibold uppercase text-muted-foreground">
                                  {format(d, "EEE")}
                                </div>
                                <div className="text-sm font-bold tabular-nums text-foreground">{format(d, "d")}</div>
                                {topics[k] && <div className="mx-auto mt-0.5 h-1 w-1 rounded-full bg-primary" />}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" className="max-w-xs">
                              <div className="text-xs font-semibold">{format(d, "EEEE, d MMM yyyy")}</div>
                              <input
                                defaultValue={topics[k] ?? ""}
                                placeholder="Мавзӯи дарс..."
                                className="mt-1 w-64 rounded border bg-background px-2 py-1 text-xs"
                                onBlur={(e) => {
                                  const v = e.target.value.trim();
                                  setTopics(p => ({ ...p, [k]: v }));
                                  saveTopic(k, v);
                                }}
                              />
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </th>
                    );
                  })}
                  <th className="sticky right-0 top-0 z-30 min-w-[80px] border-b border-l border-border bg-muted/80 px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, idx) => (
                  <tr key={s.id} className="group">
                    <th className="sticky left-0 z-10 border-b border-r border-border bg-card px-4 py-2 text-left group-hover:bg-muted/40">
                      <div className="flex items-center gap-2">
                        <span className="w-6 text-xs tabular-nums text-muted-foreground">{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            {s.last_name} {s.first_name}
                          </div>
                          <div className="text-[10px] font-mono text-muted-foreground">{s.student_id_number}</div>
                        </div>
                      </div>
                    </th>
                    {dateKeys.map(d => {
                      const key = `${s.id}|${d}`;
                      const v = att[key];
                      const isFocus = focus?.studentId === s.id && focus?.date === d;
                      return (
                        <td key={d} className="border-b border-r border-border p-0">
                          <button
                            onClick={() => { setFocus({ studentId: s.id, date: d }); cycle(s.id, d); }}
                            onFocus={() => setFocus({ studentId: s.id, date: d })}
                            className={cn(
                              "relative flex h-10 w-full items-center justify-center text-xs font-bold transition-all",
                              v ? STATUS_META[v].cell : "bg-card text-muted-foreground/30 hover:bg-muted/60",
                              isFocus && "ring-2 ring-inset ring-primary z-10"
                            )}
                          >
                            {v ? STATUS_META[v].short : "·"}
                            {savingKey === key && <Loader2 className="absolute right-0.5 top-0.5 h-2.5 w-2.5 animate-spin opacity-70" />}
                            {savedKey === key && <CheckCircle2 className="absolute right-0.5 top-0.5 h-2.5 w-2.5 opacity-80" />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 border-b border-l border-border bg-card px-2 py-2 text-center group-hover:bg-muted/40">
                      <Badge variant="outline" className={cn(
                        "tabular-nums font-bold",
                        stats[s.id].pct >= 75 ? "border-emerald-200 text-emerald-700" :
                        stats[s.id].pct >= 50 ? "border-amber-200 text-amber-700" :
                        "border-rose-200 text-rose-700"
                      )}>
                        {stats[s.id].pct}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Footer hint */}
          <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Save className="h-3 w-3" /> Тағйирот худкор захира мешавад</span>
            <span>Клик: давр; Backspace: тоза; ←↑→↓: ҳаракат</span>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyHint({ icon: Icon, title, hint }: { icon: any; title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 py-20 text-center">
      <Icon className="h-10 w-10 text-muted-foreground/40" />
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="max-w-md text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
