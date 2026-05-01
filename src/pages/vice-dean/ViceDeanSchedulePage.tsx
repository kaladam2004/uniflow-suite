import { confirmDialog } from "@/lib/confirmDialog";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import { toast } from "sonner";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];
const DAY_NAMES: Record<WeekdayKey, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const KIND_STYLE: Record<string, string> = {
  lecture: "bg-primary/10 text-primary border-primary/20",
  seminar: "bg-accent/15 text-accent-foreground border-accent/30",
  lab: "bg-secondary/10 text-secondary border-secondary/20",
  consultation: "bg-muted text-foreground border-border",
};
const KIND_LABEL: Record<string, string> = {
  lecture: "Маъруза", seminar: "Семинар", lab: "Лаборатория", consultation: "Консультация",
};

export default function ViceDeanSchedulePage() {
  const [groupFilter, setGroupFilter] = useState<string>("");
  const [editing, setEditing] = useState<any | null>(null);

  // Vice-dean's own faculty (from user_roles) — used to scope all data
  const { data: myFacultyId } = useQuery({
    queryKey: ["my-vice-dean-faculty"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u?.user) return null;
      // Super_admin sees everything (no scoping)
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role, faculty_id")
        .eq("user_id", u.user.id)
        .is("revoked_at", null);
      const isSuper = (roles ?? []).some((r: any) => r.role === "super_admin");
      if (isSuper) return null;
      const vdRole = (roles ?? []).find((r: any) => r.role === "vice_dean" && r.faculty_id);
      return vdRole?.faculty_id ?? null;
    },
  });

  const { data: faculty } = useQuery({
    queryKey: ["my-faculty-info", myFacultyId],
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
    queryKey: ["groups-by-faculty", myFacultyId],
    queryFn: async () => {
      let q = supabase.from("groups").select("id, code, name, course, faculty_id").is("deleted_at", null).eq("is_active", true).order("name");
      if (myFacultyId) q = q.eq("faculty_id", myFacultyId);
      const { data } = await q;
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
    queryKey: ["sched-lessons", semesterId, groupFilter, myFacultyId, (groups as any[]).length],
    enabled: !!semesterId,
    queryFn: async () => {
      let q = supabase
        .from("schedule_lessons")
        .select("id, weekday, time_slot_id, subject_id, teacher_id, classroom_id, group_id, lesson_kind, week_type, notes")
        .eq("semester_id", semesterId);
      if (groupFilter) {
        q = q.eq("group_id", groupFilter);
      } else {
        // Always restrict to vice-dean's own faculty groups
        const groupIds = (groups as any[]).map((g) => g.id);
        if (groupIds.length === 0) return [];
        q = q.in("group_id", groupIds);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const lessonGroupIds = useMemo(
    () => Array.from(new Set((lessons as any[]).map((l) => l.group_id))),
    [lessons]
  );
  const lessonSubjectIds = useMemo(
    () => Array.from(new Set((lessons as any[]).map((l) => l.subject_id))),
    [lessons]
  );
  const lessonTeacherIds = useMemo(
    () => Array.from(new Set((lessons as any[]).map((l) => l.teacher_id))),
    [lessons]
  );
  const lessonRoomIds = useMemo(
    () => Array.from(new Set((lessons as any[]).map((l) => l.classroom_id).filter(Boolean))),
    [lessons]
  );

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-by-ids", lessonSubjectIds],
    enabled: lessonSubjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name_tg").in("id", lessonSubjectIds);
      return data ?? [];
    },
  });
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["teachers-by-ids", lessonTeacherIds],
    enabled: lessonTeacherIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", lessonTeacherIds);
      return data ?? [];
    },
  });
  const { data: lessonRooms = [] } = useQuery({
    queryKey: ["rooms-by-ids", lessonRoomIds],
    enabled: lessonRoomIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").in("id", lessonRoomIds);
      return data ?? [];
    },
  });
  const { data: lessonGroups = [] } = useQuery({
    queryKey: ["groups-by-ids", lessonGroupIds],
    enabled: lessonGroupIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, code").in("id", lessonGroupIds);
      return data ?? [];
    },
  });

  // Lookups for editing dialog
  const { data: allSubjects = [] } = useQuery({
    queryKey: ["all-subjects"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });
  const { data: allTeachers = [] } = useQuery({
    queryKey: ["all-teachers-for-dialog"],
    queryFn: async () => {
      // Load all teachers from user_roles (no faculty filter —
      // teachers belong to departments, not faculties directly)
      const { data: urData, error: urError } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher")
        .is("revoked_at", null);
      if (urError) {
        console.error("Failed to load user_roles teacher ids:", urError);
        return [];
      }
      const teacherIds = Array.from(
        new Set((urData ?? []).map((r: any) => r.user_id).filter(Boolean))
      );
      if (teacherIds.length === 0) return [];

      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", teacherIds);
      if (profilesError) {
        console.error("Failed to load teacher profiles:", profilesError);
        return [];
      }
      return (profiles ?? []).sort((a: any, b: any) =>
        (a.last_name ?? "").localeCompare(b.last_name ?? "")
      );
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
  const groupMap = useMemo(() => new Map((lessonGroups as any[]).map((g) => [g.id, g])), [lessonGroups]);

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
    <div className="mx-auto max-w-[1600px] space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
            <CalendarDays className="h-6 w-6 text-primary" />
            Ҷадвалҳои дарсӣ
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Гурӯҳҳоро интихоб кунед, баст ва рӯзҳоро таъин намоед, preview-ро бубинед ва баъд save кунед.
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card className="flex flex-wrap items-end gap-4 p-4">
        <div className="flex-1 min-w-[220px] space-y-1.5">
          <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Filter className="h-3 w-3" /> Факултет
          </Label>
          <div className="flex h-10 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm font-medium text-foreground">
            {faculty?.name_tg ?? (myFacultyId ? "Бор шуда истодааст…" : "Ҳама факултетҳо")}
          </div>
        </div>

        <div className="flex-1 min-w-[220px] space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Гурӯҳ
          </Label>
          <Select value={groupFilter || "__all"} onValueChange={(v) => setGroupFilter(v === "__all" ? "" : v)}>
            <SelectTrigger>
              <SelectValue placeholder="Ҳама гурӯҳҳо" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">Ҳама гурӯҳҳо</SelectItem>
              {(groups as any[]).map((g) => (
                <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="gap-1"><CalendarDays className="h-3 w-3" /> {(lessons as any[]).length} дарс</Badge>
          <Badge variant="outline">{visibleGroups.length} гурӯҳ</Badge>
        </div>
      </Card>

      {/* Schedule grid: per group */}
      {visibleGroups.length === 0 ? (
        <Card className="flex min-h-[300px] flex-col items-center justify-center p-10 text-center">
          <CalendarDays className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm font-medium text-foreground">Гурӯҳ ёфт нашуд</p>
          <p className="text-xs text-muted-foreground">Филтрҳоро тағйир диҳед</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {visibleGroups.map((g) => (
            <Card key={g.id} className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">{g.name}</h3>
                  <p className="text-[11px] text-muted-foreground">Курс {g.course} · {g.code}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20">
                      <th className="sticky left-0 z-10 w-28 border-r border-border bg-muted/20 px-3 py-2 text-left font-semibold text-muted-foreground">
                        Вақт
                      </th>
                      {WEEKDAYS.map((d) => (
                        <th key={d} className="border-r border-border px-3 py-2 text-center font-semibold uppercase tracking-wider text-muted-foreground">
                          {DAY_NAMES[d]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(timeSlots as any[]).map((ts) => (
                      <tr key={ts.id} className="border-b border-border last:border-0">
                        <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2 align-top">
                          <div className="font-bold tabular-nums text-foreground">
                            {String(ts.start_time).slice(0, 5)}
                          </div>
                          <div className="text-[10px] text-muted-foreground tabular-nums">
                            {String(ts.end_time).slice(0, 5)}
                          </div>
                        </td>
                        {WEEKDAYS.map((d) => {
                          const cell = cellMap.get(`${g.id}|${d}|${ts.id}`) ?? [];
                          const lesson = cell[0];
                          return (
                            <td key={d} className="border-r border-border p-1.5 align-top">
                              {lesson ? (
                                <div
                                  className={`group relative cursor-pointer rounded-md border p-2 transition-all hover:shadow-md ${KIND_STYLE[lesson.lesson_kind] ?? KIND_STYLE.lecture}`}
                                  onClick={() => openEdit(g.id, d, ts.id, lesson)}
                                >
                                  <div className="mb-1 flex items-center justify-between">
                                    <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                                      {KIND_LABEL[lesson.lesson_kind] ?? lesson.lesson_kind}
                                    </span>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleDelete(lesson.id); }}
                                      className="opacity-0 transition-opacity group-hover:opacity-100"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                  <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-foreground">
                                    {subjectMap.get(lesson.subject_id)?.name_tg ?? "—"}
                                  </p>
                                  <p className="mt-0.5 text-[10px] text-muted-foreground line-clamp-1">
                                    {(() => {
                                      const t = teacherMap.get(lesson.teacher_id);
                                      return t ? `${t.last_name ?? ""} ${t.first_name ?? ""}`.trim() : "—";
                                    })()}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {(() => {
                                      const r = roomMap.get(lesson.classroom_id);
                                      return r ? `${r.building}-${r.number}` : "—";
                                    })()}
                                  </p>
                                </div>
                              ) : (
                                <button
                                  onClick={() => openEdit(g.id, d, ts.id)}
                                  className="flex h-full min-h-[68px] w-full items-center justify-center rounded-md border border-dashed border-border text-[10px] text-muted-foreground/50 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                                >
                                  <Plus className="mr-1 h-3 w-3" /> Илова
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
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <EditLessonDialog
          editing={editing}
          onClose={() => setEditing(null)}
          allSubjects={allSubjects as any[]}
          teacherMap={teacherMap}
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
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-primary" />
            {form.id ? "Таҳрири дарс" : "Илова кардани дарс"}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {DAY_NAMES[form.weekday as WeekdayKey]} · {slot ? `${String(slot.start_time).slice(0, 5)}–${String(slot.end_time).slice(0, 5)}` : "—"}
          </p>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1.5">
            <Label className="text-xs">Фан *</Label>
            <Select value={form.subject_id} onValueChange={(v) => set("subject_id", v)}>
              <SelectTrigger><SelectValue placeholder="Фанро интихоб кунед" /></SelectTrigger>
              <SelectContent>
                {allSubjects.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{s.code} — {s.name_tg}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Омӯзгор *</Label>
            <Select value={form.teacher_id} onValueChange={(v) => set("teacher_id", v)}>
              <SelectTrigger><SelectValue placeholder="Омӯзгор" /></SelectTrigger>
              <SelectContent>
                {Array.from((teacherMap as Map<string, any>).values()).map((t) => (
                  <SelectItem key={t.user_id} value={t.user_id}>
                    {t.last_name} {t.first_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Синфхона</Label>
            <Select value={form.classroom_id || "__none"} onValueChange={(v) => set("classroom_id", v === "__none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Синфхона" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">— нест —</SelectItem>
                {allRooms.map((r: any) => (
                  <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Намуди дарс</Label>
            <Select value={form.lesson_kind} onValueChange={(v) => set("lesson_kind", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="lecture">Маъруза</SelectItem>
                <SelectItem value="seminar">Семинар</SelectItem>
                <SelectItem value="lab">Лаборатория</SelectItem>
                <SelectItem value="consultation">Консультация</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Намуди ҳафта</Label>
            <Select value={form.week_type} onValueChange={(v) => set("week_type", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="weekly">Ҳар ҳафта</SelectItem>
                <SelectItem value="odd">Ҳафтаи тоқ</SelectItem>
                <SelectItem value="even">Ҳафтаи ҷуфт</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* AI validation result */}
        {validation && (
          <div className={`rounded-lg border p-3 text-sm ${validation.ok ? "border-primary/30 bg-primary/5" : "border-destructive/30 bg-destructive/5"}`}>
            <div className="mb-1 flex items-center gap-2 font-semibold">
              {validation.ok ? (
                <><CheckCircle2 className="h-4 w-4 text-primary" /> <span className="text-foreground">Ячейка дуруст аст</span></>
              ) : (
                <><AlertTriangle className="h-4 w-4 text-destructive" /> <span className="text-destructive">Конфликт ёфт шуд</span></>
              )}
            </div>
            {validation.conflicts?.length > 0 && (
              <ul className="ml-5 list-disc space-y-0.5 text-xs text-destructive">
                {validation.conflicts.map((c: string, i: number) => <li key={i}>{c}</li>)}
              </ul>
            )}
            {validation.warnings?.length > 0 && (
              <ul className="ml-5 mt-1 list-disc space-y-0.5 text-xs text-muted-foreground">
                {validation.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
              </ul>
            )}
            {validation.ai_advice && (
              <p className="mt-2 flex items-start gap-1.5 text-xs italic text-muted-foreground">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                {validation.ai_advice}
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose}>Бекор</Button>
          <Button variant="secondary" onClick={runValidate} disabled={validating || !form.subject_id || !form.teacher_id}>
            {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            AI санҷиш
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            Сабт
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
