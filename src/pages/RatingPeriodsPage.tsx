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
import { useTranslation } from "react-i18next";

const STATUS_VARIANTS: Record<string, "default"|"secondary"|"destructive"|"outline"> = {
  draft: "secondary", active: "default", closed: "outline", archived: "secondary",
};

export default function RatingPeriodsPage() {
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasAnyRole(["super_admin", "dean", "vice_dean"]);
  const [createDialog, setCreateDialog] = useState(false);
  const [form, setForm] = useState({ semester_id: "", kind: "R1", start_date: "", end_date: "" });
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({ start_date: "", end_date: "" });

  const STATUS_LABELS: Record<string, string> = {
    draft: t('ratingPeriods.statusDraft'),
    active: t('ratingPeriods.statusActive'),
    closed: t('ratingPeriods.statusClosed'),
    archived: t('ratingPeriods.statusArchived'),
  };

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rating-periods"] });
      setCreateDialog(false);
      toast.success(t('ratingPeriods.created'));
      setForm({ semester_id: "", kind: "R1", start_date: "", end_date: "" });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updatePeriod = useMutation({
    mutationFn: async () => {
      if (!editForm.start_date || !editForm.end_date) throw new Error(t('ratingPeriods.fillDates'));
      const { error } = await supabase.from("rating_periods").update({
        start_date: editForm.start_date,
        end_date: editForm.end_date,
      }).eq("id", editTarget.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rating-periods"] });
      setEditTarget(null);
      toast.success(t('ratingPeriods.updated'));
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deletePeriod = async (id: string) => {
    if (!await confirmDialog(t('ratingPeriods.confirmDelete'))) return;
    const { error } = await supabase.from("rating_periods").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { qc.invalidateQueries({ queryKey: ["rating-periods"] }); toast.success(t('ratingPeriods.deleted')); }
  };

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const update: any = { status };
      if (status === "active") { update.activated_by = user!.id; update.activated_at = new Date().toISOString(); }
      if (status === "closed") { update.closed_by = user!.id; update.closed_at = new Date().toISOString(); }
      const { error } = await supabase.from("rating_periods").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rating-periods"] }); toast.success(t('ratingPeriods.statusUpdated')); },
    onError: () => toast.error(t('common.error')),
  });

  const activeCount = periods.filter(p => p.status === "active").length;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <TrendingUp className="h-6 w-6 text-primary" />
          <h1 className="smart-page-h1">{t('ratingPeriods.title')}</h1>
          {activeCount > 0 && <Badge className="bg-emerald-600 text-emerald-50 tracking-widest">{t('ratingPeriods.activePeriods', { count: activeCount })}</Badge>}
        </div>
        {canManage && <Button className="shadow-sm" onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />{t('ratingPeriods.create')}</Button>}
      </div>

      {activeCount > 0 && (
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20 flex items-center gap-3 shadow-sm">
          <AlertCircle className="h-5 w-5 text-emerald-600 shrink-0" />
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200"
            dangerouslySetInnerHTML={{ __html: t('ratingPeriods.activeDesc', { count: activeCount }) }}
          />
        </div>
      )}

      <PremiumCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="smart-table w-full">
            <thead>
              <tr>
                <th>{t('ratingPeriods.semesterCol')}</th>
                <th>{t('ratingPeriods.kindCol')}</th>
                <th>{t('ratingPeriods.startCol')}</th>
                <th>{t('ratingPeriods.endCol')}</th>
                <th>{t('ratingPeriods.statusCol')}</th>
                <th>{t('ratingPeriods.activatorCol')}</th>
                {canManage && <th className="text-right">{t('ratingPeriods.actionsCol')}</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="text-center py-6 text-muted-foreground font-medium">{t('common.loading')}</td></tr>
              ) : periods.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-6 text-muted-foreground font-medium">{t('ratingPeriods.noPeriods')}</td></tr>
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
                              <Play className="h-3 w-3 mr-1" />{t('ratingPeriods.activate')}
                            </Button>
                            <Button size="sm" variant="outline" className="h-8 w-8 p-0" title={t('ratingPeriods.editTooltip')} onClick={() => { setEditTarget(p); setEditForm({ start_date: p.start_date ?? "", end_date: p.end_date ?? "" }); }}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="outline" className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:border-red-300" title={t('ratingPeriods.deleteTooltip')} onClick={() => deletePeriod(p.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {p.status === "active" && (
                          <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => updateStatus.mutate({ id: p.id, status: "closed" })}>
                            <Square className="h-3 w-3 mr-1" />{t('ratingPeriods.close')}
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
          <DialogHeader><DialogTitle>{t('ratingPeriods.editTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>{t('ratingPeriods.startDate')} *</Label><Input type="date" value={editForm.start_date} onChange={e => setEditForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>{t('ratingPeriods.endDate')} *</Label><Input type="date" value={editForm.end_date} onChange={e => setEditForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>{t('common.cancel')}</Button>
            <Button disabled={updatePeriod.isPending} onClick={() => updatePeriod.mutate()}>
              {updatePeriod.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t('common.saving')}</> : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('ratingPeriods.createTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t('ratingPeriods.semesterCol')} *</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger><SelectValue placeholder={t('ratingPeriods.semesterPlaceholder')} /></SelectTrigger>
                <SelectContent>
                  {semesters.map(s => <SelectItem key={s.id} value={s.id}>{(s as any).academic_year?.name} — {(s as any).type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('ratingPeriods.kindLabel')} *</Label>
              <Select value={form.kind} onValueChange={v => setForm(p => ({ ...p, kind: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="R1">{t('ratingPeriods.r1')}</SelectItem>
                  <SelectItem value="R2">{t('ratingPeriods.r2')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>{t('ratingPeriods.startDate')} *</Label><Input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>{t('ratingPeriods.endDate')} *</Label><Input type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>{t('common.cancel')}</Button>
            <Button onClick={() => { if (!form.semester_id || !form.start_date || !form.end_date) return; createPeriod.mutate(); }}>{t('ratingPeriods.create_action')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
