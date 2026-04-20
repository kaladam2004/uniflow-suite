import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollText, Plus, CheckCircle, XCircle, Send } from "lucide-react";
import { toast } from "sonner";

const STATUS_LABELS: Record<string, string> = {
  draft: "Пешнавис", submitted: "Ирсол шуд", approved: "Тасдиқ шуд", rejected: "Рад шуд",
};
const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary", submitted: "outline", approved: "default", rejected: "destructive",
};

export default function SyllabusPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isTeacher = hasAnyRole(["teacher", "super_admin"]);
  const isHead = hasAnyRole(["head_of_department", "dean", "vice_dean", "super_admin"]);
  const [createDialog, setCreateDialog] = useState(false);
  const [topicDialog, setTopicDialog] = useState<any>(null);
  const [selectedSyllabus, setSelectedSyllabus] = useState<string | null>(null);
  const [form, setForm] = useState({ subject_id: "", semester_id: "", title: "", description: "", objectives: "", total_hours: "" });
  const [topicForm, setTopicForm] = useState({ week_number: "", topic: "", description: "", lecture_hours: "", seminar_hours: "", lab_hours: "", srs_hours: "" });

  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["syllabus-loads", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_loads").select("subject:subjects(id, name_tg), semester:semesters(id, type, academic_year:academic_years(name))").eq("teacher_id", user!.id).is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!user && isTeacher,
  });

  const uniqueSubjects = [...new Map((teacherLoads as any[]).map(l => [l.subject?.id, l.subject])).values()].filter(Boolean);
  const uniqueSemesters = [...new Map((teacherLoads as any[]).map(l => [l.semester?.id, l.semester])).values()].filter(Boolean);

  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi", user?.id, isTeacher],
    queryFn: async () => {
      let q = supabase.from("syllabi").select("*, subject:subjects(name_tg), semester:semesters(type, academic_year:academic_years(name)), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)").order("created_at", { ascending: false });
      if (isTeacher && !isHead) q = q.eq("teacher_id", user!.id);
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: topics = [] } = useQuery({
    queryKey: ["syllabus-topics", selectedSyllabus],
    queryFn: async () => {
      const { data } = await supabase.from("syllabus_topics").select("*").eq("syllabus_id", selectedSyllabus!).order("week_number");
      return data ?? [];
    },
    enabled: !!selectedSyllabus,
  });

  const createSyllabus = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("syllabi").insert({
        teacher_id: user!.id,
        subject_id: form.subject_id,
        semester_id: form.semester_id,
        title: form.title,
        description: form.description || null,
        objectives: form.objectives || null,
        total_hours: Number(form.total_hours) || null,
        status: "draft",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabi"] });
      setCreateDialog(false);
      setForm({ subject_id: "", semester_id: "", title: "", description: "", objectives: "", total_hours: "" });
      toast.success("Силлабус сохта шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addTopic = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("syllabus_topics").insert({
        syllabus_id: selectedSyllabus,
        week_number: Number(topicForm.week_number),
        topic: topicForm.topic,
        description: topicForm.description || null,
        lecture_hours: Number(topicForm.lecture_hours) || 0,
        seminar_hours: Number(topicForm.seminar_hours) || 0,
        lab_hours: Number(topicForm.lab_hours) || 0,
        srs_hours: Number(topicForm.srs_hours) || 0,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabus-topics"] });
      setTopicDialog(null);
      setTopicForm({ week_number: "", topic: "", description: "", lecture_hours: "", seminar_hours: "", lab_hours: "", srs_hours: "" });
      toast.success("Мавзӯъ илова шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = { status };
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      if (notes) update.review_notes = notes;
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["syllabi"] }); toast.success("Ҳолат навсозӣ шуд"); },
    onError: () => toast.error("Хато"),
  });

  const deleteTopic = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("syllabus_topics").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["syllabus-topics"] }),
    onError: () => toast.error("Хато"),
  });

  const selected = syllabi.find((s: any) => s.id === selectedSyllabus);

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ScrollText className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Силлабусҳо</h1>
        </div>
        {isTeacher && (
          <Button onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />Силлабус сохтан</Button>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* List */}
        <div className="space-y-2">
          {isLoading ? <p className="text-sm text-muted-foreground">Боркунӣ…</p> : syllabi.length === 0 ? (
            <p className="text-sm text-muted-foreground">Силлабус нест</p>
          ) : syllabi.map((s: any) => (
            <button key={s.id} onClick={() => setSelectedSyllabus(s.id === selectedSyllabus ? null : s.id)}
              className={`w-full text-left p-3 rounded-lg border transition-colors ${s.id === selectedSyllabus ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
              <div className="flex items-center justify-between mb-1">
                <p className="font-medium text-sm truncate">{s.title}</p>
                <Badge variant={STATUS_VARIANTS[s.status] ?? "secondary"} className="text-xs shrink-0 ml-1">{STATUS_LABELS[s.status]}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{s.subject?.name_tg}</p>
              <p className="text-xs text-muted-foreground">{s.semester?.academic_year?.name} — {s.semester?.type}</p>
              {isHead && <p className="text-xs text-muted-foreground mt-0.5">{s.teacher?.last_name} {s.teacher?.first_name}</p>}
            </button>
          ))}
        </div>

        {/* Detail */}
        <div className="lg:col-span-2">
          {!selected ? (
            <div className="text-center py-16 text-muted-foreground">
              <ScrollText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>Силлабусро интихоб кунед</p>
            </div>
          ) : (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">{selected.title}</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">{selected.subject?.name_tg} • {selected.semester?.academic_year?.name}</p>
                    </div>
                    <div className="flex gap-2">
                      {isTeacher && selected.status === "draft" && (
                        <Button size="sm" onClick={() => updateStatus.mutate({ id: selected.id, status: "submitted" })}>
                          <Send className="h-3.5 w-3.5 mr-1" />Ирсол кардан
                        </Button>
                      )}
                      {isHead && selected.status === "submitted" && (
                        <>
                          <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => updateStatus.mutate({ id: selected.id, status: "approved" })}>
                            <CheckCircle className="h-3.5 w-3.5 mr-1" />Тасдиқ
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => updateStatus.mutate({ id: selected.id, status: "rejected" })}>
                            <XCircle className="h-3.5 w-3.5 mr-1" />Рад
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {selected.objectives && <p><span className="font-medium">Мақсадҳо: </span>{selected.objectives}</p>}
                  {selected.description && <p className="text-muted-foreground">{selected.description}</p>}
                  {selected.total_hours && <p><span className="font-medium">Ҷамъи соатҳо: </span>{selected.total_hours}</p>}
                  {selected.review_notes && (
                    <div className="p-2 rounded bg-yellow-50 text-yellow-800 text-xs">{selected.review_notes}</div>
                  )}
                </CardContent>
              </Card>

              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Мавзӯъҳо ({topics.length})</h3>
                {(isTeacher && selected.status === "draft") && (
                  <Button size="sm" variant="outline" onClick={() => setTopicDialog(true)}>
                    <Plus className="h-3.5 w-3.5 mr-1" />Мавзӯъ илова
                  </Button>
                )}
              </div>

              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ҳафта</TableHead>
                      <TableHead>Мавзӯъ</TableHead>
                      <TableHead>Лекс</TableHead>
                      <TableHead>Сем</TableHead>
                      <TableHead>Лаб</TableHead>
                      <TableHead>СРС</TableHead>
                      {isTeacher && selected.status === "draft" && <TableHead></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topics.length === 0 ? (
                      <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Мавзӯъ нест</TableCell></TableRow>
                    ) : (topics as any[]).map(t => (
                      <TableRow key={t.id}>
                        <TableCell className="text-center font-medium">{t.week_number}</TableCell>
                        <TableCell>
                          <p className="font-medium text-sm">{t.topic}</p>
                          {t.description && <p className="text-xs text-muted-foreground">{t.description}</p>}
                        </TableCell>
                        <TableCell className="text-center text-sm">{t.lecture_hours || "—"}</TableCell>
                        <TableCell className="text-center text-sm">{t.seminar_hours || "—"}</TableCell>
                        <TableCell className="text-center text-sm">{t.lab_hours || "—"}</TableCell>
                        <TableCell className="text-center text-sm">{t.srs_hours || "—"}</TableCell>
                        {isTeacher && selected.status === "draft" && (
                          <TableCell>
                            <button onClick={() => deleteTopic.mutate(t.id)} className="text-red-500 hover:text-red-700 text-xs">Ҳазф</button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Create Syllabus Dialog */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Силлабуси нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Сарлавҳа *</Label><Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div>
              <Label>Фан *</Label>
              <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                <SelectContent>{uniqueSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Семестр *</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                <SelectContent>{uniqueSemesters.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Мақсадҳо</Label><Textarea value={form.objectives} onChange={e => setForm(p => ({ ...p, objectives: e.target.value }))} rows={2} /></div>
            <div><Label>Тавсиф</Label><Textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
            <div><Label>Ҷамъи соатҳо</Label><Input type="number" value={form.total_hours} onChange={e => setForm(p => ({ ...p, total_hours: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!form.title || !form.subject_id || !form.semester_id) return; createSyllabus.mutate(); }} disabled={createSyllabus.isPending}>Сохтан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Topic Dialog */}
      <Dialog open={!!topicDialog} onOpenChange={() => setTopicDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Мавзӯъ илова кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Ҳафта *</Label><Input type="number" value={topicForm.week_number} onChange={e => setTopicForm(p => ({ ...p, week_number: e.target.value }))} /></div>
            <div><Label>Мавзӯъ *</Label><Input value={topicForm.topic} onChange={e => setTopicForm(p => ({ ...p, topic: e.target.value }))} /></div>
            <div><Label>Тавсиф</Label><Textarea value={topicForm.description} onChange={e => setTopicForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
            <div className="grid grid-cols-4 gap-2">
              <div><Label className="text-xs">Лексия</Label><Input type="number" value={topicForm.lecture_hours} onChange={e => setTopicForm(p => ({ ...p, lecture_hours: e.target.value }))} /></div>
              <div><Label className="text-xs">Семинар</Label><Input type="number" value={topicForm.seminar_hours} onChange={e => setTopicForm(p => ({ ...p, seminar_hours: e.target.value }))} /></div>
              <div><Label className="text-xs">Лаб</Label><Input type="number" value={topicForm.lab_hours} onChange={e => setTopicForm(p => ({ ...p, lab_hours: e.target.value }))} /></div>
              <div><Label className="text-xs">СРС</Label><Input type="number" value={topicForm.srs_hours} onChange={e => setTopicForm(p => ({ ...p, srs_hours: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopicDialog(null)}>Бекор</Button>
            <Button onClick={() => { if (!topicForm.week_number || !topicForm.topic) return; addTopic.mutate(); }} disabled={addTopic.isPending}>Илова кардан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
