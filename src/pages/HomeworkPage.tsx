import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BookOpen, Plus, Clock, CheckCircle, Send, FileUp, FileText, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-muted text-muted-foreground border border-border",
  submitted: "bg-blue-50 text-blue-700 border border-blue-200",
  graded: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  late: "bg-red-50 text-red-700 border border-red-200",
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
      if (!submitForm.file_url && !submitForm.text_answer) {
        throw new Error("Файл ё матнли ҷавоб киритинг");
      }
      const isLate = submitSheet?.due_date && new Date().toISOString() > new Date(submitSheet.due_date).toISOString();
      const { error } = await supabase.from("homework_submissions").upsert({
        assignment_id: assignmentId,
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
      <div className="space-y-6 animate-in fade-in duration-500">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="smart-page-h1 flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-primary" />
              Вазифаҳои хонагӣ
            </h1>
            <p className="smart-page-subtitle">Идоракунии супоришҳо ва баҳогузорӣ</p>
          </div>
          <Button
            onClick={() => setCreateDialog(true)}
            className="premium-btn-primary"
          >
            <Plus className="h-4 w-4 mr-2" /> Вазифа додан
          </Button>
        </div>

        <div className="grid lg:grid-cols-[350px_1fr] gap-6 items-start">
          {/* Left: homework list */}
          <PremiumCard className="p-0 overflow-hidden flex flex-col max-h-[700px]">
            <div className="px-5 py-4 border-b border-border bg-muted/30">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Вазифаҳо</span>
            </div>
            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {isLoading ? (
                <div className="p-6 text-center text-sm text-muted-foreground flex flex-col items-center">
                  <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin mb-2" />
                  Боркунӣ…
                </div>
              ) : homeworks.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center justify-center h-full">
                  <BookOpen className="h-10 w-10 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">Вазифа нест</p>
                </div>
              ) : (
                homeworks.map((hw: any) => {
                  const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
                  const isActive = hw.id === selectedHw;
                  return (
                    <button
                      key={hw.id}
                      onClick={() => setSelectedHw(hw.id === selectedHw ? null : hw.id)}
                      className={`w-full text-left p-3 rounded-xl transition-all flex items-center justify-between gap-3 border ${isActive ? "bg-primary/5 border-primary/20 shadow-sm" : "border-transparent hover:bg-muted/50"}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className={`font-bold text-sm truncate ${isActive ? "text-primary" : "text-foreground"}`}>{hw.title}</p>
                        <p className="text-xs text-muted-foreground mt-1 truncate">{hw.subject?.name_tg} · {hw.group?.name}</p>
                        {hw.due_date && (
                          <div className={`text-[11px] mt-1.5 flex items-center gap-1 font-medium ${isExpired ? "text-destructive" : "text-muted-foreground"}`}>
                            <Clock className="h-3 w-3" />
                            {new Date(hw.due_date).toLocaleDateString("ru-RU")}
                          </div>
                        )}
                      </div>
                      <ChevronRight className={`h-4 w-4 flex-shrink-0 transition-transform ${isActive ? "text-primary translate-x-1" : "text-muted-foreground/40"}`} />
                    </button>
                  );
                })
              )}
            </div>
          </PremiumCard>

          {/* Right: submissions table */}
          <PremiumCard className="p-0 overflow-hidden">
            {!selectedHw ? (
              <div className="flex flex-col items-center justify-center h-64">
                <BookOpen className="h-12 w-12 text-muted-foreground/20 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">Вазифаро аз рӯйхат интихоб кунед</p>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                <div className="px-5 py-4 border-b border-border bg-muted/30 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{selectedHwData?.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{selectedHwData?.group?.name}</p>
                  </div>
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest bg-background px-2 py-1 rounded-md border shadow-sm">
                    {hwSubmissions.length} ирсолот
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="smart-table">
                    <thead>
                      <tr>
                        <th className="w-12 text-center">№</th>
                        <th>Донишҷӯ</th>
                        <th>Ҳолат</th>
                        <th>Баҳо</th>
                        <th className="text-right">Амал</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hwSubmissions.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center py-12 text-sm text-muted-foreground">
                            Ирсолот нест
                          </td>
                        </tr>
                      ) : hwSubmissions.map((sub: any, idx: number) => (
                        <tr key={sub.id} className="hover:bg-muted/30 transition-colors">
                          <td className="text-center font-mono text-xs text-muted-foreground">{idx + 1}</td>
                          <td>
                            <span className="text-sm font-bold text-foreground">
                              {sub.student?.profile?.last_name} {sub.student?.profile?.first_name}
                            </span>
                            <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{sub.student?.student_id_number}</div>
                          </td>
                          <td>
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_STYLE[sub.status] ?? "bg-muted text-muted-foreground"}`}>
                              {STATUS_LABEL[sub.status] ?? sub.status}
                            </span>
                          </td>
                          <td className="text-sm font-bold text-foreground">{sub.score ?? "—"}</td>
                          <td className="text-right">
                            {(sub.status === "submitted" || sub.status === "late") && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => { setGradeDialog(sub); setGradeForm({ score: "", feedback: "" }); }}
                                className="text-primary hover:text-primary hover:bg-primary/10 h-8 font-bold"
                              >
                                Баҳо гузоштан
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </PremiumCard>
        </div>

        {/* Create Dialog */}
        <Dialog open={createDialog} onOpenChange={setCreateDialog}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Вазифаи нав</DialogTitle>
              <DialogDescription>Маълумоти вазифаро барои донишҷӯён ворид кунед.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Сарлавҳа <span className="text-destructive">*</span></Label>
                <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} className="bg-background" placeholder="Масалан: Кори мустақилона #1" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Тавсиф</Label>
                <Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3} className="bg-background resize-none" placeholder="Шарҳи вазифа..." />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Фан <span className="text-destructive">*</span></Label>
                  <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                    <SelectTrigger className="bg-background"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                    <SelectContent>{uniqueSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Гурӯҳ <span className="text-destructive">*</span></Label>
                  <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                    <SelectTrigger className="bg-background"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                    <SelectContent>{uniqueGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Мӯҳлат</Label>
                  <Input type="datetime-local" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} className="bg-background" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Бал (макс)</Label>
                  <Input type="number" value={form.max_score} onChange={e => setForm(p => ({ ...p, max_score: e.target.value }))} className="bg-background" />
                </div>
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button variant="outline" onClick={() => setCreateDialog(false)}>Бекор кардан</Button>
              <Button
                onClick={() => { if (!form.title || !form.subject_id || !form.group_id) return; createHw.mutate(); }}
                disabled={createHw.isPending}
                className="premium-btn-primary"
              >
                Нашр кардан
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Grade Dialog */}
        <Dialog open={!!gradeDialog} onOpenChange={() => setGradeDialog(null)}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>Баҳо гузоштан</DialogTitle>
              <DialogDescription>
                Донишҷӯ: {gradeDialog?.student?.profile?.last_name} {gradeDialog?.student?.profile?.first_name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Баҳо <span className="text-destructive">*</span></Label>
                <Input type="number" value={gradeForm.score} onChange={e => setGradeForm(p => ({ ...p, score: e.target.value }))} className="bg-background" placeholder="0-100" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Тавсия / Эзоҳ</Label>
                <Textarea value={gradeForm.feedback} onChange={e => setGradeForm(p => ({ ...p, feedback: e.target.value }))} rows={3} className="bg-background resize-none" placeholder="Фикри худро нависед..." />
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button variant="outline" onClick={() => setGradeDialog(null)}>Бекор</Button>
              <Button
                onClick={() => { if (!gradeForm.score) return; gradeSubmission.mutate({ id: gradeDialog.id }); }}
                disabled={gradeSubmission.isPending}
                className="premium-btn-primary"
              >
                Захира кардан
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
    <div className="space-y-6 animate-in fade-in duration-500 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="smart-page-h1 flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" />
          Вазифаҳои хонагӣ
        </h1>
        <p className="smart-page-subtitle">Вазифаҳоро иҷро кунед ва баҳо гиред</p>
      </div>

      {/* Active homework cards */}
      <PremiumCard className="p-0 overflow-hidden border-primary/20 bg-primary/5">
        <div className="px-5 py-4 border-b border-primary/10 bg-primary/10 flex items-center justify-between">
          <span className="text-[11px] font-black text-primary uppercase tracking-widest">Вазифаҳои ҷорӣ</span>
          <span className="text-[11px] font-bold text-primary bg-background/50 px-2 py-0.5 rounded-full border border-primary/20">{activeHomeworks.length} вазифа</span>
        </div>
        {activeHomeworks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <CheckCircle className="h-12 w-12 text-emerald-500 mb-4" />
            <p className="text-lg font-bold text-foreground">Ҳамаи вазифаҳо иҷро шуданд!</p>
            <p className="text-sm text-muted-foreground mt-1">Шумо дар тӯдаи пешсафон ҳастед</p>
          </div>
        ) : (
          <div className="divide-y divide-primary/10">
            {activeHomeworks.map((hw: any) => {
              const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
              return (
                <div key={hw.id} className="px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-background/40 transition-colors">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-lg text-foreground">{hw.title}</p>
                    <p className="text-sm font-medium text-muted-foreground mt-0.5">{hw.subject?.name_tg}</p>
                    {hw.description && <p className="text-sm text-foreground/70 mt-2 line-clamp-2">{hw.description}</p>}
                    {hw.due_date && (
                      <p className={`text-xs mt-3 flex items-center gap-1.5 font-bold px-2 py-1 bg-background/50 inline-flex rounded-md border ${isExpired ? "text-destructive border-destructive/20" : "text-muted-foreground border-border"}`}>
                        <Clock className="h-3.5 w-3.5" />
                        Мӯҳлат: {new Date(hw.due_date).toLocaleString("ru-RU")}
                        {isExpired && " (гузашт)"}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-4 flex-shrink-0">
                    <div className="text-center bg-background rounded-xl p-2 min-w-[70px] border shadow-sm">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Макс</p>
                      <p className="font-black text-foreground">{hw.max_score}</p>
                    </div>
                    <Button
                      onClick={() => { setSubmitSheet(hw); setSubmitForm({ file_url: "", text_answer: "" }); }}
                      className="premium-btn-primary"
                    >
                      <Send className="h-4 w-4 mr-2" /> Ирсол кардан
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PremiumCard>

      {/* Submitted history */}
      <PremiumCard className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-muted/30">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Ирсолшудаҳо</span>
        </div>
        <div className="overflow-x-auto">
          <table className="smart-table">
            <thead>
              <tr>
                <th>Вазифа</th>
                <th>Фан</th>
                <th>Ҳолат</th>
                <th>Баҳо</th>
                <th>Тавсия</th>
              </tr>
            </thead>
            <tbody>
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-sm text-muted-foreground">
                    Шумо ҳанӯз ягон вазифаро ирсол накардаед
                  </td>
                </tr>
              ) : submissions.map((sub: any) => (
                <tr key={sub.id} className="hover:bg-muted/30 transition-colors">
                  <td className="font-bold text-foreground">{sub.assignment?.title}</td>
                  <td className="text-muted-foreground font-medium">{sub.assignment?.subject?.name_tg}</td>
                  <td>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_STYLE[sub.status] ?? "bg-muted text-muted-foreground border border-border"}`}>
                      {STATUS_LABEL[sub.status] ?? sub.status}
                    </span>
                  </td>
                  <td>
                    {sub.score !== null ? (
                      <span className="font-black text-primary text-lg">{sub.score} <span className="text-xs font-bold text-muted-foreground opacity-60">/ {sub.assignment?.max_score}</span></span>
                    ) : (
                      <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest px-2 py-1 bg-muted rounded-md">Дар интизорӣ</span>
                    )}
                  </td>
                  <td className="text-sm text-foreground/80 max-w-[250px]">
                    <span className="line-clamp-2">{sub.feedback || "—"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PremiumCard>

      {/* Submit Sheet */}
      <Sheet open={!!submitSheet} onOpenChange={() => setSubmitSheet(null)}>
        <SheetContent className="sm:max-w-md w-full sm:w-[400px]">
          <SheetHeader className="mb-6">
            <SheetTitle className="text-2xl font-black text-foreground">Супоридани вазифа</SheetTitle>
            <SheetDescription className="text-primary font-bold text-base">
              {submitSheet?.title}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-6">
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <FileUp className="h-4 w-4" /> Линки файл (Google Drive/Dropbox)
              </Label>
              <Input
                value={submitForm.file_url}
                onChange={e => setSubmitForm(p => ({ ...p, file_url: e.target.value }))}
                placeholder="https://drive.google.com/…"
                className="bg-background h-10"
              />
              <p className="text-xs text-muted-foreground mt-1">Линки маводи омодакардаатонро ворид кунед (агар бошад)</p>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <FileText className="h-4 w-4" /> Ҷавоби хаттӣ
              </Label>
              <Textarea
                value={submitForm.text_answer}
                onChange={e => setSubmitForm(p => ({ ...p, text_answer: e.target.value }))}
                rows={8}
                placeholder="Ҷавоби худро дар ин ҷо нависед..."
                className="bg-background resize-none"
              />
            </div>
          </div>
          <SheetFooter className="mt-8 flex-row gap-3 sm:justify-end">
            <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setSubmitSheet(null)}>Бекор кардан</Button>
            <Button
              className="flex-1 sm:flex-none premium-btn-primary"
              onClick={() => submitHw.mutate(submitSheet.id)}
              disabled={submitHw.isPending}
            >
              {submitHw.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Ирсол кардан
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
