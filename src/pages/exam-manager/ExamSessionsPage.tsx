import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { GanttChartSquare, Plus, Pencil, Trash2, Search } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  regular: "default",
  retake1: "secondary",
  retake2: "outline",
  commission: "destructive",
};

const EXAM_STATUS_LABELS: Record<string, string> = {
  scheduled: "Банақша",
  in_progress: "Ҷараён дорад",
  completed: "Тамомшуда",
  cancelled: "Бекоршуда",
};

type ExamForm = {
  title: string;
  subject_id: string;
  group_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  location: string;
  session: string;
  status: string;
  max_score: string;
};

const EMPTY_FORM: ExamForm = {
  title: "",
  subject_id: "",
  group_id: "",
  exam_date: "",
  start_time: "",
  end_time: "",
  location: "",
  session: "regular",
  status: "scheduled",
  max_score: "100",
};

export default function ExamSessionsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager"]);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRow, setEditRow] = useState<any | null>(null);
  const [form, setForm] = useState<ExamForm>(EMPTY_FORM);

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-sessions", sessionFilter],
    queryFn: async () => {
      let q = supabase
        .from("exams")
        .select("id, title, exam_date, start_time, end_time, location, session, status, max_score, group:groups(name), subject:subjects(name, code)")
        .order("exam_date", { ascending: false });
      if (sessionFilter !== "all") q = q.eq("session", sessionFilter as any);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name, code").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-list"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  const upsert = useMutation({
    mutationFn: async (f: ExamForm & { id?: string }) => {
      const payload: any = {
        title: f.title || null,
        subject_id: f.subject_id || null,
        group_id: f.group_id || null,
        exam_date: f.exam_date || null,
        start_time: f.start_time || null,
        end_time: f.end_time || null,
        location: f.location || null,
        session: f.session as any,
        status: f.status as any,
        max_score: f.max_score ? Number(f.max_score) : 100,
      };
      if (f.id) {
        const { error } = await supabase.from("exams").update(payload).eq("id", f.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("exams").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-sessions"] });
      toast.success(editRow ? "Имтиҳон навсозӣ шуд" : "Имтиҳон илова шуд");
      closeDialog();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("exams").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-sessions"] });
      toast.success("Имтиҳон нест карда шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const openCreate = () => {
    setEditRow(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (exam: any) => {
    setEditRow(exam);
    setForm({
      title: exam.title ?? "",
      subject_id: exam.subject_id ?? "",
      group_id: exam.group_id ?? "",
      exam_date: exam.exam_date ?? "",
      start_time: exam.start_time ?? "",
      end_time: exam.end_time ?? "",
      location: exam.location ?? "",
      session: exam.session ?? "regular",
      status: exam.status ?? "scheduled",
      max_score: String(exam.max_score ?? 100),
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditRow(null);
    setForm(EMPTY_FORM);
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({ title: "Нест кардан?", description: "Имтиҳони интихобшуда нест карда мешавад." });
    if (ok) remove.mutate(id);
  };

  const setF = (k: keyof ExamForm, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exams as any[];
    return (exams as any[]).filter((e) =>
      `${e.title ?? ""} ${(e.subject as any)?.name ?? ""} ${(e.group as any)?.name ?? ""}`.toLowerCase().includes(q)
    );
  }, [exams, search]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = { regular: 0, retake1: 0, retake2: 0, commission: 0 };
    for (const e of exams as any[]) counts[e.session] = (counts[e.session] ?? 0) + 1;
    return counts;
  }, [exams]);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <GanttChartSquare className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Сесияҳои имтиҳон</h1>
            <p className="text-sm text-muted-foreground">Идора ва ҷадвалбандии имтиҳонҳо</p>
          </div>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-1" />
            Имтиҳони нав
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(SESSION_LABELS).map(([key, label]) => (
          <Card key={key} className="p-4">
            <p className="text-2xl font-bold">{isLoading ? "—" : stats[key] ?? 0}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Ҷустуҷӯи имтиҳон, фан, гурӯҳ…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={sessionFilter} onValueChange={setSessionFilter}>
          <SelectTrigger className="sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама навъ</SelectItem>
            {Object.entries(SESSION_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <div className="p-4 border-b flex items-center justify-between">
          <h2 className="font-semibold">Рӯйхати имтиҳонҳо ({filtered.length})</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Имтиҳон нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Имтиҳон / Фан</TableHead>
                <TableHead>Гурӯҳ</TableHead>
                <TableHead>Сана</TableHead>
                <TableHead>Вақт</TableHead>
                <TableHead>Ҷой</TableHead>
                <TableHead>Навъ</TableHead>
                <TableHead>Ҳолат</TableHead>
                {canManage && <TableHead className="w-20">Амал</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((exam: any) => (
                <TableRow key={exam.id}>
                  <TableCell>
                    <p className="font-medium text-sm">{exam.title || (exam.subject as any)?.name || "—"}</p>
                    {exam.title && <p className="text-xs text-muted-foreground">{(exam.subject as any)?.name}</p>}
                  </TableCell>
                  <TableCell className="text-sm">{(exam.group as any)?.name ?? "—"}</TableCell>
                  <TableCell className="text-sm tabular-nums">
                    {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy") : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums">
                    {exam.start_time ? `${exam.start_time}${exam.end_time ? ` – ${exam.end_time}` : ""}` : "—"}
                  </TableCell>
                  <TableCell className="text-xs">{exam.location ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={SESSION_VARIANTS[exam.session] ?? "outline"}>
                      {SESSION_LABELS[exam.session] ?? exam.session}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={exam.status === "completed" ? "default" : exam.status === "cancelled" ? "destructive" : "secondary"} className="text-xs">
                      {EXAM_STATUS_LABELS[exam.status] ?? exam.status}
                    </Badge>
                  </TableCell>
                  {canManage && (
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(exam)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => handleDelete(exam.id)}
                          disabled={remove.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editRow ? "Имтиҳонро таҳрир кунед" : "Имтиҳони нав"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Номи имтиҳон</Label>
              <Input value={form.title} onChange={(e) => setF("title", e.target.value)} placeholder="Ихтиёрӣ" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Фан *</Label>
                <Select value={form.subject_id} onValueChange={(v) => setF("subject_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent>
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Гурӯҳ *</Label>
                <Select value={form.group_id} onValueChange={(v) => setF("group_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Навъи сесия</Label>
                <Select value={form.session} onValueChange={(v) => setF("session", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(SESSION_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Ҳолат</Label>
                <Select value={form.status} onValueChange={(v) => setF("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(EXAM_STATUS_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Санаи имтиҳон</Label>
              <Input type="date" value={form.exam_date} onChange={(e) => setF("exam_date", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Вақти оғоз</Label>
                <Input type="time" value={form.start_time} onChange={(e) => setF("start_time", e.target.value)} />
              </div>
              <div>
                <Label>Вақти анҷом</Label>
                <Input type="time" value={form.end_time} onChange={(e) => setF("end_time", e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Ҷои имтиҳон</Label>
                <Input value={form.location} onChange={(e) => setF("location", e.target.value)} placeholder="Аудитория №…" />
              </div>
              <div>
                <Label>Ҳадди аксар бал</Label>
                <Input type="number" value={form.max_score} onChange={(e) => setF("max_score", e.target.value)} min={0} max={1000} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Бекор</Button>
            <Button
              disabled={!form.subject_id || !form.group_id || upsert.isPending}
              onClick={() => upsert.mutate({ ...form, id: editRow?.id })}
            >
              {upsert.isPending ? "Захира…" : editRow ? "Навсозӣ" : "Илова"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
