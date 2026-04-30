import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { useAuth } from "@/contexts/AuthContext";

interface Subject {
  id: string;
  code: string;
  name_tg: string;
  name_ru: string;
  description: string | null;
  department_id: string | null;
}
interface Department {
  id: string;
  name_tg: string;
  name_ru: string;
}

export default function SubjectsPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<Subject[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [form, setForm] = useState({
    code: "",
    name_tg: "",
    name_ru: "",
    description: "",
    department_id: "",
  });

  const { profile, roles, hasAnyRole } = useAuth();

  const load = async () => {
    setLoading(true);

    // Identify user scope
    const isGlobal = hasAnyRole(["super_admin", "rector", "academic_council"]);
    const userRoleWithScope = roles.find((r) => ["dean", "vice_dean", "head_of_department"].includes(r.role));
    
    let subjectsQuery = supabase.from("subjects").select("*").is("deleted_at", null);
    let deptsQuery = supabase.from("departments").select("id, name_tg, name_ru, faculty_id" as any).is("deleted_at", null);

    if (!isGlobal && userRoleWithScope) {
      if (userRoleWithScope.department_id) {
        subjectsQuery = subjectsQuery.eq("department_id", userRoleWithScope.department_id);
        deptsQuery = deptsQuery.eq("id", userRoleWithScope.department_id);
      } else if (userRoleWithScope.faculty_id) {
        // Find depts in faculty first
        const { data: facultyDepts } = await supabase
          .from("departments")
          .select("id")
          .eq("faculty_id", userRoleWithScope.faculty_id);
        
        const deptIds = (facultyDepts ?? []).map(d => d.id);
        subjectsQuery = subjectsQuery.in("department_id", deptIds);
        deptsQuery = deptsQuery.eq("faculty_id", userRoleWithScope.faculty_id);
      }
    }

    const [s, d] = await Promise.all([
      subjectsQuery.order("code"),
      deptsQuery.order("name_tg"),
    ]);

    if (s.error) toast.error(s.error.message);
    setItems(((s.data ?? []) as unknown) as Subject[]);
    setDepartments(((d.data ?? []) as unknown) as Department[]);
    setLoading(false);
  };

  useEffect(() => {
    if (roles.length > 0) void load();
  }, [roles]);


  const openCreate = () => {
    setEditing(null);
    setForm({ code: "", name_tg: "", name_ru: "", description: "", department_id: "" });
    setOpen(true);
  };
  const openEdit = (s: Subject) => {
    setEditing(s);
    setForm({
      code: s.code,
      name_tg: s.name_tg,
      name_ru: s.name_ru,
      description: s.description ?? "",
      department_id: s.department_id ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.code || !form.name_tg || !form.name_ru) {
      toast.error(t("common.required"));
      return;
    }
    const payload = {
      code: form.code,
      name_tg: form.name_tg,
      name_ru: form.name_ru,
      description: form.description || null,
      department_id: form.department_id || null,
    };
    const { error } = editing
      ? await supabase.from("subjects").update(payload).eq("id", editing.id)
      : await supabase.from("subjects").insert(payload);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    setOpen(false);
    void load();
  };

  const remove = async (s: Subject) => {
    if (!(await confirmDialog(`${t("common.delete")} "${s.name_tg}"?`))) return;
    const { error } = await supabase
      .from("subjects")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    void load();
  };

  const deptName = (id: string | null) => {
    if (!id) return "—";
    const d = departments.find((x) => x.id === id);
    return d ? (i18n.language === "ru" ? d.name_ru : d.name_tg) : "—";
  };

  const filtered = items.filter((s) => {
    if (deptFilter !== "all" && s.department_id !== deptFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      s.code.toLowerCase().includes(q) ||
      s.name_tg.toLowerCase().includes(q) ||
      s.name_ru.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title={t("nav.subjects")}
        actions={
          <Button onClick={openCreate} className="bg-gradient-primary">
            <Plus className="h-4 w-4 mr-2" />
            {t("subjects.addSubject")}
          </Button>
        }
      />

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("common.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="w-[240px]">
                <SelectValue placeholder={t("subjects.department")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {i18n.language === "ru" ? d.name_ru : d.name_tg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">{t("common.code")}</TableHead>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("subjects.department")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-sm text-muted-foreground">
                      {t("common.loading")}
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <EmptyState />
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">{s.code}</TableCell>
                      <TableCell className="font-medium">
                        {i18n.language === "ru" ? s.name_ru : s.name_tg}
                      </TableCell>
                      <TableCell className="text-sm">{deptName(s.department_id)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(s)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(s)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? t("common.edit") : t("common.create")} — {t("nav.subjects")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("common.code")} *</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="MATH-101"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Ном (Тоҷикӣ) *</Label>
              <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Название (Русский) *</Label>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("subjects.department")}</Label>
              <Select
                value={form.department_id || "none"}
                onValueChange={(v) => setForm({ ...form, department_id: v === "none" ? "" : v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {i18n.language === "ru" ? d.name_ru : d.name_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("common.description")}</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} className="bg-gradient-primary">
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
