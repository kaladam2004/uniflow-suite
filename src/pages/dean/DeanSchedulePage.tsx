import { confirmDialog } from "@/lib/confirmDialog";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logAudit } from "@/lib/auditLog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  CalendarDays, Trash2, Plus, CheckCircle2, AlertTriangle, Loader2, Sparkles,
  UserCheck, MapPin, Clock,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useScheduleDraftConflicts } from "@/hooks/useScheduleDraftConflicts";
import { ScheduleDraftConflictBanner } from "@/components/schedule/ScheduleDraftConflictBanner";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];
const DAY_NAMES: Record<WeekdayKey, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const KIND_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  lecture:      { bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.25)" },
  seminar:      { bg: "hsl(263 80% 60% / 0.1)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.25)" },
  lab:          { bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.25)" },
  consultation: { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))", border: "hsl(var(--border))" },
};
const KIND_LABEL: Record<string, string> = {
  lecture: "Маъруза", seminar: "Семинар", lab: "Лаборатория", consultation: "Консультация",
};

interface EditingLesson {
  id?: string; group_id: string; weekday: WeekdayKey; time_slot_id: string;
  subject_id: string; teacher_id: string; classroom_id: string;
  lesson_kind: string; week_type: "even" | "odd" | "weekly"; notes: string;
}

