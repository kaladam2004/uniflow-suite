import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TrendingUp, Plus, Play, Square, AlertCircle } from "lucide-react";
import { toast } from "sonner";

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
    <div className="p-6 space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <TrendingUp className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Давраҳои рейтинг</h1>
          {activeCount > 0 && <Badge className="bg-green-600 text-white">{activeCount} фаъол</Badge>}
        </div>
        {canManage && <Button onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />Давра сохтан</Button>}
      </div>

      {activeCount > 0 && (
        <div className="p-4 rounded-lg border border-green-200 bg-green-50 dark:bg-green-950 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-green-600 shrink-0" />
          <p className="text-sm text-green-800 dark:text-green-200">
            Ҳозир <strong>{activeCount}</strong> давраи рейтинг фаъол аст. Омӯзгорон метавонанд рейтинг ворид кунанд.
          </p>
        </div>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Семестр</TableHead>
              <TableHead>Намуд</TableHead>
              <TableHead>Оғоз</TableHead>
              <TableHead>Анҷом</TableHead>
              <TableHead>Ҳолат</TableHead>
              <TableHead>Фаъолсозанда</TableHead>
              {canManage && <TableHead>Амал</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Боркунӣ…</TableCell></TableRow>
            ) : periods.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Давра нест</TableCell></TableRow>
            ) : periods.map((p: any) => (
              <TableRow key={p.id}>
                <TableCell className="text-sm">{p.semester?.academic_year?.name} — {p.semester?.type}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs font-bold">{p.kind}</Badge></TableCell>
                <TableCell className="text-sm">{p.start_date}</TableCell>
                <TableCell className="text-sm">{p.end_date}</TableCell>
                <TableCell><Badge variant={STATUS_VARIANTS[p.status] ?? "secondary"} className="text-xs">{STATUS_LABELS[p.status]}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">{p.activator ? `${p.activator.last_name} ${p.activator.first_name}` : "—"}</TableCell>
                {canManage && (
                  <TableCell>
                    {p.status === "draft" && (
                      <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => updateStatus.mutate({ id: p.id, status: "active" })}>
                        <Play className="h-3.5 w-3.5 mr-1" />Фаъол кардан
                      </Button>
                    )}
                    {p.status === "active" && (
                      <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: p.id, status: "closed" })}>
                        <Square className="h-3.5 w-3.5 mr-1" />Бастан
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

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
