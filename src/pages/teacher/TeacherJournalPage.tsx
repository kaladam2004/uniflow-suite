import { useEffect, useMemo, useRef, useState, KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import {
  ChevronLeft, ChevronRight, BookOpen, Users, MessageSquare, Check, X,
  Clock, AlertCircle, CheckCircle2, Loader2, Info,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AttStatus = Database["public"]["Enums"]["attendance_status"];

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/* ── Status config ─────────────────────────────────── */
const STATUS_META: Record<AttStatus, {
  label: string; short: string;
  bg: string; text: string; icon: React.ReactNode;
}> = {
  present: {
    label: "Ҳозир", short: "Ҳ",
    bg: "hsl(160 70% 36% / 0.15)", text: "hsl(160 70% 26%)",
    icon: <Check style={{ width: 13, height: 13 }} strokeWidth={3} />,
  },
  absent: {
    label: "Ғоиб", short: "Ғ",
    bg: "hsl(346 78% 52% / 0.15)", text: "hsl(346 78% 38%)",
    icon: <X style={{ width: 13, height: 13 }} strokeWidth={3} />,
  },
  late: {
    label: "Дер", short: "Д",
    bg: "hsl(38 90% 50% / 0.15)", text: "hsl(38 90% 32%)",
    icon: <Clock style={{ width: 11, height: 11 }} strokeWidth={2.5} />,
  },
  excused: {
    label: "Узр", short: "У",
    bg: "hsl(217 80% 52% / 0.15)", text: "hsl(217 80% 36%)",
    icon: <AlertCircle style={{ width: 11, height: 11 }} strokeWidth={2.5} />,
  },
};

const STATUS_CYCLE: (AttStatus | null)[] = [null, "present", "absent", "late", "excused"];
const KEY_MAP: Record<string, AttStatus> = {
  p: "present", h: "present",
  a: "absent",  g: "absent",
  l: "late",    d: "late",
  e: "excused", u: "excused",
};

interface CellRef { studentId: string; date: string; }

/* ════════════════════════════════════════════════════ */
export default function TeacherJournalPage() {
  const { user } = useAuth();
  const teacherId = user?.id;

  const [monthDate, setMonthDate]   = useState(new Date());
  const [loadId, setLoadId]         = useState("");
  const [topics, setTopics]         = useState<Record<string, string>>({});
  const [att, setAtt]               = useState<Record<string, AttStatus>>({});
  const [comments, setComments]     = useState<Record<string, string>>({});
  const [savingKey, setSavingKey]   = useState<string | null>(null);
  const [savedKey, setSavedKey]     = useState<string | null>(null);
  const [focus, setFocus]           = useState<CellRef | null>(null);
  const [openComment, setOpenComment] = useState<string | null>(null); // key
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  /* ── Semester ── */
  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  /* ── Teacher loads ── */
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

  useEffect(() => { if (!loadId && loads[0]) setLoadId((loads[0] as any).id); }, [loads, loadId]);
  const currentLoad = (loads as any[]).find((l) => l.id === loadId);
  const groupId   = currentLoad?.group?.id;
  const subjectId = currentLoad?.subject?.id;

  /* ── Schedule ── */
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

  /* ── Lesson dates ── */
  const lessonDates = useMemo(() => {
    if (!(scheduleLessons as any[]).length) return [];
    const weekdays = new Set((scheduleLessons as any[]).map((l) => l.weekday));
    return eachDayOfInterval({
      start: startOfMonth(monthDate),
      end:   endOfMonth(monthDate),
    }).filter((d) => weekdays.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);
  const dateKeys = lessonDates.map((d) => format(d, "yyyy-MM-dd"));

  /* ── Students ── */
  const { data: students = [] } = useQuery({
    queryKey: ["tj-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data: studs } = await supabase
        .from("students").select("id, user_id, student_id_number")
        .eq("group_id", groupId).is("deleted_at", null);
      const ids = (studs ?? []).map((s) => s.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase
        .from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
      return (studs ?? [])
        .map((s) => {
          const p = profs?.find((p) => p.user_id === s.user_id);
          return { ...s, first_name: p?.first_name ?? "", last_name: p?.last_name ?? "" };
        })
        .sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  /* ── Load attendance + comments ── */
  useEffect(() => {
    if (!groupId || !subjectId || !semesterId || !dateKeys.length) {
      setTopics({}); setAtt({}); setComments({}); return;
    }
    let cancelled = false;
    (async () => {
      const lessonIds = (scheduleLessons as any[]).map((l) => l.id);
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", dateKeys[0])
        .lte("lesson_date", dateKeys[dateKeys.length - 1]);
      if (cancelled) return;

      const tMap: Record<string, string> = {};
      (insts ?? []).forEach((i) => { if (i.topic) tMap[i.lesson_date] = i.topic; });
      setTopics(tMap);

      const instIds = (insts ?? []).map((i) => i.id);
      if (!instIds.length) { setAtt({}); setComments({}); return; }
      const { data: attRows } = await supabase
        .from("attendance")
        .select("student_id, status, notes, lesson_instance_id")
        .in("lesson_instance_id", instIds);
      const instById = Object.fromEntries((insts ?? []).map((i) => [i.id, i.lesson_date]));
      const aMap: Record<string, AttStatus> = {};
      const cMap: Record<string, string>   = {};
      (attRows ?? []).forEach((r: any) => {
        const d = instById[r.lesson_instance_id];
        if (d) {
          aMap[`${r.student_id}|${d}`] = r.status;
          if (r.notes) cMap[`${r.student_id}|${d}`] = r.notes;
        }
      });
      setAtt(aMap);
      setComments(cMap);
    })();
    return () => { cancelled = true; };
  }, [groupId, subjectId, semesterId, monthDate, scheduleLessons]);

  /* ── Helpers ── */
  const ensureInstance = async (date: string): Promise<string | null> => {
    const weekday = WEEKDAY_KEYS[new Date(date + "T00:00:00").getDay()];
    const matchLesson = (scheduleLessons as any[]).find((l) => l.weekday === weekday);
    const lessonId = matchLesson?.id ?? (scheduleLessons as any[])[0]?.id;
    if (!lessonId) return null;
    const { data: ex } = await supabase
      .from("lesson_instances").select("id")
      .eq("schedule_lesson_id", lessonId).eq("lesson_date", date).maybeSingle();
    if (ex) return ex.id;
    const { data, error } = await supabase
      .from("lesson_instances")
      .insert({ schedule_lesson_id: lessonId, lesson_date: date })
      .select("id").single();
    if (error) { toast.error(error.message); return null; }
    return data.id;
  };

  const setCell = async (studentId: string, date: string, status: AttStatus | null) => {
    const key = `${studentId}|${date}`;
    setAtt((prev) => {
      const n = { ...prev };
      if (status) n[key] = status; else delete n[key];
      return n;
    });
    setSavingKey(key);
    const instId = await ensureInstance(date);
    if (!instId) { setSavingKey(null); return; }
    if (status) {
      await supabase.from("attendance").upsert(
        { lesson_instance_id: instId, student_id: studentId, status, recorded_by: user?.id, notes: comments[key] ?? null },
        { onConflict: "lesson_instance_id,student_id" }
      );
    } else {
      await supabase.from("attendance").delete()
        .eq("lesson_instance_id", instId).eq("student_id", studentId);
    }
    setSavingKey(null);
    setSavedKey(key);
    setTimeout(() => setSavedKey((k) => (k === key ? null : k)), 1000);
  };

  const saveComment = async (studentId: string, date: string, note: string) => {
    const key = `${studentId}|${date}`;
    setComments((prev) => ({ ...prev, [key]: note }));
    const instId = await ensureInstance(date);
    if (!instId) return;
    const status = att[key];
    if (!status) return;
    await supabase.from("attendance").upsert(
      { lesson_instance_id: instId, student_id: studentId, status, notes: note || null, recorded_by: user?.id },
      { onConflict: "lesson_instance_id,student_id" }
    );
  };

  const cycle = (studentId: string, date: string) => {
    const key = `${studentId}|${date}`;
    const cur  = att[key] ?? null;
    const idx  = STATUS_CYCLE.indexOf(cur);
    setCell(studentId, date, STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length]);
  };

  const saveTopic = async (date: string, topic: string) => {
    const instId = await ensureInstance(date);
    if (!instId) return;
    await supabase.from("lesson_instances").update({ topic: topic || null }).eq("id", instId);
  };

  /* ── Keyboard nav ── */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!focus) return;
    const sIdx = (students as any[]).findIndex((s) => s.id === focus.studentId);
    const dIdx = dateKeys.indexOf(focus.date);
    if (sIdx < 0 || dIdx < 0) return;
    const move = (ds: number, dd: number) => {
      const ns = Math.max(0, Math.min((students as any[]).length - 1, sIdx + ds));
      const nd = Math.max(0, Math.min(dateKeys.length - 1, dIdx + dd));
      setFocus({ studentId: (students as any[])[ns].id, date: dateKeys[nd] });
      e.preventDefault();
    };
    if      (e.key === "ArrowUp")    move(-1, 0);
    else if (e.key === "ArrowDown")  move(1, 0);
    else if (e.key === "ArrowLeft")  move(0, -1);
    else if (e.key === "ArrowRight") move(0, 1);
    else if (e.key === " " || e.key === "Enter") { cycle(focus.studentId, focus.date); e.preventDefault(); }
    else if (e.key === "Backspace" || e.key === "Delete") { setCell(focus.studentId, focus.date, null); e.preventDefault(); }
    else if (KEY_MAP[e.key.toLowerCase()]) { setCell(focus.studentId, focus.date, KEY_MAP[e.key.toLowerCase()]); e.preventDefault(); }
  };

  /* ── Stats ── */
  const stats = useMemo(() => {
    const out: Record<string, { p: number; a: number; l: number; e: number; pct: number }> = {};
    (students as any[]).forEach((s) => {
      let p = 0, a = 0, l = 0, ex = 0;
      dateKeys.forEach((d) => {
        const v = att[`${s.id}|${d}`];
        if (v === "present") p++;
        else if (v === "absent") a++;
        else if (v === "late") l++;
        else if (v === "excused") ex++;
      });
      const total = p + a + l + ex;
      out[s.id] = { p, a, l, e: ex, pct: total ? Math.round(((p + l + ex) / total) * 100) : 0 };
    });
    return out;
  }, [students, dateKeys, att]);

  /* ══════════════════════════ RENDER ══════════════════════════ */
  return (
    <div className="space-y-4" onKeyDown={onKey} tabIndex={0} style={{ outline: "none" }}>

      {/* ── Header ── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Журнали электронӣ
          </p>
          <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Иштироки донишҷӯёнро бо як клик қайд кунед — захира худкор иҷро мешавад
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Load selector */}
          <Select value={loadId} onValueChange={setLoadId}>
            <SelectTrigger
              className="h-9 w-[260px] text-[12px] font-semibold"
              style={{
                background: "hsl(var(--card))", border: "1px solid hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}
            >
              <SelectValue placeholder="Гурӯҳ ва фан" />
            </SelectTrigger>
            <SelectContent>
              {(loads as any[]).map((l) => (
                <SelectItem key={l.id} value={l.id} className="text-[12px]">
                  {l.group?.name} · {l.subject?.name_tg}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Month nav */}
          <div
            className="flex items-center rounded-xl overflow-hidden"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
          >
            <button
              onClick={() => setMonthDate((d) => subMonths(d, 1))}
              className="h-9 w-9 flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] px-2 text-center text-[12px] font-bold tabular-nums"
              style={{ color: "hsl(var(--foreground))" }}>
              {format(monthDate, "LLLL yyyy")}
            </span>
            <button
              onClick={() => setMonthDate((d) => addMonths(d, 1))}
              className="h-9 w-9 flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={() => setMonthDate(new Date())}
            className="h-9 px-3 rounded-xl text-[11px] font-bold transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}
          >
            Имрӯз
          </button>
        </div>
      </div>

      {/* ── Legend strip ── */}
      <div
        className="flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5 text-[11px]"
        style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      >
        {(Object.keys(STATUS_META) as AttStatus[]).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span
              className="h-5 w-5 rounded-md flex items-center justify-center"
              style={{ background: STATUS_META[s].bg, color: STATUS_META[s].text }}
            >
              {STATUS_META[s].icon}
            </span>
            <span style={{ color: "hsl(var(--muted-foreground))" }}>
              {STATUS_META[s].label}
            </span>
          </span>
        ))}
        <span className="ml-auto flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          <Info className="h-3.5 w-3.5" />
          <kbd className="rounded border px-1 text-[9px] font-mono"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--accent))" }}>P</kbd>
          <kbd className="rounded border px-1 text-[9px] font-mono"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--accent))" }}>A</kbd>
          <kbd className="rounded border px-1 text-[9px] font-mono"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--accent))" }}>L</kbd>
          <kbd className="rounded border px-1 text-[9px] font-mono"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--accent))" }}>E</kbd>
          <span className="hidden sm:inline ml-1">· ←↑→↓ ҳаракат</span>
        </span>
      </div>

      {/* ── Empty states ── */}
      {!loadId ? (
        <EmptyState icon={BookOpen} title="Фан ва гурӯҳро интихоб кунед" hint="Аз рӯйхати болотарин дарси худро интихоб кунед." />
      ) : !(students as any[]).length ? (
        <EmptyState icon={Users} title="Гурӯҳ донишҷӯ надорад" hint="Дар ин гурӯҳ ягон донишҷӯи фаъол сабт нашудааст." />
      ) : !dateKeys.length ? (
        <EmptyState icon={BookOpen} title="Дар ин моҳ дарс нест" hint="Барои моҳи дигар гузаред ё ҷадвалро тафтиш кунед." />
      ) : (
        <>
          {/* ── Desktop table ── */}
          <div
            className="hidden md:block overflow-hidden rounded-xl"
            style={{ border: "1px solid hsl(var(--border))" }}
          >
            <div className="relative overflow-auto" style={{ maxHeight: "65vh" }}>
              <table className="w-full border-separate border-spacing-0 text-sm">
                {/* ── Sticky header ── */}
                <thead>
                  <tr>
                    {/* Student column header */}
                    <th
                      className="sticky left-0 top-0 z-30 min-w-[220px] px-4 py-3 text-left text-[10px] font-black uppercase tracking-wider"
                      style={{
                        borderBottom: "1px solid hsl(var(--border))",
                        borderRight:  "1px solid hsl(var(--border))",
                        background: "hsl(var(--card))",
                        color: "hsl(var(--muted-foreground))",
                      }}
                    >
                      Донишҷӯ
                    </th>

                    {/* Date columns */}
                    {lessonDates.map((d) => {
                      const k = format(d, "yyyy-MM-dd");
                      const isToday = format(new Date(), "yyyy-MM-dd") === k;
                      return (
                        <th
                          key={k}
                          className="sticky top-0 z-20 min-w-[56px] px-1 py-2 text-center"
                          style={{
                            borderBottom: "1px solid hsl(var(--border))",
                            borderRight:  "1px solid hsl(var(--border))",
                            background: isToday
                              ? "hsl(239 84% 60% / 0.08)"
                              : "hsl(var(--card))",
                          }}
                        >
                          <div className="text-[9px] font-bold uppercase"
                            style={{ color: isToday ? "hsl(239 84% 50%)" : "hsl(var(--muted-foreground))" }}>
                            {format(d, "EEE")}
                          </div>
                          <div className="text-[13px] font-black tabular-nums"
                            style={{ color: isToday ? "hsl(239 84% 50%)" : "hsl(var(--foreground))" }}>
                            {format(d, "d")}
                          </div>
                          {/* Topic dot */}
                          {topics[k] && (
                            <div
                              className="mx-auto mt-0.5 h-1.5 w-1.5 rounded-full"
                              style={{ background: "hsl(239 84% 60%)" }}
                              title={topics[k]}
                            />
                          )}
                          {/* Inline topic input */}
                          <input
                            defaultValue={topics[k] ?? ""}
                            placeholder="Мавзӯ..."
                            className="mt-1 w-full rounded-md px-1.5 py-0.5 text-[9px] font-medium text-center transition-all"
                            style={{
                              background: "transparent",
                              border: "1px solid transparent",
                              color: "hsl(var(--muted-foreground))",
                              outline: "none",
                            }}
                            onFocus={(e) => {
                              e.currentTarget.style.background = "hsl(var(--accent))";
                              e.currentTarget.style.border = "1px solid hsl(var(--border))";
                            }}
                            onBlur={(e) => {
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.border = "1px solid transparent";
                              const v = e.target.value.trim();
                              setTopics((p) => ({ ...p, [k]: v }));
                              saveTopic(k, v);
                            }}
                          />
                        </th>
                      );
                    })}

                    {/* Stats column */}
                    <th
                      className="sticky right-0 top-0 z-30 min-w-[72px] px-2 py-3 text-center text-[10px] font-black uppercase tracking-wider"
                      style={{
                        borderBottom: "1px solid hsl(var(--border))",
                        borderLeft:   "1px solid hsl(var(--border))",
                        background: "hsl(var(--card))",
                        color: "hsl(var(--muted-foreground))",
                      }}
                    >
                      %
                    </th>
                  </tr>
                </thead>

                {/* ── Rows ── */}
                <tbody>
                  {(students as any[]).map((s, idx) => (
                    <tr key={s.id} className="group">
                      {/* Student name (sticky left) */}
                      <th
                        className="sticky left-0 z-10 px-4 py-2.5 text-left transition-colors group-hover:brightness-95"
                        style={{
                          borderBottom: "1px solid hsl(var(--border))",
                          borderRight:  "1px solid hsl(var(--border))",
                          background: "hsl(var(--card))",
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 text-[10px] tabular-nums"
                            style={{ color: "hsl(var(--muted-foreground))" }}>
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[12px] font-semibold"
                              style={{ color: "hsl(var(--foreground))" }}>
                              {s.last_name} {s.first_name}
                            </div>
                            <div className="text-[9px] font-mono"
                              style={{ color: "hsl(var(--muted-foreground))" }}>
                              {s.student_id_number}
                            </div>
                          </div>
                        </div>
                      </th>

                      {/* Attendance cells */}
                      {dateKeys.map((d) => {
                        const key   = `${s.id}|${d}`;
                        const v     = att[key];
                        const note  = comments[key] ?? "";
                        const meta  = v ? STATUS_META[v] : null;
                        const isFocus = focus?.studentId === s.id && focus?.date === d;
                        const saving  = savingKey === key;
                        const saved   = savedKey  === key;

                        return (
                          <td
                            key={d}
                            className="p-0"
                            style={{ borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))" }}
                          >
                            <div
                              className="relative flex h-11 w-full items-center justify-center"
                              style={{
                                background: meta ? meta.bg : "transparent",
                                outline: isFocus ? "2px solid hsl(239 84% 60%)" : "none",
                                outlineOffset: "-2px",
                              }}
                            >
                              {/* Main click — cycle status */}
                              <button
                                onClick={() => { setFocus({ studentId: s.id, date: d }); cycle(s.id, d); }}
                                onFocus={() => setFocus({ studentId: s.id, date: d })}
                                className="absolute inset-0 flex items-center justify-center transition-opacity hover:opacity-80"
                                title={meta?.label ?? "Клик барои тағйир"}
                              >
                                {saving ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
                                ) : saved && !meta ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 opacity-40" style={{ color: "hsl(160 70% 36%)" }} />
                                ) : meta ? (
                                  <span style={{ color: meta.text }}>{meta.icon}</span>
                                ) : (
                                  <span className="text-[10px] font-light" style={{ color: "hsl(var(--muted-foreground))" }}>·</span>
                                )}
                              </button>

                              {/* Comment icon — visible on hover or if note exists */}
                              <Popover
                                open={openComment === key}
                                onOpenChange={(o) => {
                                  setOpenComment(o ? key : null);
                                  if (o) setTimeout(() => commentInputRef.current?.focus(), 50);
                                }}
                              >
                                <PopoverTrigger asChild>
                                  <button
                                    onClick={(e) => e.stopPropagation()}
                                    className={cn(
                                      "absolute bottom-0.5 right-0.5 h-4 w-4 flex items-center justify-center rounded transition-opacity z-10",
                                      note ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                                    )}
                                    style={{ color: note ? "hsl(239 84% 50%)" : "hsl(var(--muted-foreground))" }}
                                    title="Изоҳ"
                                  >
                                    <MessageSquare style={{ width: 10, height: 10 }} strokeWidth={2.5} />
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent
                                  className="w-64 p-3"
                                  side="top"
                                  style={{
                                    background: "hsl(var(--card))",
                                    border: "1px solid hsl(var(--border))",
                                    boxShadow: "0 8px 24px hsl(0 0% 0% / 0.10)",
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <p className="text-[10px] font-black uppercase tracking-widest mb-2"
                                    style={{ color: "hsl(var(--muted-foreground))" }}>
                                    Изоҳ — {s.last_name} {s.first_name}
                                  </p>
                                  <textarea
                                    ref={commentInputRef}
                                    rows={3}
                                    placeholder="Изоҳ нависед..."
                                    defaultValue={note}
                                    className="w-full resize-none rounded-lg px-2.5 py-2 text-[12px] outline-none transition-all"
                                    style={{
                                      background: "hsl(var(--accent))",
                                      border: "1px solid hsl(var(--border))",
                                      color: "hsl(var(--foreground))",
                                    }}
                                    onBlur={(e) => {
                                      saveComment(s.id, d, e.target.value.trim());
                                      setOpenComment(null);
                                    }}
                                  />
                                  <p className="mt-1.5 text-[9px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                                    Blur → худкор захира мешавад
                                  </p>
                                </PopoverContent>
                              </Popover>
                            </div>
                          </td>
                        );
                      })}

                      {/* Attendance % (sticky right) */}
                      <td
                        className="sticky right-0 z-10 px-2 py-2.5 text-center transition-colors group-hover:brightness-95"
                        style={{
                          borderBottom: "1px solid hsl(var(--border))",
                          borderLeft:   "1px solid hsl(var(--border))",
                          background: "hsl(var(--card))",
                        }}
                      >
                        {stats[s.id] && (
                          <span
                            className="inline-flex items-center justify-center h-7 px-2 rounded-lg text-[11px] font-bold tabular-nums"
                            style={{
                              background:
                                stats[s.id].pct >= 75
                                  ? "hsl(160 70% 36% / 0.12)"
                                  : stats[s.id].pct >= 50
                                  ? "hsl(38 90% 50% / 0.12)"
                                  : "hsl(346 78% 52% / 0.12)",
                              color:
                                stats[s.id].pct >= 75
                                  ? "hsl(160 70% 26%)"
                                  : stats[s.id].pct >= 50
                                  ? "hsl(38 90% 32%)"
                                  : "hsl(346 78% 38%)",
                            }}
                          >
                            {stats[s.id].pct}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer hint */}
            <div
              className="flex items-center justify-between px-4 py-2 text-[10px]"
              style={{
                borderTop: "1px solid hsl(var(--border))",
                background: "hsl(var(--card))",
                color: "hsl(var(--muted-foreground))",
              }}
            >
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3 w-3" />
                Тағйирот худкор захира мешавад
              </span>
              <span className="hidden sm:block">
                Клик: давр · Backspace: тоза · 💬: изоҳ · ←↑→↓: ҳаракат
              </span>
            </div>
          </div>

          {/* ── Mobile card view ── */}
          <div className="md:hidden space-y-3">
            {(students as any[]).map((s, idx) => {
              const st = stats[s.id] ?? { p: 0, a: 0, l: 0, e: 0, pct: 0 };
              return (
                <div
                  key={s.id}
                  className="rounded-xl overflow-hidden"
                  style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}
                >
                  {/* Student header */}
                  <div
                    className="flex items-center justify-between px-4 py-3"
                    style={{ borderBottom: "1px solid hsl(var(--border))" }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                          {s.last_name} {s.first_name}
                        </p>
                        <p className="text-[9px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {s.student_id_number}
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-[12px] font-bold px-2.5 py-1 rounded-lg"
                      style={{
                        background: st.pct >= 75 ? "hsl(160 70% 36% / 0.12)" : st.pct >= 50 ? "hsl(38 90% 50% / 0.12)" : "hsl(346 78% 52% / 0.12)",
                        color: st.pct >= 75 ? "hsl(160 70% 26%)" : st.pct >= 50 ? "hsl(38 90% 32%)" : "hsl(346 78% 38%)",
                      }}
                    >
                      {st.pct}%
                    </span>
                  </div>

                  {/* Date cells in wrapping grid */}
                  <div className="p-3 flex flex-wrap gap-1.5">
                    {dateKeys.map((d) => {
                      const key  = `${s.id}|${d}`;
                      const v    = att[key];
                      const meta = v ? STATUS_META[v] : null;
                      return (
                        <button
                          key={d}
                          onClick={() => cycle(s.id, d)}
                          className="flex flex-col items-center justify-center w-10 h-10 rounded-lg text-center transition-all active:scale-95"
                          style={{
                            background: meta ? meta.bg : "hsl(var(--accent))",
                            border: "1px solid hsl(var(--border))",
                          }}
                          title={`${format(new Date(d), "d MMM")} — ${meta?.label ?? "Қайд нашудааст"}`}
                        >
                          <span className="text-[8px] font-bold" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {format(new Date(d), "d")}
                          </span>
                          {meta ? (
                            <span style={{ color: meta.text }}>{meta.icon}</span>
                          ) : (
                            <span className="text-[8px]" style={{ color: "hsl(var(--muted-foreground))" }}>·</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Stats row */}
                  <div
                    className="flex items-center gap-3 px-3 pb-3 text-[10px] font-semibold"
                  >
                    {[
                      { label: "Ҳ", val: st.p, color: "hsl(160 70% 26%)" },
                      { label: "Ғ", val: st.a, color: "hsl(346 78% 38%)" },
                      { label: "Д", val: st.l, color: "hsl(38 90% 32%)" },
                      { label: "У", val: st.e, color: "hsl(217 80% 36%)" },
                    ].map((item) => (
                      <span key={item.label} className="flex items-center gap-1">
                        <span style={{ color: "hsl(var(--muted-foreground))" }}>{item.label}:</span>
                        <span style={{ color: item.color }}>{item.val}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ── Empty state helper ── */
function EmptyState({ icon: Icon, title, hint }: { icon: any; title: string; hint: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-xl py-20 text-center"
      style={{ border: "1px dashed hsl(var(--border))", background: "hsl(var(--card))" }}
    >
      <Icon className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
      <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</p>
      <p className="max-w-sm text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{hint}</p>
    </div>
  );
}
