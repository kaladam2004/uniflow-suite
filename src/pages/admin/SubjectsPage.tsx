import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  FlaskConical, BookOpen, Plus, Edit2, Search, Hash,
  Loader2, Archive, Check, RefreshCw, X, Building2, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Department { id: string; name_tg: string; name_ru: string; faculty_id: string }
interface Subject {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null; department_id: string | null;
}

// ─── Palette (by dept position) ───────────────────────────────────────────────

const PALETTE = [
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
  { bg: "hsl(142 64% 38% / 0.12)", color: "hsl(142 58% 30%)", border: "hsl(142 58% 30% / 0.3)" },
  { bg: "hsl(22  90% 52% / 0.12)", color: "hsl(22  82% 40%)",  border: "hsl(22  82% 40% / 0.3)"  },
];

// ─── SubjectsPage ─────────────────────────────────────────────────────────────

export default function SubjectsPage() {
  const { user: authUser }  = useAuth();
  const { confirm, dialog } = useConfirm();
  const searchRef           = useRef<HTMLInputElement>(null);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [subjects,    setSubjects]    = useState<Subject[]>([]);
  const [deptIdxMap,  setDeptIdxMap]  = useState<Record<string, number>>({});
  const [loading,     setLoading]     = useState(true);

  const [search,      setSearch]      = useState("");
  const [deptFilter,  setDeptFilter]  = useState("all");

  const [dlgOpen,     setDlgOpen]     = useState(false);
  const [editTarget,  setEditTarget]  = useState<Subject | null>(null);
  const [form,        setForm]        = useState({ code: "", name_tg: "", name_ru: "", description: "", department_id: "" });
  const [saving,      setSaving]      = useState(false);

  const [viewOpen, setViewOpen] = useState(false);
  const [viewTarget, setViewTarget] = useState<Subject | null>(null);
  const [curriculumUsage, setCurriculumUsage] = useState<any[]>([]);
  const [usageLoading, setUsageLoading] = useState(false);

  const isReadOnly = authUser?.role !== 'super_admin' && authUser?.role !== 'academic_council';

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); openCreate(); }
      if (e.key === "f" || e.key === "F") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: depts }, { data: subs }] = await Promise.all([
        supabase.from("departments").select("id, name_tg, name_ru, faculty_id").is("deleted_at", null).order("name_tg"),
        supabase.from("subjects").select("id, code, name_tg, name_ru, description, department_id").is("deleted_at", null).order("code"),
      ]);
      const deptList = (depts ?? []) as Department[];
      setDepartments(deptList);

      const dim: Record<string, number> = {};
      deptList.forEach((d, i) => { dim[d.id] = i; });
      setDeptIdxMap(dim);

      setSubjects((subs ?? []) as Subject[]);
    } catch (e: any) {
      toast.error(e.message || "Хато");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return subjects.filter((s) =>
      (deptFilter === "all" || s.department_id === deptFilter) &&
      (`${s.code} ${s.name_tg} ${s.name_ru}`.toLowerCase().includes(q)),
    );
  }, [subjects, search, deptFilter]);

  // Group filtered by department for section headers
  const grouped = useMemo(() => {
    if (deptFilter !== "all") return null; // flat list when filtered
    const map = new Map<string, Subject[]>();
    map.set("__none__", []);
    departments.forEach((d) => map.set(d.id, []));
    filtered.forEach((s) => {
      const key = s.department_id ?? "__none__";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    return map;
  }, [filtered, departments, deptFilter]);

  const deptName = (id: string | null) =>
    id ? (departments.find((d) => d.id === id)?.name_tg ?? "—") : "Кафедра таъин нашудааст";


  const openView = async (s: Subject, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setViewTarget(s);
    setViewOpen(true);
    setUsageLoading(true);
    try {
      const { data, error } = await supabase
        .from('curriculum_subjects')
        .select(`
          id, semester_number, credits,
          curriculum_plans ( id, name, course, study_form )
        `)
        .eq('subject_id', s.id);
      if (error) throw error;
      setCurriculumUsage(data || []);
    } catch (error: any) {
      toast.error(error.message || "Хато ҳангоми боркунии маълумот");
    } finally {
      setUsageLoading(false);
    }
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm({ code: "", name_tg: "", name_ru: "", description: "", department_id: "" });
    setDlgOpen(true);
  };
  const openEdit = (s: Subject, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditTarget(s);
    setForm({ code: s.code, name_tg: s.name_tg, name_ru: s.name_ru, description: s.description ?? "", department_id: s.department_id ?? "" });
    setDlgOpen(true);
  };

  const save = async () => {
    if (!form.code || !form.name_tg || !form.name_ru) { toast.error("Код ва номро пур кунед"); return; }
    setSaving(true);
    try {
      const payload = { code: form.code.toUpperCase(), name_tg: form.name_tg, name_ru: form.name_ru, description: form.description || null, department_id: form.department_id || null };
      if (editTarget) {
        const { error } = await supabase.from("subjects").update(payload).eq("id", editTarget.id);
        if (error) throw error;
        await logAudit({ action: "subject.updated", resource_type: "subjects", resource_id: editTarget.id, details: payload, user_id: authUser?.id });
        toast.success("Фан навсозӣ шуд");
      } else {
        const { error } = await supabase.from("subjects").insert(payload);
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate"))
            throw new Error(`Коди «${payload.code}» аллакай мавҷуд аст`);
          throw error;
        }
        await logAudit({ action: "subject.created", resource_type: "subjects", details: payload, user_id: authUser?.id });
        toast.success("Фан сохта шуд");
      }
      setDlgOpen(false); void load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const remove = async (s: Subject, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({ title: "Фанро нест кардан?", description: `«${s.name_tg}» — ин амал барнагашт.`, destructive: true }))) return;
    try {
      const { error } = await supabase.from("subjects").update({ deleted_at: new Date().toISOString() }).eq("id", s.id);
      if (error) throw error;
      await logAudit({ action: "subject.archived", resource_type: "subjects", resource_id: s.id, details: { name: s.name_tg }, user_id: authUser?.id });
      toast.success("Нест карда шуд"); void load();
    } catch (e: any) { toast.error(e.message); }
  };

  const SubjectRow = ({ s }: { s: Subject }) => {
    const idx = deptIdxMap[s.department_id ?? ""] ?? 0;
    const a   = PALETTE[idx % PALETTE.length];
    return (
      <div
        className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-all duration-150"
        style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
        onMouseEnter={(e) => { e.currentTarget.style.borderColor = a.border; }}
        onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
        onClick={() => isReadOnly ? openView(s) : openEdit(s)}
      >
        <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: a.bg }}>
          <FlaskConical style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name_tg}</p>
          <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.name_ru}</p>
        </div>
        <span className="text-[11px] font-semibold font-mono px-2 py-0.5 rounded-lg flex-shrink-0"
          style={{ background: a.bg, color: a.color }}>{s.code}</span>
        {/* Actions */}
        {!isReadOnly && <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
          <button type="button" onClick={(e) => { e.stopPropagation(); openEdit(s, e); }}
            className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={(e) => remove(s, e)}
            className="h-7 w-7 flex items-center justify-center rounded-lg transition-colors"
            style={{ color: "hsl(0 84% 50%)" }}
            onMouseEnter={e => (e.currentTarget.style.background = "hsl(0 84% 50% / 0.1)")}
            onMouseLeave={e => (e.currentTarget.style.background = "")}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>}
      </div>
    );
  };

  return (
    <>
      {dialog}
      <div className="space-y-5 w-full">

        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Фанҳо</h1>
              {!loading && (
                <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{subjects.length} фан</span>
              )}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Фонди академии донишгоҳ ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>N</kbd> илова ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>F</kbd> ҷустуҷӯ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => void load()} className="h-9 w-9 rounded-xl" disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            {!isReadOnly && <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
              <Plus className="h-3.5 w-3.5" /> Фанни нав
            </Button>}
          </div>
        </div>

        {/* Summary */}
        {!loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: "Ҷамъи фанҳо",   value: subjects.length,    color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
              { label: "Кафедраҳо",      value: departments.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              { label: "Бе кафедра",     value: subjects.filter((s) => !s.department_id).length, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                  <FlaskConical style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Search + dept filter */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input ref={searchRef} type="text" placeholder="Ном ё код..."
                value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }} />
            </div>
            {search && (
              <button type="button" onClick={() => setSearch("")}
                className="flex items-center px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
                style={{ color: "hsl(var(--muted-foreground))" }}>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]">
              <SelectValue placeholder="Кафедра" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳамаи кафедраҳо</SelectItem>
              {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>

          {(search || deptFilter !== "all") && (
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {filtered.length} / {subjects.length}
            </p>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
              <FlaskConical className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {search || deptFilter !== "all" ? "Фан ёфт нашуд" : "Фанҳо мавҷуд нестанд"}
            </p>
            {!search && deptFilter === "all" && !isReadOnly && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Фанни нав
              </Button>
            )}
          </div>
        ) : deptFilter !== "all" ? (
          // Flat list when dept filter active
          <div className="space-y-2">
            {filtered.map((s) => <SubjectRow key={s.id} s={s} />)}
          </div>
        ) : (
          // Grouped by dept
          <div className="space-y-6">
            {departments.filter((d) => (grouped?.get(d.id) ?? []).length > 0).map((d, di) => {
              const a    = PALETTE[di % PALETTE.length];
              const list = grouped?.get(d.id) ?? [];
              return (
                <div key={d.id} className="space-y-2">
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className="h-6 w-6 flex items-center justify-center rounded-lg text-[9px] font-bold flex-shrink-0"
                      style={{ background: a.bg, color: a.color }}>
                      <Building2 className="h-3 w-3" />
                    </div>
                    <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{d.name_tg}</p>
                    <span className="text-[11px] px-2 py-0.5 rounded-md"
                      style={{ background: a.bg, color: a.color }}>{list.length}</span>
                  </div>
                  <div className="space-y-2">
                    {list.map((s) => <SubjectRow key={s.id} s={s} />)}
                  </div>
                </div>
              );
            })}
            {/* Subjects without department */}
            {(grouped?.get("__none__") ?? []).length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 mb-3">
                  <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра таъин нашудааст</p>
                  <span className="text-[11px] px-2 py-0.5 rounded-md"
                    style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                    {(grouped?.get("__none__") ?? []).length}
                  </span>
                </div>
                <div className="space-y-2">
                  {(grouped?.get("__none__") ?? []).map((s) => <SubjectRow key={s.id} s={s} />)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dialog */}
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(263 80% 60% / 0.12)" }}>
                <FlaskConical className="h-5 w-5" style={{ color: "hsl(263 76% 52%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">
                {editTarget ? "Таҳрири фан" : "Фанни нав"}
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" placeholder="Математикаи олӣ..." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" placeholder="MATH-101" maxLength={12} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи русӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]" placeholder="Высшая математика..." />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра</Label>
              <Select value={form.department_id || "none"} onValueChange={(v) => setForm({ ...form, department_id: v === "none" ? "" : v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Кафедра интихоб нашудааст —</SelectItem>
                  {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rounded-xl text-[13px] resize-none" rows={2} placeholder="Шарҳи мухтасар..." />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setDlgOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={save} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editTarget ? "Захира кардан" : "Сохтан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Sheet open={viewOpen} onOpenChange={setViewOpen}>
        <SheetContent side="right" className="w-[400px] sm:w-[540px] p-0 flex flex-col">
          <SheetHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <BookOpen className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-[16px] font-bold">{viewTarget?.name_tg}</SheetTitle>
                <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Код: {viewTarget?.code}
                </p>
              </div>
            </div>
          </SheetHeader>
          <div className="flex-1 p-6 space-y-4 overflow-y-auto">
            {viewTarget?.description && (
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
                <p className="text-[13px]">{viewTarget.description}</p>
              </div>
            )}
            
            <div className="space-y-2.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дар кадом нақшаҳои таълимӣ вуҷуд дорад:</Label>
              {usageLoading ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-12 w-full rounded-xl" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              ) : curriculumUsage.length === 0 ? (
                <div className="p-4 rounded-xl text-center border" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                  <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар ягон нақшаи таълимӣ ёфт нашуд</p>
                </div>
              ) : (
                <div className="grid gap-2">
                  {curriculumUsage.map(usage => (
                    <div key={usage.id} className="p-3 rounded-xl border flex items-center justify-between" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                      <div>
                        <p className="text-[13px] font-semibold">{usage.curriculum_plans?.name || "Нақшаи номаълум"}</p>
                        <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          Курси {usage.curriculum_plans?.course}, Семестри {usage.semester_number}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[13px] font-bold" style={{ color: "hsl(263 76% 52%)" }}>{usage.credits} кредит</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <SheetFooter className="px-6 py-4 mt-auto" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <Button onClick={() => setViewOpen(false)} variant="outline" className="rounded-xl text-[13px] w-full">Пӯшидан</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

    </>
  );
}
