import { useEffect, useMemo, useState } from "react";
import { Save, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database } from "@/integrations/supabase/types";
import { ATTENDANCE_STATUSES, GRADE_KINDS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";

type AttStatus = Database["public"]["Enums"]["attendance_status"];
type GradeKind = Database["public"]["Enums"]["grade_kind"];

interface Lesson   { id: string; group_id: string; subject_id: string; teacher_id: string; weekday: string; time_slot_id: string; semester_id: string; }
interface Slot     { id: string; slot_number: number; start_time: string; end_time: string; }
interface Subject  { id: string; code: string; name_tg: string; name_ru: string; }
interface Group    { id: string; name: string; }
interface Student  { id: string; user_id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface Instance { id: string; lesson_date: string; topic: string | null; schedule_lesson_id: string; }

const ATT_LABEL: Record<AttStatus, string> = { present: "Ҳ", absent: "Й", late: "К", excused: "У" };
const ATT_STYLE: Record<AttStatus, string> = {
  present: "bg-green-500 text-white border-green-500",
  absent:  "bg-red-500  text-white border-red-500",
  late:    "bg-amber-400 text-white border-amber-400",
  excused: "bg-sky-400  text-white border-sky-400",
};

export default function JournalPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();

  const isManager = hasAnyRole(["super_admin", "teacher", "head_of_department", "dean", "vice_dean"]);
  const isStudent = hasAnyRole(["student"]);
  const canEdit = isManager;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [slots,   setSlots]   = useState<Slot[]>([]);
  const [subjects,setSubjects]= useState<Subject[]>([]);
  const [groups,  setGroups]  = useState<Group[]>([]);
  const [studentGroupId, setStudentGroupId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState("");
  const [date,   setDate]    = useState<string>(new Date().toISOString().slice(0, 10));
  const [topic,  setTopic]   = useState("");
  const [instance, setInstance] = useState<Instance | null>(null);
  const [students,  setStudents]  = useState<Student[]>([]);
  const [attendance,setAttendance]= useState<Record<string, AttStatus>>({});
  const [grades,    setGrades]    = useState<Record<string, { grade: string; kind: GradeKind }>>({});
  const [saving,    setSaving]    = useState(false);
  const [syllabusTopics, setSyllabusTopics] = useState<{ id: string; topic_tg: string; week_number: number }[]>([]);

  const lesson = lessons.find(l => l.id === lessonId) ?? null;

  const loadLessons = async () => {
    let q = supabase.from("schedule_lessons").select("*").is("deleted_at", null);
    if (isStudent && user) {
      const { data: stdData } = await supabase.from("students").select("id, group_id").eq("user_id", user.id).maybeSingle();
      if (stdData?.group_id) { setStudentGroupId(stdData.group_id); setStudentId(stdData.id); q = q.eq("group_id", stdData.group_id); }
    } else if (hasAnyRole(["teacher"]) && !hasAnyRole(["super_admin", "dean", "vice_dean", "head_of_department", "curator"]) && user) {
      q = q.eq("teacher_id", user.id);
    }
    const [lessonsRes, slotsRes, subjectsRes, groupsRes] = await Promise.all([q, supabase.from("time_slots").select("*").order("slot_number"), supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null), supabase.from("groups").select("id, name, code").is("deleted_at", null)]);
    const loadedLessons = (lessonsRes.data ?? []) as Lesson[];
    setLessons(loadedLessons); setSlots((slotsRes.data ?? []) as Slot[]); setSubjects((subjectsRes.data ?? []) as Subject[]); setGroups((groupsRes.data ?? []) as Group[]);
    if (isStudent && loadedLessons.length > 0 && !lessonId) setLessonId(loadedLessons[0].id);
  };

  const loadStudents = async (groupId: string) => {
    let q = supabase.from("students").select("id, user_id, student_id_number").eq("group_id", groupId).is("deleted_at", null);
    if (isStudent && user) q = q.eq("user_id", user.id);
    const { data: studs } = await q;
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const { data: profs } = userIds.length ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds) : { data: [] as any };
    const merged = (studs ?? []).map((s: any) => { const p = (profs ?? []).find((p: any) => p.user_id === s.user_id); return { ...s, first_name: p?.first_name, last_name: p?.last_name }; }) as Student[];
    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);
  };

  const loadOrCreateInstance = async () => {
    if (!lesson || !date) return;
    const { data: loadData } = await supabase.from("teacher_loads").select("id").eq("teacher_id", lesson.teacher_id).eq("subject_id", lesson.subject_id).eq("group_id", lesson.group_id).eq("semester_id", lesson.semester_id).is("deleted_at", null).maybeSingle();
    if (loadData) {
      const { data: syllData } = await supabase.from("syllabi").select("id").eq("teacher_load_id", loadData.id).eq("status", "approved").maybeSingle();
      if (syllData) { const { data: topics } = await supabase.from("syllabus_topics").select("id, topic_tg, week_number").eq("syllabus_id", syllData.id).order("week_number"); setSyllabusTopics(topics || []); }
      else setSyllabusTopics([]);
    } else setSyllabusTopics([]);
    const { data: ex } = await supabase.from("lesson_instances").select("*").eq("schedule_lesson_id", lesson.id).eq("lesson_date", date).maybeSingle();
    let inst = ex as Instance | null;
    if (!inst) {
      if (!canEdit) { toast.error(t("common.noData")); return; }
      const { data, error } = await supabase.from("lesson_instances").insert({ schedule_lesson_id: lesson.id, lesson_date: date, topic: topic || null }).select().single();
      if (error) { toast.error(error.message); return; }
      inst = data as Instance;
    }
    setInstance(inst); setTopic(inst.topic ?? "");
    await loadStudents(lesson.group_id);
    const [att, cg] = await Promise.all([supabase.from("attendance").select("*").eq("lesson_instance_id", inst.id), supabase.from("current_grades").select("*").eq("lesson_instance_id", inst.id)]);
    const attMap: Record<string, AttStatus> = {};
    (att.data ?? []).forEach((a: any) => { attMap[a.student_id] = a.status; });
    setAttendance(attMap);
    const gMap: Record<string, { grade: string; kind: GradeKind }> = {};
    (cg.data ?? []).forEach((g: any) => { gMap[g.student_id] = { grade: String(g.grade), kind: g.kind }; });
    setGrades(gMap);
  };

  useEffect(() => { loadLessons(); }, []);
  useEffect(() => { setInstance(null); setStudents([]); setAttendance({}); setGrades({}); }, [lessonId, date]);

  const saveAll = async () => {
    if (!instance || !canEdit) return;
    setSaving(true);
    if (topic !== (instance.topic ?? "")) await supabase.from("lesson_instances").update({ topic: topic || null }).eq("id", instance.id);
    const attRows = students.filter(s => attendance[s.id]).map(s => ({ lesson_instance_id: instance.id, student_id: s.id, status: attendance[s.id] }));
    if (attRows.length) { const { error } = await supabase.from("attendance").upsert(attRows, { onConflict: "lesson_instance_id,student_id" }); if (error) toast.error(error.message); }
    const gradeRows = students.filter(s => grades[s.id]?.grade).map(s => ({ lesson_instance_id: instance.id, student_id: s.id, grade: Number(grades[s.id].grade), kind: grades[s.id].kind }));
    await supabase.from("current_grades").delete().eq("lesson_instance_id", instance.id);
    if (gradeRows.length) { const { error } = await supabase.from("current_grades").insert(gradeRows); if (error) toast.error(error.message); }
    setSaving(false);
    toast.success("Журнал захира шуд");
  };

  const lessonLabel = (l: Lesson) => {
    const sub = subjects.find(x => x.id === l.subject_id);
    const grp = groups.find(x => x.id === l.group_id);
    const sl  = slots.find(x => x.id === l.time_slot_id);
    return `${grp?.name ?? "?"} • ${sub ? (i18n.language === "ru" ? sub.name_ru : sub.name_tg) : "?"} • ${labels.weekday(l.weekday as any)} ${sl?.slot_number ?? ""}`;
  };

  const filteredLessons = useMemo(() => lessons, [lessons]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Электронй журнал</h1>
        <div className="flex gap-2">
          {instance && canEdit && (
            <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={saveAll} disabled={saving}>
              <Save className="h-4 w-4 mr-2" /> {saving ? "Сабт..." : "Сабт кунед"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" /> Чоп кардан
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="min-w-[80px]">
            <p className="text-xs text-gray-500 mb-1">Сана</p>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="h-9 text-sm border-gray-200 w-36" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <p className="text-xs text-gray-500 mb-1">Фани / Гурӯҳ</p>
            <Select value={lessonId} onValueChange={setLessonId}>
              <SelectTrigger className="h-9 text-sm border-gray-200"><SelectValue placeholder="Дарсро интихоб кунед" /></SelectTrigger>
              <SelectContent>
                {filteredLessons.map(l => <SelectItem key={l.id} value={l.id}>{lessonLabel(l)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {lesson && date && (
            <Button size="sm" className="h-9 mt-auto bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={loadOrCreateInstance}>
              {canEdit ? "Очидан / Сохтан" : "Кӯрастан"}
            </Button>
          )}
        </div>

        {/* Topic */}
        {instance && (
          <div className="mt-3 flex items-center gap-3">
            <p className="text-xs text-gray-500 shrink-0">Мавзӯи дарс:</p>
            {syllabusTopics.length > 0 && canEdit ? (
              <Select value={topic} onValueChange={setTopic}>
                <SelectTrigger className="h-8 text-sm border-gray-200 flex-1"><SelectValue placeholder="Мавзӯро интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  {syllabusTopics.map((t) => (
                    <SelectItem key={t.id} value={t.topic_tg}>Ҳафта {t.week_number}: {t.topic_tg}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} readOnly={!canEdit} placeholder="Мавзӯи дарсро ворид кунед" className="h-8 text-sm border-gray-200 flex-1" />
            )}
          </div>
        )}
      </div>

      {/* Attendance Table */}
      {instance && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {students.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">Донишҷӯ ёфт нашуд</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                  <th className="px-4 py-3 text-left font-medium">№</th>
                  <th className="px-4 py-3 text-left font-medium">Ном ва насаб</th>
                  <th className="px-4 py-3 text-left font-medium">Хузур</th>
                  <th className="px-4 py-3 text-left font-medium">Баҳо</th>
                  <th className="px-4 py-3 text-left font-medium">Навъи баҳо</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                    <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">{s.last_name} {s.first_name}</div>
                      <div className="text-[11px] text-gray-400 font-mono">{s.student_id_number}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        {ATTENDANCE_STATUSES.map(st => (
                          <button
                            key={st}
                            disabled={!canEdit}
                            title={labels.attendance(st)}
                            onClick={() => setAttendance({ ...attendance, [s.id]: st })}
                            className={`h-8 w-8 rounded border text-xs font-bold transition-all ${
                              attendance[s.id] === st
                                ? ATT_STYLE[st]
                                : "border-gray-200 text-gray-400 hover:bg-gray-100"
                            } disabled:cursor-default`}
                          >{ATT_LABEL[st]}</button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <Input type="number" min={0} max={100} step="0.5" value={grades[s.id]?.grade ?? ""} onChange={e => setGrades({ ...grades, [s.id]: { grade: e.target.value, kind: grades[s.id]?.kind ?? "oral" } })} className="w-20 h-8 text-sm border-gray-200" />
                      ) : (
                        <span className="font-bold">{grades[s.id]?.grade ?? "—"}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <Select value={grades[s.id]?.kind ?? "oral"} onValueChange={v => setGrades({ ...grades, [s.id]: { grade: grades[s.id]?.grade ?? "", kind: v as GradeKind } })}>
                          <SelectTrigger className="h-8 w-32 text-sm border-gray-200"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {GRADE_KINDS.map(k => <SelectItem key={k} value={k}>{labels.gradeKind(k)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs text-gray-500">{labels.gradeKind(grades[s.id]?.kind ?? "oral")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Materials section */}
      {instance && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-700 text-sm mb-3">Маводҳои дарс</h3>
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span className="flex items-center gap-1.5 text-blue-600 hover:underline cursor-pointer">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
              Лексия_{date}.pdf
            </span>
            <span className="flex items-center gap-1.5 text-purple-600 hover:underline cursor-pointer">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
              Презентация.pptx
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
