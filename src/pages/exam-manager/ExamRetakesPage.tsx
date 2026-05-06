import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RotateCcw, Search, Calendar, Users, BookOpen,
  ArrowUpRight, AlertCircle, Clock, Plus, Edit, Trash2,
  Loader2, X, CheckCircle,
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { cn } from "@/lib/utils";

const SESSION_LABELS: Record<string, string> = {
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};
const SESSION_COLORS: Record<string, string> = {
  retake1: "bg-blue-500",
  retake2: "bg-amber-500",
  commission: "bg-rose-500",
};
const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа", scheduled: "Тарҳрезишуда", in_progress: "Дар ҷараён", finished: "Анҷомёфта", cancelled: "Бекор",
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
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <RotateCcw className="h-3 w-3 mr-1" />
              Сессияҳои такрорӣ
            </div>
            <h1 className="premium-h1">Имтиҳонҳои қайта</h1>
            <p className="premium-subtitle">Идоракунии имтиҳонҳои такрорӣ ва комиссия барои донишҷӯёни қарздор.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Ҷустуҷӯи имтиҳон..."
                className="h-10 pl-10 w-[220px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <Button onClick={handleAdd} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
              <Plus className="h-4 w-4" />
              Имтиҳони такрорӣ
            </Button>
          </div>
        </div>

        {/* ── Stats ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {Object.entries(SESSION_LABELS).map(([key, label]) => (
            <div key={key} className="premium-card p-6 group hover:border-slate-200 transition-all relative overflow-hidden">
              <div className={cn("absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 opacity-5 rounded-full", SESSION_COLORS[key])} />
              <div className="relative z-10 flex flex-col">
                <span className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">
                  {isLoading ? <Skeleton className="h-8 w-12" /> : counts[key] ?? 0}
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">{label}</span>
                <div className={cn("h-1 w-8 rounded-full mt-3", SESSION_COLORS[key])} />
              </div>
            </div>
          ))}
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
          <Select value={sessionFilter} onValueChange={setSessionFilter}>
            <SelectTrigger className="h-11 w-full sm:w-52 bg-white/60 border-none rounded-xl font-bold text-xs">
              <SelectValue placeholder="Ҳама навъҳо" />
            </SelectTrigger>
            <SelectContent className="rounded-xl shadow-2xl">
              <SelectItem value="all" className="font-bold">Ҳама навъҳо</SelectItem>
              {Object.entries(SESSION_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* ── Data Table ────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b bg-white/50 flex items-center justify-between">
            <h3 className="font-bold text-sm">Рӯйхати имтиҳонҳо ({filteredExams.length})</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>Имтиҳон</th>
                  <th>Фан ва Гурӯҳ</th>
                  <th>Санаи гузаронидан</th>
                  <th>Навъи сессия</th>
                  <th>Ҳолат</th>
                  <th className="text-right">Амал</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}><td colSpan={6}><Skeleton className="h-14 w-full" /></td></tr>
                  ))
                ) : filteredExams.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-20 text-center text-muted-foreground italic">
                      Имтиҳони такрорӣ ёфт нашуд
                    </td>
                  </tr>
                ) : (
                  filteredExams.map((exam: any) => (
                    <tr key={exam.id} className="group hover:bg-slate-50/50 transition-colors">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 border border-slate-200 shrink-0">
                            <BookOpen className="h-5 w-5" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-sm text-slate-800 truncate">
                              {exam.title ?? (exam.subject as any)?.name_tg ?? "Бе ном"}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                              <Clock className="h-2.5 w-2.5" />
                              {exam.duration_minutes ? `${exam.duration_minutes} дақ.` : "—"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-700">{(exam.subject as any)?.name_tg ?? "—"}</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Users className="h-3 w-3 text-slate-300" />
                            <span className="text-[10px] font-black text-primary uppercase tracking-tighter">
                              {(exam.group as any)?.name ?? "—"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          <span className="text-xs font-medium text-slate-600 tabular-nums">
                            {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy HH:mm") : "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <SmartBadge
                          variant={exam.session === "commission" ? "rose" : exam.session === "retake2" ? "warn" : "info"}
                          className="text-[9px] uppercase px-2 font-black tracking-tight"
                        >
                          {SESSION_LABELS[exam.session] ?? exam.session}
                        </SmartBadge>
                      </td>
                      <td>
                        <SmartBadge variant="neutral" className="text-[9px]">
                          {STATUS_LABEL[exam.status] ?? exam.status}
                        </SmartBadge>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => handleEdit(exam)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => handleDelete(exam.id)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Help Note ─────────────────────────────────────── */}
        <div className="p-6 bg-rose-50 rounded-[32px] border border-rose-100/50 flex gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-rose-500 shadow-sm shrink-0">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <h4 className="font-black text-sm text-rose-900 uppercase tracking-widest mb-1">Диққати махсус</h4>
            <p className="text-xs text-rose-800/80 leading-relaxed font-medium">
              Имтиҳонҳои қайта (такрорӣ ва комиссия) барои донишҷӯёне, ки дар сессияи асосӣ баҳои кофӣ нагирифтаанд, ташкил карда мешаванд.
              Лутфан санаҳо ва ҳайати комиссияро пеш аз оғоз санҷед.
            </p>
          </div>
        </div>

      </div>

      {/* ── Dialog ────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                {editingExam ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">
                  {editingExam ? "Таҳрири имтиҳони такрорӣ" : "Имтиҳони такрории нав"}
                </DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Сессияи такрорӣ</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Навъи сессия</Label>
                <Select value={form.session} onValueChange={(v) => setForm({ ...form, session: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="retake1">Такрорӣ-1</SelectItem>
                    <SelectItem value="retake2">Такрорӣ-2</SelectItem>
                    <SelectItem value="commission">Комиссия</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Фан *</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue placeholder="Фанро интихоб кунед" />
                  </SelectTrigger>
                  <SelectContent>
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.code ? `[${s.code}] ` : ""}{s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Гурӯҳ *</Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue placeholder="Гурӯҳро интихоб кунед" />
                  </SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name} (курс {g.course})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Сана ва вақти имтиҳон *</Label>
                <Input
                  type="datetime-local"
                  value={form.exam_date}
                  onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Муддат (дақ.)</Label>
                <Input
                  type="number"
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold"
                  min={10}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ҳолат</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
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

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ҷой (аудитория / хона)</Label>
                <Input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200"
                  placeholder="А-101"
                />
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Эзоҳ</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200"
                  placeholder="Иловагӣ эзоҳҳо..."
                />
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
              Бекор
            </Button>
            <Button onClick={saveExam} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Сабт ва захира
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
