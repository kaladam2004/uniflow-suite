import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  GanttChartSquare, Plus, Pencil, Trash2, Search, X,
  Calendar, Clock, MapPin, Loader2, Check, Target,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, "info" | "success" | "warn" | "rose" | "violet"> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

const EXAM_STATUS_LABELS: Record<string, string> = {
  scheduled: "Банақша",
  in_progress: "Ҷараён дорад",
  completed: "Тамомшуда",
  cancelled: "Бекоршуда",
};

const STATUS_TONES: Record<string, "info" | "success" | "warn" | "rose" | "neutral"> = {
  scheduled: "neutral",
  in_progress: "info",
  completed: "success",
  cancelled: "rose",
};

const TONE_STYLES: Record<string, { color: string; bg: string }> = {
  info: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  success: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  warn: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  rose: { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  violet: { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  neutral: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const tone = (t: string) => TONE_STYLES[t] ?? TONE_STYLES.neutral;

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
        .select("id, title, exam_date, start_time, end_time, location, session, status, max_score, group:groups(name), subject:subjects(name_tg, code)")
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
      const { data } = await supabase.from("subjects").select("id, name_tg, code").is("deleted_at", null).order("name_tg");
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
    const ok = await confirmDialog({
      title: "Нест кардан?",
      description: "Имтиҳони интихобшуда нест карда мешавад. Оё мутмаинед?",
    });
    if (ok) remove.mutate(id);
  };

  const setF = (k: keyof ExamForm, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exams as any[];
    return (exams as any[]).filter((e) =>
      `${e.title ?? ""} ${(e.subject as any)?.name_tg ?? ""} ${(e.group as any)?.name ?? ""}`.toLowerCase().includes(q)
    );
  }, [exams, search]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = { regular: 0, retake1: 0, retake2: 0, commission: 0 };
    for (const e of exams as any[]) counts[e.session] = (counts[e.session] ?? 0) + 1;
    return counts;
  }, [exams]);

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Сесияҳои имтиҳон</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷадвалбандӣ ва идоракунии ҳамаи марҳилаҳои имтиҳонии семестр</p>
        </div>
        {canManage && (
          <Button onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Plus className="h-3.5 w-3.5" />
            Имтиҳони нав
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries(SESSION_LABELS).map(([key, label]) => {
          const t = tone(SESSION_TONES[key]);
          return (
            <div key={key} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: t.bg }}>
                <Target style={{ width: 16, height: 16, color: t.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                  {isLoading ? <Skeleton className="h-5 w-8" /> : stats[key] ?? 0}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <GanttChartSquare className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Нақшаи имтиҳонҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-xl w-full sm:w-[220px]" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
              <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                type="text"
                placeholder="Имтиҳон, фан, гурӯҳ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-6 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} className="flex items-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Select value={sessionFilter} onValueChange={setSessionFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[170px] rounded-xl text-[12.5px]">
                <SelectValue placeholder="Ҳама навъ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама навъ</SelectItem>
                {Object.entries(SESSION_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-5 py-3.5">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <GanttChartSquare className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳонҳо ёфт нашуданд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((exam: any) => {
              const sTone = tone(SESSION_TONES[exam.session]);
              const stTone = tone(STATUS_TONES[exam.status]);
              return (
                <div
                  key={exam.id}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: sTone.bg }}>
                    <GanttChartSquare style={{ width: 16, height: 16, color: sTone.color }} strokeWidth={2} />
                  </div>

                  <div className="min-w-[160px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {exam.title || (exam.subject as any)?.name_tg || "—"}
                    </p>
                    <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {exam.title ? `${(exam.subject as any)?.name_tg ?? ""} (${(exam.subject as any)?.code ?? ""})` : (exam.subject as any)?.code ?? "—"}
                    </p>
                  </div>

                  <div className="hidden sm:flex items-center px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                    <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{(exam.group as any)?.name ?? "—"}</span>
                  </div>

                  <div className="hidden md:flex flex-col">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                      {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy") : "—"}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-medium mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-2.5 w-2.5" />
                      {exam.start_time ? `${exam.start_time}${exam.end_time ? ` – ${exam.end_time}` : ""}` : "—"}
                    </div>
                  </div>

                  <div className="hidden lg:flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <MapPin className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                    {exam.location ?? "—"}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
                      {SESSION_LABELS[exam.session] ?? exam.session}
                    </Badge>
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: stTone.bg, color: stTone.color }}>
                      {EXAM_STATUS_LABELS[exam.status] ?? exam.status}
                    </Badge>
                    {canManage && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(exam)} className="h-8 w-8 rounded-lg">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(exam.id)}
                          className="h-8 w-8 rounded-lg"
                          style={{ color: "hsl(0 72% 44%)" }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-xl rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(263 80% 60% / 0.12)" }}>
                {editRow ? <Pencil className="h-5 w-5" style={{ color: "hsl(263 76% 52%)" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(263 76% 52%)" }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">{editRow ? "Таҳрири имтиҳон" : "Имтиҳони нав"}</DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи имтиҳон (ихтиёрӣ)</Label>
              <Input
                value={form.title}
                onChange={(e) => setF("title", e.target.value)}
                className="h-10 rounded-xl text-[13px]"
                placeholder="Масалан: Имтиҳони ҷамъбастии алгоритмҳо"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Фан <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.subject_id} onValueChange={(v) => setF("subject_id", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.group_id} onValueChange={(v) => setF("group_id", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи сесия</Label>
                <Select value={form.session} onValueChange={(v) => setF("session", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(SESSION_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</Label>
                <Select value={form.status} onValueChange={(v) => setF("status", v)}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(EXAM_STATUS_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</Label>
                <Input type="date" value={form.exam_date} onChange={(e) => setF("exam_date", e.target.value)} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Оғоз</Label>
                <Input type="time" value={form.start_time} onChange={(e) => setF("start_time", e.target.value)} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Анҷом</Label>
                <Input type="time" value={form.end_time} onChange={(e) => setF("end_time", e.target.value)} className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷои имтиҳон</Label>
                <Input
                  value={form.location}
                  onChange={(e) => setF("location", e.target.value)}
                  className="h-10 rounded-xl text-[13px]"
                  placeholder="Аудитория №…"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Максимум бал</Label>
                <Input
                  type="number"
                  value={form.max_score}
                  onChange={(e) => setF("max_score", e.target.value)}
                  className="h-10 rounded-xl text-[13px]"
                  min={0} max={100}
                />
              </div>
            </div>

            <div className="px-4 py-3 rounded-xl flex gap-2.5" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
              <GanttChartSquare className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[12px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                Имтиҳон ба ҷадвали умумии сессия илова мешавад. Донишҷӯён дар панели худ сана ва вақтро мебинанд.
              </p>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={closeDialog} className="rounded-xl text-[13px]">Бекор</Button>
            <Button
              disabled={!form.subject_id || !form.group_id || upsert.isPending}
              onClick={() => upsert.mutate({ ...form, id: editRow?.id })}
              className="flex-1 rounded-xl text-[13px] gap-1.5"
            >
              {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editRow ? "Навсозӣ" : "Илова кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
