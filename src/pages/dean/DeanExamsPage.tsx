import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  GraduationCap, Calendar, Clock, CheckCircle2,
  Search, Plus, Edit, Trash2,
  AlertCircle, ShieldCheck, MapPin, User,
  CheckCircle, XCircle, Loader2, Sparkles,
  Info, ArrowRight, BookOpen, Users,
} from "lucide-react";
import { format, addMinutes, isWithinInterval } from "date-fns";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

interface ExamRow {
  id: string; exam_date: string; duration_minutes: number; session: string;
  status: string; is_published: boolean; subject_id: string; group_id: string;
  examiner_id: string; classroom_id: string | null;
  subject: { name_tg: string; code: string };
  group: { name: string; faculty_id: string };
  examiner: { first_name: string; last_name: string };
  classroom: { building: string; number: string } | null;
}
interface ExamForm {
  subject_id: string; group_id: string; examiner_id: string; classroom_id: string;
  exam_date: string; duration_minutes: number; session: "commission" | "regular" | "retake1" | "retake2"; notes: string;
}
const BLANK_FORM: ExamForm = { subject_id: "", group_id: "", examiner_id: "", classroom_id: "", exam_date: "", duration_minutes: 90, session: "regular", notes: "" };

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  draft:     { label: "Лоиҳа",        color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
  scheduled: { label: "Ба нақша гирифта", color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  active:    { label: "Дар ҷараён",   color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
  completed: { label: "Анҷомёфта",    color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  retake:    { label: "Такрорӣ",      color: "hsl(24 88% 45%)",  bg: "hsl(24 92% 50% / 0.12)" },
  archived:  { label: "Бойгонӣ",      color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};
const SESSION_LABEL: Record<string, string> = { regular: "Асосӣ", retake: "Такрорӣ", makeup: "Иловагӣ" };

export default function DeanExamsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRow | null>(null);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [conflicts, setConflicts] = useState<{ room: boolean; teacher: boolean }>({ room: false, teacher: false });
  const [form, setForm] = useState<ExamForm>(BLANK_FORM);
  const [selected, setSelected] = useState<ExamRow | null>(null);

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["dean-exams", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      // examiner_id has no declared FK to profiles, so it can't be embedded
      // in the select — resolved as a separate query below instead.
      const { data, error } = await supabase
        .from("exams")
        .select("id, exam_date, duration_minutes, session, status, is_published, subject_id, group_id, examiner_id, classroom_id, subject:subjects(name_tg, code), group:groups!inner(name, faculty_id), classroom:classrooms(building, number)")
        .eq("group.faculty_id", facultyId!).order("exam_date", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as unknown as Omit<ExamRow, "examiner">[];

      const examinerIds = [...new Set(rows.map((r) => r.examiner_id).filter(Boolean))];
      const examinerMap = new Map<string, { first_name: string; last_name: string }>();
      if (examinerIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", examinerIds);
        (profs ?? []).forEach((p) => examinerMap.set(p.user_id, { first_name: p.first_name ?? "", last_name: p.last_name ?? "" }));
      }

      return rows.map((r) => ({ ...r, examiner: examinerMap.get(r.examiner_id) ?? { first_name: "", last_name: "—" } })) as ExamRow[];
    },
  });

  const { data: currentSemesterId } = useQuery({
    queryKey: ["current-semester-id"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data?.id ?? null,
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["faculty-subjects", facultyId],
    queryFn: async () => (await supabase.from("subjects").select("id, name_tg, code").order("name_tg")).data ?? [],
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["faculty-groups", facultyId],
    enabled: !!facultyId,
    queryFn: async () => (await supabase.from("groups").select("id, name").eq("faculty_id", facultyId!).order("name")).data ?? [],
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ["faculty-teachers", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data: userRoles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher").eq("faculty_id", facultyId!);
      const ids = (userRoles ?? []).map((r) => r.user_id);
      if (!ids.length) return [];
      return (await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids)).data ?? [];
    },
  });
  const { data: classrooms = [] } = useQuery({
    queryKey: ["all-classrooms"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").order("number");
      return (data ?? []).map((c) => ({ id: c.id, name: `${c.building}-${c.number}` }));
    },
  });

  const filteredExams = useMemo(() => exams.filter((e) =>
    e.subject.name_tg.toLowerCase().includes(search.toLowerCase()) || e.group.name.toLowerCase().includes(search.toLowerCase())
  ), [exams, search]);

  const stats = {
    total: exams.length,
    pending: exams.filter((e) => !e.is_published).length,
    approved: exams.filter((e) => e.is_published).length,
    completed: exams.filter((e) => e.status === "completed").length,
  };

  const validateConflicts = async (newDate: string, duration: number, roomId: string, teacherId: string, excludeId?: string) => {
    if (!newDate || !roomId || !teacherId) return;
    setCheckingConflicts(true);
    try {
      const startTime = new Date(newDate);
      const endTime = addMinutes(startTime, duration);

      const { data: roomExams } = await supabase.from("exams").select("id, exam_date, duration_minutes").eq("classroom_id", roomId).neq("id", excludeId || "none");
      const roomConflict = (roomExams ?? []).some((e) => {
        const s = new Date(e.exam_date); const en = addMinutes(s, e.duration_minutes);
        return isWithinInterval(startTime, { start: s, end: en }) || isWithinInterval(endTime, { start: s, end: en });
      });

      const { data: teacherExams } = await supabase.from("exams").select("id, exam_date, duration_minutes").eq("examiner_id", teacherId).neq("id", excludeId || "none");
      const teacherConflict = (teacherExams ?? []).some((e) => {
        const s = new Date(e.exam_date); const en = addMinutes(s, e.duration_minutes);
        return isWithinInterval(startTime, { start: s, end: en }) || isWithinInterval(endTime, { start: s, end: en });
      });

      setConflicts({ room: roomConflict, teacher: teacherConflict });
    } catch { /* silent — conflict check is advisory */ } finally { setCheckingConflicts(false); }
  };

  const openCreate = () => { setEditingExam(null); setForm(BLANK_FORM); setConflicts({ room: false, teacher: false }); setIsDialogOpen(true); };
  const openEdit = (exam: ExamRow) => {
    setEditingExam(exam);
    setForm({ subject_id: exam.subject_id, group_id: exam.group_id, examiner_id: exam.examiner_id, classroom_id: exam.classroom_id ?? "", exam_date: exam.exam_date, duration_minutes: exam.duration_minutes, session: exam.session as ExamForm["session"], notes: "" });
    setConflicts({ room: false, teacher: false });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.subject_id || !form.group_id || !form.exam_date || !form.classroom_id || !form.examiner_id) { toast.error("Лутфан ҳамаи майдонҳоро пур кунед"); return; }
    if (conflicts.room || conflicts.teacher) { toast.error("Ихтилоф дар ҷадвал ёфт шуд. Лутфан вақт ё ҷойро иваз кунед."); return; }
    if (!currentSemesterId) { toast.error("Семестри ҷорӣ муайян нашуд"); return; }
    try {
      const payload = { ...form, duration_minutes: Number(form.duration_minutes), semester_id: currentSemesterId, status: "draft" as const, is_published: false };
      if (editingExam) {
        const { error } = await supabase.from("exams").update(payload).eq("id", editingExam.id);
        if (error) throw error;
        toast.success("Имтиҳон навсозӣ шуд");
      } else {
        const { error } = await supabase.from("exams").insert([payload]);
        if (error) throw error;
        toast.success("Имтиҳон илова шуд ва ба баррасии Шӯро фиристода шуд");
      }
      setIsDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["dean-exams"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); }
  };

  const handleDelete = async (exam: ExamRow) => {
    if (!(await confirmDialog(`Имтиҳони "${exam.subject.name_tg}" (${exam.group.name})-ро ҳазф мекунед?`))) return;
    const { error } = await supabase.from("exams").delete().eq("id", exam.id);
    if (error) toast.error(error.message);
    else { toast.success("Имтиҳон ҳазф шуд"); qc.invalidateQueries({ queryKey: ["dean-exams"] }); }
  };

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали сессия</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Тарҳрезии рӯзҳои имтиҳон ва ҳамоҳангсозии захираҳо</p>
        </div>
        <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"><Plus className="h-3.5 w-3.5" />Имтиҳони нав</Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Calendar, label: "Ҷамъи имтиҳонҳо", value: stats.total, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Clock, label: "Дар баррасӣ", value: stats.pending, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: CheckCircle2, label: "Тасдиқшуда", value: stats.approved, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: GraduationCap, label: "Анҷомёфта", value: stats.completed, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input type="text" placeholder="Ҷустуҷӯи имтиҳон ё гурӯҳ..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
      ) : filteredExams.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Calendar className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Имтиҳонҳо ёфт нашуданд</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredExams.map((exam) => (
            <div key={exam.id} className="group relative rounded-2xl p-5 space-y-4 cursor-pointer transition-colors" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              onClick={() => setSelected(exam)}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "hsl(258 76% 50% / 0.3)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}>
              {!exam.is_published && (
                <span className="absolute top-4 right-4 text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-lg" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>Лоиҳа</span>
              )}
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: exam.is_published ? "hsl(160 70% 36% / 0.12)" : "hsl(38 92% 50% / 0.12)", color: exam.is_published ? "hsl(160 68% 30%)" : "hsl(38 84% 38%)" }}>
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-[13.5px] truncate" style={{ color: "hsl(var(--foreground))" }}>{exam.subject.name_tg}</h4>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Users className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <span className="text-[11.5px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>{exam.group.name}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Calendar className="h-3.5 w-3.5" />{format(new Date(exam.exam_date), "dd.MM.yyyy")}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Clock className="h-3.5 w-3.5" />{format(new Date(exam.exam_date), "HH:mm")} ({exam.duration_minutes} дақ.)
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <MapPin className="h-3.5 w-3.5" />{exam.classroom ? `${exam.classroom.building}-${exam.classroom.number}` : "Таъин нашудааст"}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <User className="h-3.5 w-3.5" />{exam.examiner.last_name} {exam.examiner.first_name}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <div className="flex gap-1 pt-2">
                  <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); openEdit(exam); }} className="h-8 w-8 rounded-lg"><Edit className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); void handleDelete(exam); }} className="h-8 w-8 rounded-lg hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest pt-2" style={{ color: exam.is_published ? "hsl(160 68% 30%)" : "hsl(var(--muted-foreground))" }}>
                  {exam.is_published ? <ShieldCheck className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                  {exam.is_published ? "Тасдиқшуда" : "Дар баррасӣ"}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                {editingExam ? <Edit className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">{editingExam ? "Таҳрири имтиҳон" : "Имтиҳони нав"}</DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фанни таълимӣ</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоби фан" /></SelectTrigger>
                  <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳи академикӣ</Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоби гурӯҳ" /></SelectTrigger>
                  <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳонгиранда</Label>
                <Select value={form.examiner_id} onValueChange={(v) => { setForm({ ...form, examiner_id: v }); void validateConflicts(form.exam_date, form.duration_minutes, form.classroom_id, v, editingExam?.id); }}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоби муаллим" /></SelectTrigger>
                  <SelectContent>{teachers.map((t) => <SelectItem key={t.user_id} value={t.user_id}>{t.last_name} {t.first_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Синфхона</Label>
                <Select value={form.classroom_id} onValueChange={(v) => { setForm({ ...form, classroom_id: v }); void validateConflicts(form.exam_date, form.duration_minutes, v, form.examiner_id, editingExam?.id); }}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоби хона" /></SelectTrigger>
                  <SelectContent>{classrooms.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сана ва вақт</Label>
                <Input type="datetime-local" className="h-10 rounded-xl text-[13px]" value={form.exam_date}
                  onChange={(e) => { setForm({ ...form, exam_date: e.target.value }); void validateConflicts(e.target.value, form.duration_minutes, form.classroom_id, form.examiner_id, editingExam?.id); }} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Муддат (дақиқа)</Label>
                <Input type="number" className="h-10 rounded-xl text-[13px]" value={form.duration_minutes}
                  onChange={(e) => { setForm({ ...form, duration_minutes: Number(e.target.value) }); void validateConflicts(form.exam_date, Number(e.target.value), form.classroom_id, form.examiner_id, editingExam?.id); }} />
              </div>
            </div>

            <div className="p-4 rounded-2xl flex items-start gap-3" style={{
              background: checkingConflicts ? "hsl(var(--muted))" : (conflicts.room || conflicts.teacher) ? "hsl(0 78% 52% / 0.08)" : (form.exam_date && form.classroom_id && form.examiner_id) ? "hsl(160 70% 36% / 0.08)" : "hsl(var(--muted))",
              border: `1px solid ${checkingConflicts ? "hsl(var(--border))" : (conflicts.room || conflicts.teacher) ? "hsl(0 72% 44% / 0.25)" : (form.exam_date && form.classroom_id && form.examiner_id) ? "hsl(160 68% 30% / 0.25)" : "hsl(var(--border))"}`,
            }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: (conflicts.room || conflicts.teacher) ? "hsl(0 78% 52% / 0.12)" : (form.exam_date && form.classroom_id && form.examiner_id) ? "hsl(160 70% 36% / 0.12)" : "hsl(var(--card))",
                         color: (conflicts.room || conflicts.teacher) ? "hsl(0 72% 44%)" : (form.exam_date && form.classroom_id && form.examiner_id) ? "hsl(160 68% 30%)" : "hsl(var(--muted-foreground))" }}>
                {checkingConflicts ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : (conflicts.room || conflicts.teacher) ? <XCircle className="h-4.5 w-4.5" /> : (form.exam_date && form.classroom_id && form.examiner_id) ? <CheckCircle className="h-4.5 w-4.5" /> : <Sparkles className="h-4.5 w-4.5" />}
              </div>
              <div>
                <h5 className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground))" }}>Системаи санҷиши ихтилофҳо</h5>
                <div className="mt-1">
                  {checkingConflicts ? (
                    <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Система вақт ва ҷои интихобшударо месанҷад...</p>
                  ) : (conflicts.room || conflicts.teacher) ? (
                    <div className="space-y-1">
                      {conflicts.room && <p className="text-[12px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(0 72% 44%)" }}><AlertCircle className="h-3 w-3" />Синфхона дар ин вақт банд аст!</p>}
                      {conflicts.teacher && <p className="text-[12px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(0 72% 44%)" }}><AlertCircle className="h-3 w-3" />Муаллим дар ин вақт банд аст!</p>}
                    </div>
                  ) : (form.exam_date && form.classroom_id && form.examiner_id) ? (
                    <p className="text-[12px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(160 68% 30%)" }}><CheckCircle className="h-3 w-3" />Вақт ва ҷои интихобшуда дастрас аст. Ихтилоф нест.</p>
                  ) : (
                    <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Лутфан сана, хона ва муаллимро интихоб кунед.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl flex gap-2.5" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 80% 48% / 0.2)" }}>
              <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(217 80% 48%)" }} />
              <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(217 80% 42%)" }}>
                Пас аз сабт, ҷадвал дар ҳолати "Лоиҳа" мемонад. Он танҳо баъд аз тасдиқи Шӯрои олимон расман эълон мегардад.
              </p>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={handleSave} disabled={checkingConflicts || conflicts.room || conflicts.teacher} className="flex-1 rounded-xl text-[13px] gap-1.5">
              Сабт ва фиристодан <ArrowRight className="h-4 w-4" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          {selected && (() => {
            const meta = STATUS_META[selected.status] ?? STATUS_META.draft;
            return (
              <>
                <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: meta.bg, color: meta.color }}>
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 text-left">
                      <SheetTitle className="text-[16px] font-bold text-left">{selected.subject.name_tg}</SheetTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-md" style={{ background: meta.bg, color: meta.color }}>{meta.label}</span>
                        {!selected.is_published && selected.status !== "draft" && (
                          <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-md" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>Тасдиқнашуда</span>
                        )}
                      </div>
                    </div>
                  </div>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>
                    <Users className="h-4 w-4" />{selected.group.name}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><Calendar className="h-3.5 w-3.5" />Сана</div>
                      <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{format(new Date(selected.exam_date), "dd.MM.yyyy")}</p>
                    </div>
                    <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><Clock className="h-3.5 w-3.5" />Вақт</div>
                      <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{format(new Date(selected.exam_date), "HH:mm")} · {selected.duration_minutes} дақ.</p>
                    </div>
                    <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><MapPin className="h-3.5 w-3.5" />Хона</div>
                      <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{selected.classroom ? `${selected.classroom.building}-${selected.classroom.number}` : "Таъин нашудааст"}</p>
                    </div>
                    <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><User className="h-3.5 w-3.5" />Имтиҳонгиранда</div>
                      <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{selected.examiner.last_name} {selected.examiner.first_name}</p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl flex items-center justify-between" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                    <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи сессия</span>
                    <span className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{SESSION_LABEL[selected.session] ?? selected.session}</span>
                  </div>
                </div>

                <div className="flex-shrink-0 flex items-center gap-2 px-6 py-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                  <Button variant="outline" className="flex-1 rounded-xl text-[13px] gap-1.5" onClick={() => { setSelected(null); openEdit(selected); }}>
                    <Edit className="h-3.5 w-3.5" />Таҳрир
                  </Button>
                  <Button variant="outline" className="rounded-xl text-[13px] gap-1.5 hover:text-rose-600" onClick={() => { setSelected(null); void handleDelete(selected); }}>
                    <Trash2 className="h-3.5 w-3.5" />Ҳазф
                  </Button>
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}
