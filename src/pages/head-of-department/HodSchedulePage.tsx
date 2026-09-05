import { confirmDialog } from "@/lib/confirmDialog";
import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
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
import { useScheduleDraftConflicts } from "@/hooks/useScheduleDraftConflicts";
import { ScheduleDraftConflictBanner } from "@/components/schedule/ScheduleDraftConflictBanner";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];
const DAY_KEYS: Record<WeekdayKey, string> = {
  mon: "hodSchedulePage.monDay", tue: "hodSchedulePage.tueDay", wed: "hodSchedulePage.wedDay",
  thu: "hodSchedulePage.thuDay", fri: "hodSchedulePage.friDay", sat: "hodSchedulePage.satDay",
};

const KIND_STYLE: Record<string, string> = {
  lecture: "bg-primary/10 text-primary border-primary/20",
  seminar: "bg-accent/15 text-accent-foreground border-accent/30",
  lab: "bg-secondary/10 text-secondary border-secondary/20",
  consultation: "bg-muted text-foreground border-border",
};
const KIND_KEYS: Record<string, string> = {
  lecture: "hodSchedulePage.kindLecture", seminar: "hodSchedulePage.kindSeminar",
  lab: "hodSchedulePage.kindLab", consultation: "hodSchedulePage.kindConsultation",
};