export default function DeanSchedulePage() {
  const [groupFilter, setGroupFilter] = useState<string>("");
  const [editing, setEditing] = useState<EditingLesson | null>(null);

  const { data: myFacultyId } = useQuery({
    queryKey: ["my-dean-faculty"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u?.user) return null;
      const { data: roles } = await supabase.from("user_roles").select("role, faculty_id").eq("user_id", u.user.id).is("revoked_at", null);
      return (roles ?? []).find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id ?? null;
    },
  });

  const { data: faculty } = useQuery({
    queryKey: ["my-faculty-info", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").eq("id", myFacultyId!).maybeSingle();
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
  const semesterId = semesters[0]?.id;

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-by-faculty", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, code, name, course, faculty_id, configs:group_schedule_configs(shift)")
        .is("deleted_at", null).eq("is_active", true).eq("faculty_id", myFacultyId!).order("name");
      return (data ?? []).map((g: any) => ({ ...g, shift: g.configs?.[0]?.shift ?? "shift1" }));
    },
  });

  const { data: scheduleRules } = useQuery({
    queryKey: ["schedule-rules", myFacultyId],
    enabled: !!myFacultyId,
    queryFn: async () => {
      const { data } = await supabase.from("scheduling_rules").select("shift1_slot_ids, shift2_slot_ids").eq("faculty_id", myFacultyId!).maybeSingle();
      return data;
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
    queryKey: ["sched-lessons-dean", semesterId, groupFilter, myFacultyId, groups.length],
    enabled: !!semesterId && !!myFacultyId,
    queryFn: async () => {
      let q = supabase.from("schedule_lessons")
        .select("id, weekday, time_slot_id, subject_id, teacher_id, classroom_id, group_id, lesson_kind, week_type, notes")
        .eq("semester_id", semesterId!);
      if (groupFilter) {
        q = q.eq("group_id", groupFilter);
      } else {
        const groupIds = groups.map((g) => g.id);
        if (groupIds.length === 0) return [];
        q = q.in("group_id", groupIds);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const lessonSubjectIds = useMemo(() => [...new Set(lessons.map((l) => l.subject_id))], [lessons]);
  const lessonTeacherIds = useMemo(() => [...new Set(lessons.map((l) => l.teacher_id))], [lessons]);
  const lessonRoomIds = useMemo(() => [...new Set(lessons.map((l) => l.classroom_id).filter(Boolean))], [lessons]);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-by-ids", lessonSubjectIds],
    enabled: lessonSubjectIds.length > 0,
    queryFn: async () => (await supabase.from("subjects").select("id, code, name_tg").in("id", lessonSubjectIds)).data ?? [],
  });
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["teachers-by-ids", lessonTeacherIds],
    enabled: lessonTeacherIds.length > 0,
    queryFn: async () => (await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", lessonTeacherIds)).data ?? [],
  });
  const { data: lessonRooms = [] } = useQuery({
    queryKey: ["rooms-by-ids", lessonRoomIds],
    enabled: lessonRoomIds.length > 0,
    queryFn: async () => (await supabase.from("classrooms").select("id, building, number").in("id", lessonRoomIds)).data ?? [],
  });

  const { data: allSubjects = [] } = useQuery({
    queryKey: ["all-subjects"],
    queryFn: async () => (await supabase.from("subjects").select("id, code, name_tg").is("deleted_at", null).order("name_tg")).data ?? [],
  });
  const { data: allTeachers = [] } = useQuery({
    queryKey: ["all-teachers-for-dialog"],
    queryFn: async () => {
      const { data: urData } = await supabase.from("user_roles").select("user_id").eq("role", "teacher").is("revoked_at", null);
      const teacherIds = [...new Set((urData ?? []).map((r) => r.user_id).filter(Boolean))];
      if (teacherIds.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
      return (profiles ?? []).sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });
  const { data: allRooms = [] } = useQuery({
    queryKey: ["all-rooms"],
    queryFn: async () => (await supabase.from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true).order("building")).data ?? [],
  });

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map(teacherProfiles.map((t) => [t.user_id, t])), [teacherProfiles]);
  const roomMap = useMemo(() => new Map(lessonRooms.map((r) => [r.id, r])), [lessonRooms]);

  const cellMap = useMemo(() => {
    const m = new Map<string, typeof lessons>();
    for (const l of lessons) {
      const k = `${l.group_id}|${l.weekday}|${l.time_slot_id}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    }
    return m;
  }, [lessons]);

  const visibleGroups = useMemo(() => (groupFilter ? groups.filter((g) => g.id === groupFilter) : groups), [groups, groupFilter]);

  const { data: draftConflicts } = useScheduleDraftConflicts(useMemo(() => visibleGroups.map((g) => g.id), [visibleGroups]), semesterId);

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog("Дарсро ҳазф мекунед?"))) return;
    const { error } = await supabase.from("schedule_lessons").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Дарс ҳазф шуд");
      void logAudit({ action: "schedule_lesson.deleted", resource_type: "schedule_lesson", resource_id: id, details: { semester_id: semesterId } });
      refetchLessons();
    }
  };

  const openEdit = (group_id: string, weekday: WeekdayKey, time_slot_id: string, lesson?: typeof lessons[number]) => {
    setEditing({
      id: lesson?.id, group_id, weekday, time_slot_id,
      subject_id: lesson?.subject_id ?? "", teacher_id: lesson?.teacher_id ?? "",
      classroom_id: lesson?.classroom_id ?? "", lesson_kind: lesson?.lesson_kind ?? "lecture",
      week_type: (lesson?.week_type ?? "weekly") as "even" | "odd" | "weekly", notes: lesson?.notes ?? "",
    });
  };

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали дарсҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{faculty?.name_tg ?? "—"} · Ҷараёни таълим ва захираҳои факултет</p>
        </div>
        <Select value={groupFilter || "__all"} onValueChange={(v) => setGroupFilter(v === "__all" ? "" : v)}>
          <SelectTrigger className="h-9 w-[240px] rounded-xl text-[12.5px]"><SelectValue placeholder="Интихоби гурӯҳ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">Ҳама гурӯҳҳо</SelectItem>
            {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {visibleGroups.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <CalendarDays className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ ёфт нашуд</p>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleGroups.map((g) => {
            const shiftSlots = g.shift === "shift2"
              ? (scheduleRules?.shift2_slot_ids ?? [])
              : (scheduleRules?.shift1_slot_ids ?? []);

            const groupLessonSlotIds = new Set(lessons.filter((l) => l.group_id === g.id).map((l) => l.time_slot_id));

            const groupTimeSlots = timeSlots.filter((ts) =>
              shiftSlots.includes(ts.id) || groupLessonSlotIds.has(ts.id)
            );

            const displaySlots = groupTimeSlots.length > 0 ? groupTimeSlots : timeSlots;

            return (
            <div key={g.id}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl text-[15px] font-bold flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>{g.course}</div>
                  <div>
                    <h3 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{g.name}</h3>
                    <p className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{g.code} · {g.course}-курс</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Дарсҳои ҳафта</p>
                  <p className="text-[13px] font-bold" style={{ color: "hsl(258 76% 50%)" }}>{lessons.filter((l) => l.group_id === g.id).length} соат</p>
                </div>
              </div>

              {draftConflicts?.get(g.id) && (
                <div className="mb-3">
                  <ScheduleDraftConflictBanner conflict={draftConflicts.get(g.id)!} />
                </div>
              )}

              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                        <th className="sticky left-0 z-20 w-28 px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest" style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>Вақт</th>
                        {WEEKDAYS.map((d) => (
                          <th key={d} className="px-4 py-3 text-center text-[10px] font-semibold uppercase tracking-widest" style={{ borderLeft: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>{DAY_NAMES[d]}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {displaySlots.map((ts) => (
                        <tr key={ts.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                          <td className="sticky left-0 z-20 px-4 py-3" style={{ background: "hsl(var(--card))", borderRight: "1px solid hsl(var(--border))" }}>
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3 w-3" style={{ color: "hsl(258 76% 50%)" }} />
                              <span className="text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{String(ts.start_time).slice(0, 5)}</span>
                            </div>
                            <span className="text-[10px] tabular-nums ml-[18px]" style={{ color: "hsl(var(--muted-foreground))" }}>{String(ts.end_time).slice(0, 5)}</span>
                          </td>
                          {WEEKDAYS.map((d) => {
                            const cell = cellMap.get(`${g.id}|${d}|${ts.id}`) ?? [];
                            const lesson = cell[0];
                            const ks = lesson ? (KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture) : null;
                            return (
                              <td key={d} className="p-1.5 align-top min-w-[170px]" style={{ borderLeft: "1px solid hsl(var(--border))" }}>
                                {lesson && ks ? (
                                  <div onClick={() => openEdit(g.id, d, ts.id, lesson)}
                                    className="group relative p-3 rounded-xl cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-md"
                                    style={{ background: ks.bg, border: `1px solid ${ks.border}` }}>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{KIND_LABEL[lesson.lesson_kind] ?? lesson.lesson_kind}</span>
                                      <button onClick={(e) => { e.stopPropagation(); handleDelete(lesson.id); }} className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: ks.color }}>
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                    <p className="text-[11px] font-bold leading-tight mb-1.5 line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>{subjectMap.get(lesson.subject_id)?.name_tg ?? "—"}</p>
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                        <UserCheck className="h-3 w-3 flex-shrink-0" />
                                        <span className="text-[10px] font-medium truncate">{(() => { const t = teacherMap.get(lesson.teacher_id); return t ? `${t.last_name} ${t.first_name}` : "—"; })()}</span>
                                      </div>
                                      <div className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                                        <MapPin className="h-3 w-3 flex-shrink-0" />
                                        <span className="text-[10px] font-medium">{(() => { const r = roomMap.get(lesson.classroom_id); return r ? `${r.building}-${r.number}` : "—"; })()}</span>
                                      </div>
                                    </div>
                                    {lesson.week_type !== "weekly" && (
                                      <div className="mt-1.5 pt-1.5" style={{ borderTop: `1px solid ${ks.border}` }}>
                                        <span className="text-[8px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{lesson.week_type === "odd" ? "Ҳафтаи тоқ" : "Ҳафтаи ҷуфт"}</span>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <button onClick={() => openEdit(g.id, d, ts.id)}
                                    className="w-full h-full min-h-[86px] rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all"
                                    style={{ border: "2px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
                                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = "hsl(258 76% 50% / 0.4)"; e.currentTarget.style.color = "hsl(258 76% 50%)"; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.color = "hsl(var(--muted-foreground))"; }}>
                                    <Plus className="h-3.5 w-3.5" />
                                    <span className="text-[9px] font-bold uppercase tracking-widest">Илова</span>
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
            );
          })}
        </div>
      )}

      {editing && (
        <EditLessonDialog
          editing={editing}
          onClose={() => setEditing(null)}
          allSubjects={allSubjects}
          teacherMap={allTeachers}
          allRooms={allRooms}
          timeSlots={timeSlots}
          semesterId={semesterId}
          onSaved={() => { setEditing(null); refetchLessons(); }}
        />
      )}
    </div>
  );
}

interface ValidationResult { ok: boolean; conflicts?: string[]; ai_advice?: string }

function EditLessonDialog({
  editing, onClose, allSubjects, teacherMap, allRooms, timeSlots, semesterId, onSaved,
}: {
  editing: EditingLesson;
  onClose: () => void;
  allSubjects: { id: string; code: string; name_tg: string }[];
  teacherMap: { user_id: string; first_name: string | null; last_name: string | null }[];
  allRooms: { id: string; building: string; number: string }[];
  timeSlots: { id: string; start_time: string; end_time: string }[];
  semesterId: string | undefined;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<EditingLesson>({ ...editing });
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [saving, setSaving] = useState(false);

  const slot = timeSlots.find((t) => t.id === form.time_slot_id);

  const set = <K extends keyof EditingLesson>(k: K, v: EditingLesson[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setValidation(null);
  };

  const runValidate = async () => {
    setValidating(true);
    setValidation(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-validate", {
        body: {
          semester_id: semesterId, group_id: form.group_id, weekday: form.weekday,
          time_slot_id: form.time_slot_id, subject_id: form.subject_id, teacher_id: form.teacher_id,
          classroom_id: form.classroom_id || null, lesson_kind: form.lesson_kind,
          week_type: form.week_type, exclude_lesson_id: form.id,
        },
      });
      if (error) throw error;
      setValidation(data as ValidationResult);
      if ((data as ValidationResult)?.ok) toast.success("Санҷиш бомуваффақият");
      else toast.warning(`${(data as ValidationResult)?.conflicts?.length ?? 0} конфликт`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои санҷиш");
    } finally { setValidating(false); }
  };

  const save = async () => {
    if (!form.subject_id || !form.teacher_id) { toast.error("Фан ва омӯзгорро интихоб кунед"); return; }
    setSaving(true);
    try {
      const payload = {
        semester_id: semesterId, group_id: form.group_id, weekday: form.weekday,
        time_slot_id: form.time_slot_id, subject_id: form.subject_id, teacher_id: form.teacher_id,
        classroom_id: form.classroom_id || null, lesson_kind: form.lesson_kind,
        week_type: form.week_type, notes: form.notes ?? "",
      };
      const { error } = form.id
        ? await supabase.from("schedule_lessons").update(payload).eq("id", form.id)
        : await supabase.from("schedule_lessons").insert(payload);
      if (error) throw error;
      toast.success(form.id ? "Дарс навсозӣ шуд" : "Дарси нав илова шуд");
      void logAudit({ action: form.id ? "schedule_lesson.updated" : "schedule_lesson.created", resource_type: "schedule_lesson", resource_id: form.id, details: { semester_id: semesterId, group_id: form.group_id, weekday: form.weekday, time_slot_id: form.time_slot_id } });
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои сабт");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl rounded-2xl p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <CalendarDays className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
            </div>
            <div>
              <DialogTitle className="text-[15px] font-bold">{form.id ? "Таҳрири дарс" : "Иловаи дарс"}</DialogTitle>
              <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                {DAY_NAMES[form.weekday]} · {slot ? `${String(slot.start_time).slice(0, 5)}–${String(slot.end_time).slice(0, 5)}` : "—"}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Интихоби фан *</Label>
              <Select value={form.subject_id} onValueChange={(v) => set("subject_id", v)}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Фанро интихоб кунед" /></SelectTrigger>
                <SelectContent>{allSubjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.code} — {s.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгор *</Label>
              <Select value={form.teacher_id} onValueChange={(v) => set("teacher_id", v)}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Омӯзгор" /></SelectTrigger>
                <SelectContent>{teacherMap.map((t) => <SelectItem key={t.user_id} value={t.user_id}>{t.last_name} {t.first_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Синфхона</Label>
              <Select value={form.classroom_id || "__none"} onValueChange={(v) => set("classroom_id", v === "__none" ? "" : v)}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоби синфхона" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Бидуни синфхона</SelectItem>
                  {allRooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Намуди дарс</Label>
              <Select value={form.lesson_kind} onValueChange={(v) => set("lesson_kind", v)}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(KIND_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Намуди ҳафта</Label>
              <Select value={form.week_type} onValueChange={(v) => set("week_type", v as "even" | "odd" | "weekly")}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Ҳар ҳафта</SelectItem>
                  <SelectItem value="odd">Ҳафтаи тоқ</SelectItem>
                  <SelectItem value="even">Ҳафтаи ҷуфт</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {validation && (
            <div className="p-4 rounded-xl" style={{
              background: validation.ok ? "hsl(160 70% 36% / 0.08)" : "hsl(0 78% 52% / 0.08)",
              border: `1px solid ${validation.ok ? "hsl(160 68% 30% / 0.25)" : "hsl(0 72% 44% / 0.25)"}`,
              color: validation.ok ? "hsl(160 68% 30%)" : "hsl(0 72% 44%)",
            }}>
              <div className="flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest mb-2">
                {validation.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                {validation.ok ? "Санҷиш бомуваффақият" : "Конфликт ёфт шуд"}
              </div>
              {validation.conflicts && validation.conflicts.length > 0 && (
                <ul className="space-y-1 text-[11.5px] font-medium list-disc ml-4">{validation.conflicts.map((c, i) => <li key={i}>{c}</li>)}</ul>
              )}
              {validation.ai_advice && (
                <div className="mt-3 p-2.5 rounded-lg flex gap-2" style={{ background: "hsl(var(--card))" }}>
                  <Sparkles className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(258 76% 50%)" }} />
                  <p className="text-[11px] font-medium leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>{validation.ai_advice}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
          <Button variant="ghost" onClick={onClose} className="rounded-xl text-[13px]">Бекор</Button>
          <Button variant="outline" onClick={runValidate} disabled={validating || !form.subject_id || !form.teacher_id} className="rounded-xl text-[13px] gap-1.5">
            {validating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}AI санҷиш
          </Button>
          <Button onClick={save} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Сабт
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
