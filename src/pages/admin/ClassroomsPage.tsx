import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { CLASSROOM_TYPES, useEnumLabels } from "@/lib/enums";
import type { Database } from "@/integrations/supabase/types";

type ClassroomType = Database["public"]["Enums"]["classroom_type"];
interface Classroom { id: string; building: string; number: string; capacity: number; type: ClassroomType; is_active: boolean; notes: string | null; }

export default function ClassroomsPage() {
  const { t } = useTranslation();
  const labels = useEnumLabels();
  const [items, setItems] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [form, setForm] = useState<{ building: string; number: string; capacity: number; type: ClassroomType; is_active: boolean; notes: string }>({ building: "", number: "", capacity: 30, type: "lecture", is_active: true, notes: "" });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("classrooms").select("*").is("deleted_at", null).order("building").order("number");
    if (error) toast.error(error.message);
    setItems((data ?? []) as Classroom[]); setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ building: "", number: "", capacity: 30, type: "lecture", is_active: true, notes: "" }); setOpen(true); };
  const openEdit = (c: Classroom) => { setEditing(c); setForm({ building: c.building, number: c.number, capacity: c.capacity, type: c.type, is_active: c.is_active, notes: c.notes ?? "" }); setOpen(true); };

  const save = async () => {
    if (!form.building || !form.number) { toast.error(t("common.required")); return; }
    const payload = { ...form, notes: form.notes || null };
    const { error } = editing
      ? await supabase.from("classrooms").update(payload).eq("id", editing.id)
      : await supabase.from("classrooms").insert(payload);
    if (error) return toast.error(error.message);
    toast.success(t("common.success")); setOpen(false); void load();
  };
  const remove = async (c: Classroom) => {
    if (!(await confirmDialog(`${t("common.delete")} ${c.building}-${c.number}?`))) return;
    const { error } = await supabase.from("classrooms").update({ deleted_at: new Date().toISOString() }).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast.success(t("common.success")); void load();
  };

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader title={t("nav.classrooms")} actions={<Button onClick={openCreate} className="bg-gradient-primary"><Plus className="h-4 w-4 mr-2" />{t("common.create")}</Button>} />
      <Card><CardContent className="pt-6">
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("classrooms.building")}</TableHead>
              <TableHead>{t("classrooms.number")}</TableHead>
              <TableHead>{t("classrooms.type")}</TableHead>
              <TableHead>{t("classrooms.capacity")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={6} className="text-center py-8 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                : items.length === 0 ? <TableRow><TableCell colSpan={6}><EmptyState /></TableCell></TableRow>
                  : items.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.building}</TableCell>
                      <TableCell className="font-mono text-xs">{c.number}</TableCell>
                      <TableCell><Badge variant="outline">{labels.classroomType(c.type)}</Badge></TableCell>
                      <TableCell>{c.capacity}</TableCell>
                      <TableCell>{c.is_active ? <Badge variant="secondary">{t("status.active")}</Badge> : <Badge variant="outline">{t("status.archived")}</Badge>}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => remove(c)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? t("common.edit") : t("common.create")} — {t("nav.classrooms")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>{t("classrooms.building")} *</Label><Input value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("classrooms.number")} *</Label><Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("classrooms.type")}</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as ClassroomType })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CLASSROOM_TYPES.map((c) => <SelectItem key={c} value={c}>{labels.classroomType(c)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("classrooms.capacity")}</Label><Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></div>
            <div className="space-y-1.5 col-span-2"><Label>{t("common.description")}</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="flex items-center gap-2 col-span-2"><Switch checked={form.is_active} onCheckedChange={(c) => setForm({ ...form, is_active: c })} /><Label>{t("status.active")}</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={save} className="bg-gradient-primary">{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
