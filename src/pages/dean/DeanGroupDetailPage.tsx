import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Edit2, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useGroupDetail } from "@/hooks/useGroupDetail";
import { SharedGroupDetailView } from "@/pages/_shared/SharedGroupDetailView";

const COURSE_PALETTE: Record<number, { bg: string; color: string; border: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)" },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
};

export default function DeanGroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { user: authUser, hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(["dean", "vice_dean"]);

  const { grp, reload: load } = useGroupDetail(id);

  const [dlgOpen, setDlgOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", course: "1", enrollment_year: "", is_active: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (grp) {
      setForm({
        name: grp.name, code: grp.code, course: String(grp.course),
        enrollment_year: grp.enrollment_year ? String(grp.enrollment_year) : "",
        is_active: grp.is_active,
      });
    }
  }, [grp]);

  const save = async () => {
    if (!form.name || !form.code) { toast.error("Ном ва кодро ворид кунед"); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from("groups").update({
        name: form.name, code: form.code.toUpperCase(), course: +form.course,
        enrollment_year: form.enrollment_year ? +form.enrollment_year : null,
        is_active: form.is_active,
      }).eq("id", id!);
      if (error) throw error;
      await logAudit({ action: "group.updated", resource_type: "groups", resource_id: id, details: form, user_id: authUser?.id });
      toast.success("Гурӯҳ навсозӣ шуд");
      setDlgOpen(false);
      void load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSaving(false); }
  };

  const a = grp ? (COURSE_PALETTE[grp.course] ?? COURSE_PALETTE[1]) : COURSE_PALETTE[1];

  const actions = canWrite ? (
    <Button size="sm" variant="outline" onClick={() => setDlgOpen(true)} className="h-9 rounded-xl text-[12.5px] gap-1.5">
      <Edit2 className="h-3.5 w-3.5" /> Таҳрир
    </Button>
  ) : null;

  return (
    <SharedGroupDetailView baseRoute={`/${base}`} backRoute={`/${base}/groups`} backLabel="Гурӯҳҳо" actions={actions}>
      {grp && (
        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
            <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                  <Edit2 className="h-5 w-5" style={{ color: a.color }} />
                </div>
                <DialogTitle className="text-[15px] font-bold">Таҳрири гурӯҳ</DialogTitle>
              </div>
            </DialogHeader>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ном <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код</Label>
                  <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="h-10 rounded-xl text-[13px] font-mono uppercase" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</Label>
                  <Select value={form.course} onValueChange={(v) => setForm({ ...form, course: v })}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                    <SelectContent>{[1, 2, 3, 4, 5, 6].map((c) => <SelectItem key={c} value={String(c)}>{c}-курс</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соли қабул</Label>
                  <Input type="number" value={form.enrollment_year} onChange={(e) => setForm({ ...form, enrollment_year: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                <p className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ фаъол аст</p>
                <button type="button" onClick={() => setForm({ ...form, is_active: !form.is_active })}
                  className="relative h-6 w-11 rounded-full transition-colors flex-shrink-0"
                  style={{ background: form.is_active ? "hsl(160 68% 30%)" : "hsl(var(--muted))" }}>
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full shadow transition-transform", form.is_active ? "left-5" : "left-0.5")} style={{ background: "#fff" }} />
                </button>
              </div>
            </div>
            <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
              <Button variant="ghost" onClick={() => setDlgOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
              <Button onClick={save} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Захира кардан
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </SharedGroupDetailView>
  );
}
