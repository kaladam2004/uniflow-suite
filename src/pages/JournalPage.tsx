import { useEffect, useMemo, useState } from "react";
import { Save, Printer, Calendar, BookOpen, Users, ChevronRight, CheckCircle2, AlertCircle, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database } from "@/integrations/supabase/types";
import { ATTENDANCE_STATUSES, GRADE_KINDS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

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
  present: "bg-emerald-500 text-white border-emerald-500 shadow-sm shadow-emerald-200",
  absent:  "bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-200",
  late:    "bg-amber-400 text-white border-amber-400 shadow-sm shadow-amber-200",
  excused: "bg-blue-400 text-white border-blue-400 shadow-sm shadow-blue-200",
};

export default function JournalPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, roles, primaryRole } = useAuth();

  const isTeacher = primaryRole === "teacher";
  const isManager = ["super_admin", "dean", "vice_dean", "head_of_department", "curator"].includes(primaryRole || "");
  const canEdit = isTeacher || isManager;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [slots,   setSlots]   = useState<Slot[]>([]);
  const [subjects,setSubjects]= useState<Subject[]>([]);
  const [groups,  setGroups]  = useState<Group[]>([]);
  const [lessonId, setLessonId] = useState("");
  const [date,   setDate]    = useState<string>(new Date().toISOString().slice(0, 10));
  const [topic,  setTopic]   = useState("");
  const [instance, setInstance] = useState<Instance | null>(null);
  const [students,  setStudents]  = useState<Student[]>([]);
  const [attendance,setAttendance]= useState<Record<string, AttStatus>>({});
  const [comments,  setComments]  = useState<Record<string, string>>({});
  const [grades,    setGrades]    = useState<Record<string, { grade: string; kind: GradeKind }>>({});
  const [loading,   setLoading]   = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [syllabusTopics, setSyllabusTopics] = useState<{ id: string; topic_tg: string; week_number: number }[]>([]);

  const lesson = useMemo(() => lessons.find(l => l.id === lessonId), [lessons, lessonId]);

  const loadLessons = async () => {
    setLoading(true);
    
    // Get active semester first
    const { data: activeSemester } = await supabase
      .from("semesters")
      .select("id")
      .eq("is_current", true)
      .maybeSingle();

    let query = supabase.from("schedule_lessons").select("*");
    
    if (activeSemester) {
      query = query.eq("semester_id", activeSemester.id);
    }

    if (isTeacher) {
      query = query.eq("teacher_id", user?.id!);
    } else if (primaryRole === "vice_dean" || primaryRole === "dean") {
      const facultyId = roles.find(r => r.role === primaryRole)?.faculty_id;
      if (facultyId) {
        const { data: facultyGroups } = await supabase.from("groups").select("id").eq("faculty_id", facultyId);
        if (facultyGroups) query = query.in("group_id", facultyGroups.map(g => g.id));
      }
    }
    
    const { data: lessonsRes } = await query;
    const lessonsData = (lessonsRes ?? []) as Lesson[];
    
    const subjectIds = Array.from(new Set(lessonsData.map(l => l.subject_id)));
    const groupIds = Array.from(new Set(lessonsData.map(l => l.group_id)));

    const [slotsRes, subjectsRes, groupsRes] = await Promise.all([
      supabase.from("time_slots").select("*").order("slot_number"),
      supabase.from("subjects").select("id, code, name_tg, name_ru").in("id", subjectIds.length > 0 ? subjectIds : ["none"]).is("deleted_at", null),
      supabase.from("groups").select("id, name, code").in("id", groupIds.length > 0 ? groupIds : ["none"]).is("deleted_at", null)
    ]);

    setLessons(lessonsData);
    setSlots((slotsRes.data ?? []) as Slot[]);
    setSubjects((subjectsRes.data ?? []) as Subject[]);
    setGroups((groupsRes.data ?? []) as Group[]);
    setLoading(false);
  };

  const loadStudents = async (groupId: string) => {
    const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number").eq("group_id", groupId).is("deleted_at", null);
    if (!studs) return;

    const userIds = studs.map(s => s.user_id);
    const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
    
    const merged = studs.map(s => {
      const p = profs?.find(p => p.user_id === s.user_id);
      return { ...s, first_name: p?.first_name, last_name: p?.last_name };
    }) as Student[];

    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);
  };

  const loadOrCreateInstance = async () => {
    if (!lesson || !date) return;
    setLoading(true);

    const { data: loadData } = await supabase.from("teacher_loads").select("id").eq("teacher_id", lesson.teacher_id).eq("subject_id", lesson.subject_id).eq("group_id", lesson.group_id).eq("semester_id", lesson.semester_id).is("deleted_at", null).maybeSingle();
    if (loadData) {
      const { data: syllData } = await supabase.from("syllabi").select("id").eq("teacher_load_id", loadData.id).eq("status", "approved").maybeSingle();
      if (syllData) {
        const { data: topics } = await supabase.from("syllabus_topics").select("id, topic_tg, week_number").eq("syllabus_id", syllData.id).order("week_number");
        setSyllabusTopics(topics || []);
      } else setSyllabusTopics([]);
    }

    const { data: ex } = await supabase.from("lesson_instances").select("*").eq("schedule_lesson_id", lesson.id).eq("lesson_date", date).maybeSingle();
    let inst = ex as Instance | null;
    
    if (!inst) {
      if (!canEdit) { toast.error("Нақшаи дарсӣ ёфт нашуд"); setLoading(false); return; }
      const { data, error } = await supabase.from("lesson_instances").insert({ schedule_lesson_id: lesson.id, lesson_date: date, topic: topic || null }).select().single();
      if (error) { toast.error(error.message); setLoading(false); return; }
      inst = data as Instance;
    }

    setInstance(inst);
    setTopic(inst.topic ?? "");
    await loadStudents(lesson.group_id);

    const [att, cg] = await Promise.all([
      supabase.from("attendance").select("*").eq("lesson_instance_id", inst.id),
      supabase.from("current_grades").select("*").eq("lesson_instance_id", inst.id)
    ]);

    const attMap: Record<string, AttStatus> = {};
    const commMap: Record<string, string> = {};
    (att.data ?? []).forEach((a: any) => { 
      attMap[a.student_id] = a.status; 
      commMap[a.student_id] = a.notes || "";
    });
    setAttendance(attMap);
    setComments(commMap);

    const gMap: Record<string, { grade: string; kind: GradeKind }> = {};
    (cg.data ?? []).forEach((g: any) => { gMap[g.student_id] = { grade: String(g.grade), kind: g.kind }; });
    setGrades(gMap);
    
    setLoading(false);
  };

  useEffect(() => { loadLessons(); }, [user?.id, primaryRole]);
  useEffect(() => { setInstance(null); setStudents([]); setAttendance({}); setGrades({}); setComments({}); }, [lessonId, date]);

  const saveAll = async () => {
    if (!instance || !canEdit) return;
    setSaving(true);
    try {
      if (topic !== (instance.topic ?? "")) {
        await supabase.from("lesson_instances").update({ topic: topic || null }).eq("id", instance.id);
      }
      
      const attRows = students.filter(s => attendance[s.id] || comments[s.id]).map(s => ({
        lesson_instance_id: instance.id,
        student_id: s.id,
        status: attendance[s.id] || "present" as AttStatus,
        notes: comments[s.id] || null,
        recorded_by: user?.id
      }));
      
      if (attRows.length) {
        await supabase.from("attendance").upsert(attRows, { onConflict: "lesson_instance_id,student_id" });
      }

      const gradeRows = students.filter(s => grades[s.id]?.grade).map(s => ({
        lesson_instance_id: instance.id,
        student_id: s.id,
        grade: Number(grades[s.id].grade),
        kind: grades[s.id].kind,
        recorded_by: user?.id
      }));
      
      await supabase.from("current_grades").delete().eq("lesson_instance_id", instance.id);
      if (gradeRows.length) {
        await supabase.from("current_grades").insert(gradeRows);
      }
      
      toast.success("Бо муваффақият захира шуд");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const lessonLabel = (l: Lesson) => {
    const sub = subjects.find(x => x.id === l.subject_id);
    const grp = groups.find(x => x.id === l.group_id);
    const sl  = slots.find(x => x.id === l.time_slot_id);
    return `${grp?.name ?? "?"} • ${sub ? (i18n.language === "ru" ? sub.name_ru : sub.name_tg) : "?"} • ${labels.weekday(l.weekday as any)} (${sl?.start_time?.slice(0, 5)})`;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="smart-page-h1 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            Журнали электронӣ
          </h1>
          <p className="smart-page-subtitle">Идоракунии давомот ва баҳогузорӣ</p>
        </div>
        <div className="flex items-center gap-2">
          {instance && canEdit && (
            <Button className="premium-btn-primary bg-emerald-600 hover:bg-emerald-700 text-white" onClick={saveAll} disabled={saving}>
              <Save className="h-4 w-4 mr-2" /> {saving ? "Сабт..." : "Захира кардан"}
            </Button>
          )}
          <Button variant="outline" className="h-10 rounded-xl" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" /> Чоп
          </Button>
        </div>
      </div>

      <PremiumCard>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <div className="space-y-2">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Санаи дарс
            </label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="h-11 bg-background" />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> Интихоби фан ва гурӯҳ
            </label>
            <div className="flex gap-2">
              <Select value={lessonId} onValueChange={setLessonId}>
                <SelectTrigger className="h-11 bg-background flex-1">
                  <SelectValue placeholder="Дарсро интихоб кунед" />
                </SelectTrigger>
                <SelectContent>
                  {lessons.map(l => <SelectItem key={l.id} value={l.id}>{lessonLabel(l)}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button className="premium-btn-primary h-11 px-6 min-w-[120px]" onClick={loadOrCreateInstance} disabled={!lessonId || loading}>
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Боргузорӣ
                  </span>
                ) : canEdit ? "Кушодан" : "Дидан"}
              </Button>
            </div>
          </div>
        </div>

        {instance && (
          <div className="mt-6 pt-6 border-t border-border flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap">
              <BookOpen className="h-3.5 w-3.5" /> Мавзӯи дарс:
            </label>
            {syllabusTopics.length > 0 && canEdit ? (
              <Select value={topic} onValueChange={setTopic}>
                <SelectTrigger className="h-10 bg-primary/5 border-primary/20 flex-1">
                  <SelectValue placeholder="Мавзӯи силлабусро интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="max-w-2xl">
                  {syllabusTopics.map((t) => (
                    <SelectItem key={t.id} value={t.topic_tg}>
                      <span className="font-bold text-primary mr-2">Ҳафтаи {t.week_number}:</span> {t.topic_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} readOnly={!canEdit} placeholder="Мавзӯро дастӣ ворид кунед" className="h-10 bg-background flex-1" />
            )}
          </div>
        )}
      </PremiumCard>

      {instance && (
        <PremiumCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="smart-table w-full min-w-[800px]">
              <thead>
                <tr>
                  <th className="w-12 text-center">№</th>
                  <th>Донишҷӯ</th>
                  <th>
                    <div className="flex items-center justify-between">
                      <span>Иштирок</span>
                      {canEdit && (
                        <button onClick={() => {
                            const all: Record<string, AttStatus> = {};
                            students.forEach(s => all[s.id] = "present");
                            setAttendance(all);
                          }} className="text-[9px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full hover:bg-primary/20 transition-colors flex items-center gap-1">
                          ҲАМАРО ҲОЗИР <CheckCircle2 className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  </th>
                  <th className="w-24 text-center">Баҳо</th>
                  <th className="w-40">Навъ</th>
                  <th>Шарҳ</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr><td colSpan={6} className="py-20 text-center text-muted-foreground italic">Рӯйхат холист</td></tr>
                ) : (
                  students.map((s, i) => (
                    <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                      <td className="text-center font-mono text-xs text-muted-foreground">{i + 1}</td>
                      <td>
                        <div className="font-bold text-foreground text-sm">{s.last_name} {s.first_name}</div>
                        <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{s.student_id_number}</div>
                      </td>
                      <td>
                        <div className="flex gap-1.5">
                          {ATTENDANCE_STATUSES.map(st => (
                            <button
                              key={st}
                              disabled={!canEdit}
                              onClick={() => setAttendance({ ...attendance, [s.id]: st })}
                              className={cn(
                                "h-9 w-9 rounded-lg border text-[11px] font-bold transition-all duration-200 active:scale-95 flex items-center justify-center",
                                attendance[s.id] === st ? ATT_STYLE[st] : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                              )}
                            >
                              {ATT_LABEL[st]}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="text-center">
                        <Input
                          type="number"
                          min="0" max="100"
                          value={grades[s.id]?.grade ?? ""}
                          onChange={e => setGrades({ ...grades, [s.id]: { grade: e.target.value, kind: grades[s.id]?.kind ?? "oral" } })}
                          readOnly={!canEdit}
                          className="h-9 w-16 mx-auto text-center font-bold bg-background focus:ring-primary transition-shadow"
                          placeholder="0"
                        />
                      </td>
                      <td>
                        <Select 
                          disabled={!canEdit}
                          value={grades[s.id]?.kind ?? "oral"} 
                          onValueChange={v => setGrades({ ...grades, [s.id]: { grade: grades[s.id]?.grade ?? "", kind: v as GradeKind } })}
                        >
                          <SelectTrigger className="h-9 bg-background text-xs font-medium">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {GRADE_KINDS.map(k => <SelectItem key={k} value={k} className="text-xs">{labels.gradeKind(k)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                      <td>
                        <div className="relative flex items-center group/input">
                          <MessageSquare className="absolute left-3 h-3.5 w-3.5 text-muted-foreground/50 group-focus-within/input:text-primary transition-colors" />
                          <Input
                            value={comments[s.id] ?? ""}
                            onChange={e => setComments({ ...comments, [s.id]: e.target.value })}
                            readOnly={!canEdit}
                            placeholder="Шарҳи муаллим..."
                            className="h-9 bg-background pl-9 text-xs transition-all focus:bg-background"
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </PremiumCard>
      )}
    </div>
  );
}
