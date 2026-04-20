import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookOpen, Plus, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { toast } from "sonner";

const STATUS_BADGES: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  not_submitted: { label: "Ирсол нашуд", variant: "secondary" },
  submitted: { label: "Ирсол шуд", variant: "outline" },
  graded: { label: "Баҳогузорӣ шуд", variant: "default" },
  late: { label: "Дер", variant: "destructive" },
};

export default function HomeworkPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isTeacher = hasAnyRole(["teacher", "head_of_department", "dean", "vice_dean", "super_admin"]);
  const isStudent = hasAnyRole(["student"]);
  const [createDialog, setCreateDialog] = useState(false);
  const [gradeDialog, setGradeDialog] = useState<any>(null);
  const [submitDialog, setSubmitDialog] = useState<any>(null);
  const [form, setForm] = useState({ subject_id: "", group_id: "", title: "", description: "", due_date: "", max_score: "100" });
  const [gradeForm, setGradeForm] = useState({ score: "", feedback: "" });
  const [submitForm, setSubmitForm] = useState({ file_url: "", text_answer: "" });

  // Teacher: loads for groups they teach
  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["hw-teacher-loads", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, subject:subjects(id, name_tg), group:groups(id, name)")
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!user && isTeacher,
  });

  const uniqueSubjects = [...new Map(teacherLoads.map((l: any) => [l.subject?.id, l.subject])).values()].filter(Boolean);
  const uniqueGroups = [...new Map(teacherLoads.map((l: any) => [l.group?.id, l.group])).values()].filter(Boolean);

  // Homework list (teacher sees all they created, student sees theirs)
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

  // Student: my submissions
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

  // Teacher: submissions for selected homework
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
      const { error } = await supabase.from("homework_assignments").insert({
        teacher_id: user!.id,
        subject_id: form.subject_id,
        group_id: form.group_id,
        title: form.title,
        description: form.description,
        due_date: form.due_date || new Date().toISOString().slice(0, 10),
        max_score: Number(form.max_score) || 100,
        semester_id: "00000000-0000-0000-0000-000000000000",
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
      const isLate = submitDialog?.due_date && new Date() > new Date(submitDialog.due_date);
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
      setSubmitDialog(null);
      setSubmitForm({ file_url: "", text_answer: "" });
      toast.success("Вазифа ирсол шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isTeacher) {
    return (
      <div className="p-6 space-y-6 max-w-6xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Вазифаҳои хонагӣ</h1>
          </div>
          <Button onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />Вазифа додан</Button>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase">Вазифаҳо</p>
            {isLoading ? <p className="text-sm text-muted-foreground">Боркунӣ…</p> : homeworks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Вазифа нест</p>
            ) : homeworks.map((hw: any) => {
              const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
              return (
                <button key={hw.id} onClick={() => setSelectedHw(hw.id === selectedHw ? null : hw.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${hw.id === selectedHw ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                  <p className="font-medium text-sm">{hw.title}</p>
                  <p className="text-xs text-muted-foreground">{hw.subject?.name_tg} • {hw.group?.name}</p>
                  {hw.due_date && <p className={`text-xs mt-1 ${isExpired ? "text-red-600" : "text-muted-foreground"}`}>{new Date(hw.due_date).toLocaleDateString("tg-TJ")}</p>}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-2">
            {!selectedHw ? (
              <div className="text-center py-16 text-muted-foreground">
                <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Вазифаро интихоб кунед</p>
              </div>
            ) : (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Донишҷӯ</TableHead>
                      <TableHead>Ҳолат</TableHead>
                      <TableHead>Баҳо</TableHead>
                      <TableHead>Амал</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {hwSubmissions.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Ирсолот нест</TableCell></TableRow>
                    ) : hwSubmissions.map((sub: any) => (
                      <TableRow key={sub.id}>
                        <TableCell className="font-medium text-sm">{sub.student?.profile?.last_name} {sub.student?.profile?.first_name}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_BADGES[sub.status]?.variant ?? "secondary"} className="text-xs">
                            {STATUS_BADGES[sub.status]?.label ?? sub.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">{sub.score ?? "—"}</TableCell>
                        <TableCell>
                          {sub.status === "submitted" || sub.status === "late" ? (
                            <Button size="sm" variant="outline" onClick={() => { setGradeDialog(sub); setGradeForm({ score: "", feedback: "" }); }}>
                              Баҳо гузоштан
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </div>
        </div>

        {/* Create Dialog */}
        <Dialog open={createDialog} onOpenChange={setCreateDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Вазифаи нав</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Сарлавҳа *</Label><Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
              <div><Label>Тавсиф</Label><Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3} /></div>
              <div>
                <Label>Фан *</Label>
                <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Фанро интихоб кунед…" /></SelectTrigger>
                  <SelectContent>{uniqueSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Гурӯҳ *</Label>
                <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Гурӯҳро интихоб кунед…" /></SelectTrigger>
                  <SelectContent>{uniqueGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Мӯҳлат</Label><Input type="datetime-local" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} /></div>
                <div><Label>Бал (макс)</Label><Input type="number" value={form.max_score} onChange={e => setForm(p => ({ ...p, max_score: e.target.value }))} /></div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateDialog(false)}>Бекор</Button>
              <Button onClick={() => { if (!form.title || !form.subject_id || !form.group_id) return; createHw.mutate(); }} disabled={createHw.isPending}>Нашр кардан</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Grade Dialog */}
        <Dialog open={!!gradeDialog} onOpenChange={() => setGradeDialog(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Баҳо гузоштан</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Баҳо *</Label><Input type="number" value={gradeForm.score} onChange={e => setGradeForm(p => ({ ...p, score: e.target.value }))} /></div>
              <div><Label>Тавсия</Label><Textarea value={gradeForm.feedback} onChange={e => setGradeForm(p => ({ ...p, feedback: e.target.value }))} rows={3} /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setGradeDialog(null)}>Бекор</Button>
              <Button onClick={() => { if (!gradeForm.score) return; gradeSubmission.mutate({ id: gradeDialog.id }); }} disabled={gradeSubmission.isPending}>Захира</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Student view
  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <BookOpen className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Вазифаҳои хонагӣ</h1>
      </div>

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active"><Clock className="h-3.5 w-3.5 mr-1" />Ҷорӣ</TabsTrigger>
          <TabsTrigger value="submitted"><CheckCircle className="h-3.5 w-3.5 mr-1" />Ирсолшуда</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          <div className="space-y-3">
            {homeworks.filter((hw: any) => {
              const sub = submissions.find((s: any) => s.assignment_id === hw.id);
              return !sub || sub.status === "not_submitted";
            }).map((hw: any) => {
              const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
              return (
                <Card key={hw.id}>
                  <CardContent className="pt-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm">{hw.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{hw.subject?.name_tg} • {hw.group?.name}</p>
                      {hw.description && <p className="text-sm mt-2 text-muted-foreground">{hw.description}</p>}
                      {hw.due_date && (
                        <p className={`text-xs mt-1 flex items-center gap-1 ${isExpired ? "text-red-600" : "text-muted-foreground"}`}>
                          <Clock className="h-3 w-3" />Мӯҳлат: {new Date(hw.due_date).toLocaleString("tg-TJ")}
                          {isExpired && " (гузашт)"}
                        </p>
                      )}
                    </div>
                    <Button size="sm" onClick={() => { setSubmitDialog(hw); setSubmitForm({ file_url: "", text_answer: "" }); }}>
                      Ирсол кардан
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
            {homeworks.filter((hw: any) => !submissions.find((s: any) => s.assignment_id === hw.id && s.status !== "not_submitted")).length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <CheckCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Ҳамаи вазифаҳо иҷро шуданд</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="submitted">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Вазифа</TableHead>
                  <TableHead>Фан</TableHead>
                  <TableHead>Ҳолат</TableHead>
                  <TableHead>Баҳо</TableHead>
                  <TableHead>Тавсия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Ирсолот нест</TableCell></TableRow>
                ) : submissions.map((sub: any) => (
                  <TableRow key={sub.id}>
                    <TableCell className="font-medium text-sm">{sub.assignment?.title}</TableCell>
                    <TableCell className="text-sm">{sub.assignment?.subject?.name_tg}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGES[sub.status]?.variant ?? "secondary"} className="text-xs">
                        {STATUS_BADGES[sub.status]?.label ?? sub.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{sub.score !== null ? `${sub.score} / ${sub.assignment?.max_score}` : "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{sub.feedback || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Submit Dialog */}
      <Dialog open={!!submitDialog} onOpenChange={() => setSubmitDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Вазифаро ирсол кардан</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{submitDialog?.title}</p>
          <div className="space-y-3">
            <div><Label>Линки файл</Label><Input value={submitForm.file_url} onChange={e => setSubmitForm(p => ({ ...p, file_url: e.target.value }))} placeholder="https://…" /></div>
            <div><Label>Ё матн ворид кунед</Label><Textarea value={submitForm.text_answer} onChange={e => setSubmitForm(p => ({ ...p, text_answer: e.target.value }))} rows={4} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmitDialog(null)}>Бекор</Button>
            <Button onClick={() => { if (!submitForm.file_url && !submitForm.text_answer) return; submitHw.mutate(submitDialog.id); }} disabled={submitHw.isPending}>Ирсол кардан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
