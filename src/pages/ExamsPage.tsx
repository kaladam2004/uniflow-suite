import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Save, ChevronLeft, Send, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database } from "@/integrations/supabase/types";
import { EXAM_SESSIONS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";

type ExamSession = Database["public"]["Enums"]["exam_session"];

interface Exam      { id: string; semester_id: string; subject_id: string; group_id: string; examiner_id: string; classroom_id: string | null; exam_date: string; duration_minutes: number; session: ExamSession; is_published: boolean; notes: string | null; }
interface Group     { id: string; name: string; }
interface Subject   { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester  { id: string; type: string; is_current: boolean; }
interface Classroom { id: string; building: string; number: string; }
interface Teacher   { user_id: string; first_name: string | null; last_name: string | null; }
interface Student   { id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface Result    { id: string; student_id: string; score: number | null; is_absent: boolean; is_locked: boolean; }

function StatusBadge({ published }: { published: boolean }) {
  if (published) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">Нашр шуд</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">Лоиҳа</span>;
}

export default function ExamsPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager", "dean", "vice_dean", "registrar"]);

  const [exams,      setExams]      = useState<Exam[]>([]);
  const [groups,     setGroups]     = useState<Group[]>([]);
  const [subjects,   setSubjects]   = useState<Subject[]>([]);
  const [semesters,  setSemesters]  = useState<Semester[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers,   setTeachers]   = useState<Teacher[]>([]);
  const [loading,    setLoading]    = useState(true);

  const [open,    setOpen]    = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [form,    setForm]    = useState({ semester_id: "", subject_id: "", group_id: "", examiner_id: "", classroom_id: "", exam_date: "", duration_minutes: 90, session: "regular" as ExamSession, notes: "" });

  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [students,   setStudents]   = useState<Student[]>([]);
  const [results,    setResults]    = useState<Record<string, { score: string; absent: boolean; reason: string }>>({});
  const [savingRes,  setSavingRes]  = useState(false);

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
    setExams((e.data ?? []) as Exam[]); setGroups((g.data ?? []) as Group[]); setSubjects((sub.data ?? []) as Subject[]); setSemesters((sem.data ?? []) as Semester[]); setClassrooms((cl.data ?? []) as Classroom[]);
    const teacherIds = new Set((ur.data ?? []).map((r: any) => r.user_id));
    setTeachers(((prof.data ?? []) as Teacher[]).filter((p) => teacherIds.has(p.user_id)));
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const subjName  = (id: string) => { const s = subjects.find((x) => x.id === id); return s ? `${s.code} — ${i18n.language === "ru" ? s.name_ru : s.name_tg}` : "—"; };
  const groupName = (id: string) => groups.find((x) => x.id === id)?.name ?? "—";

  const openCreate = () => { setEditing(null); setForm({ semester_id: semesters.find((s) => s.is_current)?.id ?? semesters[0]?.id ?? "", subject_id: subjects[0]?.id ?? "", group_id: groups[0]?.id ?? "", examiner_id: teachers[0]?.user_id ?? user?.id ?? "", classroom_id: "", exam_date: "", duration_minutes: 90, session: "regular", notes: "" }); setOpen(true); };
  const openEdit  = (e: Exam) => { setEditing(e); setForm({ semester_id: e.semester_id, subject_id: e.subject_id, group_id: e.group_id, examiner_id: e.examiner_id, classroom_id: e.classroom_id ?? "", exam_date: e.exam_date.slice(0, 16), duration_minutes: e.duration_minutes, session: e.session, notes: e.notes ?? "" }); setOpen(true); };

  const save = async () => {
    if (!form.subject_id || !form.group_id || !form.examiner_id || !form.exam_date) return toast.error(t("common.required"));
    const payload = { ...form, classroom_id: form.classroom_id || null, exam_date: new Date(form.exam_date).toISOString(), notes: form.notes || null };
    const { error } = editing ? await supabase.from("exams").update(payload).eq("id", editing.id) : await supabase.from("exams").insert(payload);
    if (error) return toast.error(error.message);
    setOpen(false); toast.success(t("common.success")); void load();
  };

  const remove = async (e: Exam) => {
    if (!(await confirmDialog(t("common.delete") + "?"))) return;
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
    const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number, faculty_id").eq("group_id", e.group_id).is("deleted_at", null);
    const userIds   = (studs ?? []).map((s: any) => s.user_id);
    const studentIds = (studs ?? []).map((s: any) => s.id);
    const [profs, rs, nbs, rScores] = await Promise.all([
      userIds.length ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds) : { data: [] },
      supabase.from("exam_results").select("*").eq("exam_id", e.id),
      supabase.from("nb_records").select("*").in("student_id", studentIds).eq("semester_id", e.semester_id),
      supabase.from("risk_scores").select("*").in("student_id", studentIds).eq("semester_id", e.semester_id),
    ]);
    const merged = (studs ?? []).map((s: any) => {
      const p   = (profs.data ?? []).find((p: any) => p.user_id === s.user_id);
      const nb  = (nbs.data  ?? []).find((n: any) => n.student_id === s.id);
      const risk= (rScores.data ?? []).find((r: any) => r.student_id === s.id);
      return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name, isAdmitted: (nb ? Number(nb.attendance_pct) <= 50 : true) && (risk ? risk.risk_level !== "critical" : true), nb_pct: nb?.attendance_pct ?? 0, risk_level: risk?.risk_level ?? "low" };
    });
    merged.sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged as any);
    const map: Record<string, { score: string; absent: boolean; reason: string }> = {};
    (rs.data ?? []).forEach((r: any) => { map[r.student_id] = { score: r.score !== null ? String(r.score) : "", absent: r.is_absent, reason: r.absent_reason ?? "" }; });
    setResults(map);
  };

  const saveResults = async () => {
    if (!activeExam) return;
    setSavingRes(true);
    const rows = students.filter((s) => results[s.id] && (results[s.id].score !== "" || results[s.id].absent)).map((s) => ({ exam_id: activeExam.id, student_id: s.id, score: results[s.id].absent ? null : (results[s.id].score === "" ? null : Number(results[s.id].score)), is_absent: results[s.id].absent, absent_reason: results[s.id].absent ? (results[s.id].reason || null) : null }));
    if (rows.length) { const { error } = await supabase.from("exam_results").upsert(rows, { onConflict: "exam_id,student_id" }); if (error) { setSavingRes(false); return toast.error(error.message); } }
    setSavingRes(false);
    toast.success(t("common.success"));
  };

  // Results editor view
  if (activeExam) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Имтиҳон натиҷалари</h1>
            <p className="text-sm text-gray-500 mt-0.5">{subjName(activeExam.subject_id)} · {groupName(activeExam.group_id)}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => { setActiveExam(null); setStudents([]); setResults({}); }}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Орқа
            </Button>
            <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={saveResults} disabled={savingRes}>
              <Save className="h-4 w-4 mr-1" /> {savingRes ? "Сабт..." : "Захира"}
            </Button>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {students.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">Донишҷӯ ёфт нашуд</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                  <th className="px-4 py-3 text-left font-medium">№</th>
                  <th className="px-4 py-3 text-left font-medium">Ном ва насаб</th>
                  <th className="px-4 py-3 text-left font-medium">Иҷозат</th>
                  <th className="px-4 py-3 text-left font-medium">Балл (0-100)</th>
                  <th className="px-4 py-3 text-center font-medium">Ғоиб</th>
                  <th className="px-4 py-3 text-left font-medium">Сабаб</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s: any, i) => {
                  const r = results[s.id] ?? { score: "", absent: false, reason: "" };
                  return (
                    <tr key={s.id} className={`border-b border-gray-50 last:border-0 ${!s.isAdmitted ? "bg-red-50/30" : "hover:bg-gray-50/50"}`}>
                      <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-800">{s.last_name} {s.first_name}</div>
                        <div className="text-[11px] text-gray-400 font-mono">{s.student_id_number}</div>
                      </td>
                      <td className="px-4 py-3">
                        {s.isAdmitted
                          ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-green-50 text-green-700 border border-green-200">Роҳ дода шуд</span>
                          : <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-red-50 text-red-700 border border-red-200">Рад шуд</span>
                        }
                      </td>
                      <td className="px-4 py-3">
                        <Input type="number" min={0} max={100} step="0.5" disabled={r.absent || !s.isAdmitted} value={r.score} onChange={(e) => setResults({ ...results, [s.id]: { ...r, score: e.target.value } })} className="w-24 h-8 text-sm border-gray-200" />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Checkbox checked={r.absent} disabled={!s.isAdmitted} onCheckedChange={(v) => setResults({ ...results, [s.id]: { ...r, absent: v === true } })} />
                      </td>
                      <td className="px-4 py-3">
                        <Input disabled={!r.absent || !s.isAdmitted} value={r.reason} onChange={(e) => setResults({ ...results, [s.id]: { ...r, reason: e.target.value } })} className="h-8 text-sm border-gray-200" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // Main list view
  const published = exams.filter(e => e.is_published).length;
  const draft     = exams.filter(e => !e.is_published).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Санҷишҳо ва тестҳо</h1>
        {canManage && (
          <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" /> Эрод кардани санҷишхо
          </Button>
        )}
      </div>

      <Tabs defaultValue="exams">
        <TabsList className="bg-gray-100 p-1 rounded-xl h-auto">
          <TabsTrigger value="exams" className="rounded-lg px-5 py-2 text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm">Санҷишхо</TabsTrigger>
          <TabsTrigger value="results" className="rounded-lg px-5 py-2 text-sm data-[state=active]:bg-white data-[state=active]:shadow-sm">Натиҷаи тестҳо</TabsTrigger>
        </TabsList>

        <TabsContent value="exams" className="mt-4 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-10 text-center text-sm text-gray-400">Боркунӣ...</div>
            ) : exams.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-400">Санҷиш ёфт нашуд</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium">№</th>
                    <th className="px-4 py-3 text-left font-medium">Фани</th>
                    <th className="px-4 py-3 text-left font-medium">Гурӯҳ</th>
                    <th className="px-4 py-3 text-left font-medium">Навъ</th>
                    <th className="px-4 py-3 text-left font-medium">Ҳолат</th>
                    <th className="px-4 py-3 text-left font-medium">Сана</th>
                    <th className="px-4 py-3 text-right font-medium">Амалиёт</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((e, i) => (
                    <tr key={e.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 cursor-pointer" onClick={() => openResults(e)}>
                      <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{subjName(e.subject_id)}</td>
                      <td className="px-4 py-3 text-gray-600">{groupName(e.group_id)}</td>
                      <td className="px-4 py-3 text-gray-600 text-xs">{labels.examSession(e.session)}</td>
                      <td className="px-4 py-3"><StatusBadge published={e.is_published} /></td>
                      <td className="px-4 py-3 text-gray-600 text-xs font-mono">{new Date(e.exam_date).toLocaleDateString("tg-TJ")}</td>
                      <td className="px-4 py-3 text-right" onClick={ev => ev.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openResults(e)} className="text-gray-400 hover:text-blue-600 p-1"><Eye className="h-4 w-4" /></button>
                          {canManage && <>
                            <button onClick={() => togglePublish(e)} className="text-gray-400 hover:text-green-600 p-1"><Send className="h-4 w-4" /></button>
                            <button onClick={() => openEdit(e)} className="text-gray-400 hover:text-orange-500 p-1"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => remove(e)} className="text-gray-400 hover:text-red-500 p-1"><Trash2 className="h-4 w-4" /></button>
                          </>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Комиссия",     value: exams.filter(e => e.session === "commission").length },
              { label: "Маркази тест", value: exams.filter(e => e.session === "regular").length },
              { label: "Ҳамагй",       value: exams.length },
              { label: "Нашр шуд",     value: published },
            ].map((s, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-center">
                <p className="text-2xl font-bold text-gray-800">{s.value}</p>
                <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="results" className="mt-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm py-12 text-center text-sm text-gray-400">
            Тестни танлаб натиҷаларни кўринг
          </div>
        </TabsContent>
      </Tabs>

      {/* Create / Edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader><DialogTitle>{editing ? "Таҳрир кардан" : "Санҷиши нав"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Семестр *</Label>
                <Select value={form.semester_id} onValueChange={(v) => setForm({ ...form, semester_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{semesters.map((s) => <SelectItem key={s.id} value={s.id}>{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Навъ *</Label>
                <Select value={form.session} onValueChange={(v) => setForm({ ...form, session: v as ExamSession })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{EXAM_SESSIONS.map((s) => <SelectItem key={s} value={s}>{labels.examSession(s)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Фани *</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Гурӯҳ *</Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs">Сана *</Label>
                <Input type="datetime-local" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Давомийлик (дақ.)</Label>
                <Input type="number" min={15} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} className="h-9" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Бекор</Button>
            <Button className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={save}>Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
