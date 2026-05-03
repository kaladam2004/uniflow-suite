import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TrendingUp, Plus, Play, Square, AlertCircle, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

const STATUS_VARIANTS: Record<string, "default"|"secondary"|"destructive"|"outline"> = {
  draft: "secondary", active: "default", closed: "outline", archived: "secondary",
};
const STATUS_LABELS: Record<string, string> = {
  draft: "Пешнавис", active: "Фаъол", closed: "Бастагӣ", archived: "Бойгонӣ",
};

export default function RatingPeriodsPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasAnyRole(["super_admin", "dean", "vice_dean"]);
  const [createDialog, setCreateDialog] = useState(false);
  const [form, setForm] = useState({ semester_id: "", kind: "R1", start_date: "", end_date: "" });
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({ start_date: "", end_date: "" });

  const { data: currentSemester } = useQuery({
    queryKey: ["current-semester"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("*, academic_year:academic_years(name)").eq("is_current", true).maybeSingle();
      return data;
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-list"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("*, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(10);
      return data ?? [];
    },
  });

  const { data: periods = [], isLoading } = useQuery({
    queryKey: ["rating-periods"],
    queryFn: async () => {
      const { data } = await supabase.from("rating_periods").select("*, semester:semesters(type, academic_year:academic_years(name)), activator:profiles!rating_periods_activated_by_fkey(first_name,last_name), closer:profiles!rating_periods_closed_by_fkey(first_name,last_name)").order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const createPeriod = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("rating_periods").insert({ semester_id: form.semester_id, kind: form.kind as "R1"|"R2", start_date: form.start_date, end_date: form.end_date });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rating-periods"] }); setCreateDialog(false); toast.success("Давра сохта шуд"); setForm({ semester_id: "", kind: "R1", start_date: "", end_date: "" }); },
    onError: (e: any) => toast.error(e.message),
  });

  const updatePeriod = useMutation({
    mutationFn: async () => {
      if (!editForm.start_date || !editForm.end_date) throw new Error("Санаҳоро пур кунед");
      const { error } = await supabase.from("rating_periods").update({
        start_date: editForm.start_date,
        end_date: editForm.end_date,
      }).eq("id", editTarget.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rating-periods"] });
      setEditTarget(null);
      toast.success("Давра навсозӣ шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deletePeriod = async (id: string) => {
    if (!await confirmDialog("Давраро ҳазф кунем? Ин амал барнагардонидашаванда аст.")) return;
    const { error } = await supabase.from("rating_periods").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { qc.invalidateQueries({ queryKey: ["rating-periods"] }); toast.success("Ҳазф шуд"); }
  };

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const update: any = { status };
      if (status === "active") { update.activated_by = user!.id; update.activated_at = new Date().toISOString(); }
      if (status === "closed") { update.closed_by = user!.id; update.closed_at = new Date().toISOString(); }
      const { error } = await supabase.from("rating_periods").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rating-periods"] }); toast.success("Ҳолат навсозӣ шуд"); },
    onError: () => toast.error("Хато"),
  });

  const activeCount = periods.filter(p => p.status === "active").length;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <TrendingUp className="h-6 w-6 text-primary" />
          <h1 className="smart-page-h1">Давраҳои рейтинг</h1>
          {activeCount > 0 && <Badge className="bg-emerald-600 text-emerald-50 tracking-widest">{activeCount} фаъол</Badge>}
        </div>
        {canManage && <Button className="shadow-sm" onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />Давра сохтан</Button>}
      </div>

      {activeCount > 0 && (
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20 flex items-center gap-3 shadow-sm">
          <AlertCircle className="h-5 w-5 text-emerald-600 shrink-0" />
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
            Ҳозир <strong className="font-black text-emerald-900">{activeCount}</strong> давраи рейтинг фаъол аст. Омӯзгорон метавонанд рейтинг ворид кунанд.
          </p>
        </div>
      )}

      <PremiumCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="smart-table w-full">
            <thead>
              <tr>
                <th>Семестр</th>
                <th>Намуд</th>
                <th>Оғоз</th>
                <th>Анҷом</th>
                <th>Ҳолат</th>
                <th>Фаъолсозанда</th>
                {canManage && <th className="text-right">Амал</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="text-center py-6 text-muted-foreground font-medium">Боркунӣ…</td></tr>
              ) : periods.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-6 text-muted-foreground font-medium">Давра нест</td></tr>
              ) : periods.map((p: any) => (
                <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                  <td className="font-bold text-foreground">{p.semester?.academic_year?.name} — {p.semester?.type}</td>
                  <td><Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest">{p.kind}</Badge></td>
                  <td className="text-xs text-muted-foreground font-mono">{p.start_date}</td>
                  <td className="text-xs text-muted-foreground font-mono">{p.end_date}</td>
                  <td><Badge variant={STATUS_VARIANTS[p.status] ?? "secondary"} className="text-[10px] font-bold uppercase tracking-widest">{STATUS_LABELS[p.status]}</Badge></td>
                  <td className="text-xs font-medium text-muted-foreground">{p.activator ? `${p.activator.last_name} ${p.activator.first_name}` : "—"}</td>
                  {canManage && (
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.status === "draft" && (
                          <>
                            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 h-8 text-xs font-bold shadow-sm" onClick={() => updateStatus.mutate({ id: p.id, status: "active" })}>
                              <Play className="h-3 w-3 mr-1" />Фаъол кардан
                            </Button>
                            <Button size="sm" variant="outline" className="h-8 w-8 p-0" title="Таҳрир" onClick={() => { setEditTarget(p); setEditForm({ start_date: p.start_date ?? "", end_date: p.end_date ?? "" }); }}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="outline" className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:border-red-300" title="Ҳазф" onClick={() => deletePeriod(p.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {p.status === "active" && (
                          <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => updateStatus.mutate({ id: p.id, status: "closed" })}>
                            <Square className="h-3 w-3 mr-1" />Бастан
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PremiumCard>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onOpenChange={o => { if (!o) setEditTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Давраро таҳрир кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Санаи оғоз *</Label><Input type="date" value={editForm.start_date} onChange={e => setEditForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>Санаи анҷом *</Label><Input type="date" value={editForm.end_date} onChange={e => setEditForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Бекор</Button>
            <Button disabled={updatePeriod.isPending} onClick={() => updatePeriod.mutate()}>
              {updatePeriod.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Сабт...</> : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Давраи нав сохтан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Семестр *</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Семестр…" /></SelectTrigger>
                <SelectContent>
                  {semesters.map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Намуд *</Label>
              <Select value={form.kind} onValueChange={v => setForm(p => ({ ...p, kind: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="R1">R1 — Рейтинги якум</SelectItem>
                  <SelectItem value="R2">R2 — Рейтинги дуввум</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Санаи оғоз *</Label><Input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>Санаи анҷом *</Label><Input type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!form.semester_id || !form.start_date || !form.end_date) return; createPeriod.mutate(); }}>Сохтан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
