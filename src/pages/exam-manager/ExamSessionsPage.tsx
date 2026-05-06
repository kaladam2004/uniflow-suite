import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  GanttChartSquare, Plus, Pencil, Trash2, Search, Filter, 
  ChevronRight, Calendar, Clock, MapPin, Layers, Sparkles, 
  Loader2, X, Info, Target, AlertCircle
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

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
       description: "Имтиҳони интихобшуда нест карда мешавад. Оё мутмаинед?" 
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
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <GanttChartSquare className="h-3 w-3 mr-1" />
              Назорати сессия
            </div>
            <h1 className="premium-h1">Сесияҳои имтиҳон</h1>
            <p className="premium-subtitle">Ҷадвалбандӣ ва идоракунии ҳамаи марҳилаҳои имтиҳонии семестр.</p>
          </div>

          {canManage && (
             <Button onClick={openCreate} className="h-11 px-8 rounded-xl premium-shadow gap-2 font-black text-xs uppercase tracking-widest">
                <Plus className="h-4 w-4" />
                Имтиҳони нав
             </Button>
          )}
        </div>

        {/* ── Stats Row ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
           {Object.entries(SESSION_LABELS).map(([key, label]) => (
              <div key={key} className="premium-card p-6 group hover:border-primary/20 transition-all relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity">
                    <Target className="h-12 w-12 text-primary" />
                 </div>
                 <p className="text-3xl font-black tracking-tight text-slate-800">{isLoading ? <Skeleton className="h-8 w-12" /> : stats[key] ?? 0}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">{label}</p>
              </div>
           ))}
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи имтиҳон, фан, гурӯҳ..."
                className="h-11 pl-10 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           <div className="h-6 w-px bg-slate-200 hidden sm:block" />
           <Select value={sessionFilter} onValueChange={setSessionFilter}>
              <SelectTrigger className="h-11 w-full sm:w-52 bg-white/60 border-none rounded-xl font-bold text-xs">
                 <SelectValue placeholder="Ҳама навъ" />
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-2xl">
                 <SelectItem value="all" className="font-bold">Ҳама навъ</SelectItem>
                 {Object.entries(SESSION_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                 ))}
              </SelectContent>
           </Select>
           <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl bg-white/60 hover:bg-white text-slate-500">
              <Filter className="h-4 w-4" />
           </Button>
        </div>

        {/* ── Data Table ────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-5 border-b bg-white/50 flex items-center justify-between">
              <h3 className="font-bold text-sm">Нақшаи имтиҳонҳо ({filtered.length})</h3>
              <SmartBadge variant="info" className="text-[9px]">Семестри ҷорӣ</SmartBadge>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Имтиҳон / Фан</th>
                       <th>Гурӯҳ</th>
                       <th>Вақт ва Сана</th>
                       <th>Ҷой</th>
                       <th>Навъ</th>
                       <th>Ҳолат</th>
                       {canManage && <th className="text-right">Амал</th>}
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i}><td colSpan={7}><Skeleton className="h-14 w-full" /></td></tr>
                       ))
                    ) : filtered.length === 0 ? (
                       <tr><td colSpan={7} className="py-20 text-center text-muted-foreground italic">Имтиҳонҳо ёфт нашуданд</td></tr>
                    ) : (
                       filtered.map((exam: any) => (
                          <tr key={exam.id} className="group hover:bg-slate-50/50 transition-colors">
                             <td>
                                <div className="flex flex-col">
                                   <span className="font-bold text-sm group-hover:text-primary transition-colors">
                                      {exam.title || (exam.subject as any)?.name_tg || "—"}
                                   </span>
                                   {exam.title && (
                                      <span className="text-[10px] text-muted-foreground italic">
                                         {(exam.subject as any)?.name_tg} ({(exam.subject as any)?.code})
                                      </span>
                                   )}
                                </div>
                             </td>
                             <td>
                                <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px] border border-slate-200">
                                   {(exam.group as any)?.name ?? "—"}
                                </span>
                             </td>
                             <td>
                                <div className="flex flex-col">
                                   <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                                      <Calendar className="h-3 w-3 text-primary" />
                                      {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy") : "—"}
                                   </div>
                                   <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium mt-0.5">
                                      <Clock className="h-2.5 w-2.5" />
                                      {exam.start_time ? `${exam.start_time}${exam.end_time ? ` – ${exam.end_time}` : ""}` : "—"}
                                   </div>
                                </div>
                             </td>
                             <td>
                                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                                   <MapPin className="h-3 w-3 text-slate-400" />
                                   {exam.location ?? "—"}
                                </div>
                             </td>
                             <td>
                                <SmartBadge variant={SESSION_TONES[exam.session]} className="text-[9px] uppercase px-2">
                                   {SESSION_LABELS[exam.session] ?? exam.session}
                                </SmartBadge>
                             </td>
                             <td>
                                <SmartBadge variant={STATUS_TONES[exam.status]} className="text-[9px] uppercase px-2">
                                   {EXAM_STATUS_LABELS[exam.status] ?? exam.status}
                                </SmartBadge>
                             </td>
                             {canManage && (
                                <td className="text-right">
                                   <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Button size="icon" variant="ghost" onClick={() => openEdit(exam)} className="h-8 w-8 rounded-lg hover:bg-primary/10 hover:text-primary">
                                         <Pencil className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button size="icon" variant="ghost" onClick={() => handleDelete(exam.id)} className="h-8 w-8 rounded-lg hover:bg-rose-50 hover:text-rose-600">
                                         <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                      <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all cursor-pointer">
                                         <ChevronRight className="h-4 w-4" />
                                      </div>
                                   </div>
                                </td>
                             )}
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </div>

      </div>

      {/* ── Create / Edit Dialog ──────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-xl premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                   {editRow ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">{editRow ? "Таҳрири имтиҳон" : "Имтиҳони нав"}</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Марҳилаи сессия</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={closeDialog} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
             <div className="space-y-5">
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи имтиҳон (ихтиёрӣ)</Label>
                   <Input 
                      value={form.title} 
                      onChange={(e) => setF("title", e.target.value)} 
                      className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                      placeholder="Масалан: Имтиҳони ҷамъбастии алгоритмҳо"
                   />
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Фан *</Label>
                      <Select value={form.subject_id} onValueChange={(v) => setF("subject_id", v)}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl max-h-[300px]">
                            {(subjects as any[]).map((s) => (
                               <SelectItem key={s.id} value={s.id} className="py-2">{s.name_tg}</SelectItem>
                            ))}
                         </SelectContent>
                      </Select>
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Гурӯҳ *</Label>
                      <Select value={form.group_id} onValueChange={(v) => setF("group_id", v)}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl">
                            {(groups as any[]).map((g) => (
                               <SelectItem key={g.id} value={g.id} className="py-2">{g.name}</SelectItem>
                            ))}
                         </SelectContent>
                      </Select>
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Навъи сесия</Label>
                      <Select value={form.session} onValueChange={(v) => setF("session", v)}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"><SelectValue /></SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl">
                            {Object.entries(SESSION_LABELS).map(([k, v]) => (
                               <SelectItem key={k} value={k} className="py-2">{v}</SelectItem>
                            ))}
                         </SelectContent>
                      </Select>
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ҳолат</Label>
                      <Select value={form.status} onValueChange={(v) => setF("status", v)}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"><SelectValue /></SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl">
                            {Object.entries(EXAM_STATUS_LABELS).map(([k, v]) => (
                               <SelectItem key={k} value={k} className="py-2">{v}</SelectItem>
                            ))}
                         </SelectContent>
                      </Select>
                   </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Сана</Label>
                      <Input type="date" value={form.exam_date} onChange={(e) => setF("exam_date", e.target.value)} className="h-12 rounded-xl bg-white/80 border-slate-200 font-black" />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Оғоз</Label>
                      <Input type="time" value={form.start_time} onChange={(e) => setF("start_time", e.target.value)} className="h-12 rounded-xl bg-white/80 border-slate-200 font-black" />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Анҷом</Label>
                      <Input type="time" value={form.end_time} onChange={(e) => setF("end_time", e.target.value)} className="h-12 rounded-xl bg-white/80 border-slate-200 font-black" />
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ҷои имтиҳон</Label>
                      <Input 
                         value={form.location} 
                         onChange={(e) => setF("location", e.target.value)} 
                         className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                         placeholder="Аудитория №…" 
                      />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Максимум бал</Label>
                      <Input 
                         type="number" 
                         value={form.max_score} 
                         onChange={(e) => setF("max_score", e.target.value)} 
                         className="h-12 rounded-xl bg-white/80 border-slate-200 font-black" 
                         min={0} max={100} 
                      />
                   </div>
                </div>
             </div>

             <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10 flex gap-3">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <p className="text-[10px] text-slate-600 leading-relaxed font-medium">
                   Имтиҳон ба ҷадвали умумии сессия илова мешавад. Донишҷӯён дар панели худ сана ва вақтро мебинанд.
                </p>
             </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={closeDialog} className="h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest">
               Бекор
            </Button>
            <Button
              disabled={!form.subject_id || !form.group_id || upsert.isPending}
              onClick={() => upsert.mutate({ ...form, id: editRow?.id })}
              className="h-11 px-8 rounded-xl premium-shadow font-black text-xs uppercase tracking-widest gap-2"
            >
              {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : editRow ? "Навсозӣ" : "Илова кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
