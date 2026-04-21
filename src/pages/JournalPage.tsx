import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Save } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Database } from "@/integrations/supabase/types";
import { ATTENDANCE_STATUSES, GRADE_KINDS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";

type AttStatus = Database["public"]["Enums"]["attendance_status"];
type GradeKind = Database["public"]["Enums"]["grade_kind"];

interface Lesson {
  id: string;
  group_id: string;
  subject_id: string;
  teacher_id: string;
  weekday: string;
  time_slot_id: string;
  semester_id: string;
}
interface Slot { id: string; slot_number: number; start_time: string; end_time: string; }
interface Subject { id: string; code: string; name_tg: string; name_ru: string; }
interface Group { id: string; name: string; }
interface Student { id: string; user_id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface Instance { id: string; lesson_date: string; topic: string | null; schedule_lesson_id: string; }

const ATT_COLOR: Record<AttStatus, string> = {
  present: "bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
  absent: "bg-destructive/10 border-destructive/40 text-destructive",
  late: "bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  excused: "bg-sky-50 border-sky-300 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400",
};

const ATT_SHORT: Record<AttStatus, string> = { present: "+", absent: "−", late: "L", excused: "E" };

export default function JournalPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();

  const isManager = hasAnyRole(["super_admin", "teacher", "head_of_department", "dean", "vice_dean"]);
  const isStudent = hasAnyRole(["student"]);
  const canEdit = isManager;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [studentGroupId, setStudentGroupId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);

  const [lessonId, setLessonId] = useState("");
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [topic, setTopic] = useState("");
  const [instance, setInstance] = useState<Instance | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<string, AttStatus>>({});
  const [grades, setGrades] = useState<Record<string, { grade: string; kind: GradeKind }>>({});
  const [saving, setSaving] = useState(false);

  const lesson = lessons.find(l => l.id === lessonId) ?? null;

  const loadLessons = async () => {
    let lessonsQ = supabase.from("schedule_lessons").select("*").is("deleted_at", null);

    if (isStudent && user) {
      // Студент танҳо дарсҳои гурӯҳи худро мебинад
      const { data: stdData } = await supabase
        .from("students")
        .select("id, group_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (stdData?.group_id) {
        setStudentGroupId(stdData.group_id);
        setStudentId(stdData.id);
        lessonsQ = lessonsQ.eq("group_id", stdData.group_id);
      }
    } else if (hasAnyRole(["teacher"]) && !hasAnyRole(["super_admin", "dean", "vice_dean", "head_of_department", "curator"]) && user) {
      // Омӯзгор танҳо дарсҳои худро мебинад
      lessonsQ = lessonsQ.eq("teacher_id", user.id);
    }

    const [lessonsRes, slotsRes, subjectsRes, groupsRes] = await Promise.all([
      lessonsQ,
      supabase.from("time_slots").select("*").order("slot_number"),
      supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null),
      supabase.from("groups").select("id, name, code").is("deleted_at", null),
    ]);
    const loadedLessons = (lessonsRes.data ?? []) as Lesson[];
    setLessons(loadedLessons);
    setSlots((slotsRes.data ?? []) as Slot[]);
    setSubjects((subjectsRes.data ?? []) as Subject[]);
    setGroups((groupsRes.data ?? []) as Group[]);
    // Студент учун аввалин дарсро автоматик интихоб кун
    if (isStudent && loadedLessons.length > 0 && !lessonId) {
      setLessonId(loadedLessons[0].id);
    }
  };

  const loadStudents = async (groupId: string) => {
    let q = supabase.from("students").select("id, user_id, student_id_number").eq("group_id", groupId).is("deleted_at", null);
    if (isStudent && user) {
      q = q.eq("user_id", user.id);
    }
    const { data: studs } = await q;
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const { data: profs } = userIds.length
      ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds)
      : { data: [] as any };
    const merged = (studs ?? []).map((s: any) => {
      const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
      return { ...s, first_name: p?.first_name, last_name: p?.last_name };
    }) as Student[];
    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);
  };

  const [syllabusTopics, setSyllabusTopics] = useState<{ id: string; topic_tg: string; week_number: number }[]>([]);

  const loadOrCreateInstance = async () => {
    if (!lesson || !date) return;

    // Fetch Syllabus Topics
    const { data: loadData } = await supabase
      .from("teacher_loads")
      .select("id")
      .eq("teacher_id", lesson.teacher_id)
      .eq("subject_id", lesson.subject_id)
      .eq("group_id", lesson.group_id)
      .eq("semester_id", lesson.semester_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (loadData) {
      const { data: syllData } = await supabase
        .from("syllabi")
        .select("id")
        .eq("teacher_load_id", loadData.id)
        .eq("status", "approved")
        .maybeSingle();

      if (syllData) {
        const { data: topics } = await supabase
          .from("syllabus_topics")
          .select("id, topic_tg, week_number")
          .eq("syllabus_id", syllData.id)
          .order("week_number");
        setSyllabusTopics(topics || []);
      } else {
        setSyllabusTopics([]);
      }
    } else {
      setSyllabusTopics([]);
    }

    const { data: ex } = await supabase
      .from("lesson_instances")
      .select("*")
      .eq("schedule_lesson_id", lesson.id)
      .eq("lesson_date", date)
      .maybeSingle();

    let inst = ex as Instance | null;
    if (!inst) {
      if (!canEdit) {
        toast.error(t("common.noData"));
        return;
      }
      const { data, error } = await supabase
        .from("lesson_instances")
        .insert({
          schedule_lesson_id: lesson.id,
          lesson_date: date,
          topic: topic || null,
        })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      inst = data as Instance;
    }
    setInstance(inst);
    setTopic(inst.topic ?? "");
    await loadStudents(lesson.group_id);

    const [att, cg] = await Promise.all([
      supabase.from("attendance").select("*").eq("lesson_instance_id", inst.id),
      supabase.from("current_grades").select("*").eq("lesson_instance_id", inst.id),
    ]);
    const attMap: Record<string, AttStatus> = {};
    (att.data ?? []).forEach((a: any) => {
      attMap[a.student_id] = a.status;
    });
    setAttendance(attMap);
    const gMap: Record<string, { grade: string; kind: GradeKind }> = {};
    (cg.data ?? []).forEach((g: any) => {
      gMap[g.student_id] = { grade: String(g.grade), kind: g.kind };
    });
    setGrades(gMap);
  };


  useEffect(() => { loadLessons(); }, []);
  useEffect(() => { setInstance(null); setStudents([]); setAttendance({}); setGrades({}); }, [lessonId, date]);

  const saveAll = async () => {
    if (!instance || !canEdit) return;
    setSaving(true);
    if (topic !== (instance.topic ?? "")) {
      await supabase.from("lesson_instances").update({ topic: topic || null }).eq("id", instance.id);
    }
    const attRows = students.filter(s => attendance[s.id]).map(s => ({
      lesson_instance_id: instance.id, student_id: s.id, status: attendance[s.id],
    }));
    if (attRows.length) {
      const { error } = await supabase.from("attendance").upsert(attRows, { onConflict: "lesson_instance_id,student_id" });
      if (error) toast.error(error.message);
    }
    const gradeRows = students.filter(s => grades[s.id]?.grade).map(s => ({
      lesson_instance_id: instance.id, student_id: s.id, grade: Number(grades[s.id].grade), kind: grades[s.id].kind,
    }));
    await supabase.from("current_grades").delete().eq("lesson_instance_id", instance.id);
    if (gradeRows.length) {
      const { error } = await supabase.from("current_grades").insert(gradeRows);
      if (error) toast.error(error.message);
    }
    setSaving(false);
    toast.success(t("common.success"));
  };

  const lessonLabel = (l: Lesson) => {
    const sub = subjects.find(x => x.id === l.subject_id);
    const grp = groups.find(x => x.id === l.group_id);
    const sl = slots.find(x => x.id === l.time_slot_id);
    return `${grp?.name ?? "?"} • ${sub ? (i18n.language === "ru" ? sub.name_ru : sub.name_tg) : "?"} • ${labels.weekday(l.weekday as any)} ${sl?.slot_number ?? ""}`;
  };

  const filteredLessons = useMemo(() => lessons, [lessons, isStudent]);

  return (
    <div className="space-y-4 max-w-[1400px]">
      <PageHeader title={t("journal.title")} />

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="grid md:grid-cols-3 gap-3">
            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs">{t("journal.lesson")}</Label>
              <Select value={lessonId} onValueChange={setLessonId}>
                <SelectTrigger><SelectValue placeholder={t("common.select")} /></SelectTrigger>
                <SelectContent>
                  {filteredLessons.map(l => <SelectItem key={l.id} value={l.id}>{lessonLabel(l)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("common.date")}</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
          </div>

          {lesson && date && (
            <div className="flex gap-2 flex-wrap">
              <Button onClick={loadOrCreateInstance} variant="outline">
                {canEdit ? t("journal.openOrCreate") : t("journal.view")}
              </Button>
              {instance && canEdit && (
                <Button onClick={saveAll} disabled={saving} className="bg-gradient-primary">
                  <Save className="h-4 w-4 mr-1" />
                  {saving ? t("common.saving") : t("common.save")}
                </Button>
              )}
            </div>
          )}

          {instance && (
            <div className="space-y-1.5">
              <Label>{t("journal.topic")}</Label>
              {syllabusTopics.length > 0 && canEdit ? (
                <Select value={topic} onValueChange={setTopic}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("journal.selectTopic")} />
                  </SelectTrigger>
                  <SelectContent>
                    {syllabusTopics.map((t) => (
                      <SelectItem key={t.id} value={t.topic_tg}>
                        Week {t.week_number}: {t.topic_tg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  readOnly={!canEdit}
                  placeholder={t("journal.topicPlaceholder")}
                />
              )}
            </div>
          )}

        </CardContent>
      </Card>

      {instance && (
        <Card>
          <CardContent className="pt-6">
            {students.length === 0 ? <EmptyState /> : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">№</TableHead>
                      <TableHead>{t("students.fullName")}</TableHead>
                      <TableHead className="w-[260px]">{t("journal.attendance")}</TableHead>
                      <TableHead className="w-[120px]">{t("journal.grade")} (0-100)</TableHead>
                      <TableHead className="w-[160px]">{t("journal.kind")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((s, i) => (
                      <TableRow key={s.id}>
                        <TableCell className="text-muted-foreground text-xs">{i + 1}</TableCell>
                        <TableCell className="font-medium text-sm">
                          {s.last_name} {s.first_name}
                          <div className="text-[10px] text-muted-foreground font-mono">{s.student_id_number}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {ATTENDANCE_STATUSES.map(st => (
                              <button
                                key={st}
                                disabled={!canEdit}
                                title={labels.attendance(st)}
                                onClick={() => setAttendance({ ...attendance, [s.id]: st })}
                                className={`h-8 w-8 rounded border text-sm font-bold transition-all ${
                                  attendance[s.id] === st
                                    ? ATT_COLOR[st] + (canEdit ? " ring-2 ring-offset-1 ring-primary/40" : "")
                                    : "border-input hover:bg-muted text-muted-foreground"
                                } ${!canEdit && "cursor-default"}`}
                              >{ATT_SHORT[st]}</button>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          {canEdit ? (
                            <Input
                              type="number" min={0} max={100} step="0.5"
                              value={grades[s.id]?.grade ?? ""}
                              onChange={e => setGrades({
                                ...grades,
                                [s.id]: { grade: e.target.value, kind: grades[s.id]?.kind ?? "oral" },
                              })}
                            />
                          ) : (
                            <span className="font-bold">{grades[s.id]?.grade ?? "—"}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {canEdit ? (
                            <Select
                              value={grades[s.id]?.kind ?? "oral"}
                              onValueChange={v => setGrades({
                                ...grades,
                                [s.id]: { grade: grades[s.id]?.grade ?? "", kind: v as GradeKind },
                              })}
                            >
                              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {GRADE_KINDS.map(k => <SelectItem key={k} value={k}>{labels.gradeKind(k)}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge variant="outline">{labels.gradeKind(grades[s.id]?.kind ?? "oral")}</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
