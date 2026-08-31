import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  BookOpen, Plus, Edit2, Trash2, Search, Loader2, X, Building2, Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

// ─── Types ──────────────────────────────────────────────────────────────────

interface Faculty { name_tg: string }
interface Department { id: string; name_tg: string; faculty?: Faculty | null }
interface Subject {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null; department_id: string | null;
  department?: Department | null;
}

const EMPTY_FORM = { name_tg: "", name_ru: "", code: "", department_id: "", description: "" };

export default function AcademicCouncilSubjectsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const { data: departments = [] } = useQuery({
    queryKey: ["ac-all-departments"],
    queryFn: async () => {
      const { data } = await supabase
        .from("departments").select("id, name_tg, faculty:faculties(name_tg)")
        .is("deleted_at", null).order("name_tg");
      return (data ?? []) as Department[];
    },
  });

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ["ac-subjects-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subjects")
        .select("id, code, name_tg, name_ru, description, department_id, department:departments(name_tg, faculty:faculties(name_tg))")
        .is("deleted_at", null)
        .order("name_tg");
      if (error) throw error;
      return (data ?? []) as unknown as Subject[];
    },
  });

  // Read-only curriculum footprint: how many curriculum_subjects rows reference each subject.
  const { data: curriculumCounts = {} } = useQuery({
    queryKey: ["ac-subjects-curriculum-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("curriculum_subjects").select("subject_id");
      if (error) throw error;
      const counts: Record<string, number> = {};
      (data ?? []).forEach((row: { subject_id: string }) => {
        counts[row.subject_id] = (counts[row.subject_id] ?? 0) + 1;
      });
      return counts;
    },
  });

  const filtered = subjects.filter((s) => {
    const q = search.toLowerCase();
    const matchSearch =
      s.name_tg.toLowerCase().includes(q) ||
      (s.name_ru ?? "").toLowerCase().includes(q) ||
      (s.code ?? "").toLowerCase().includes(q);
    const matchDept = deptFilter === "all" || s.department_id === deptFilter;
    return matchSearch && matchDept;
  });

  const handleAdd = () => {
    setEditingSubject(null);
    setForm({ ...EMPTY_FORM });
    setOpen(true);
  };

  const handleEdit = (s: Subject) => {
    setEditingSubject(s);
    setForm({
      name_tg: s.name_tg ?? "",
      name_ru: s.name_ru ?? "",
      code: s.code ?? "",
      department_id: s.department_id ?? "",
      description: s.description ?? "",
    });
    setOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!(await confirmDialog(`"${name}" фанро хориҷ кардан мехоҳед?`))) return;
    try {
      const { error } = await supabase.from("subjects")
        .update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
      toast.success("Фан хориҷ карда шуд");
      qc.invalidateQueries({ queryKey: ["ac-subjects-all"] });
    } catch (e: any) { toast.error(e.message); }
  };

  const saveSubject = async () => {
    if (!form.name_tg.trim()) { toast.error("Номи фанро бо тоҷикӣ дохил кунед"); return; }
    if (!form.name_ru.trim()) { toast.error("Номи фанро бо русӣ дохил кунед"); return; }
    if (!form.code.trim()) { toast.error("Рамзи фанро дохил кунед"); return; }
    setSaving(true);
    try {
      const payload = {
        name_tg: form.name_tg.trim(),
        name_ru: form.name_ru.trim(),
        code: form.code.trim(),
        department_id: form.department_id || null,
        description: form.description.trim() || null,
      };
      if (editingSubject) {
        const { error } = await supabase.from("subjects").update(payload).eq("id", editingSubject.id);
        if (error) throw error;
        toast.success("Фан навсозӣ шуд");
      } else {
        const { error } = await supabase.from("subjects").insert([payload]);
        if (error) throw error;
        toast.success("Фани нав илова шуд");
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["ac-subjects-all"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Каталоги фанҳо</h1>
            {!isLoading && (
              <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{subjects.length} фан</span>
            )}
          </div>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Феҳристи умумии фанҳо бо номгузорӣ ва тааллуқияти кафедра.
          </p>
        </div>
        <Button size="sm" onClick={handleAdd} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" /> Фанни нав
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ном ё рамзи фан..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")}
              className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="h-9 w-[200px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Кафедра" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи кафедраҳо</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="p-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            Феҳрист ({filtered.length})
          </h3>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
              <BookOpen className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              {search || deptFilter !== "all" ? "Фан ёфт нашуд" : "Ҳанӯз фане илова нашудааст"}
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((s) => {
              const planCount = curriculumCounts[s.id] ?? 0;
              return (
                <div key={s.id} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[hsl(var(--accent)/0.4)]">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                    <BookOpen className="h-4.5 w-4.5" style={{ color: "hsl(217 80% 48%)" }} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[13.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name_tg}</p>
                      {s.code && (
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md"
                          style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                          {s.code}
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] italic truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.name_ru || "—"}</p>
                  </div>

                  <div className="hidden sm:flex flex-col items-start min-w-0 w-[220px]">
                    {s.department?.name_tg ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>
                          <Building2 className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                          {s.department.name_tg}
                        </span>
                        {s.department.faculty?.name_tg && (
                          <span className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.department.faculty.name_tg}</span>
                        )}
                      </>
                    ) : (
                      <span className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>
                    )}
                  </div>

                  {planCount > 0 && (
                    <span className="hidden md:inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-1 rounded-lg flex-shrink-0"
                      style={{ background: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" }}>
                      <Layers className="h-3 w-3" />
                      Дар {planCount} нақшаи таълимӣ
                    </span>
                  )}

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(s)} className="h-8 w-8 rounded-lg">
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(s.id, s.name_tg)}
                      className="h-8 w-8 rounded-lg" style={{ color: "hsl(0 84% 50%)" }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                {editingSubject ? <Edit2 className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">
                {editingSubject ? "Таҳрири фан" : "Фанни нав"}
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Номи фан (Тоҷикӣ) <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
              </Label>
              <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                className="h-10 rounded-xl text-[13px]" placeholder="Алгебраи хаттӣ" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи фан (Русӣ) <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" placeholder="Линейная алгебра" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Рамз (код) <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" placeholder="MATH101" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Building2 className="h-3 w-3 inline mr-1" />Кафедра
              </Label>
              <Select value={form.department_id || "__none"} onValueChange={(v) => setForm({ ...form, department_id: v === "__none" ? "" : v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]">
                  <SelectValue placeholder="— интихоб накарда —" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">— интихоб накарда —</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rounded-xl text-[13px] min-h-[80px]" placeholder="Тавсифи мухтасари фан..." />
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={saveSubject} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : (editingSubject ? "Захира кардан" : "Сохтан")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
