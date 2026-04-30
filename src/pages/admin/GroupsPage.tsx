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
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";

interface Group {
  id: string; code: string; name: string; faculty_id: string;
  course: number; enrollment_year: number | null; is_active: boolean;
}
interface Faculty { id: string; name_tg: string; name_ru: string; }

export default function GroupsPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<Group[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [form, setForm] = useState({ code: "", name: "", faculty_id: "", course: 1, enrollment_year: new Date().getFullYear(), is_active: true });

  const load = async () => {
    setLoading(true);
    const [g, f] = await Promise.all([
      supabase.from("groups").select("*").is("deleted_at", null).order("code"),
      supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null).order("name_tg"),
    ]);
    if (g.error) toast.error(g.error.message);
    setItems((g.data ?? []) as Group[]); setFaculties((f.data ?? []) as Faculty[]); setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ code: "", name: "", faculty_id: faculties[0]?.id ?? "", course: 1, enrollment_year: new Date().getFullYear(), is_active: true }); setOpen(true); };
  const openEdit = (g: Group) => { setEditing(g); setForm({ code: g.code, name: g.name, faculty_id: g.faculty_id, course: g.course, enrollment_year: g.enrollment_year ?? new Date().getFullYear(), is_active: g.is_active }); setOpen(true); };

  const save = async () => {
    if (!form.code || !form.name || !form.faculty_id) { toast.error(t("common.required")); return; }
    const { error } = editing
      ? await supabase.from("groups").update(form).eq("id", editing.id)
      : await supabase.from("groups").insert(form);
    if (error) return toast.error(error.message);
    toast.success(t("common.success")); setOpen(false); void load();
  };

  const remove = async (g: Group) => {
    if (!(await confirmDialog(`${t("common.delete")} ${g.name}?`))) return;
    const { error } = await supabase.from("groups").update({ deleted_at: new Date().toISOString() }).eq("id", g.id);
    if (error) return toast.error(error.message);
    toast.success(t("common.success")); void load();
  };

  const facName = (id: string) => { const f = faculties.find((x) => x.id === id); return f ? (i18n.language === "ru" ? f.name_ru : f.name_tg) : "—"; };

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader title={t("nav.groups")} actions={<Button onClick={openCreate} className="bg-gradient-primary"><Plus className="h-4 w-4 mr-2" />{t("common.create")}</Button>} />
      <Card><CardContent className="pt-6">
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("common.code")}</TableHead>
              <TableHead>{t("common.name")}</TableHead>
              <TableHead>{t("nav.faculties")}</TableHead>
              <TableHead>{t("students.course")}</TableHead>
              <TableHead>{t("students.admissionYear")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={7} className="text-center py-8 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                : items.length === 0 ? <TableRow><TableCell colSpan={7}><EmptyState /></TableCell></TableRow>
                  : items.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="font-mono text-xs">{g.code}</TableCell>
                      <TableCell className="font-medium">{g.name}</TableCell>
                      <TableCell className="text-sm">{facName(g.faculty_id)}</TableCell>
                      <TableCell>{g.course}</TableCell>
                      <TableCell>{g.enrollment_year ?? "—"}</TableCell>
                      <TableCell>{g.is_active ? <Badge variant="secondary">{t("status.active")}</Badge> : <Badge variant="outline">{t("status.archived")}</Badge>}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(g)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => remove(g)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? t("common.edit") : t("common.create")} — {t("nav.groups")}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5 col-span-2"><Label>{t("nav.faculties")} *</Label>
              <Select value={form.faculty_id} onValueChange={(v) => setForm({ ...form, faculty_id: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{faculties.map((f) => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("common.code")} *</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("common.name")} *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.course")} *</Label>
              <Select value={String(form.course)} onValueChange={(v) => setForm({ ...form, course: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("students.admissionYear")}</Label>
              <Input type="number" value={form.enrollment_year} onChange={(e) => setForm({ ...form, enrollment_year: Number(e.target.value) })} />
            </div>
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
