import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Award, Plus, Search, Pencil, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function ExamOralEntryPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager", "teacher"]);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [examFilter, setExamFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRow, setEditRow] = useState<any | null>(null);
  const [form, setForm] = useState({ exam_id: "", student_id: "", score: "", passed: true, notes: "" });

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["exam-results-entry", examFilter],
    queryFn: async () => {
      let q = supabase
        .from("exam_results")
        .select(`
          id, score, passed, created_at, notes,
          exam:exams(id, title, exam_date, session, max_score, subject:subjects(name), group:groups(name)),
          student:students(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .order("created_at", { ascending: false })
        .limit(200);
      if (examFilter !== "all") q = q.eq("exam_id", examFilter);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: exams = [] } = useQuery({
    queryKey: ["exams-for-entry"],
    queryFn: async () => {
      const { data } = await supabase
        .from("exams")
        .select("id, title, exam_date, session, group_id, max_score, subject:subjects(name), group:groups(name)")
        .order("exam_date", { ascending: false })
        .limit(100);
      return data ?? [];
    },
  });

  const selectedExam = useMemo(
    () => (exams as any[]).find((e) => e.id === form.exam_id),
    [exams, form.exam_id]
  );

  const { data: groupStudents = [] } = useQuery({
    queryKey: ["students-for-exam", selectedExam?.group_id],
    enabled: !!selectedExam?.group_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", selectedExam.group_id)
        .is("deleted_at", null)
        .eq("status", "active")
        .order("student_id_number");
      return data ?? [];
    },
  });

  const upsert = useMutation({
    mutationFn: async () => {
      const scoreNum = Number(form.score);
      const payload: any = {
        exam_id: form.exam_id,
        student_id: form.student_id,
        score: isNaN(scoreNum) ? null : scoreNum,
        passed: form.passed,
        notes: form.notes || null,
      };
      if (editRow) {
        const { error } = await supabase.from("exam_results").update(payload).eq("id", editRow.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("exam_results").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-results-entry"] });
      toast.success(editRow ? "Натиҷа навсозӣ шуд" : "Натиҷа сабт шуд");
      closeDialog();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openCreate = () => {
    setEditRow(null);
    setForm({ exam_id: "", student_id: "", score: "", passed: true, notes: "" });
    setDialogOpen(true);
  };

  const openEdit = (row: any) => {
    setEditRow(row);
    setForm({
      exam_id: (row.exam as any)?.id ?? "",
      student_id: (row.student as any)?.id ?? "",
      score: String(row.score ?? ""),
      passed: row.passed ?? true,
      notes: row.notes ?? "",
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditRow(null);
    setForm({ exam_id: "", student_id: "", score: "", passed: true, notes: "" });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return results as any[];
    return (results as any[]).filter((r) => {
      const name = `${(r.student as any)?.profile?.last_name ?? ""} ${(r.student as any)?.profile?.first_name ?? ""} ${(r.student as any)?.student_id_number ?? ""}`.toLowerCase();
      const exam = `${(r.exam as any)?.title ?? ""} ${(r.exam as any)?.subject?.name ?? ""}`.toLowerCase();
      return name.includes(q) || exam.includes(q);
    });
  }, [results, search]);

  const passedCount = (results as any[]).filter((r) => r.passed).length;
  const avgScore =
    results.length > 0
      ? Math.round((results as any[]).reduce((s, r) => s + (r.score ?? 0), 0) / results.length)
      : 0;

  const SESSION_LABEL: Record<string, string> = {
    regular: "Асосӣ", retake1: "Так-1", retake2: "Так-2", commission: "Ком.",
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Award className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Воридкунии натиҷаҳо</h1>
            <p className="text-sm text-muted-foreground">Сабти балҳои имтиҳон</p>
          </div>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1" />Натиҷаи нав
          </Button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-2xl font-bold">{isLoading ? "—" : results.length}</p>
          <p className="text-xs text-muted-foreground">Ҷамъи натиҷаҳо</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold text-green-600">{isLoading ? "—" : passedCount}</p>
          <p className="text-xs text-muted-foreground">Гузашт</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold">{isLoading ? "—" : `${avgScore}%`}</p>
          <p className="text-xs text-muted-foreground">Миёна бал</p>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Ҷустуҷӯи донишҷӯ ё имтиҳон…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={examFilter} onValueChange={setExamFilter}>
          <SelectTrigger className="sm:w-64">
            <SelectValue placeholder="Ҳама имтиҳонҳо" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама имтиҳонҳо</SelectItem>
            {(exams as any[]).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.title ?? (e.subject as any)?.name ?? "—"} · {(e.group as any)?.name ?? "—"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати натиҷаҳо ({filtered.length})</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Натиҷа нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Донишҷӯ</TableHead>
                <TableHead>Имтиҳон</TableHead>
                <TableHead>Сана</TableHead>
                <TableHead className="text-right">Бал</TableHead>
                <TableHead>Натиҷа</TableHead>
                {canManage && <TableHead className="w-16">Амал</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r: any) => {
                const profile = (r.student as any)?.profile;
                const exam = r.exam as any;
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <p className="font-medium text-sm">{profile?.last_name} {profile?.first_name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{(r.student as any)?.student_id_number}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{exam?.title ?? exam?.subject?.name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">{exam?.group?.name} · {SESSION_LABEL[exam?.session] ?? exam?.session}</p>
                    </TableCell>
                    <TableCell className="text-sm tabular-nums text-muted-foreground">
                      {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {r.score ?? "—"}
                      {exam?.max_score && r.score != null && (
                        <span className="text-xs text-muted-foreground font-normal">/{exam.max_score}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.passed ? (
                        <span className="flex items-center gap-1 text-green-600 text-xs font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />Гузашт
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-600 text-xs font-semibold">
                          <XCircle className="h-3.5 w-3.5" />Нагузашт
                        </span>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(r)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editRow ? "Натиҷаро таҳрир кунед" : "Натиҷаи нав сабт кунед"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editRow && (
              <>
                <div>
                  <Label>Имтиҳон *</Label>
                  <Select value={form.exam_id} onValueChange={(v) => setForm((p) => ({ ...p, exam_id: v, student_id: "" }))}>
                    <SelectTrigger><SelectValue placeholder="Имтиҳонро интихоб кунед…" /></SelectTrigger>
                    <SelectContent>
                      {(exams as any[]).map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.title ?? (e.subject as any)?.name ?? "—"} — {(e.group as any)?.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Донишҷӯ *</Label>
                  <Select
                    value={form.student_id}
                    onValueChange={(v) => setForm((p) => ({ ...p, student_id: v }))}
                    disabled={!form.exam_id}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={form.exam_id ? "Интихоб кунед…" : "Аввал имтиҳон интихоб кунед"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(groupStudents as any[]).map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {(s.profile as any)?.last_name} {(s.profile as any)?.first_name} ({s.student_id_number})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div>
              <Label>Бал {selectedExam?.max_score ? `(0 – ${selectedExam.max_score})` : ""}</Label>
              <Input
                type="number"
                value={form.score}
                onChange={(e) => setForm((p) => ({ ...p, score: e.target.value }))}
                min={0}
                max={selectedExam?.max_score ?? 1000}
                placeholder="0"
              />
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={form.passed}
                onCheckedChange={(v) => setForm((p) => ({ ...p, passed: v }))}
              />
              <Label>{form.passed ? "Гузашт" : "Нагузашт"}</Label>
            </div>
            <div>
              <Label>Изоҳ (ихтиёрӣ)</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                rows={2}
                placeholder="Шарҳи иловагӣ…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Бекор</Button>
            <Button
              disabled={(!editRow && (!form.exam_id || !form.student_id)) || upsert.isPending}
              onClick={() => upsert.mutate()}
            >
              {upsert.isPending ? "Захира…" : editRow ? "Навсозӣ" : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
