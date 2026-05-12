import { useEffect, useMemo, useRef, useState, KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";
import {
  ChevronLeft, ChevronRight, MessageSquare, Check, X,
  Clock, AlertCircle, CheckCircle2, Loader2, Info, Calendar,
  Edit3, Trash2, Lock, Save
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AttStatus = Database["public"]["Enums"]["attendance_status"];

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/* ── Status config matching the premium image ──────────────── */
const STATUS_META: Record<AttStatus, {
  label: string; short: string;
  color: string; bg: string;
}> = {
  present: {
    label: "On time", short: "Ҳ",
    color: "hsl(142 71% 45%)", bg: "hsl(142 71% 95%)",
  },
  absent: {
    label: "Absent", short: "Ғ",
    color: "hsl(0 84% 60%)", bg: "hsl(0 84% 95%)",
  },
  late: {
    label: "Late", short: "Д",
    color: "hsl(38 92% 50%)", bg: "hsl(38 92% 95%)",
  },
  excused: {
    label: "Excused", short: "У",
    color: "hsl(217 91% 60%)", bg: "hsl(217 91% 95%)",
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
  const [openComment, setOpenComment] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [isSaving, setIsSaving]     = useState(false);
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
        .from("profiles").select("user_id, first_name, last_name, avatar_url").in("user_id", ids);
      return (studs ?? [])
        .map((s) => {
          const p = profs?.find((p) => p.user_id === s.user_id);
          return { 
            ...s, 
            first_name: p?.first_name ?? "", 
            last_name: p?.last_name ?? "",
            avatar_url: p?.avatar_url
          };
        })
        .sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  const filteredStudents = useMemo(() => {
    if (!userSearch) return students;
    const s = userSearch.toLowerCase();
    return (students as any[]).filter(st => 
      st.first_name.toLowerCase().includes(s) || 
      st.last_name.toLowerCase().includes(s) ||
      st.student_id_number.toLowerCase().includes(s)
    );
  }, [students, userSearch]);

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

  const isToday = (date: string) => date === format(new Date(), "yyyy-MM-dd");

  const setCell = (studentId: string, date: string, status: AttStatus | null) => {
    if (!isToday(date)) {
      toast.error("Шумо танҳо дарси имрӯзаро ислоҳ карда метавонед");
      return;
    }
    const key = `${studentId}|${date}`;
    setAtt((prev) => {
      const n = { ...prev };
      if (status) n[key] = status; else delete n[key];
      return n;
    });
  };

  const saveComment = (studentId: string, date: string, note: string) => {
    if (!isToday(date)) return;
    const key = `${studentId}|${date}`;
    setComments((prev) => ({ ...prev, [key]: note }));
    if (!att[key]) setAtt(prev => ({ ...prev, [key]: "present" }));
  };

  const cycle = (studentId: string, date: string) => {
    const key = `${studentId}|${date}`;
    const cur  = att[key] ?? null;
    const idx  = STATUS_CYCLE.indexOf(cur);
    setCell(studentId, date, STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length]);
  };


  const saveAllToday = async () => {
    const today = format(new Date(), "yyyy-MM-dd");
    if (!lessonDates.some(d => format(d, "yyyy-MM-dd") === today)) {
      toast.error("Имрӯз рӯзи дарсии шумо нест");
      return;
    }
    
    setIsSaving(true);
    try {
      const instId = await ensureInstance(today);
      if (!instId) throw new Error("Could not create lesson instance");

      // 1) Update Topic
      await supabase.from("lesson_instances").update({ topic: topics[today] || null }).eq("id", instId);

      // 2) Update Attendance for all students
      const rows = students.map(s => ({
        lesson_instance_id: instId,
        student_id: s.id,
        status: att[`${s.id}|${today}`] || "present",
        notes: comments[`${s.id}|${today}`] || null,
        recorded_by: user?.id
      }));

      await supabase.from("attendance").upsert(rows, { onConflict: "lesson_instance_id,student_id" });
      toast.success("Маълумот бомуваффақият захира шуд");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsSaving(false);
    }
  };

  /* ── Keyboard nav ── */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!focus) return;
    const sIdx = (filteredStudents as any[]).findIndex((s) => s.id === focus.studentId);
    const dIdx = dateKeys.indexOf(focus.date);
    if (sIdx < 0 || dIdx < 0) return;
    const move = (ds: number, dd: number) => {
      const ns = Math.max(0, Math.min((filteredStudents as any[]).length - 1, sIdx + ds));
      const nd = Math.max(0, Math.min(dateKeys.length - 1, dIdx + dd));
      setFocus({ studentId: (filteredStudents as any[])[ns].id, date: dateKeys[nd] });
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

  const globalStats = useMemo(() => {
    let p = 0, a = 0, l = 0, total = 0;
    Object.values(att).forEach(v => {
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

  const initials = (last?: string, first?: string) => 
    `${(last || "").charAt(0)}${(first || "").charAt(0)}`.toUpperCase();

  /* ══════════════════════════ RENDER ══════════════════════════ */
  return (
    <div className="min-h-screen bg-[#fcfcfd] p-4 md:p-6 lg:p-8 space-y-8" onKeyDown={onKey} tabIndex={0} style={{ outline: "none" }}>
      

      {/* ── Filter Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-full p-1 shadow-sm">
            <button 
              onClick={() => setMonthDate(subMonths(monthDate, 1))}
              className="p-2 hover:bg-slate-50 rounded-full transition-colors text-slate-400"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center h-8 px-4 rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/10 cursor-pointer">
              <Calendar className="w-4 h-4 mr-2 opacity-70" />
              <span className="text-xs font-bold tabular-nums">
                {format(monthDate, "MMMM yyyy")}
              </span>
            </div>
            <button 
              onClick={() => setMonthDate(addMonths(monthDate, 1))}
              className="p-2 hover:bg-slate-50 rounded-full transition-colors text-slate-400"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Select value={loadId} onValueChange={setLoadId}>
            <SelectTrigger className="h-10 px-4 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 min-w-[200px]">
              <SelectValue placeholder="Course & Group" />
            </SelectTrigger>
            <SelectContent>
              {(loads as any[]).map((l) => (
                <SelectItem key={l.id} value={l.id} className="text-xs">
                  {l.group?.name} · {l.subject?.name_tg}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-6">
           <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                <span className="text-xs font-bold text-slate-500">Holiday</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span className="text-xs font-bold text-slate-500">On time {globalStats.p}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                <span className="text-xs font-bold text-slate-500">Late {globalStats.l}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <span className="text-xs font-bold text-slate-500">Absent {globalStats.a}%</span>
              </div>
           </div>
           
           <button 
             onClick={saveAllToday}
             disabled={isSaving}
             className="flex items-center gap-2 h-10 px-6 rounded-full bg-primary text-white shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-50"
           >
             {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
             <span className="text-xs font-bold uppercase tracking-wider">Save Today</span>
           </button>
        </div>
      </div>

      {/* ── Table Container ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="sticky left-0 z-40 bg-slate-50 border-b border-r border-slate-200 p-4 text-left min-w-[250px]">
                   <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Student Name</span>
                </th>
                
                {lessonDates.map((date) => {
                  const k = format(date, "yyyy-MM-dd");
                  return (
                    <th key={k} className="bg-slate-50 border-b border-r border-slate-200 p-4 min-w-[140px] text-center">
                       <p className="text-xs font-bold text-slate-900">{format(date, "d MMM")}</p>
                       <p className="text-[10px] text-slate-400 font-medium">{format(date, "EEEE")}</p>
                       
                       <div className="mt-2">
                         {isToday(k) ? (
                           <textarea 
                             placeholder="Мавзӯъ..."
                             className="w-full text-[10px] font-medium bg-white border border-slate-200 rounded p-1.5 outline-none focus:ring-2 focus:ring-primary/20 resize-none h-12"
                             value={topics[k] || ""}
                             onChange={(e) => setTopics(p => ({ ...p, [k]: e.target.value }))}
                           />
                         ) : (
                           <div className="flex items-center justify-center gap-1 opacity-60">
                             <p className="text-[9px] text-slate-400 italic line-clamp-1">
                               {topics[k] || "No topic"}
                             </p>
                             <Lock className="w-2.5 h-2.5 text-slate-300" />
                           </div>
                         )}
                       </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            
            <tbody>
              {filteredStudents.map((student) => (
                <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="sticky left-0 z-30 bg-white border-b border-r border-slate-200 p-4">
                     <div className="flex items-center gap-3">
                        <Avatar className="w-8 h-8 rounded-lg">
                          <AvatarImage src={student.avatar_url} />
                          <AvatarFallback className="bg-slate-100 text-slate-400 text-xs font-bold">
                            {initials(student.last_name, student.first_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-xs font-bold text-slate-900">{student.last_name} {student.first_name}</p>
                          <p className="text-[10px] text-slate-400">{student.student_id_number}</p>
                        </div>
                     </div>
                  </td>
                  
                  {dateKeys.map((date) => {
                    const key = `${student.id}|${date}`;
                    const status = att[key];
                    const note = comments[key];
                    const meta = status ? STATUS_META[status] : null;
                    const isFocus = focus?.studentId === student.id && focus?.date === date;

                    return (
                      <td 
                        key={date} 
                        className={cn(
                          "border-b border-r border-slate-200 p-0 relative group/cell",
                          isFocus && "bg-primary/5"
                        )}
                      >
                         <div 
                           className={cn(
                             "w-full h-16 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all",
                             !isToday(date) && "cursor-default"
                           )}
                           onClick={() => { 
                             if (isToday(date)) {
                               setFocus({ studentId: student.id, date }); 
                               cycle(student.id, date); 
                             }
                           }}
                         >
                            {status ? (
                              <div 
                                className="px-2 py-1 rounded-md text-[11px] font-bold"
                                style={{ color: meta?.color, backgroundColor: meta?.bg }}
                              >
                                {meta?.label}
                              </div>
                            ) : (
                              <span className="text-slate-300 text-xs">---</span>
                            )}
                            
                            {note && (
                              <p className="text-[9px] text-slate-400 font-medium px-2 truncate max-w-full italic">
                                "{note}"
                              </p>
                            )}

                            {/* Comment Trigger */}
                            {isToday(date) && (
                              <Popover 
                                open={openComment === key}
                                onOpenChange={(o) => {
                                  setOpenComment(o ? key : null);
                                  if (o) setTimeout(() => commentInputRef.current?.focus(), 50);
                                }}
                              >
                                <PopoverTrigger asChild>
                                  <button 
                                    className={cn(
                                      "absolute top-1 right-1 p-1 rounded hover:bg-slate-100 text-slate-400 transition-all",
                                      note ? "opacity-100" : "opacity-0 group-hover/cell:opacity-100"
                                    )}
                                    onClick={(e) => { e.stopPropagation(); setOpenComment(key); }}
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent className="p-3 w-64 rounded-lg shadow-xl border-slate-200">
                                   <textarea 
                                     ref={commentInputRef}
                                     className="w-full h-20 p-2 text-xs border rounded-md focus:ring-2 focus:ring-primary/20 outline-none resize-none"
                                     placeholder="Изоҳ..."
                                     defaultValue={note}
                                     onBlur={(e) => {
                                       const v = e.target.value.trim();
                                       saveComment(student.id, date, v);
                                       setOpenComment(null);
                                     }}
                                   />
                                </PopoverContent>
                              </Popover>
                            )}
                         </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
    </div>
  );
}
