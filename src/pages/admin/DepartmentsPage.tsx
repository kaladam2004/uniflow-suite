import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";

interface Department { id: string; code: string; name_tg: string; name_ru: string; description: string | null; faculty_id: string; }
interface Faculty { id: string; name_tg: string; name_ru: string; }

export default function DepartmentsPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<Department[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState({ code: "", name_tg: "", name_ru: "", description: "", faculty_id: "" });

  const load = async () => {
    setLoading(true);
    const [d, f] = await Promise.all([
      supabase.from("departments").select("*").is("deleted_at", null).order("code"),
      supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null).order("name_tg"),
    ]);
    if (d.error) toast.error(d.error.message);
    setItems((d.data ?? []) as Department[]);
    setFaculties((f.data ?? []) as Faculty[]);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ code: "", name_tg: "", name_ru: "", description: "", faculty_id: faculties[0]?.id ?? "" }); setOpen(true); };
  const openEdit = (d: Department) => { setEditing(d); setForm({ code: d.code, name_tg: d.name_tg, name_ru: d.name_ru, description: d.description ?? "", faculty_id: d.faculty_id }); setOpen(true); };

  const save = async () => {
    if (!form.code || !form.name_tg || !form.name_ru || !form.faculty_id) { toast.error(t("common.required")); return; }
    const payload = { ...form, description: form.description || null };
    const { error } = editing
      ? await supabase.from("departments").update(payload).eq("id", editing.id)
      : await supabase.from("departments").insert(payload);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    setOpen(false); void load();
  };

  const remove = async (d: Department) => {
    if (!(await confirmDialog(`${t("common.delete")} "${d.name_tg}"?`))) return;
    const { error } = await supabase.from("departments").update({ deleted_at: new Date().toISOString() }).eq("id", d.id);
    if (error) return toast.error(error.message);
    toast.success(t("common.success")); void load();
  };

  const facName = (id: string) => {
    const f = faculties.find((x) => x.id === id);
    return f ? (i18n.language === "ru" ? f.name_ru : f.name_tg) : "—";
  };

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title={t("nav.departments")}
        actions={<Button onClick={openCreate} className="bg-gradient-primary"><Plus className="h-4 w-4 mr-2" />{t("common.create")}</Button>}
      />
      <Card>
        <CardContent className="pt-6">
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.code")}</TableHead>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("nav.faculties")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? <TableRow><TableCell colSpan={4} className="text-center py-8 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                  : items.length === 0 ? <TableRow><TableCell colSpan={4}><EmptyState /></TableCell></TableRow>
                    : items.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-mono text-xs">{d.code}</TableCell>
                        <TableCell className="font-medium">{i18n.language === "ru" ? d.name_ru : d.name_tg}</TableCell>
                        <TableCell className="text-sm">{facName(d.faculty_id)}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(d)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => remove(d)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? t("common.edit") : t("common.create")} — {t("nav.departments")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("nav.faculties")} *</Label>
              <Select value={form.faculty_id} onValueChange={(v) => setForm({ ...form, faculty_id: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{faculties.map((f) => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("common.code")} *</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Ном (Тоҷикӣ) *</Label><Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Название (Русский) *</Label><Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("common.description")}</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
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
