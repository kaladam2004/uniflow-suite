import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BookOpen, Plus, Clock, CheckCircle, Send, FileUp, FileText, ChevronRight } from "lucide-react";
import { toast } from "sonner";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  submitted: "bg-blue-100 text-blue-700",
  graded: "bg-green-100 text-green-700",
  late: "bg-red-100 text-red-700",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "Ирсол нашуд",
  submitted: "Ирсол шуд",
  graded: "Баҳогузорӣ шуд",
  late: "Дер",
};

export default function HomeworkPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isTeacher = hasAnyRole(["teacher", "head_of_department", "dean", "vice_dean", "super_admin"]);
  const isStudent = hasAnyRole(["student"]);
  const [createDialog, setCreateDialog] = useState(false);
  const [gradeDialog, setGradeDialog] = useState<any>(null);
  const [submitSheet, setSubmitSheet] = useState<any>(null);
  const [form, setForm] = useState({ subject_id: "", group_id: "", title: "", description: "", due_date: "", max_score: "100" });
  const [gradeForm, setGradeForm] = useState({ score: "", feedback: "" });
  const [submitForm, setSubmitForm] = useState({ file_url: "", text_answer: "" });

  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["hw-teacher-loads", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, semester_id, subject:subjects(id, name_tg), group:groups(id, name)")
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!user && isTeacher,
  });

  const uniqueSubjects = [...new Map(teacherLoads.map((l: any) => [l.subject?.id, l.subject])).values()].filter(Boolean);
  const uniqueGroups = [...new Map(teacherLoads.map((l: any) => [l.group?.id, l.group])).values()].filter(Boolean);

  const { data: homeworks = [], isLoading } = useQuery({
    queryKey: ["homeworks", user?.id, isTeacher],
    queryFn: async () => {
      let q = supabase
        .from("homework_assignments")
        .select("*, subject:subjects(name_tg), group:groups(name)")
        .order("due_date", { ascending: false });
      if (isTeacher) q = q.eq("teacher_id", user!.id);
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: myStudent } = useQuery({
    queryKey: ["hw-my-student", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user && isStudent,
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["my-submissions", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_submissions")
        .select("*, assignment:homework_assignments(title, due_date, max_score, subject:subjects(name_tg))")
        .eq("student_id", myStudent!.id);
      return data ?? [];
    },
    enabled: !!myStudent?.id,
  });

  const [selectedHw, setSelectedHw] = useState<string | null>(null);
  const { data: hwSubmissions = [] } = useQuery({
    queryKey: ["hw-submissions", selectedHw],
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_submissions")
        .select("*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))")
        .eq("assignment_id", selectedHw!);
      return data ?? [];
    },
    enabled: !!selectedHw,
  });

  const createHw = useMutation({
    mutationFn: async () => {
      // Find matching teacher_load to get semester_id
      const matchingLoad = (teacherLoads as any[]).find(
        (l) => l.subject?.id === form.subject_id && l.group?.id === form.group_id
      );
      if (!matchingLoad) {
        throw new Error("Сарборӣ барои ин фан ва гурӯҳ ёфт нашуд");
      }
      const { error } = await supabase.from("homework_assignments").insert({
        teacher_id: user!.id,
        subject_id: form.subject_id,
        group_id: form.group_id,
        title: form.title,
        description: form.description,
        due_date: form.due_date || new Date().toISOString().slice(0, 10),
        max_score: Number(form.max_score) || 100,
        semester_id: matchingLoad.semester_id,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["homeworks"] });
      setCreateDialog(false);
      setForm({ subject_id: "", group_id: "", title: "", description: "", due_date: "", max_score: "100" });
      toast.success("Вазифа нашр шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const gradeSubmission = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { error } = await supabase.from("homework_submissions").update({
        score: Number(gradeForm.score),
        feedback: gradeForm.feedback,
        status: "graded" as any,
        graded_at: new Date().toISOString(),
        graded_by: user!.id,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hw-submissions"] });
      setGradeDialog(null);
      toast.success("Баҳо гузошта шуд");
    },
    onError: () => toast.error("Хато"),
  });

  const submitHw = useMutation({
    mutationFn: async (assignmentId: string) => {
      const isLate = submitSheet?.due_date && new Date() > new Date(submitSheet.due_date);
      const { error } = await supabase.from("homework_submissions").upsert({
        assignment_id: assignmentId,
        homework_id: assignmentId,
        student_id: myStudent!.id,
        file_url: submitForm.file_url || null,
        text_answer: submitForm.text_answer || null,
        status: (isLate ? "late" : "submitted") as any,
        submitted_at: new Date().toISOString(),
      } as any, { onConflict: "assignment_id,student_id" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-submissions"] });
      setSubmitSheet(null);
      setSubmitForm({ file_url: "", text_answer: "" });
      toast.success("Вазифа ирсол шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  // ── Teacher view ──────────────────────────────────────────────────────────
  if (isTeacher) {
    const selectedHwData = homeworks.find((h: any) => h.id === selectedHw);
    return (
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">Вазифаҳои хонагӣ</h1>
          <Button
            onClick={() => setCreateDialog(true)}
            className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white h-9 px-4 rounded-lg text-sm flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> Вазифа додан
          </Button>
        </div>

        <div className="grid lg:grid-cols-[320px_1fr] gap-5">
          {/* Left: homework list */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Вазифаҳо</span>
            </div>
            {isLoading ? (
              <div className="p-6 text-center text-sm text-gray-400">Боркунӣ…</div>
            ) : homeworks.length === 0 ? (
              <div className="p-8 text-center">
                <BookOpen className="h-10 w-10 mx-auto mb-2 text-gray-200" />
                <p className="text-sm text-gray-400">Вазифа нест</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {homeworks.map((hw: any) => {
                  const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
                  const isActive = hw.id === selectedHw;
                  return (
                    <button
                      key={hw.id}
                      onClick={() => setSelectedHw(hw.id === selectedHw ? null : hw.id)}
                      className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-2 ${isActive ? "bg-blue-50" : "hover:bg-gray-50"}`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-gray-800 truncate">{hw.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{hw.subject?.name_tg} · {hw.group?.name}</p>
                        {hw.due_date && (
                          <p className={`text-xs mt-0.5 flex items-center gap-1 ${isExpired ? "text-red-500" : "text-gray-400"}`}>
                            <Clock className="h-3 w-3" />
                            {new Date(hw.due_date).toLocaleDateString("ru-RU")}
                          </p>
                        )}
                      </div>
                      <ChevronRight className={`h-4 w-4 flex-shrink-0 ${isActive ? "text-[#1e3a8a]" : "text-gray-300"}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: submissions table */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            {!selectedHw ? (
              <div className="flex flex-col items-center justify-center h-64">
                <BookOpen className="h-12 w-12 text-gray-200 mb-3" />
                <p className="text-sm text-gray-400">Вазифаро интихоб кунед</p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-gray-700">{selectedHwData?.title}</span>
                    <span className="text-xs text-gray-400 ml-2">{selectedHwData?.group?.name}</span>
                  </div>
                  <span className="text-xs text-gray-500">{hwSubmissions.length} ирсолот</span>
                </div>
                <table className="w-full">
                  <thead>
                    <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-2 font-medium">№</th>
                      <th className="text-left px-4 py-2 font-medium">Донишҷӯ</th>
                      <th className="text-left px-4 py-2 font-medium">Ҳолат</th>
                      <th className="text-left px-4 py-2 font-medium">Баҳо</th>
                      <th className="text-left px-4 py-2 font-medium">Амал</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hwSubmissions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-10 text-sm text-gray-400">
                          Ирсолот нест
                        </td>
                      </tr>
                    ) : hwSubmissions.map((sub: any, idx: number) => (
                      <tr key={sub.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-gray-400">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <span className="text-sm font-medium text-gray-800">
                            {sub.student?.profile?.last_name} {sub.student?.profile?.first_name}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[sub.status] ?? "bg-gray-100 text-gray-600"}`}>
                            {STATUS_LABEL[sub.status] ?? sub.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">{sub.score ?? "—"}</td>
                        <td className="px-4 py-3">
                          {(sub.status === "submitted" || sub.status === "late") && (
                            <button
                              onClick={() => { setGradeDialog(sub); setGradeForm({ score: "", feedback: "" }); }}
                              className="text-xs text-[#1e3a8a] hover:underline font-medium"
                            >
                              Баҳо гузоштан
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>

        {/* Create Dialog */}
        <Dialog open={createDialog} onOpenChange={setCreateDialog}>
          <DialogContent className="max-w-lg rounded-2xl">
            <DialogHeader><DialogTitle className="text-lg font-bold text-gray-800">Вазифаи нав</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Сарлавҳа *</Label>
                <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} className="rounded-lg border-gray-200" />
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Тавсиф</Label>
                <Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3} className="rounded-lg border-gray-200 resize-none" />
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Фан *</Label>
                <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                  <SelectTrigger className="rounded-lg border-gray-200"><SelectValue placeholder="Фанро интихоб кунед…" /></SelectTrigger>
                  <SelectContent>{uniqueSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Гурӯҳ *</Label>
                <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                  <SelectTrigger className="rounded-lg border-gray-200"><SelectValue placeholder="Гурӯҳро интихоб кунед…" /></SelectTrigger>
                  <SelectContent>{uniqueGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-gray-500 mb-1 block">Мӯҳлат</Label>
                  <Input type="datetime-local" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} className="rounded-lg border-gray-200" />
                </div>
                <div>
                  <Label className="text-xs text-gray-500 mb-1 block">Бал (макс)</Label>
                  <Input type="number" value={form.max_score} onChange={e => setForm(p => ({ ...p, max_score: e.target.value }))} className="rounded-lg border-gray-200" />
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setCreateDialog(false)} className="rounded-lg">Бекор</Button>
              <Button
                onClick={() => { if (!form.title || !form.subject_id || !form.group_id) return; createHw.mutate(); }}
                disabled={createHw.isPending}
                className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-lg"
              >
                Нашр кардан
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Grade Dialog */}
        <Dialog open={!!gradeDialog} onOpenChange={() => setGradeDialog(null)}>
          <DialogContent className="rounded-2xl">
            <DialogHeader><DialogTitle className="text-lg font-bold text-gray-800">Баҳо гузоштан</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Баҳо *</Label>
                <Input type="number" value={gradeForm.score} onChange={e => setGradeForm(p => ({ ...p, score: e.target.value }))} className="rounded-lg border-gray-200" />
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Тавсия</Label>
                <Textarea value={gradeForm.feedback} onChange={e => setGradeForm(p => ({ ...p, feedback: e.target.value }))} rows={3} className="rounded-lg border-gray-200 resize-none" />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setGradeDialog(null)} className="rounded-lg">Бекор</Button>
              <Button
                onClick={() => { if (!gradeForm.score) return; gradeSubmission.mutate({ id: gradeDialog.id }); }}
                disabled={gradeSubmission.isPending}
                className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-lg"
              >
                Захира
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── Student view ──────────────────────────────────────────────────────────
  const activeHomeworks = homeworks.filter((hw: any) => {
    const sub = submissions.find((s: any) => s.assignment_id === hw.id);
    return !sub || sub.status === "not_submitted";
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Вазифаҳои хонагӣ</h1>
      </div>

      {/* Active homework cards */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Вазифаҳои ҷорӣ</span>
          <span className="text-xs text-gray-400">{activeHomeworks.length} вазифа</span>
        </div>
        {activeHomeworks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <CheckCircle className="h-12 w-12 text-green-400 mb-3" />
            <p className="font-semibold text-gray-700">Ҳамаи вазифаҳо иҷро шуданд!</p>
            <p className="text-sm text-gray-400 mt-1">Шумо дар тӯдаи пешсафон ҳастед</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {activeHomeworks.map((hw: any) => {
              const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
              return (
                <div key={hw.id} className="px-4 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-gray-800">{hw.title}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{hw.subject?.name_tg}</p>
                    {hw.description && <p className="text-xs text-gray-500 mt-1 line-clamp-1 italic">{hw.description}</p>}
                    {hw.due_date && (
                      <p className={`text-xs mt-1 flex items-center gap-1 ${isExpired ? "text-red-500" : "text-gray-400"}`}>
                        <Clock className="h-3 w-3" />
                        Мӯҳлат: {new Date(hw.due_date).toLocaleString("ru-RU")}
                        {isExpired && " (гузашт)"}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs text-gray-400">Макс: {hw.max_score}</span>
                    <button
                      onClick={() => { setSubmitSheet(hw); setSubmitForm({ file_url: "", text_answer: "" }); }}
                      className="flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#1e40af] text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <Send className="h-3.5 w-3.5" /> Ирсол кардан
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Submitted history */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Ирсолшудаҳо</span>
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-2 font-medium">Вазифа</th>
              <th className="text-left px-4 py-2 font-medium">Фан</th>
              <th className="text-left px-4 py-2 font-medium">Ҳолат</th>
              <th className="text-left px-4 py-2 font-medium">Баҳо</th>
              <th className="text-left px-4 py-2 font-medium">Тавсия</th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-10 text-sm text-gray-400">
                  Шумо ҳанӯз ягон вазифаро ирсол накардаед
                </td>
              </tr>
            ) : submissions.map((sub: any) => (
              <tr key={sub.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-sm font-medium text-gray-800">{sub.assignment?.title}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{sub.assignment?.subject?.name_tg}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[sub.status] ?? "bg-gray-100 text-gray-600"}`}>
                    {STATUS_LABEL[sub.status] ?? sub.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {sub.score !== null ? (
                    <span className="text-sm font-bold text-[#1e3a8a]">{sub.score} <span className="text-xs font-normal text-gray-400">/ {sub.assignment?.max_score}</span></span>
                  ) : (
                    <span className="text-xs text-gray-400 italic">Дар интизорӣ</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500 max-w-[200px]">
                  <span className="line-clamp-2">{sub.feedback || "—"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Submit Sheet */}
      <Sheet open={!!submitSheet} onOpenChange={() => setSubmitSheet(null)}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader className="mb-6">
            <SheetTitle className="text-xl font-bold text-gray-800">Супоридани вазифа</SheetTitle>
            <SheetDescription className="text-[#1e3a8a] font-medium">
              {submitSheet?.title}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5">
            <div>
              <Label className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <FileUp className="h-3.5 w-3.5" /> Линки файл (Google Drive/Dropbox)
              </Label>
              <Input
                value={submitForm.file_url}
                onChange={e => setSubmitForm(p => ({ ...p, file_url: e.target.value }))}
                placeholder="https://drive.google.com/…"
                className="rounded-lg border-gray-200"
              />
              <p className="text-xs text-gray-400 mt-1">Линки маводи омодакардаатонро ворид кунед</p>
            </div>
            <div>
              <Label className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <FileText className="h-3.5 w-3.5" /> Ҷавоби хаттӣ
              </Label>
              <Textarea
                value={submitForm.text_answer}
                onChange={e => setSubmitForm(p => ({ ...p, text_answer: e.target.value }))}
                rows={8}
                placeholder="Ҷавоби худро дар ин ҷо нависед..."
                className="rounded-lg border-gray-200 resize-none"
              />
            </div>
          </div>
          <SheetFooter className="mt-8 gap-2">
            <Button variant="outline" className="flex-1 rounded-lg" onClick={() => setSubmitSheet(null)}>Бекор</Button>
            <Button
              className="flex-1 bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-lg"
              onClick={() => { if (!submitForm.file_url && !submitForm.text_answer) return; submitHw.mutate(submitSheet.id); }}
              disabled={submitHw.isPending}
            >
              Ирсол кардан
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
