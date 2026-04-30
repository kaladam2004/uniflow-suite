import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Faculty {
  id: string;
  code: string;
  name_tg: string;
  name_ru: string;
  description: string | null;
}

export default function FacultiesPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Faculty | null>(null);
  const [form, setForm] = useState({ code: "", name_tg: "", name_ru: "", description: "" });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("faculties")
      .select("*")
      .is("deleted_at", null)
      .order("code");
    if (error) toast.error(error.message);
    setItems((data ?? []) as Faculty[]);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: "", name_tg: "", name_ru: "", description: "" });
    setOpen(true);
  };
  const openEdit = (f: Faculty) => {
    setEditing(f);
    setForm({ code: f.code, name_tg: f.name_tg, name_ru: f.name_ru, description: f.description ?? "" });
    setOpen(true);
  };

  const save = async () => {
    if (!form.code || !form.name_tg || !form.name_ru) {
      toast.error("Лутфан ҳамаи майдонҳои ҳатмиро пур кунед");
      return;
    }
    if (editing) {
      const { error } = await supabase.from("faculties").update(form).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Захира шуд");
    } else {
      const { error } = await supabase.from("faculties").insert(form);
      if (error) return toast.error(error.message);
      toast.success("Эҷод шуд");
    }
    setOpen(false);
    void load();
  };

  const remove = async (f: Faculty) => {
    if (!(await confirmDialog(`${t("common.delete")} "${f.name_tg}"?`))) return;
    const { error } = await supabase.from("faculties").update({ deleted_at: new Date().toISOString() }).eq("id", f.id);
    if (error) return toast.error(error.message);
    toast.success("Нест шуд");
    void load();
  };

  const filtered = items.filter((f) =>
    [f.code, f.name_tg, f.name_ru].some((x) => x.toLowerCase().includes(search.toLowerCase())),
  );

  return (
    <div className="space-y-4 max-w-7xl">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("nav.faculties")}</CardTitle>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} className="bg-gradient-primary">
                <Plus className="h-4 w-4 mr-2" />
                {t("common.create")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? t("common.edit") : t("common.create")} — {t("nav.faculties")}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Код</Label>
                  <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Ном (Тоҷикӣ)</Label>
                  <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Название (Русский)</Label>
                  <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Тавсиф / Описание</Label>
                  <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                <Button onClick={save} className="bg-gradient-primary">{t("common.save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>

          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Код</TableHead>
                  <TableHead>Ном (ТҶ)</TableHead>
                  <TableHead>Название (РУ)</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">{t("common.loading")}</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">—</TableCell></TableRow>
                ) : filtered.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-mono text-xs">{f.code}</TableCell>
                    <TableCell className="font-medium">{f.name_tg}</TableCell>
                    <TableCell>{f.name_ru}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(f)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => remove(f)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