export default function HodSchedulePage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const hodRole = roles.find((r) => r.role === "head_of_department");
  const departmentId = hodRole?.department_id;
  const facultyId = hodRole?.faculty_id;

  const [groupFilter, setGroupFilter] = useState<string>("");
  const [editing, setEditing] = useState<any | null>(null);

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });
  const semesterId = (semesters[0] as any)?.id;

  // Get dept teacher IDs
  const { data: deptTeacherIds = [] } = useQuery({
    queryKey: ["hod-sched-teacher-ids", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      return (data ?? []).map((t: any) => t.user_id).filter(Boolean) as string[];
    },
  });

  // Get dept subjects
  const { data: deptSubjects = [] } = useQuery({
    queryKey: ["hod-sched-subjects", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects").select("id, code, name_tg")
        .eq("department_id", departmentId!).is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  // Get faculty groups
  const { data: groups = [] } = useQuery({
    queryKey: ["hod-sched-groups", facultyId],
    queryFn: async () => {
      let q = supabase.from("groups").select("id, code, name, course").is("deleted_at", null).eq("is_active", true).order("name");
      if (facultyId) q = q.eq("faculty_id", facultyId);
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
    queryKey: ["hod-sched-lessons", semesterId, groupFilter, departmentId, deptTeacherIds.join(",")],
    enabled: !!semesterId && (deptTeacherIds.length > 0 || !!groupFilter),
    queryFn: async () => {
      let q = supabase
        .from("schedule_lessons")
        .select("id, weekday, time_slot_id, subject_id, teacher_id, classroom_id, group_id, lesson_kind, week_type, notes")
        .eq("semester_id", semesterId);

      if (groupFilter) {
        q = q.eq("group_id", groupFilter);
        if (deptTeacherIds.length > 0) q = q.in("teacher_id", deptTeacherIds);
      } else {
        if (deptTeacherIds.length === 0) return [];
        q = q.in("teacher_id", deptTeacherIds);
        // also restrict to faculty groups
        const gIds = (groups as any[]).map((g) => g.id);
        if (gIds.length > 0) q = q.in("group_id", gIds);
      }

      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const lessonSubjectIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.subject_id))), [lessons]);
  const lessonTeacherIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.teacher_id))), [lessons]);
  const lessonRoomIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.classroom_id).filter(Boolean))), [lessons]);
  const lessonGroupIds = useMemo(() => Array.from(new Set((lessons as any[]).map((l) => l.group_id))), [lessons]);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-by-ids-hod", lessonSubjectIds],
    enabled: lessonSubjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, code, name_tg").in("id", lessonSubjectIds);
      return data ?? [];
    },
  });
  const { data: teacherProfiles = [] } = useQuery({
    queryKey: ["teachers-by-ids-hod", lessonTeacherIds],
    enabled: lessonTeacherIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", lessonTeacherIds);
      return data ?? [];
    },
  });
  const { data: lessonRooms = [] } = useQuery({
    queryKey: ["rooms-by-ids-hod", lessonRoomIds],
    enabled: lessonRoomIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").in("id", lessonRoomIds);
      return data ?? [];
    },
  });
  const { data: lessonGroups = [] } = useQuery({
    queryKey: ["groups-by-ids-hod", lessonGroupIds],
    enabled: lessonGroupIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, code").in("id", lessonGroupIds);
      return data ?? [];
    },
  });

  // All teachers in dept for dialog
  const { data: allDeptTeachers = [] } = useQuery({
    queryKey: ["hod-all-teachers", deptTeacherIds.join(",")],
    enabled: deptTeacherIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", deptTeacherIds);
      return (data ?? []).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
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

  // Determine visible groups: if filter selected → show that one; else show groups that have lessons
  const visibleGroups = useMemo(() => {
    if (groupFilter) return (groups as any[]).filter((g) => g.id === groupFilter);
    // Show groups that appear in lessons (dept-filtered)
    const groupIdsWithLessons = new Set((lessons as any[]).map((l) => l.group_id));
    if (groupIdsWithLessons.size > 0) return (groups as any[]).filter((g) => groupIdsWithLessons.has(g.id));
    return groups as any[];
  }, [groups, groupFilter, lessons]);

  const { data: draftConflicts } = useScheduleDraftConflicts(useMemo(() => visibleGroups.map((g) => g.id), [visibleGroups]), semesterId);

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog(t('hodSchedulePage.confirmDelete')))) return;
    const { error } = await supabase.from("schedule_lessons").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success(t('hodSchedulePage.toastDeleted'));
      void logAudit({ action: "schedule_lesson.deleted", resource_type: "schedule_lesson", resource_id: id, details: { semester_id: semesterId } });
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
            <CalendarDays className="h-6 w-6 text-primary" />
            {t('hodSchedulePage.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('hodSchedulePage.subtitle')}
          </p>
        </div>
      </div>

      <Card className="flex flex-wrap items-end gap-4 p-4">
        <div className="flex-1 min-w-[220px] space-y-1.5">
          <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Filter className="h-3 w-3" /> {t('hodSchedulePage.filterGroupLabel')}
          </Label>
          <Select value={groupFilter || "__all"} onValueChange={(v) => setGroupFilter(v === "__all" ? "" : v)}>
            <SelectTrigger>
              <SelectValue placeholder={t('hodSchedulePage.filterAllHint')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">{t('hodSchedulePage.filterAll')}</SelectItem>
              {(groups as any[]).map((g) => (
                <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="gap-1"><CalendarDays className="h-3 w-3" /> {t('hodSchedulePage.badgeLessons', { n: (lessons as any[]).length })}</Badge>
          <Badge variant="outline">{t('hodSchedulePage.badgeGroups', { n: visibleGroups.length })}</Badge>
          <Badge variant="outline">{t('hodSchedulePage.badgeTeachers', { n: deptTeacherIds.length })}</Badge>
        </div>
      </Card>

      {visibleGroups.length === 0 ? (
        <Card className="flex min-h-[300px] flex-col items-center justify-center p-10 text-center">
          <CalendarDays className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm font-medium text-foreground">{t('hodSchedulePage.emptyTitle')}</p>
          <p className="text-xs text-muted-foreground">{t('hodSchedulePage.emptySubtitle')}</p>
          {groups.length > 0 && (
            <Select onValueChange={(v) => setGroupFilter(v)}>
              <SelectTrigger className="mt-4 w-60">
                <SelectValue placeholder={t('hodSchedulePage.groupSelectPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {(groups as any[]).map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Card>
      ) : (
        <div className="space-y-6">
          {visibleGroups.map((g) => (
            <Card key={g.id} className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">{g.name}</h3>
                  <p className="text-[11px] text-muted-foreground">{t('hodSchedulePage.courseLabel', { n: g.course })} · {g.code}</p>
                </div>
              </div>

              {draftConflicts?.get(g.id) && (
                <div className="px-4 pt-3">
                  <ScheduleDraftConflictBanner conflict={draftConflicts.get(g.id)!} />
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20">
                      <th className="sticky left-0 z-10 w-28 border-r border-border bg-muted/20 px-3 py-2 text-left font-semibold text-muted-foreground">
                        {t('hodSchedulePage.colTime')}
                      </th>
                      {WEEKDAYS.map((d) => (
                        <th key={d} className="border-r border-border px-3 py-2 text-center font-semibold uppercase tracking-wider text-muted-foreground">
                          {t(DAY_KEYS[d])}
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
                                      {KIND_KEYS[lesson.lesson_kind] ? t(KIND_KEYS[lesson.lesson_kind]) : lesson.lesson_kind}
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
                                  <Plus className="mr-1 h-3 w-3" /> {t('hodSchedulePage.addLesson')}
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
          deptSubjects={deptSubjects as any[]}
          allDeptTeachers={allDeptTeachers as any[]}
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
  editing, onClose, deptSubjects, allDeptTeachers, allRooms, timeSlots, semesterId, onSaved,
}: any) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ ...editing });
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const slot = timeSlots.find((t: any) => t.id === form.time_slot_id);
  const set = (k: string, v: any) => { setForm((f: any) => ({ ...f, [k]: v })); setValidation(null); };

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
      if (data?.ok) toast.success(t('hodSchedulePage.toastValidOk'));
      else toast.warning(t('hodSchedulePage.toastConflicts', { n: data?.conflicts?.length ?? 0 }));
    } catch (e: any) {
      toast.error(e.message ?? t('hodSchedulePage.toastSaveErr'));
    } finally {
      setValidating(false);
    }
  };

  const save = async () => {
    if (!form.subject_id || !form.teacher_id) {
      toast.error(t('hodSchedulePage.errSelectSubjTeach'));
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
      toast.success(form.id ? t('hodSchedulePage.toastUpdated') : t('hodSchedulePage.toastAdded'));
      void logAudit({ action: form.id ? "schedule_lesson.updated" : "schedule_lesson.created", resource_type: "schedule_lesson", resource_id: form.id, details: { semester_id: semesterId, group_id: form.group_id, weekday: form.weekday, time_slot_id: form.time_slot_id } });
      onSaved();
    } catch (e: any) {
      toast.error(e.message ?? t('hodSchedulePage.toastSaveErrMsg'));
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
            {form.id ? t('hodSchedulePage.dialogEditTitle') : t('hodSchedulePage.dialogAddTitle')}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {t(DAY_KEYS[form.weekday as WeekdayKey])} · {slot ? `${String(slot.start_time).slice(0, 5)}–${String(slot.end_time).slice(0, 5)}` : "—"}
          </p>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2 space-y-1.5">
            <Label className="text-xs">{t('hodSchedulePage.labelSubject')}</Label>
            <Select value={form.subject_id} onValueChange={(v) => set("subject_id", v)}>
              <SelectTrigger><SelectValue placeholder={t('hodSchedulePage.selectSubject')} /></SelectTrigger>
              <SelectContent>
                {deptSubjects.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{s.code} — {s.name_tg}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('hodSchedulePage.labelTeacher')}</Label>
            <Select value={form.teacher_id} onValueChange={(v) => set("teacher_id", v)}>
              <SelectTrigger><SelectValue placeholder={t('hodSchedulePage.selectTeacher')} /></SelectTrigger>
              <SelectContent>
                {allDeptTeachers.map((t: any) => (
                  <SelectItem key={t.user_id} value={t.user_id}>
                    {t.last_name} {t.first_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('hodSchedulePage.labelRoom')}</Label>
            <Select value={form.classroom_id || "__none"} onValueChange={(v) => set("classroom_id", v === "__none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder={t('hodSchedulePage.selectRoom')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">{t('hodSchedulePage.roomNone')}</SelectItem>
                {allRooms.map((r: any) => (
                  <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('hodSchedulePage.labelKind')}</Label>
            <Select value={form.lesson_kind} onValueChange={(v) => set("lesson_kind", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="lecture">{t('hodSchedulePage.kindLecture')}</SelectItem>
                <SelectItem value="seminar">{t('hodSchedulePage.kindSeminar')}</SelectItem>
                <SelectItem value="lab">{t('hodSchedulePage.kindLab')}</SelectItem>
                <SelectItem value="consultation">{t('hodSchedulePage.kindConsultation')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('hodSchedulePage.labelWeekType')}</Label>
            <Select value={form.week_type} onValueChange={(v) => set("week_type", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="weekly">{t('hodSchedulePage.weekWeekly')}</SelectItem>
                <SelectItem value="odd">{t('hodSchedulePage.weekOdd')}</SelectItem>
                <SelectItem value="even">{t('hodSchedulePage.weekEven')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {validation && (
          <div className={`rounded-lg border p-3 text-sm ${validation.ok ? "border-primary/30 bg-primary/5" : "border-destructive/30 bg-destructive/5"}`}>
            <div className="mb-1 flex items-center gap-2 font-semibold">
              {validation.ok ? (
                <><CheckCircle2 className="h-4 w-4 text-primary" /> <span className="text-foreground">{t('hodSchedulePage.validOk')}</span></>
              ) : (
                <><AlertTriangle className="h-4 w-4 text-destructive" /> <span className="text-destructive">{t('hodSchedulePage.validConflict')}</span></>
              )}
            </div>
            {validation.conflicts?.length > 0 && (
              <ul className="ml-5 list-disc space-y-0.5 text-xs text-destructive">
                {validation.conflicts.map((c: string, i: number) => <li key={i}>{c}</li>)}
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
          <Button variant="outline" onClick={onClose}>{t('hodSchedulePage.cancelBtn')}</Button>
          <Button variant="secondary" onClick={runValidate} disabled={validating || !form.subject_id || !form.teacher_id}>
            {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {t('hodSchedulePage.validateBtn')}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            {t('hodSchedulePage.saveBtn')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
