import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Save, ChevronLeft, Send } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Database } from "@/integrations/supabase/types";
import { EXAM_SESSIONS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";

type ExamSession = Database["public"]["Enums"]["exam_session"];

interface Exam {
  id: string; semester_id: string; subject_id: string; group_id: string;
  examiner_id: string; classroom_id: string | null;
  exam_date: string; duration_minutes: number; session: ExamSession;
  is_published: boolean; notes: string | null;
}
interface Group { id: string; name: string; }
interface Subject { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Classroom { id: string; building: string; number: string; }
interface Teacher { user_id: string; first_name: string | null; last_name: string | null; }
interface Student { id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface Result { id: string; student_id: string; score: number | null; is_absent: boolean; is_locked: boolean; }

export default function ExamsPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager", "dean", "vice_dean", "registrar"]);

  const [exams, setExams] = useState<Exam[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [form, setForm] = useState({
    semester_id: "", subject_id: "", group_id: "", examiner_id: "",
    classroom_id: "", exam_date: "", duration_minutes: 90,
    session: "regular" as ExamSession, notes: "",
  });

  // Results editor
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<Record<string, { score: string; absent: boolean; reason: string }>>({});
  const [savingRes, setSavingRes] = useState(false);

  const load = async () => {
    setLoading(true);
    const [e, g, sub, sem, cl, prof, ur] = await Promise.all([
      supabase.from("exams").select("*").order("exam_date", { ascending: false }),
      supabase.from("groups").select("id, name").is("deleted_at", null).order("name"),
      supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
      supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      supabase.from("classrooms").select("id, building, number").is("deleted_at", null).order("building"),
      supabase.from("profiles").select("user_id, first_name, last_name").is("deleted_at", null),
      supabase.from("user_roles").select("user_id").in("role", ["teacher", "head_of_department"]).is("revoked_at", null),
    ]);
    setExams((e.data ?? []) as Exam[]);
    setGroups((g.data ?? []) as Group[]);
    setSubjects((sub.data ?? []) as Subject[]);
    setSemesters((sem.data ?? []) as Semester[]);
    setClassrooms((cl.data ?? []) as Classroom[]);
    const teacherIds = new Set((ur.data ?? []).map((r: any) => r.user_id));
    setTeachers(((prof.data ?? []) as Teacher[]).filter((p) => teacherIds.has(p.user_id)));
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const subjName = (id: string) => {
    const s = subjects.find((x) => x.id === id);
    return s ? `${s.code} — ${i18n.language === "ru" ? s.name_ru : s.name_tg}` : "—";
  };
  const groupName = (id: string) => groups.find((x) => x.id === id)?.name ?? "—";
  const teacherName = (id: string) => {
    const tr = teachers.find((x) => x.user_id === id);
    return tr ? `${tr.last_name ?? ""} ${tr.first_name ?? ""}`.trim() || "—" : "—";
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      semester_id: semesters.find((s) => s.is_current)?.id ?? semesters[0]?.id ?? "",
      subject_id: subjects[0]?.id ?? "",
      group_id: groups[0]?.id ?? "",
      examiner_id: teachers[0]?.user_id ?? user?.id ?? "",
      classroom_id: "", exam_date: "", duration_minutes: 90,
      session: "regular", notes: "",
    });
    setOpen(true);
  };
  const openEdit = (e: Exam) => {
    setEditing(e);
    setForm({
      semester_id: e.semester_id, subject_id: e.subject_id, group_id: e.group_id,
      examiner_id: e.examiner_id, classroom_id: e.classroom_id ?? "",
      exam_date: e.exam_date.slice(0, 16), duration_minutes: e.duration_minutes,
      session: e.session, notes: e.notes ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.subject_id || !form.group_id || !form.examiner_id || !form.exam_date) return toast.error(t("common.required"));
    const payload = {
      ...form,
      classroom_id: form.classroom_id || null,
      exam_date: new Date(form.exam_date).toISOString(),
      notes: form.notes || null,
    };
    const { error } = editing
      ? await supabase.from("exams").update(payload).eq("id", editing.id)
      : await supabase.from("exams").insert(payload);
    if (error) return toast.error(error.message);
    setOpen(false); toast.success(t("common.success")); void load();
  };

  const remove = async (e: Exam) => {
    if (!confirm(t("common.delete") + "?")) return;
    const { error } = await supabase.from("exams").delete().eq("id", e.id);
    if (error) return toast.error(error.message);
    void load();
  };

  const togglePublish = async (e: Exam) => {
    const { error } = await supabase.from("exams").update({ is_published: !e.is_published }).eq("id", e.id);
    if (error) return toast.error(error.message);
    void load();
  };

  const openResults = async (e: Exam) => {
    setActiveExam(e);
    const { data: studs } = await supabase
      .from("students")
      .select("id, user_id, student_id_number, faculty_id")
      .eq("group_id", e.group_id).is("deleted_at", null);
      
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const studentIds = (studs ?? []).map((s: any) => s.id);

    const [profs, rs, nbs, rScores] = await Promise.all([
      userIds.length ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds) : { data: [] },
      supabase.from("exam_results").select("*").eq("exam_id", e.id),
      supabase.from("nb_records").select("*").in("student_id", studentIds).eq("semester_id", e.semester_id),
      supabase.from("risk_scores").select("*").in("student_id", studentIds).eq("semester_id", e.semester_id),
    ]);

    const merged = (studs ?? []).map((s: any) => {
      const p = (profs.data ?? []).find((p: any) => p.user_id === s.user_id);
      const nb = (nbs.data ?? []).find((n: any) => n.student_id === s.id);
      const risk = (rScores.data ?? []).find((r: any) => r.student_id === s.id);
      
      // Admission Logic: Attendance > 50% AND not in critical risk
      const isAdmitted = (nb ? Number(nb.attendance_pct) <= 50 : true) && (risk ? risk.risk_level !== 'critical' : true);

      return { 
        id: s.id, 
        student_id_number: s.student_id_number, 
        first_name: p?.first_name, 
        last_name: p?.last_name,
        isAdmitted,
        nb_pct: nb?.attendance_pct ?? 0,
        risk_level: risk?.risk_level ?? 'low'
      };
    }) as (Student & { isAdmitted: boolean; nb_pct: number; risk_level: string })[];
    
    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged as any);

    const map: Record<string, { score: string; absent: boolean; reason: string }> = {};
    (rs.data ?? []).forEach((r: any) => {
      map[r.student_id] = {
        score: r.score !== null ? String(r.score) : "",
        absent: r.is_absent,
        reason: r.absent_reason ?? "",
      };
    });
    setResults(map);
  };


  const saveResults = async () => {
    if (!activeExam) return;
    setSavingRes(true);
    const rows = students
      .filter((s) => results[s.id] && (results[s.id].score !== "" || results[s.id].absent))
      .map((s) => ({
        exam_id: activeExam.id,
        student_id: s.id,
        score: results[s.id].absent ? null : (results[s.id].score === "" ? null : Number(results[s.id].score)),
        is_absent: results[s.id].absent,
        absent_reason: results[s.id].absent ? (results[s.id].reason || null) : null,
      }));
    if (rows.length) {
      const { error } = await supabase
        .from("exam_results")
        .upsert(rows, { onConflict: "exam_id,student_id" });
      if (error) { setSavingRes(false); return toast.error(error.message); }
    }
    setSavingRes(false);
    toast.success(t("common.success"));
  };

  // ============== RESULTS EDITOR VIEW ==============
  if (activeExam) {
    return (
      <div className="space-y-4 max-w-[1400px]">
        <PageHeader
          title={`${t("exams.results")}: ${subjName(activeExam.subject_id)}`}
          description={`${groupName(activeExam.group_id)} • ${new Date(activeExam.exam_date).toLocaleString()} • ${labels.examSession(activeExam.session)}`}
          actions={
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setActiveExam(null); setStudents([]); setResults({}); }}>
                <ChevronLeft className="h-4 w-4 mr-1" />{t("common.back")}
              </Button>
              <Button onClick={saveResults} disabled={savingRes} className="bg-gradient-primary">
                <Save className="h-4 w-4 mr-1" />{savingRes ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          }
        />
        <Card>
          <CardContent className="pt-6">
            {students.length === 0 ? <EmptyState /> : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">№</TableHead>
                      <TableHead>{t("students.fullName")}</TableHead>
                      <TableHead>Иҷозат</TableHead>
                      <TableHead className="w-[140px]">{t("exams.score")} (0-100)</TableHead>
                      <TableHead className="w-[100px] text-center">{t("exams.absent")}</TableHead>
                      <TableHead>Сабаб</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((s: any, i) => {
                      const r = results[s.id] ?? { score: "", absent: false, reason: "" };
                      return (
                        <TableRow key={s.id} className={!s.isAdmitted ? "bg-destructive/5" : ""}>
                          <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                          <TableCell className="font-medium text-sm">
                            {s.last_name} {s.first_name}
                            <div className="text-[10px] text-muted-foreground font-mono">{s.student_id_number}</div>
                          </TableCell>
                          <TableCell>
                            {s.isAdmitted ? (
                              <Badge className="bg-success text-success-foreground text-[10px]">Роҳ дода шуд</Badge>
                            ) : (
                              <Badge variant="destructive" className="text-[10px]">Роҳ дода нашуд</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number" min={0} max={100} step="0.5"
                              disabled={r.absent || !s.isAdmitted}
                              value={r.score}
                              onChange={(e) => setResults({ ...results, [s.id]: { ...r, score: e.target.value } })}
                              className={!s.isAdmitted ? "opacity-30" : ""}
                            />
                          </TableCell>
                          <TableCell className="text-center">
                            <Checkbox
                              checked={r.absent}
                              disabled={!s.isAdmitted}
                              onCheckedChange={(v) => setResults({ ...results, [s.id]: { ...r, absent: v === true } })}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              disabled={!r.absent || !s.isAdmitted}
                              value={r.reason}
                              onChange={(e) => setResults({ ...results, [s.id]: { ...r, reason: e.target.value } })}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>

                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // ============== LIST VIEW ==============
  return (
    <div className="space-y-4 max-w-[1400px]">
      <PageHeader
        title={t("exams.title")}
        actions={canManage && (
          <Button onClick={openCreate} className="bg-gradient-primary">
            <Plus className="h-4 w-4 mr-2" />{t("exams.addExam")}
          </Button>
        )}
      />

      <Card>
        <CardContent className="pt-6">
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("exams.date")}</TableHead>
                  <TableHead>{t("schedule.subject")}</TableHead>
                  <TableHead>{t("schedule.group")}</TableHead>
                  <TableHead>{t("exams.examiner")}</TableHead>
                  <TableHead>{t("exams.session")}</TableHead>
                  <TableHead className="text-center">{t("common.status")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                ) : exams.length === 0 ? (
                  <TableRow><TableCell colSpan={7}><EmptyState /></TableCell></TableRow>
                ) : exams.map((e) => (
                  <TableRow key={e.id} className="cursor-pointer hover:bg-muted/40" onClick={() => openResults(e)}>
                    <TableCell className="text-xs font-mono">{new Date(e.exam_date).toLocaleString()}</TableCell>
                    <TableCell className="text-sm">{subjName(e.subject_id)}</TableCell>
                    <TableCell className="text-sm">{groupName(e.group_id)}</TableCell>
                    <TableCell className="text-sm">{teacherName(e.examiner_id)}</TableCell>
                    <TableCell className="text-xs">{labels.examSession(e.session)}</TableCell>
                    <TableCell className="text-center">
                      {e.is_published
                        ? <Badge className="bg-primary text-primary-foreground">{t("exams.published")}</Badge>
                        : <Badge variant="outline">{t("curriculumStatus.draft")}</Badge>}
                    </TableCell>
                    <TableCell className="text-right" onClick={(ev) => ev.stopPropagation()}>
                      {canManage && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => togglePublish(e)} title={t("exams.publish")}>
                            <Send className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => openEdit(e)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => remove(e)} className="text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? t("common.edit") : t("exams.addExam")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Семестр *</Label>
                <Select value={form.semester_id} onValueChange={(v) => setForm({ ...form, semester_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {semesters.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("exams.session")} *</Label>
                <Select value={form.session} onValueChange={(v) => setForm({ ...form, session: v as ExamSession })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EXAM_SESSIONS.map((s) => <SelectItem key={s} value={s}>{labels.examSession(s)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("schedule.subject")} *</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("schedule.group")} *</Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("exams.examiner")} *</Label>
              <Select value={form.examiner_id} onValueChange={(v) => setForm({ ...form, examiner_id: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {teachers.map((tr) => <SelectItem key={tr.user_id} value={tr.user_id}>{tr.last_name} {tr.first_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>{t("exams.date")} *</Label>
                <Input type="datetime-local" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("exams.duration")}</Label>
                <Input type="number" min={15} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("schedule.classroom")}</Label>
              <Select value={form.classroom_id || "none"} onValueChange={(v) => setForm({ ...form, classroom_id: v === "none" ? "" : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.building}-{c.number}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={save} className="bg-gradient-primary">{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
