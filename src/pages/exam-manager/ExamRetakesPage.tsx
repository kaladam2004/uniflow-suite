import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RotateCcw, Search, Calendar, Users, BookOpen,
  AlertCircle, Clock, Plus, Edit, Trash2,
  Loader2, X, CheckCircle,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

const SESSION_LABELS: Record<string, string> = {
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};
const SESSION_ICONS: Record<string, typeof RotateCcw> = {
  retake1: RotateCcw,
  retake2: Clock,
  commission: Users,
};
const SESSION_COLORS: Record<string, { bg: string; color: string }> = {
  retake1: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  retake2: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
  commission: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
};
const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа", scheduled: "Тарҳрезишуда", in_progress: "Дар ҷараён", finished: "Анҷомёфта", cancelled: "Бекор",
};
const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  draft: { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" },
  scheduled: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  in_progress: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
  finished: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  cancelled: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" },
};

const EMPTY_FORM = {
  title: "", subject_id: "", group_id: "", exam_date: "",
  session: "retake1", status: "draft", duration_minutes: "60",
  max_score: "100", location: "", notes: "",
};

export default function ExamRetakesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-retakes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, title, exam_date, session, status, duration_minutes, max_score, location, notes, subject_id, group_id, subject:subjects(name_tg, code), group:groups(name)")
        .in("session", ["retake1", "retake2", "commission"])
        .order("exam_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["all-subjects-retakes"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["all-groups-retakes"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, course").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const filteredExams = useMemo(() => {
    return (exams as any[]).filter((exam) => {
      const matchesSearch = `${exam.title ?? ""} ${(exam.subject as any)?.name_tg ?? ""} ${(exam.group as any)?.name ?? ""}`
        .toLowerCase().includes(search.toLowerCase());
      const matchesSession = sessionFilter === "all" || exam.session === sessionFilter;
      return matchesSearch && matchesSession;
    });
  }, [exams, search, sessionFilter]);

  const counts = (exams as any[]).reduce((acc: Record<string, number>, e) => {
    acc[e.session] = (acc[e.session] ?? 0) + 1;
    return acc;
  }, {});

  const handleAdd = () => {
    setEditingExam(null);
    setForm({ ...EMPTY_FORM });
    setOpen(true);
  };

  const handleEdit = (e: any) => {
    setEditingExam(e);
    setForm({
      title: e.title ?? "",
      subject_id: e.subject_id ?? "",
      group_id: e.group_id ?? "",
      exam_date: e.exam_date ? e.exam_date.slice(0, 16) : "",
      session: e.session ?? "retake1",
      status: e.status ?? "draft",
      duration_minutes: e.duration_minutes?.toString() ?? "60",
      max_score: e.max_score?.toString() ?? "100",
      location: e.location ?? "",
      notes: e.notes ?? "",
    });
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog("Имтиҳонро хариҷ кардан мехоҳед?"))) return;
    try {
      const { error } = await supabase.from("exams")
        .update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
      toast.success("Имтиҳон хариҷ карда шуд");
      qc.invalidateQueries({ queryKey: ["exam-retakes"] });
    } catch (e: any) { toast.error(e.message); }
  };

  const saveExam = async () => {
    if (!form.subject_id || !form.group_id || !form.exam_date) {
      toast.error("Фан, гурӯҳ ва санаи имтиҳонро пур кунед");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        title: form.title || null,
        subject_id: form.subject_id,
        group_id: form.group_id,
        exam_date: form.exam_date,
        session: form.session,
        status: form.status,
        duration_minutes: parseInt(form.duration_minutes) || 60,
        max_score: parseInt(form.max_score) || 100,
        location: form.location || null,
        notes: form.notes || null,
      };
      if (editingExam) {
        const { error } = await supabase.from("exams").update(payload).eq("id", editingExam.id);
        if (error) throw error;
        toast.success("Имтиҳон навсозӣ шуд");
      } else {
        const { error } = await supabase.from("exams").insert([payload]);
        if (error) throw error;
        toast.success("Имтиҳони такрорӣ илова шуд");
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["exam-retakes"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Имтиҳонҳои қайта</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии имтиҳонҳои такрорӣ ва комиссия барои донишҷӯёни қарздор</p>
        </div>
        <Button size="sm" onClick={handleAdd} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" /> Имтиҳони такрорӣ
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {Object.entries(SESSION_LABELS).map(([key, label]) => {
          const Icon = SESSION_ICONS[key];
          const c = SESSION_COLORS[key];
          return (
            <div key={key} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: c.bg }}>
                <Icon style={{ width: 16, height: 16, color: c.color }} strokeWidth={2} />
              </div>
              <div>
                {isLoading ? (
                  <Skeleton className="h-5 w-8" />
                ) : (
                  <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{counts[key] ?? 0}</p>
                )}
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
            <RotateCcw className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати имтиҳонҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filteredExams.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <Search className="h-3.5 w-3.5 ml-1.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                type="text"
                placeholder="Ҷустуҷӯи имтиҳон..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full sm:w-[200px] h-7 px-1 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
              {search && (
                <button type="button" onClick={() => setSearch("")}
                  className="flex items-center text-[11px] px-1.5 py-1 rounded-lg transition-colors flex-shrink-0"
                  style={{ color: "hsl(var(--muted-foreground))" }}>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <Select value={sessionFilter} onValueChange={setSessionFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[170px] rounded-xl text-[12.5px]">
                <SelectValue placeholder="Ҳама навъҳо" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама навъҳо</SelectItem>
                {Object.entries(SESSION_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : filteredExams.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <RotateCcw className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳони такрорӣ ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filteredExams.map((exam: any) => {
              const sc = SESSION_COLORS[exam.session] ?? SESSION_COLORS.retake1;
              const stc = STATUS_COLORS[exam.status] ?? STATUS_COLORS.draft;
              return (
                <div
                  key={exam.id}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: sc.bg }}>
                    <BookOpen style={{ width: 16, height: 16, color: sc.color }} strokeWidth={2} />
                  </div>
                  <div className="min-w-[160px]">
                    <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                      {exam.title ?? (exam.subject as any)?.name_tg ?? "Бе ном"}
                    </p>
                    <p className="text-[10.5px] font-semibold flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-2.5 w-2.5" />
                      {exam.duration_minutes ? `${exam.duration_minutes} дақ.` : "—"}
                    </p>
                  </div>

                  <div className="hidden sm:flex flex-col min-w-[140px]">
                    <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{(exam.subject as any)?.name_tg ?? "—"}</span>
                    <span className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--primary))" }}>{(exam.group as any)?.name ?? "—"}</span>
                  </div>

                  <div className="hidden md:flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <span className="tabular-nums">{exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}</span>
                  </div>

                  <div className="hidden lg:block">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sc.bg, color: sc.color }}>
                      {SESSION_LABELS[exam.session] ?? exam.session}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: stc.bg, color: stc.color }}>
                      {STATUS_LABEL[exam.status] ?? exam.status}
                    </Badge>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost" size="sm"
                        onClick={() => handleEdit(exam)}
                        className="h-8 w-8 p-0 rounded-lg"
                        style={{ color: "hsl(var(--muted-foreground))" }}
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost" size="sm"
                        onClick={() => handleDelete(exam.id)}
                        className="h-8 w-8 p-0 rounded-lg"
                        style={{ color: "hsl(0 72% 44%)" }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Help note */}
      <div className="flex gap-3 p-4 rounded-2xl" style={{ background: "hsl(0 78% 52% / 0.06)", border: "1px solid hsl(0 78% 52% / 0.15)" }}>
        <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(0 78% 52% / 0.12)" }}>
          <AlertCircle className="h-4 w-4" style={{ color: "hsl(0 72% 44%)" }} />
        </div>
        <div>
          <p className="text-[13px] font-bold" style={{ color: "hsl(0 72% 44%)" }}>Диққати махсус</p>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Имтиҳонҳои қайта (такрорӣ ва комиссия) барои донишҷӯёне, ки дар сессияи асосӣ баҳои кофӣ нагирифтаанд, ташкил карда мешаванд.
            Лутфан санаҳо ва ҳайати комиссияро пеш аз оғоз санҷед.
          </p>
        </div>
      </div>

      {/* Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(var(--primary)/0.12)" }}>
                {editingExam ? <Edit className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">
                {editingExam ? "Таҳрири имтиҳони такрорӣ" : "Имтиҳони такрории нав"}
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи сессия</Label>
                <Select value={form.session} onValueChange={(v) => setForm({ ...form, session: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="retake1">Такрорӣ-1</SelectItem>
                    <SelectItem value="retake2">Такрорӣ-2</SelectItem>
                    <SelectItem value="commission">Комиссия</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Фан <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue placeholder="Фанро интихоб кунед" />
                  </SelectTrigger>
                  <SelectContent>
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.code ? `[${s.code}] ` : ""}{s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue placeholder="Гурӯҳро интихоб кунед" />
                  </SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name} (курс {g.course})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Сана ва вақти имтиҳон <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input
                  type="datetime-local"
                  value={form.exam_date}
                  onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Муддат (дақ.)</Label>
                <Input
                  type="number"
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                  min={10}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Лоиҳа</SelectItem>
                    <SelectItem value="scheduled">Тарҳрезишуда</SelectItem>
                    <SelectItem value="in_progress">Дар ҷараён</SelectItem>
                    <SelectItem value="finished">Анҷомёфта</SelectItem>
                    <SelectItem value="cancelled">Бекор</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷой (аудитория / хона)</Label>
                <Input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                  placeholder="А-101"
                />
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Эзоҳ</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                  placeholder="Иловагӣ эзоҳҳо..."
                />
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">
              Бекор
            </Button>
            <Button onClick={saveExam} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Сабт ва захира
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
