import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  addMonths, subMonths,
} from "date-fns";
import {
  ChevronLeft, ChevronRight, Calendar, BookOpen,
  Lock, Users2, TrendingUp,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, initials } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

const STATUS_META = {
  present: { label: "Ҳозир", short: "Ҳ", color: "hsl(142 71% 38%)", bg: "hsl(142 71% 95%)" },
  absent:  { label: "Ғоиб",  short: "Ғ", color: "hsl(0 84% 55%)",   bg: "hsl(0 84% 96%)"   },
  late:    { label: "Дер",   short: "Д", color: "hsl(38 92% 44%)",   bg: "hsl(38 92% 95%)"  },
  excused: { label: "Узр",   short: "У", color: "hsl(217 91% 55%)",  bg: "hsl(217 91% 95%)" },
} as const;

type AttStatus = keyof typeof STATUS_META;

export default function HodJournalsPage() {
  const { roles } = useAuth();
  const departmentId = roles.find((r) => r.role === "head_of_department")?.department_id;

  const [monthDate, setMonthDate] = useState(new Date());
  const [teacherId, setTeacherId] = useState("");
  const [loadId, setLoadId]       = useState("");

  /* ── Active semester ── */
  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () =>
      (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  /* ── Department teachers ── */
  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-journal-teachers", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: urRows } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("department_id", departmentId!)
        .eq("role", "teacher")
        .is("revoked_at", null);
      const userIds = (urRows ?? []).map((r: any) => r.user_id).filter(Boolean);
      if (!userIds.length) return [];
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", userIds);
      return (profs ?? [])
        .map((p: any) => ({ user_id: p.user_id, name: `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
  });

  useEffect(() => {
    if (!teacherId && (teachers as any[]).length) setTeacherId((teachers as any[])[0].user_id);
  }, [teachers, teacherId]);

  /* ── Teacher loads ── */
  const { data: loads = [] } = useQuery({
    queryKey: ["hod-journal-loads", teacherId, semesterId],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, group:groups(id,name), subject:subjects(id,name_tg)")
        .eq("teacher_id", teacherId)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  useEffect(() => {
    if ((loads as any[]).length) setLoadId((loads as any[])[0].id);
    else setLoadId("");
  }, [loads]);

  const currentLoad = (loads as any[]).find((l) => l.id === loadId);
  const groupId   = currentLoad?.group?.id;
  const subjectId = currentLoad?.subject?.id;

  /* ── Schedule weekdays ── */
  const { data: scheduleLessons = [] } = useQuery({
    queryKey: ["hod-journal-sched", teacherId, semesterId, groupId, subjectId],
    enabled: !!teacherId && !!semesterId && !!groupId && !!subjectId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday")
        .eq("teacher_id", teacherId)
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId)
        .eq("subject_id", subjectId);
      return data ?? [];
    },
  });

  /* ── Lesson dates for the selected month ── */
  const lessonDates = useMemo(() => {
    if (!(scheduleLessons as any[]).length) return [];
    const weekdays = new Set((scheduleLessons as any[]).map((l: any) => l.weekday));
    return eachDayOfInterval({
      start: startOfMonth(monthDate),
      end:   endOfMonth(monthDate),
    }).filter((d) => weekdays.has(WEEKDAY_KEYS[d.getDay()]));
  }, [scheduleLessons, monthDate]);
  const dateKeys = lessonDates.map((d) => format(d, "yyyy-MM-dd"));

  /* ── Students ── */
  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["hod-journal-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data: studs } = await supabase
        .from("students")
        .select("id, user_id, student_id_number")
        .eq("group_id", groupId)
        .is("deleted_at", null);
      const ids = (studs ?? []).map((s: any) => s.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, avatar_url")
        .in("user_id", ids);
      return (studs ?? [])
        .map((s: any) => {
          const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
          return {
            ...s,
            first_name: p?.first_name ?? "",
            last_name:  p?.last_name  ?? "",
            avatar_url: p?.avatar_url,
          };
        })
        .sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  /* ── Attendance & topics ── */
  const monthKey = format(monthDate, "yyyy-MM");
  const { data: attData = { att: {} as Record<string, AttStatus>, topics: {} as Record<string, string> }, isLoading: attLoading } = useQuery({
    queryKey: ["hod-journal-att", teacherId, semesterId, groupId, subjectId, monthKey],
    enabled: !!groupId && !!subjectId && !!semesterId && !!teacherId && dateKeys.length > 0,
    queryFn: async () => {
      // Fetch schedule lesson IDs fresh (avoids stale closure)
      const { data: sched } = await supabase
        .from("schedule_lessons")
        .select("id")
        .eq("teacher_id", teacherId)
        .eq("semester_id", semesterId!)
        .eq("group_id", groupId)
        .eq("subject_id", subjectId);
      const lessonIds = (sched ?? []).map((l: any) => l.id);
      if (!lessonIds.length) return { att: {}, topics: {} };

      const from = dateKeys[0];
      const to   = dateKeys[dateKeys.length - 1];
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic")
        .in("schedule_lesson_id", lessonIds)
        .gte("lesson_date", from)
        .lte("lesson_date", to);

      const tMap: Record<string, string> = {};
      (insts ?? []).forEach((i: any) => { if (i.topic) tMap[i.lesson_date] = i.topic; });

      const instIds = (insts ?? []).map((i: any) => i.id);
      if (!instIds.length) return { att: {}, topics: tMap };

      const { data: attRows } = await supabase
        .from("attendance")
        .select("student_id, status, lesson_instance_id")
        .in("lesson_instance_id", instIds);
      const instById = Object.fromEntries((insts ?? []).map((i: any) => [i.id, i.lesson_date]));
      const aMap: Record<string, AttStatus> = {};
      (attRows ?? []).forEach((r: any) => {
        const d = instById[r.lesson_instance_id];
        if (d) aMap[`${r.student_id}|${d}`] = r.status;
      });
      return { att: aMap, topics: tMap };
    },
  });

  const { att, topics } = attData;

  /* ── Global stats ── */
  const globalStats = useMemo(() => {
    let p = 0, a = 0, l = 0, total = 0;
    Object.values(att).forEach((v) => {
      if (v === "present") p++;
      else if (v === "absent") a++;
      else if (v === "late") l++;
      total++;
    });
    if (!total) return { p: 0, a: 0, l: 0 };
    return {
      p: Math.round((p / total) * 100),
      a: Math.round((a / total) * 100),
      l: Math.round((l / total) * 100),
    };
  }, [att]);

  /* ── Per-student stats ── */
  const perStudentStats = useMemo(() => {
    const out: Record<string, { p: number; a: number; l: number; pct: number }> = {};
    (students as any[]).forEach((s) => {
      let p = 0, a = 0, l = 0, e = 0;
      dateKeys.forEach((d) => {
        const v = att[`${s.id}|${d}`];
        if (v === "present") p++;
        else if (v === "absent") a++;
        else if (v === "late") l++;
        else if (v === "excused") e++;
      });
      const total = p + a + l + e;
      out[s.id] = { p, a, l, pct: total ? Math.round(((p + l + e) / total) * 100) : 0 };
    });
    return out;
  }, [students, dateKeys, att]);

  const isLoading = studentsLoading || attLoading;

  /* ══════════════════════════ RENDER ══════════════════════════ */
  if (!departmentId) {
    return (
      <div className="premium-page">
        <div className="premium-page-narrow py-24 text-center text-slate-400 font-bold">
          Кафедра таъин нашудааст
        </div>
      </div>
    );
  }

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8 pb-20">

        {/* ── Header ── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-[2px] bg-indigo-500" />
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-indigo-500">
              Read-only Monitor
            </span>
          </div>
          <h1 className="text-5xl font-black text-slate-900 leading-none tracking-tighter">
            Журналҳои кафедра
          </h1>
          <p className="text-slate-400 font-bold mt-3 text-sm">
            Мониторинги ҳузурдошти омӯзгорони кафедра. Танҳо тамошо.
          </p>
        </div>

        {/* ── Controls Bar ── */}
        <div className="bg-white/70 backdrop-blur-xl border border-white/60 rounded-[28px] p-4 shadow-lg shadow-slate-100/50">
          <div className="flex flex-wrap items-center gap-3">
            {/* Month nav */}
            <div className="flex items-center gap-1 bg-slate-50 rounded-2xl p-1 border border-slate-100">
              <button
                onClick={() => setMonthDate(subMonths(monthDate, 1))}
                className="p-2 hover:bg-white rounded-xl transition-colors text-slate-400 hover:text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center h-9 px-4 rounded-xl bg-slate-900 text-white shadow-sm gap-1.5">
                <Calendar className="w-3.5 h-3.5 opacity-60" />
                <span className="text-[11px] font-black tabular-nums">
                  {format(monthDate, "MMMM yyyy")}
                </span>
              </div>
              <button
                onClick={() => setMonthDate(addMonths(monthDate, 1))}
                className="p-2 hover:bg-white rounded-xl transition-colors text-slate-400 hover:text-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Teacher select */}
            <Select value={teacherId} onValueChange={(v) => { setTeacherId(v); setLoadId(""); }}>
              <SelectTrigger className="h-11 px-4 rounded-2xl bg-slate-50 border-slate-100 text-xs font-bold text-slate-700 min-w-[200px] shadow-none">
                <SelectValue placeholder="Омӯзгорро интихоб кунед..." />
              </SelectTrigger>
              <SelectContent className="rounded-2xl shadow-2xl border-slate-100">
                {(teachers as any[]).map((t) => (
                  <SelectItem key={t.user_id} value={t.user_id} className="text-xs font-bold">
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Load select */}
            <Select value={loadId} onValueChange={setLoadId} disabled={!(loads as any[]).length}>
              <SelectTrigger className="h-11 px-4 rounded-2xl bg-slate-50 border-slate-100 text-xs font-bold text-slate-700 min-w-[230px] shadow-none">
                <SelectValue placeholder="Гурӯҳ ва фан..." />
              </SelectTrigger>
              <SelectContent className="rounded-2xl shadow-2xl border-slate-100">
                {(loads as any[]).map((l) => (
                  <SelectItem key={l.id} value={l.id} className="text-xs font-bold">
                    {l.group?.name} · {l.subject?.name_tg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Stats + read-only badge */}
            <div className="ml-auto flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                  Ҳозир {globalStats.p}%
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                  Дер {globalStats.l}%
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                  Ғоиб {globalStats.a}%
                </span>
              </div>
              <div className="flex items-center gap-1.5 bg-indigo-50 px-3 py-1.5 rounded-full border border-indigo-100">
                <Lock className="w-3 h-3 text-indigo-400" />
                <span className="text-[10px] font-black text-indigo-600 uppercase tracking-wider">
                  Танҳо тамошо
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Empty state ── */}
        {(!loadId || lessonDates.length === 0) && !isLoading && (
          <div className="bg-white rounded-[32px] border border-slate-100 p-24 text-center">
            <BookOpen className="h-14 w-14 text-slate-100 mx-auto mb-5" />
            <p className="text-slate-400 font-bold text-sm">
              {!loadId
                ? "Омӯзгор ва гурӯҳро интихоб кунед"
                : "Дар ин моҳ дарси расмӣ нест"}
            </p>
          </div>
        )}

        {/* ── Journal Grid ── */}
        {loadId && lessonDates.length > 0 && (
          <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {/* Student column header */}
                    <th className="sticky left-0 z-40 bg-slate-50/95 backdrop-blur-sm border-b border-r border-slate-100 p-4 text-left min-w-[260px]">
                      <div className="flex items-center gap-2">
                        <Users2 className="h-3.5 w-3.5 text-slate-400" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                          Донишҷӯ ({(students as any[]).length})
                        </span>
                      </div>
                    </th>

                    {/* Date columns */}
                    {lessonDates.map((date) => {
                      const k = format(date, "yyyy-MM-dd");
                      return (
                        <th
                          key={k}
                          className="bg-slate-50/95 border-b border-r border-slate-100 p-3 min-w-[110px] text-center"
                        >
                          <p className="text-[11px] font-black text-slate-900 tabular-nums">
                            {format(date, "d MMM")}
                          </p>
                          <p className="text-[9px] text-slate-400 font-bold mt-0.5 uppercase">
                            {format(date, "EEE")}
                          </p>
                          {topics[k] && (
                            <p className="text-[9px] text-indigo-500 font-bold mt-1.5 line-clamp-2 italic leading-tight">
                              {topics[k]}
                            </p>
                          )}
                        </th>
                      );
                    })}

                    {/* Attendance % column */}
                    <th className="bg-slate-50/95 border-b border-slate-100 p-3 min-w-[90px] text-center">
                      <div className="flex items-center justify-center gap-1">
                        <TrendingUp className="h-3 w-3 text-slate-400" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                          %
                        </span>
                      </div>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {isLoading
                    ? Array.from({ length: 8 }).map((_, i) => (
                        <tr key={i} className="border-b border-slate-50">
                          <td className="sticky left-0 bg-white border-r border-slate-100 p-4">
                            <div className="flex items-center gap-3">
                              <Skeleton className="w-8 h-8 rounded-xl" />
                              <div className="space-y-1.5">
                                <Skeleton className="h-3 w-32" />
                                <Skeleton className="h-2.5 w-20" />
                              </div>
                            </div>
                          </td>
                          {lessonDates.map((_, j) => (
                            <td key={j} className="border-r border-slate-50 p-0">
                              <div className="h-14 flex items-center justify-center">
                                <Skeleton className="h-6 w-8 rounded-lg" />
                              </div>
                            </td>
                          ))}
                          <td className="p-3">
                            <Skeleton className="h-7 w-12 rounded-xl mx-auto" />
                          </td>
                        </tr>
                      ))
                    : (students as any[]).map((student) => {
                        const s = perStudentStats[student.id] || { p: 0, a: 0, l: 0, pct: 0 };
                        return (
                          <tr
                            key={student.id}
                            className="hover:bg-slate-50/60 transition-colors"
                          >
                            {/* Student info */}
                            <td className="sticky left-0 z-30 bg-white border-b border-r border-slate-100 p-4">
                              <div className="flex items-center gap-3">
                                <Avatar className="w-9 h-9 rounded-xl flex-shrink-0">
                                  <AvatarImage src={student.avatar_url} />
                                  <AvatarFallback className="bg-indigo-50 text-indigo-600 text-[10px] font-black rounded-xl">
                                    {initials(student.last_name, student.first_name)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <p className="text-xs font-black text-slate-900 leading-tight truncate">
                                    {student.last_name} {student.first_name}
                                  </p>
                                  <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                                    {student.student_id_number}
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* Attendance cells — read only */}
                            {dateKeys.map((date) => {
                              const key    = `${student.id}|${date}`;
                              const status = att[key] as AttStatus | undefined;
                              const meta   = status ? STATUS_META[status] : null;
                              return (
                                <td
                                  key={date}
                                  className="border-b border-r border-slate-100 p-0"
                                >
                                  <div className="w-full h-14 flex items-center justify-center">
                                    {meta ? (
                                      <div
                                        className="px-2.5 py-1 rounded-lg text-[11px] font-black select-none"
                                        style={{ color: meta.color, backgroundColor: meta.bg }}
                                      >
                                        {meta.short}
                                      </div>
                                    ) : (
                                      <span className="text-slate-200 text-base select-none">·</span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}

                            {/* % column */}
                            <td className="border-b border-slate-100 p-3 text-center">
                              <div
                                className={cn(
                                  "inline-flex items-center justify-center h-8 w-14 rounded-xl text-xs font-black",
                                  s.pct >= 80
                                    ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                                    : s.pct >= 60
                                    ? "bg-amber-50 text-amber-600 border border-amber-100"
                                    : dateKeys.length === 0
                                    ? "bg-slate-50 text-slate-300 border border-slate-100"
                                    : "bg-rose-50 text-rose-600 border border-rose-100",
                                )}
                              >
                                {s.pct}%
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>

            {/* Legend footer */}
            <div className="border-t border-slate-50 p-4 flex items-center gap-6 flex-wrap bg-slate-50/30">
              {(Object.entries(STATUS_META) as [AttStatus, typeof STATUS_META[AttStatus]][]).map(([, meta]) => (
                <div key={meta.short} className="flex items-center gap-2">
                  <div
                    className="w-6 h-6 rounded-md text-[10px] font-black flex items-center justify-center"
                    style={{ color: meta.color, backgroundColor: meta.bg }}
                  >
                    {meta.short}
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">{meta.label}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 ml-auto">
                <Lock className="w-3 h-3 text-slate-300" />
                <span className="text-[10px] font-bold text-slate-400">
                  Маълумот аз журнали омӯзгор
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
