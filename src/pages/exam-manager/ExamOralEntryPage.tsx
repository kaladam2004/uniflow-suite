import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Award, Plus, Search, Pencil, CheckCircle2, XCircle, 
  ChevronRight, Filter, Target, TrendingUp, User, 
  Sparkles, Layers, Loader2, X, Info, BookOpen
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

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
          exam:exams(id, title, exam_date, session, max_score, subject:subjects(name_tg), group:groups(name)),
          student:students(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)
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
        .select("id, title, exam_date, session, group_id, max_score, subject:subjects(name_tg), group:groups(name)")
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
      const exam = `${(r.exam as any)?.title ?? ""} ${(r.exam as any)?.subject?.name_tg ?? ""}`.toLowerCase();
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
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Award className="h-3 w-3 mr-1" />
              Баҳодиҳӣ
            </div>
            <h1 className="premium-h1">Воридкунии натиҷаҳо</h1>
            <p className="premium-subtitle">Сабти ва навсозии натиҷаҳои имтиҳонҳои шифоҳӣ ва хаттӣ.</p>
          </div>

          {canManage && (
             <Button onClick={openCreate} className="h-11 px-8 rounded-xl premium-shadow gap-2 font-black text-xs uppercase tracking-widest">
                <Plus className="h-4 w-4" />
                Натиҷаи нав
             </Button>
          )}
        </div>

        {/* ── Stats ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
           <div className="premium-card p-6 group hover:border-primary/20 transition-all relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity">
                 <Layers className="h-12 w-12 text-primary" />
              </div>
              <p className="text-3xl font-black tracking-tight text-slate-800">{isLoading ? <Skeleton className="h-8 w-12" /> : results.length}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">Ҷамъи натиҷаҳо</p>
           </div>

           <div className="premium-card p-6 group hover:border-emerald-200 transition-all relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity">
                 <CheckCircle2 className="h-12 w-12 text-emerald-500" />
              </div>
              <p className="text-3xl font-black tracking-tight text-emerald-600">{isLoading ? <Skeleton className="h-8 w-12" /> : passedCount}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mt-1">Муваффақона</p>
           </div>

           <div className="premium-card p-6 group hover:border-violet-200 transition-all relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity">
                 <TrendingUp className="h-12 w-12 text-violet-500" />
              </div>
              <p className="text-3xl font-black tracking-tight text-violet-600">{isLoading ? <Skeleton className="h-8 w-12" /> : `${avgScore}%`}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-violet-500 mt-1">Миёна бал</p>
           </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи донишҷӯ ё имтиҳон..."
                className="h-11 pl-10 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           <div className="h-6 w-px bg-slate-200 hidden sm:block" />
           <Select value={examFilter} onValueChange={setExamFilter}>
              <SelectTrigger className="h-11 w-full sm:w-72 bg-white/60 border-none rounded-xl font-bold text-xs">
                 <SelectValue placeholder="Ҳама имтиҳонҳо" />
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-2xl max-h-[300px]">
                 <SelectItem value="all" className="font-bold">Ҳама имтиҳонҳо</SelectItem>
                 {(exams as any[]).map((e) => (
                    <SelectItem key={e.id} value={e.id} className="py-2">
                       {e.title ?? (e.subject as any)?.name_tg ?? "—"} · {(e.group as any)?.name ?? "—"}
                    </SelectItem>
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
              <h3 className="font-bold text-sm">Протоколи натиҷаҳо ({filtered.length})</h3>
              <SmartBadge variant="violet" className="text-[9px]">Сессия 2024</SmartBadge>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Донишҷӯ</th>
                       <th>Имтиҳон ва Навъ</th>
                       <th>Санаи сабт</th>
                       <th className="text-right">Бал</th>
                       <th>Натиҷа</th>
                       {canManage && <th className="text-right">Амал</th>}
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i}><td colSpan={6}><Skeleton className="h-14 w-full" /></td></tr>
                       ))
                    ) : filtered.length === 0 ? (
                       <tr><td colSpan={6} className="py-20 text-center text-muted-foreground italic">Натиҷаҳо ёфт нашуданд</td></tr>
                    ) : (
                       filtered.map((r: any) => {
                          const profile = (r.student as any)?.profile;
                          const exam = r.exam as any;
                          return (
                             <tr key={r.id} className="group hover:bg-slate-50/50 transition-colors">
                                <td>
                                   <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200">
                                         {profile?.avatar_url ? (
                                            <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                                         ) : (
                                            <User className="h-5 w-5 text-slate-400" />
                                         )}
                                      </div>
                                      <div className="flex flex-col">
                                         <span className="font-bold text-sm text-slate-800">
                                            {profile?.last_name} {profile?.first_name}
                                         </span>
                                         <span className="text-[10px] text-muted-foreground font-mono">
                                            {(r.student as any)?.student_id_number}
                                         </span>
                                      </div>
                                   </div>
                                </td>
                                <td>
                                   <div className="flex flex-col">
                                      <span className="font-bold text-xs text-slate-700">
                                         {exam?.title ?? exam?.subject?.name_tg ?? "—"}
                                      </span>
                                      <div className="flex items-center gap-2 mt-0.5">
                                         <span className="text-[10px] font-medium text-slate-400">{exam?.group?.name}</span>
                                         <div className="w-1 h-1 rounded-full bg-slate-200" />
                                         <span className="text-[10px] font-black text-primary uppercase tracking-tighter">
                                            {SESSION_LABEL[exam?.session] ?? exam?.session}
                                         </span>
                                      </div>
                                   </div>
                                </td>
                                <td>
                                   <span className="text-xs font-medium text-slate-500 tabular-nums">
                                      {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                                   </span>
                                </td>
                                <td className="text-right">
                                   <div className="flex flex-col items-end">
                                      <span className="font-black text-sm text-slate-800 tabular-nums">
                                         {r.score ?? "—"}
                                      </span>
                                      {exam?.max_score && r.score != null && (
                                         <span className="text-[10px] text-muted-foreground font-bold italic">
                                            /{exam.max_score}
                                         </span>
                                      )}
                                   </div>
                                </td>
                                <td>
                                   <SmartBadge variant={r.passed ? "success" : "rose"} className="text-[9px] uppercase px-2">
                                      {r.passed ? "Гузашт" : "Нагузашт"}
                                   </SmartBadge>
                                </td>
                                {canManage && (
                                   <td className="text-right">
                                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                         <Button size="icon" variant="ghost" onClick={() => openEdit(r)} className="h-8 w-8 rounded-lg hover:bg-primary/10 hover:text-primary">
                                            <Pencil className="h-3.5 w-3.5" />
                                         </Button>
                                         <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all cursor-pointer">
                                            <ChevronRight className="h-4 w-4" />
                                         </div>
                                      </div>
                                   </td>
                                )}
                             </tr>
                          )
                       })
                    )}
                 </tbody>
              </table>
           </div>
        </div>

      </div>

      {/* ── Entry Dialog ─────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                   <Target className="h-5 w-5" />
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">{editRow ? "Таҳрири натиҷа" : "Сабти бал"}</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Натиҷаҳои имтиҳон</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={closeDialog} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-6">
             {!editRow && (
                <div className="space-y-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Имтиҳон *</Label>
                      <Select value={form.exam_id} onValueChange={(v) => setForm((p) => ({ ...p, exam_id: v, student_id: "" }))}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"><SelectValue placeholder="Имтиҳонро интихоб кунед…" /></SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl max-h-[260px]">
                            {(exams as any[]).map((e) => (
                               <SelectItem key={e.id} value={e.id} className="py-2">
                                  {e.title ?? (e.subject as any)?.name_tg ?? "—"} — {(e.group as any)?.name}
                               </SelectItem>
                            ))}
                         </SelectContent>
                      </Select>
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Донишҷӯ *</Label>
                      <Select
                         value={form.student_id}
                         onValueChange={(v) => setForm((p) => ({ ...p, student_id: v }))}
                         disabled={!form.exam_id}
                      >
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                            <SelectValue placeholder={form.exam_id ? "Интихоб кунед…" : "Аввал имтиҳон интихоб кунед"} />
                         </SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl">
                            {(groupStudents as any[]).map((s) => (
                               <SelectItem key={s.id} value={s.id} className="py-2">
                                  {(s.profile as any)?.last_name} {(s.profile as any)?.first_name} ({s.student_id_number})
                               </SelectItem>
                            ))}
                         </SelectContent>
                      </Select>
                   </div>
                </div>
             )}

             <div className="grid grid-cols-2 gap-4 items-end">
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                      Бал {selectedExam?.max_score ? `(max: ${selectedExam.max_score})` : ""}
                   </Label>
                   <Input 
                      type="number" 
                      value={form.score} 
                      onChange={(e) => setForm((p) => ({ ...p, score: e.target.value }))}
                      className="h-12 rounded-xl bg-white/80 border-slate-200 font-black text-lg"
                      placeholder="0"
                      min={0}
                      max={selectedExam?.max_score ?? 100}
                   />
                </div>
                <div className="h-12 flex items-center gap-3 px-4 bg-slate-50 rounded-xl border border-slate-100">
                   <Switch
                      checked={form.passed}
                      onCheckedChange={(v) => setForm((p) => ({ ...p, passed: v }))}
                   />
                   <Label className="text-xs font-bold">{form.passed ? "Гузашт" : "Нагузашт"}</Label>
                </div>
             </div>

             <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Изоҳ (ихтиёрӣ)</Label>
                <Textarea 
                   value={form.notes} 
                   onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                   className="rounded-xl bg-white/80 border-slate-200"
                   rows={2} 
                   placeholder="Шарҳи иловагӣ…" 
                />
             </div>

             <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100/50 flex gap-3">
                <Info className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-amber-800 leading-relaxed font-medium">
                   Диққат! Натиҷаҳо баъди сабт фавран дар протоколи донишҷӯ ва гурӯҳ пайдо мешаванд.
                </p>
             </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={closeDialog} className="h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest">
               Бекор
            </Button>
            <Button
              disabled={(!editRow && (!form.exam_id || !form.student_id)) || upsert.isPending}
              onClick={() => upsert.mutate()}
              className="h-11 px-8 rounded-xl premium-shadow font-black text-xs uppercase tracking-widest gap-2"
            >
              {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : editRow ? "Навсозӣ" : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
