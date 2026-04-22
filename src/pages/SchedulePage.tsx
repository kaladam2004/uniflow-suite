import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Database } from "@/integrations/supabase/types";
import { LESSON_KINDS, WEEKDAYS, WEEK_TYPES, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { ScheduleGeneratorConfig } from "@/components/schedule/ScheduleGeneratorConfig";
import { WeekdaySelector } from "@/components/schedule/WeekdaySelector";
import { SchedulePreview } from "@/components/schedule/SchedulePreview";
import { useScheduleGenerator } from "@/hooks/useScheduleGenerator";
import { generateSchedule, getShiftSlots, GeneratedLesson as GeneratedLessonType } from "@/lib/scheduleGenerator";
import { ExistingLesson } from "@/lib/scheduleValidator";

type Weekday = Database["public"]["Enums"]["weekday"];
type WeekType = Database["public"]["Enums"]["week_type"];

interface Slot { id: string; slot_number: number; start_time: string; end_time: string; }
interface Group { id: string; name: string; code: string; faculty_id: string; }
interface Subject { id: string; code: string; name_tg: string; name_ru: string; }
interface Classroom { id: string; building: string; number: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Teacher { user_id: string; first_name: string | null; last_name: string | null; }
interface Lesson {
  id: string;
  semester_id: string;
  group_id: string;
  subject_id: string;
  teacher_id: string;
  classroom_id: string | null;
  time_slot_id: string;
  weekday: Weekday;
  week_type: WeekType;
  lesson_kind: string;
  subgroup: number | null;
  notes: string | null;
}

const lessonKindColor = (k: string) => {
  switch (k) {
    case "lecture": return "bg-primary/10 text-primary border-primary/30";
    case "seminar": return "bg-secondary/10 text-secondary border-secondary/30";
    case "lab": return "bg-accent/15 text-accent-foreground border-accent/40";
    default: return "bg-muted text-muted-foreground";
  }
};

export default function SchedulePage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, hasAnyRole, primaryRole } = useAuth();
  const canEdit = hasAnyRole(["super_admin", "dean", "vice_dean", "registrar"]);

  // Data state
  const [slots, setSlots] = useState<Slot[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);

  // UI state
  const [activeTab, setActiveTab] = useState<"manual" | "generator">("manual");
  const [studentProfile, setStudentProfile] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const [form, setForm] = useState<{
    weekday: Weekday;
    week_type: WeekType;
    time_slot_id: string;
    subject_id: string;
    teacher_id: string;
    classroom_id: string;
    lesson_kind: string;
    subgroup: string;
    notes: string;
  }>({
    weekday: "monday" as Weekday,
    week_type: "weekly" as WeekType,
    time_slot_id: "",
    subject_id: "",
    teacher_id: "",
    classroom_id: "",
    lesson_kind: "lecture",
    subgroup: "",
    notes: "",
  });

  // Generator hook
  const generator = useScheduleGenerator({
    onScheduleGenerated: (lessons) => {
      toast.success(`${lessons.length} дарс генератсия шуд.`);
    },
    onScheduleSaved: () => {
      toast.success("Ҷадвал бо муваффақият сабт шуд.");
      setActiveTab("manual");
      void loadLessons();
    },
  });

  // Load base data
  const loadBase = async () => {
    const [sl, g, sub, cl, sem, prof, ur, std] = await Promise.all([
      supabase.from("time_slots").select("*").order("slot_number"),
      supabase.from("groups").select("id, name, code, faculty_id").is("deleted_at", null).eq("is_active", true).order("name"),
      supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
      supabase.from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true).order("building"),
      supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      supabase.from("profiles").select("user_id, first_name, last_name").is("deleted_at", null),
      supabase.from("user_roles").select("user_id").in("role", ["teacher", "head_of_department"]).is("revoked_at", null),
      hasAnyRole(["student"]) ? supabase.from("students").select("id, group_id").eq("user_id", user!.id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    setSlots((sl.data ?? []) as Slot[]);
    setGroups((g.data ?? []) as Group[]);
    setSubjects((sub.data ?? []) as Subject[]);
    setClassrooms((cl.data ?? []) as Classroom[]);
    const sems = (sem.data ?? []) as Semester[];
    setSemesters(sems);
    const teacherIds = new Set((ur.data ?? []).map((r: any) => r.user_id));
    setTeachers(((prof.data ?? []) as Teacher[]).filter((p) => teacherIds.has(p.user_id)));
    
    const curSemId = sems.find((s) => s.is_current)?.id ?? sems[0]?.id ?? "";
    generator.setSemesterId(curSemId);

    if (std?.data) {
      setStudentProfile(std.data);
      generator.setGroupId(std.data.group_id);
    } else {
      generator.setGroupId((g.data ?? [])[0]?.id ?? "");
    }
  };

  // Load lessons
  const loadLessons = async () => {
    if (!generator.groupId || !generator.semesterId) {
      setLessons([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("schedule_lessons")
      .select("*")
      .eq("group_id", generator.groupId)
      .eq("semester_id", generator.semesterId);
    if (error) toast.error(error.message);
    setLessons((data ?? []) as Lesson[]);
    setLoading(false);
  };

  // Effects
  useEffect(() => {
    void loadBase();
  }, []);

  useEffect(() => {
    void loadLessons();
  }, [generator.groupId, generator.semesterId]);

  // Helpers
  const subjName = (id: string) => {
    const s = subjects.find((x) => x.id === id);
    return s ? (i18n.language === "ru" ? s.name_ru : s.name_tg) : "—";
  };

  const teacherName = (id: string) => {
    const tr = teachers.find((x) => x.user_id === id);
    return tr ? `${tr.last_name ?? ""} ${tr.first_name ?? ""}`.trim() || "—" : "—";
  };

  const roomName = (id: string | null) => {
    if (!id) return "";
    const c = classrooms.find((x) => x.id === id);
    return c ? `${c.building}-${c.number}` : "";
  };

  const cellLessons = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    lessons.forEach((l) => {
      const key = `${l.weekday}_${l.time_slot_id}`;
      const arr = map.get(key) ?? [];
      arr.push(l);
      map.set(key, arr);
    });
    return map;
  }, [lessons]);

  // Manual lesson management
  const openCreate = (weekday: Weekday, slot_id: string) => {
    setEditing(null);
    setForm({
      weekday,
      week_type: "weekly",
      time_slot_id: slot_id,
      subject_id: subjects[0]?.id ?? "",
      teacher_id: teachers[0]?.user_id ?? "",
      classroom_id: "",
      lesson_kind: "lecture",
      subgroup: "",
      notes: "",
    });
    setOpen(true);
  };

  const openEdit = (l: Lesson) => {
    setEditing(l);
    setForm({
      weekday: l.weekday,
      week_type: l.week_type,
      time_slot_id: l.time_slot_id,
      subject_id: l.subject_id,
      teacher_id: l.teacher_id,
      classroom_id: l.classroom_id ?? "",
      lesson_kind: l.lesson_kind,
      subgroup: l.subgroup?.toString() ?? "",
      notes: l.notes ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.subject_id || !form.teacher_id || !form.time_slot_id) {
      return toast.error(t("common.required"));
    }

    const payload = {
      semester_id: generator.semesterId,
      group_id: generator.groupId,
      subject_id: form.subject_id,
      teacher_id: form.teacher_id,
      classroom_id: form.classroom_id || null,
      time_slot_id: form.time_slot_id,
      weekday: form.weekday,
      week_type: form.week_type,
      lesson_kind: form.lesson_kind,
      subgroup: form.subgroup ? Number(form.subgroup) : null,
      notes: form.notes || null,
    };

    const { error } = editing
      ? await supabase.from("schedule_lessons").update(payload).eq("id", editing.id)
      : await supabase.from("schedule_lessons").insert(payload);

    if (error) {
      if (error.message.includes("unique") || error.message.includes("duplicate")) {
        return toast.error("Конфликт: ин гурӯҳ/омӯзгор/ҳуҷра дар ин вақт банд аст");
      }
      return toast.error(error.message);
    }

    setOpen(false);
    toast.success(t("common.success"));
    void loadLessons();
  };

  const remove = async (l: Lesson) => {
    if (!confirm(t("common.delete") + "?")) return;
    const { error } = await supabase.from("schedule_lessons").delete().eq("id", l.id);
    if (error) return toast.error(error.message);
    void loadLessons();
  };

  // Generator actions
  const handleGenerateSchedule = () => {
    generator.generatePreview({
      slots,
      subjects,
      teachers,
      classrooms,
    });
  };

  const handleSaveGeneratedSchedule = async () => {
    if (!generator.previewLessons.length) {
      toast.error("Пешнамоиш вуҷуд надорад.");
      return;
    }

    if (!generator.groupId || !generator.semesterId) {
      toast.error("Гурӯҳ ва семестр бояд муайян карда шаванд.");
      return;
    }

    const existingLessons: ExistingLesson[] = lessons.map((l) => ({
      id: l.id,
      weekday: l.weekday,
      time_slot_id: l.time_slot_id,
      week_type: l.week_type,
      teacher_id: l.teacher_id,
      classroom_id: l.classroom_id,
      group_id: l.group_id,
    }));

    const validation = generator.validateSchedule(existingLessons);
    if (!validation.isValid) {
      toast.error(validation.errors.join("\n"));
      return;
    }

    // Delete existing if overwrite is enabled
    if (generator.overwriteExisting && lessons.length > 0) {
      const { error: deleteError } = await supabase
        .from("schedule_lessons")
        .delete()
        .eq("group_id", generator.groupId)
        .eq("semester_id", generator.semesterId);

      if (deleteError) {
        toast.error(deleteError.message);
        return;
      }
    }

    // Save new lessons
    const payloads = generator.previewLessons.map((lesson) => ({
      semester_id: generator.semesterId,
      group_id: generator.groupId,
      subject_id: lesson.subject_id,
      teacher_id: lesson.teacher_id,
      classroom_id: lesson.classroom_id || null,
      time_slot_id: lesson.time_slot_id,
      weekday: lesson.weekday,
      week_type: lesson.week_type,
      lesson_kind: lesson.lesson_kind,
      subgroup: lesson.subgroup,
      notes: lesson.notes,
    }));

    const { error } = await supabase.from("schedule_lessons").insert(payloads);
    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Ҷадвали генератсияшуда бо муваффақият сабт шуд.");
    generator.clearPreview();
    generator.setShift("");
    setActiveTab("manual");
    await loadLessons();
  };

  return (
    <div className="space-y-4 max-w-[1500px]">
      <PageHeader title={t("schedule.title")} />

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex gap-3 flex-wrap items-center">
            {!hasAnyRole(["student"]) && (
              <div className="space-y-1.5 min-w-[220px]">
                <Label className="text-xs">{t("schedule.group")}</Label>
                <Select value={generator.groupId} onValueChange={generator.setGroupId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5 min-w-[220px]">
              <Label className="text-xs">Семестр</Label>
              <Select value={generator.semesterId} onValueChange={generator.setSemesterId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {semesters.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {labels.semesterType(s.type as any)}
                      {s.is_current ? " (★)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {hasAnyRole(["student"]) && (
              <Badge variant="outline" className="h-10 px-4 bg-primary/5 border-primary/20 text-primary font-medium">
                Гурӯҳи шумо: {groups.find((g) => g.id === generator.groupId)?.name || "—"}
              </Badge>
            )}
          </div>

          {canEdit && (
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "manual" | "generator")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual">📋 Ҷадвали Ҷорӣ</TabsTrigger>
                <TabsTrigger value="generator">⚙️ Генератор</TabsTrigger>
              </TabsList>

              <TabsContent value="generator" className="space-y-4">
                <ScheduleGeneratorConfig
                  groupId={generator.groupId}
                  groups={groups}
                  onGroupChange={generator.setGroupId}
                  shift={generator.shift}
                  onShiftChange={generator.setShift}
                  slots={slots}
                  semesterId={generator.semesterId}
                  semesters={semesters}
                  onSemesterChange={generator.setSemesterId}
                  onGenerateClick={handleGenerateSchedule}
                  isLoading={generator.isPreviewing}
                />

                {generator.shift && (
                  <WeekdaySelector
                    selectedWeekdays={generator.selectedWeekdays}
                    onWeekdayToggle={generator.setSelectedWeekday}
                    onSelectAll={generator.toggleAllWeekdays}
                    maxDays={6}
                  />
                )}

                {generator.previewLessons.length > 0 && (
                  <SchedulePreview
                    lessons={generator.previewLessons}
                    errors={generator.previewErrors}
                    isLoading={generator.isSaving}
                    onSave={handleSaveGeneratedSchedule}
                  />
                )}

                <div className="space-y-3 p-4 bg-muted/40 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-sm">Опцияҳои Сабт</h4>
                      <p className="text-xs text-muted-foreground">Ҷадвали мавҷуда ро қабул кунед?</p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={generator.overwriteExisting}
                      onCheckedChange={(v) => generator.setOverwriteExisting(!!v)}
                    />
                    <span className="text-sm">Иваз кардани ҷадвали мавҷуда</span>
                  </label>
                </div>
              </TabsContent>

              <TabsContent value="manual" className="space-y-4">
                {!generator.groupId || !generator.semesterId ? (
                  <EmptyState />
                ) : loading ? (
                  <div className="text-center py-10 text-sm text-muted-foreground">{t("common.loading")}</div>
                ) : (
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40">
                        <tr>
                          <th className="p-2 border-b text-left w-[100px]">{t("schedule.time")}</th>
                          {WEEKDAYS.map((d) => (
                            <th key={d} className="p-2 border-b text-left min-w-[180px]">
                              {labels.weekday(d)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {slots.map((s) => (
                          <tr key={s.id} className="border-b">
                            <td className="p-2 align-top text-xs font-mono text-muted-foreground">
                              <div className="font-semibold text-foreground">{s.slot_number}</div>
                              <div>{s.start_time.slice(0, 5)}</div>
                              <div>{s.end_time.slice(0, 5)}</div>
                            </td>
                            {WEEKDAYS.map((d) => {
                              const cell = cellLessons.get(`${d}_${s.id}`) ?? [];
                              return (
                                <td key={d} className="p-1 align-top border-l min-h-[80px]">
                                  <div className="space-y-1">
                                    {cell.map((l) => (
                                      <div
                                        key={l.id}
                                        className={`rounded border p-2 text-xs cursor-pointer hover:shadow-sm ${lessonKindColor(l.lesson_kind)}`}
                                        onClick={() => canEdit && openEdit(l)}
                                      >
                                        <div className="font-semibold truncate">{subjName(l.subject_id)}</div>
                                        <div className="text-[10px] opacity-80 truncate">{teacherName(l.teacher_id)}</div>
                                        <div className="flex items-center justify-between text-[10px] mt-1">
                                          <span>{roomName(l.classroom_id)}</span>
                                          {l.week_type !== "weekly" && (
                                            <Badge variant="outline" className="h-4 text-[9px] px-1">
                                              {labels.weekType(l.week_type)}
                                            </Badge>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                    {canEdit && (
                                      <button
                                        onClick={() => openCreate(d, s.id)}
                                        className="w-full text-[10px] text-muted-foreground hover:text-foreground hover:bg-muted/40 rounded py-1 transition-colors"
                                      >
                                        <Plus className="h-3 w-3 inline" />
                                      </button>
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
                )}
              </TabsContent>
            </Tabs>
          )}

          {!canEdit && (
            <>
              {!generator.groupId || !generator.semesterId ? (
                <EmptyState />
              ) : loading ? (
                <div className="text-center py-10 text-sm text-muted-foreground">{t("common.loading")}</div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40">
                      <tr>
                        <th className="p-2 border-b text-left w-[100px]">{t("schedule.time")}</th>
                        {WEEKDAYS.map((d) => (
                          <th key={d} className="p-2 border-b text-left min-w-[180px]">
                            {labels.weekday(d)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((s) => (
                        <tr key={s.id} className="border-b">
                          <td className="p-2 align-top text-xs font-mono text-muted-foreground">
                            <div className="font-semibold text-foreground">{s.slot_number}</div>
                            <div>{s.start_time.slice(0, 5)}</div>
                            <div>{s.end_time.slice(0, 5)}</div>
                          </td>
                          {WEEKDAYS.map((d) => {
                            const cell = cellLessons.get(`${d}_${s.id}`) ?? [];
                            return (
                              <td key={d} className="p-1 align-top border-l min-h-[80px]">
                                <div className="space-y-1">
                                  {cell.map((l) => (
                                    <div
                                      key={l.id}
                                      className={`rounded border p-2 text-xs ${lessonKindColor(l.lesson_kind)}`}
                                    >
                                      <div className="font-semibold truncate">{subjName(l.subject_id)}</div>
                                      <div className="text-[10px] opacity-80 truncate">{teacherName(l.teacher_id)}</div>
                                      <div className="flex items-center justify-between text-[10px] mt-1">
                                        <span>{roomName(l.classroom_id)}</span>
                                        {l.week_type !== "weekly" && (
                                          <Badge variant="outline" className="h-4 text-[9px] px-1">
                                            {labels.weekType(l.week_type)}
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? t("common.edit") : t("schedule.addLesson")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("schedule.weekday")}</Label>
                <Select
                  value={form.weekday}
                  onValueChange={(v) => setForm({ ...form, weekday: v as Weekday })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WEEKDAYS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {labels.weekday(d)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("schedule.slot")}</Label>
                <Select value={form.time_slot_id} onValueChange={(v) => setForm({ ...form, time_slot_id: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {slots.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.slot_number}: {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("schedule.subject")}</Label>
              <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("schedule.teacher")}</Label>
              <Select value={form.teacher_id} onValueChange={(v) => setForm({ ...form, teacher_id: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {teachers.map((tr) => (
                    <SelectItem key={tr.user_id} value={tr.user_id}>
                      {tr.last_name} {tr.first_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>{t("schedule.classroom")}</Label>
                <Select
                  value={form.classroom_id || "none"}
                  onValueChange={(v) => setForm({ ...form, classroom_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {classrooms.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.building}-{c.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("schedule.lessonKind")}</Label>
                <Select value={form.lesson_kind} onValueChange={(v) => setForm({ ...form, lesson_kind: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LESSON_KINDS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {labels.lessonKind(k)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("schedule.weekType")}</Label>
                <Select
                  value={form.week_type}
                  onValueChange={(v) => setForm({ ...form, week_type: v as WeekType })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WEEK_TYPES.map((w) => (
                      <SelectItem key={w} value={w}>
                        {labels.weekType(w)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("schedule.subgroup")}</Label>
              <Input
                type="number"
                min={1}
                value={form.subgroup}
                onChange={(e) => setForm({ ...form, subgroup: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter className="flex-row-reverse sm:flex-row">
            {editing && (
              <Button
                variant="ghost"
                className="text-destructive mr-auto"
                onClick={() => {
                  remove(editing);
                  setOpen(false);
                }}
              >
                <Trash2 className="h-4 w-4 mr-1" />
                {t("common.delete")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} className="bg-gradient-primary">
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
