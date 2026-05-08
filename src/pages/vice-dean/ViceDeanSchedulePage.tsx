import { confirmDialog } from "@/lib/confirmDialog";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  CalendarDays, Filter, Pencil, Trash2, Plus,
  CheckCircle2, AlertTriangle, Loader2, Sparkles,
  Search, BookOpen, UserCheck, MapPin, Clock, ArrowUpRight
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];
const DAY_NAMES: Record<WeekdayKey, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const KIND_STYLE: Record<string, string> = {
  lecture: "bg-indigo-50/50 text-indigo-700 border-indigo-200/50 hover:bg-indigo-100/50",
  seminar: "bg-primary/10 text-primary border-primary/20 hover:bg-primary/15",
  lab: "bg-emerald-50/50 text-emerald-700 border-emerald-200/50 hover:bg-emerald-100/50",
  consultation: "bg-slate-50/50 text-slate-700 border-slate-200/50 hover:bg-slate-100/50",
};
const KIND_LABEL: Record<string, string> = {
  lecture: "Маъруза", seminar: "Семинар", lab: "Лаборатория", consultation: "Консультация",
};

export default function ViceDeanSchedulePage() {
  const [groupFilter, setGroupFilter] = useState<string>("");
  const [editing, setEditing] = useState<any | null>(null);

  const { data: myFacultyId } = useQuery({
    queryKey: ["my-vice-dean-faculty-id"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u?.user) return null;
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role, faculty_id")
        .eq("user_id", u.user.id)
        .is("revoked_at", null);
      const vdRole = (roles ?? []).find((r: any) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;
      return vdRole ?? null;
    },
  });

  const { data: faculty } = useQuery({
    queryKey: ["my-faculty-info-vd", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").eq("id", myFacultyId).maybeSingle();
      return data;
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });
  const semesterId = (semesters[0] as any)?.id;

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-by-faculty-vd", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, code, name, course, faculty_id").is("deleted_at", null).eq("is_active", true).eq("faculty_id", myFacultyId).order("name");
      return data ?? [];
    },
  });

  const { data: timeSlots = [] } = useQuery({
    queryKey: ["time-slots-all"],
    queryFn: async () => {
      const { data } = await supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number");
      return data ?? [];
    },
  });

  const { data: lessons = [], refetch: refetchLessons } = useQuery({
    queryKey: ["sched-lessons-vd-premium", semesterId, groupFilter, myFacultyId, (groups as any[]).length],
    enabled: !!semesterId && !!myFacultyId,
    queryFn: async () => {
      let q = supabase
        .from("schedule_lessons")
        .select("id, weekday, time_slot_id, subject_id, teacher_id, classroom_id, group_id, lesson_kind, week_type, notes")
        .eq("semester_id", semesterId);
      if (groupFilter) {
        q = q.eq("group_id", groupFilter);
      } else {
        const groupIds = (groups as any[]).map((g) => g.id);
        if (groupIds.length === 0) return [];
        q = q.in("group_id", groupIds);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const lessonSubjectIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.subject_id))), [lessons]);
  const lessonTeacherIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.teacher_id))), [lessons]);
  const lessonRoomIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.classroom_id).filter(Boolean))), [lessons]);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-by-ids-vd", lessonSubjectIds],
    enabled: lessonSubjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name_tg").in("id", lessonSubjectIds);
      return data ?? [];
    },
  });
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["teachers-by-ids-vd", lessonTeacherIds],
    enabled: lessonTeacherIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", lessonTeacherIds);
      return data ?? [];
    },
  });
  const { data: lessonRooms = [] } = useQuery({
    queryKey: ["rooms-by-ids-vd", lessonRoomIds],
    enabled: lessonRoomIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").in("id", lessonRoomIds);
      return data ?? [];
    },
  });

  const { data: allSubjects = [] } = useQuery({
    queryKey: ["all-subjects"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });
  const { data: allTeachers = [] } = useQuery({
    queryKey: ["all-teachers-for-dialog-vd"],
    queryFn: async () => {
      const { data: urData } = await supabase.from("user_roles").select("user_id").eq("role", "teacher").is("revoked_at", null);
      const teacherIds = Array.from(new Set((urData ?? []).map((r: any) => r.user_id).filter(Boolean)));
      if (teacherIds.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
      return (profiles ?? []).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });
  const { data: allRooms = [] } = useQuery({
    queryKey: ["all-rooms"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true).order("building");
      return data ?? [];
    },
  });

  const subjectMap = useMemo(() => new Map((subjects as any[]).map((s) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map((teacherProfiles as any[]).map((t) => [t.user_id, t])), [teacherProfiles]);
  const roomMap = useMemo(() => new Map((lessonRooms as any[]).map((r) => [r.id, r])), [lessonRooms]);

  const cellMap = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const l of lessons as any[]) {
      const k = `${l.group_id}|${l.weekday}|${l.time_slot_id}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    }
    return m;
  }, [lessons]);

  const visibleGroups = useMemo(() => {
    if (groupFilter) return (groups as any[]).filter((g) => g.id === groupFilter);
    return groups as any[];
  }, [groups, groupFilter]);

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog("Дарсро ҳазф мекунед?"))) return;
    const { error } = await supabase.from("schedule_lessons").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Дарс ҳазф шуд");
      refetchLessons();
    }
  };

  const openEdit = (group_id: string, weekday: WeekdayKey, time_slot_id: string, lesson?: any) => {
    setEditing({
      id: lesson?.id,
      group_id,
      weekday,
      time_slot_id,
      subject_id: lesson?.subject_id ?? "",
      teacher_id: lesson?.teacher_id ?? "",
      classroom_id: lesson?.classroom_id ?? "",
      lesson_kind: lesson?.lesson_kind ?? "lecture",
      week_type: lesson?.week_type ?? "weekly",
      notes: lesson?.notes ?? "",
    });
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <CalendarDays className="h-3 w-3 mr-1" />
              Назорати академӣ
            </div>
            <h1 className="premium-h1">Ҷадвалҳои дарсӣ</h1>
            <p className="premium-subtitle">Мониторинги ҷадвал, бастҳо ва таъминоти синфхонаҳои факултет.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Select value={groupFilter || "__all"} onValueChange={(v) => setGroupFilter(v === "__all" ? "" : v)}>
                <SelectTrigger className="h-10 w-[240px] pl-10 border-none bg-white/80 font-bold text-xs rounded-xl focus:ring-0">
                  <SelectValue placeholder="Интихоби гурӯҳ" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                  <SelectItem value="__all" className="font-bold">Ҳама гурӯҳҳо</SelectItem>
                  {(groups as any[]).map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <div className="flex items-center gap-2 px-3 py-1 bg-indigo-600/5 rounded-xl border border-indigo-600/10">
               <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{faculty?.name_tg || "Боргузорӣ..."}</span>
            </div>
          </div>
        </div>

        {/* ── Schedule Grid ──────────────────────────────────── */}
        {visibleGroups.length === 0 ? (
          <div className="premium-card py-24 text-center">
             <CalendarDays className="h-12 w-12 text-slate-100 mx-auto mb-4" />
             <p className="text-muted-foreground italic">Гурӯҳ ёфт нашуд</p>
          </div>
        ) : (
          <div className="space-y-12">
            {visibleGroups.map((g) => (
              <div key={g.id} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                <div className="flex items-center justify-between mb-4 px-4">
                   <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center font-black text-lg shadow-xl shadow-indigo-500/20">
                         {g.course}
                      </div>
                      <div>
                         <h3 className="text-lg font-black tracking-tight">{g.name}</h3>
                         <div className="flex items-center gap-2 mt-0.5">
                            <SmartBadge variant="neutral" className="text-[9px] font-mono">{g.code}</SmartBadge>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{g.course}-ум курс</span>
                         </div>
                      </div>
                   </div>
                   <div className="text-right">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Сарбории гурӯҳ</p>
                      <p className="text-sm font-black text-indigo-600">{(lessons as any[]).filter(l => l.group_id === g.id).length} дарс</p>
                   </div>
                </div>

                <div className="premium-card overflow-hidden bg-white/40 backdrop-blur-sm border-indigo-100/50">
                   <div className="overflow-x-auto">
                      <table className="w-full border-collapse">
                         <thead>
                            <tr className="bg-slate-50/50 border-b border-slate-100">
                               <th className="sticky left-0 z-20 w-32 bg-slate-50/80 backdrop-blur-md px-6 py-4 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">Вақт</th>
                               {WEEKDAYS.map((d) => (
                                  <th key={d} className="px-6 py-4 text-center text-[10px] font-black uppercase tracking-widest text-slate-500 border-l border-slate-100/50">{DAY_NAMES[d]}</th>
                               ))}
                            </tr>
                         </thead>
                         <tbody>
                            {(timeSlots as any[]).map((ts) => (
                               <tr key={ts.id} className="border-b border-slate-100 last:border-0 group/row">
                                  <td className="sticky left-0 z-20 bg-white/90 backdrop-blur-md px-6 py-4 border-r border-slate-100">
                                     <div className="flex flex-col gap-0.5">
                                        <div className="flex items-center gap-2">
                                           <Clock className="h-3 w-3 text-indigo-600" />
                                           <span className="text-sm font-black text-slate-700 tabular-nums">{String(ts.start_time).slice(0, 5)}</span>
                                        </div>
                                        <span className="text-[10px] font-bold text-slate-400 tabular-nums ml-5">{String(ts.end_time).slice(0, 5)}</span>
                                     </div>
                                  </td>
                                  {WEEKDAYS.map((d) => {
                                     const cell = cellMap.get(`${g.id}|${d}|${ts.id}`) ?? [];
                                     const lesson = cell[0];
                                     return (
                                        <td key={d} className="p-2 align-top border-l border-slate-100/50 min-w-[180px] group/cell">
                                           {lesson ? (
                                              <div 
                                                onClick={() => openEdit(g.id, d, ts.id, lesson)}
                                                className={cn(
                                                   "relative p-4 rounded-2xl border shadow-sm transition-all cursor-pointer group-hover/cell:shadow-xl group-hover/cell:-translate-y-0.5",
                                                   KIND_STYLE[lesson.lesson_kind] || KIND_STYLE.lecture
                                                )}
                                              >
                                                 <div className="flex items-center justify-between mb-2">
                                                    <span className="text-[9px] font-black uppercase tracking-widest opacity-70">
                                                       {KIND_LABEL[lesson.lesson_kind] || lesson.lesson_kind}
                                                    </span>
                                                    <div className="flex items-center gap-1 opacity-0 group-hover/cell:opacity-100 transition-opacity">
                                                       <button 
                                                         onClick={(e) => { e.stopPropagation(); handleDelete(lesson.id); }}
                                                         className="p-1 hover:text-rose-600 transition-colors"
                                                       >
                                                          <Trash2 className="h-3 w-3" />
                                                       </button>
                                                    </div>
                                                 </div>
                                                 <p className="text-[11px] font-black leading-tight mb-2 line-clamp-2">{subjectMap.get(lesson.subject_id)?.name_tg || "—"}</p>
                                                 
                                                 <div className="space-y-1">
                                                    <div className="flex items-center gap-1.5 opacity-80">
                                                       <UserCheck className="h-3 w-3 shrink-0" />
                                                       <span className="text-[10px] font-bold truncate">
                                                          {(() => {
                                                            const t = teacherMap.get(lesson.teacher_id);
                                                            return t ? `${t.last_name} ${t.first_name}` : "—";
                                                          })()}
                                                       </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 opacity-80">
                                                       <MapPin className="h-3 w-3 shrink-0" />
                                                       <span className="text-[10px] font-bold">
                                                          {(() => {
                                                            const r = roomMap.get(lesson.classroom_id);
                                                            return r ? `${r.building}-${r.number}` : "—";
                                                          })()}
                                                       </span>
                                                    </div>
                                                 </div>

                                                 {lesson.week_type !== "weekly" && (
                                                   <div className="mt-2 pt-2 border-t border-current/10">
                                                      <span className="text-[8px] font-black uppercase tracking-widest">
                                                         {lesson.week_type === "odd" ? "Тоқ" : "Ҷуфт"}
                                                      </span>
                                                   </div>
                                                 )}
                                              </div>
                                           ) : (
                                              <button 
                                                onClick={() => openEdit(g.id, d, ts.id)}
                                                className="w-full h-full min-h-[100px] rounded-2xl border-2 border-dashed border-slate-100 flex flex-col items-center justify-center gap-2 hover:border-indigo-600/20 hover:bg-indigo-600/5 hover:text-indigo-600 transition-all text-slate-300 group/btn"
                                              >
                                                 <div className="w-8 h-8 rounded-full border-2 border-current flex items-center justify-center group-hover/btn:scale-110 transition-transform">
                                                    <Plus className="h-4 w-4" />
                                                 </div>
                                                 <span className="text-[10px] font-black uppercase tracking-widest">Илова</span>
                                              </button>
                                           )}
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
            ))}
          </div>
        )}
      </div>

      {editing && (
        <EditLessonDialog
          editing={editing}
          onClose={() => setEditing(null)}
          allSubjects={allSubjects as any[]}
          teacherMap={allTeachers}
          allRooms={allRooms as any[]}
          timeSlots={timeSlots as any[]}
          semesterId={semesterId}
          onSaved={() => { setEditing(null); refetchLessons(); }}
        />
      )}
    </div>
  );
}

function EditLessonDialog({
  editing, onClose, allSubjects, teacherMap, allRooms, timeSlots, semesterId, onSaved,
}: any) {
  const [form, setForm] = useState({ ...editing });
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const slot = timeSlots.find((t: any) => t.id === form.time_slot_id);

  const set = (k: string, v: any) => {
    setForm((f: any) => ({ ...f, [k]: v }));
    setValidation(null);
  };

  const runValidate = async () => {
    setValidating(true);
    setValidation(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-validate", {
        body: {
          semester_id: semesterId,
          group_id: form.group_id,
          weekday: form.weekday,
          time_slot_id: form.time_slot_id,
          subject_id: form.subject_id,
          teacher_id: form.teacher_id,
          classroom_id: form.classroom_id || null,
          lesson_kind: form.lesson_kind,
          week_type: form.week_type,
          exclude_lesson_id: form.id,
        },
      });
      if (error) throw error;
      setValidation(data);
      if (data?.ok) toast.success("Санҷиш бомуваффақият");
      else toast.warning(`${data?.conflicts?.length ?? 0} конфликт`);
    } catch (e: any) {
      toast.error(e.message ?? "Хатои санҷиш");
    } finally {
      setValidating(false);
    }
  };

  const save = async () => {
    if (!form.subject_id || !form.teacher_id) {
      toast.error("Фан ва омӯзгорро интихоб кунед");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        semester_id: semesterId,
        group_id: form.group_id,
        weekday: form.weekday,
        time_slot_id: form.time_slot_id,
        subject_id: form.subject_id,
        teacher_id: form.teacher_id,
        classroom_id: form.classroom_id || null,
        lesson_kind: form.lesson_kind,
        week_type: form.week_type,
        notes: form.notes ?? "",
      };
      const { error } = form.id
        ? await supabase.from("schedule_lessons").update(payload).eq("id", form.id)
        : await supabase.from("schedule_lessons").insert(payload);
      if (error) throw error;
      toast.success(form.id ? "Дарс навсозӣ шуд" : "Дарси нав илова шуд");
      onSaved();
    } catch (e: any) {
      toast.error(e.message ?? "Хатои сабт");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl premium-glass border-white/40 p-0 overflow-hidden outline-none">
        <div className="p-8 bg-indigo-600/5 border-b border-indigo-600/10 flex items-center justify-between">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/20">
                 <CalendarDays className="h-6 w-6" />
              </div>
              <div>
                 <DialogTitle className="text-xl font-black">{form.id ? "Таҳрири дарс" : "Иловаи дарс"}</DialogTitle>
                 <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mt-0.5">
                    {DAY_NAMES[form.weekday as WeekdayKey]} · {slot ? `${String(slot.start_time).slice(0, 5)}–${String(slot.end_time).slice(0, 5)}` : "—"}
                 </p>
              </div>
           </div>
        </div>

        <div className="p-8 space-y-6">
           <div className="grid grid-cols-2 gap-6">
              <div className="col-span-2 space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Интихоби фан *</Label>
                 <Select value={form.subject_id} onValueChange={(v) => set("subject_id", v)}>
                    <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                       <SelectValue placeholder="Фанро интихоб кунед" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                       {allSubjects.map((s: any) => (
                          <SelectItem key={s.id} value={s.id} className="font-bold py-3 text-sm">{s.code} — {s.name_tg}</SelectItem>
                       ))}
                    </SelectContent>
                 </Select>
              </div>

              <div className="space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Омӯзгор *</Label>
                 <Select value={form.teacher_id} onValueChange={(v) => set("teacher_id", v)}>
                    <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                       <SelectValue placeholder="Омӯзгор" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                       {teacherMap.map((t: any) => (
                          <SelectItem key={t.user_id} value={t.user_id} className="font-bold py-3 text-sm">{t.last_name} {t.first_name}</SelectItem>
                       ))}
                    </SelectContent>
                 </Select>
              </div>

              <div className="space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Синфхона</Label>
                 <Select value={form.classroom_id || "__none"} onValueChange={(v) => set("classroom_id", v === "__none" ? "" : v)}>
                    <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                       <SelectValue placeholder="Интихоби синфхона" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                       <SelectItem value="__none" className="font-bold py-3">Бидуни синфхона</SelectItem>
                       {allRooms.map((r: any) => (
                          <SelectItem key={r.id} value={r.id} className="font-bold py-3 text-sm">{r.building}-{r.number}</SelectItem>
                       ))}
                    </SelectContent>
                 </Select>
              </div>

              <div className="space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Намуди дарс</Label>
                 <Select value={form.lesson_kind} onValueChange={(v) => set("lesson_kind", v)}>
                    <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                       {Object.entries(KIND_LABEL).map(([k, v]) => (
                          <SelectItem key={k} value={k} className="font-bold py-3 text-sm">{v}</SelectItem>
                       ))}
                    </SelectContent>
                 </Select>
              </div>

              <div className="space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Намуди ҳафта</Label>
                 <Select value={form.week_type} onValueChange={(v) => set("week_type", v)}>
                    <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-100 shadow-2xl">
                       <SelectItem value="weekly" className="font-bold py-3 text-sm">Ҳар ҳафта</SelectItem>
                       <SelectItem value="odd" className="font-bold py-3 text-sm">Ҳафтаи тоқ</SelectItem>
                       <SelectItem value="even" className="font-bold py-3 text-sm">Ҳафтаи ҷуфт</SelectItem>
                    </SelectContent>
                 </Select>
              </div>
           </div>

           {validation && (
             <div className={cn(
                "p-5 rounded-2xl border animate-in zoom-in-95 duration-300",
                validation.ok ? "bg-emerald-50/50 border-emerald-100 text-emerald-800" : "bg-rose-50/50 border-rose-100 text-rose-800"
             )}>
                <div className="flex items-center gap-2 font-black text-xs uppercase tracking-widest mb-3">
                   {validation.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                   {validation.ok ? "Санҷиш бомуваффақият" : "Конфликт ёфт шуд"}
                </div>
                {validation.conflicts?.length > 0 && (
                   <ul className="space-y-1 text-[11px] font-medium opacity-80 list-disc ml-4">
                      {validation.conflicts.map((c: string, i: number) => <li key={i}>{c}</li>)}
                   </ul>
                )}
                {validation.ai_advice && (
                   <div className="mt-4 p-3 bg-white/60 rounded-xl flex gap-2">
                      <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
                      <p className="text-[11px] font-bold italic leading-relaxed">{validation.ai_advice}</p>
                   </div>
                )}
             </div>
           )}
        </div>

        <DialogFooter className="p-8 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3">
           <Button variant="outline" onClick={onClose} className="h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest">
              Бекор
           </Button>
           <Button variant="secondary" onClick={runValidate} disabled={validating || !form.subject_id || !form.teacher_id} className="h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest gap-2">
              {validating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              AI санҷиш
           </Button>
           <Button onClick={save} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs uppercase tracking-widest gap-2 bg-indigo-600 hover:bg-indigo-700">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Сабт
           </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
