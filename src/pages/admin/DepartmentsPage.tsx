import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  GraduationCap, Plus, Edit2, Search, BookOpen, Hash,
  ChevronRight, Loader2, Users, Archive, Check, RefreshCw,
  MoreVertical, X, Building2, FlaskConical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useNavigate, useLocation } from "react-router-dom";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Faculty { id: string; code: string; name_tg: string }
interface Department {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
  faculty?: Faculty;
}

// ─── Palette ──────────────────────────────────────────────────────────────────

const PALETTE = [
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
  { bg: "hsl(142 64% 38% / 0.12)", color: "hsl(142 58% 30%)", border: "hsl(142 58% 30% / 0.3)" },
  { bg: "hsl(22  90% 52% / 0.12)", color: "hsl(22  82% 40%)",  border: "hsl(22  82% 40% / 0.3)"  },
];

// ─── DepartmentsPage ──────────────────────────────────────────────────────────

export default function DepartmentsPage() {
  const { user: authUser, hasAnyRole } = useAuth();
  const canWrite               = hasAnyRole(["super_admin", "dean", "vice_dean"]);
  const { confirm, dialog }   = useConfirm();
  const navigate              = useNavigate();
  const location               = useLocation();
  // Departments-detail routes exist only under /rector and /super-admin —
  // registrar has no detail page for this table, so the click-through is
  // disabled there rather than pointed at a URL that doesn't exist.
  const detailBase             = location.pathname.startsWith("/rector") ? "/rector" : location.pathname.startsWith("/super-admin") ? "/super-admin" : null;
  const searchRef             = useRef<HTMLInputElement>(null);

  const [faculties,   setFaculties]   = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [teacherMap,  setTeacherMap]  = useState<Record<string, number>>({});
  const [subjectMap,  setSubjectMap]  = useState<Record<string, number>>({});
  const [facIdxMap,   setFacIdxMap]   = useState<Record<string, number>>({});
  const [loading,     setLoading]     = useState(true);

  const [search,      setSearch]      = useState("");
  const [facFilter,   setFacFilter]   = useState("all");

  const [dlgOpen,     setDlgOpen]     = useState(false);
  const [editTarget,  setEditTarget]  = useState<Department | null>(null);
  const [form,        setForm]        = useState({ name_tg: "", name_ru: "", code: "", description: "", faculty_id: "" });
  const [saving,      setSaving]      = useState(false);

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
      const [
        { data: facs },
        { data: depts },
        { data: roleRows },
        { data: subjectRows },
      ] = await Promise.all([
        supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("code"),
        supabase.from("departments").select("id, code, name_tg, name_ru, description, faculty_id, faculties(id, code, name_tg)").is("deleted_at", null).order("code"),
        supabase.from("user_roles").select("department_id").in("role", ["teacher", "head_of_department"] as any[]).is("revoked_at", null).not("department_id", "is", null),
        supabase.from("subjects").select("department_id").is("deleted_at", null).not("department_id", "is", null),
      ]);

      const facList = (facs ?? []) as Faculty[];
      setFaculties(facList);

      // faculty color index map
      const fim: Record<string, number> = {};
      facList.forEach((f, i) => { fim[f.id] = i; });
      setFacIdxMap(fim);

      setDepartments((depts ?? []).map((d: any) => ({
        ...d, faculty: d.faculties,
      })) as Department[]);

      // teacher count per dept
      const tm: Record<string, number> = {};
      (roleRows ?? []).forEach((r: any) => {
        if (r.department_id) tm[r.department_id] = (tm[r.department_id] ?? 0) + 1;
      });
      setTeacherMap(tm);

      // subject count per dept
      const sm: Record<string, number> = {};
      (subjectRows ?? []).forEach((r: any) => {
        if (r.department_id) sm[r.department_id] = (sm[r.department_id] ?? 0) + 1;
      });
      setSubjectMap(sm);
    } catch (e: any) {
      toast.error(e.message || "Хато");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    depts:    departments.length,
    teachers: Object.values(teacherMap).reduce((a, b) => a + b, 0),
    subjects: Object.values(subjectMap).reduce((a, b) => a + b, 0),
    facs:     faculties.length,
  }), [departments, teacherMap, subjectMap, faculties]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return departments.filter((d) =>
      (facFilter === "all" || d.faculty_id === facFilter) &&
      (`${d.name_tg} ${d.name_ru} ${d.code}`.toLowerCase().includes(q)),
    );
  }, [departments, search, facFilter]);

  const openCreate = () => {
    setEditTarget(null);
    setForm({ name_tg: "", name_ru: "", code: "", description: "", faculty_id: faculties[0]?.id ?? "" });
    setDlgOpen(true);
  };
  const openEdit = (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditTarget(d);
    setForm({ name_tg: d.name_tg, name_ru: d.name_ru, code: d.code, description: d.description ?? "", faculty_id: d.faculty_id });
    setDlgOpen(true);
  };

  const save = async () => {
    if (!form.name_tg || !form.name_ru || !form.code || !form.faculty_id) {
      toast.error("Ҳамаи майдонҳоро пур кунед"); return;
    }
    setSaving(true);
    try {
      const payload = {
        name_tg: form.name_tg, name_ru: form.name_ru,
        code: form.code.toUpperCase(), description: form.description || null,
        faculty_id: form.faculty_id,
      };
      if (editTarget) {
        const { error } = await supabase.from("departments").update(payload).eq("id", editTarget.id);
        if (error) throw error;
        await logAudit({ action: "department.updated", resource_type: "departments", resource_id: editTarget.id, details: payload, user_id: authUser?.id });
        toast.success("Кафедра навсозӣ шуд");
      } else {
        const { error } = await supabase.from("departments").insert(payload);
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate"))
            throw new Error(`Коди «${payload.code}» аллакай мавҷуд аст`);
          throw error;
        }
        await logAudit({ action: "department.created", resource_type: "departments", details: payload, user_id: authUser?.id });
        toast.success("Кафедра сохта шуд");
      }
      setDlgOpen(false); void load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const archive = async (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({
      title: "Кафедраро архив кардан?",
      description: `«${d.name_tg}» аз феҳрист хориҷ мешавад.`,
      destructive: true,
    }))) return;
    try {
      const { error } = await supabase.from("departments").update({ deleted_at: new Date().toISOString() }).eq("id", d.id);
      if (error) throw error;
      await logAudit({ action: "department.archived", resource_type: "departments", resource_id: d.id, details: { name: d.name_tg }, user_id: authUser?.id });
      toast.success("Архив карда шуд");
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <>
      {dialog}
      <div className="space-y-5 w-full">

        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
                Кафедраҳо
              </h1>
              {!loading && (
                <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {totals.depts} кафедра
                </span>
              )}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Шӯъбаҳои академии донишгоҳ ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>N</kbd> илова ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>F</kbd> ҷустуҷӯ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => void load()} className="h-9 w-9 rounded-xl" disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            {canWrite && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Кафедраи нав
              </Button>
            )}
          </div>
        </div>

        {/* Summary */}
        {!loading && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: GraduationCap, label: "Кафедраҳо",  value: totals.depts,    color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              { icon: Building2,     label: "Факултетҳо", value: totals.facs,     color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
              { icon: Users,         label: "Устодон",    value: totals.teachers, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
              { icon: FlaskConical,  label: "Фанҳо",      value: totals.subjects, color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                  <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Faculty filter chips + search */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input ref={searchRef} type="text" placeholder="Ҷустуҷӯ бо ном ё код..."
                value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }} />
            </div>
            {search && (
              <button type="button" onClick={() => setSearch("")}
                className="flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
                style={{ color: "hsl(var(--muted-foreground))" }}>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Faculty chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => setFacFilter("all")}
              className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
              style={facFilter === "all"
                ? { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "1px solid hsl(217 80% 48% / 0.3)" }
                : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
              Ҳама
            </button>
            {faculties.map((f, i) => {
              const a = PALETTE[i % PALETTE.length];
              const isOn = facFilter === f.id;
              return (
                <button key={f.id} type="button" onClick={() => setFacFilter(isOn ? "all" : f.id)}
                  className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                  style={isOn
                    ? { background: a.bg, color: a.color, border: `1px solid ${a.border}` }
                    : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  {f.code}
                </button>
              );
            })}
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
              <GraduationCap className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <div className="text-center">
              <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                {search || facFilter !== "all" ? "Кафедра ёфт нашуд" : "Кафедраҳо мавҷуд нестанд"}
              </p>
            </div>
            {!search && facFilter === "all" && canWrite && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Кафедраи нав
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((d) => {
              const facIdx  = facIdxMap[d.faculty_id] ?? 0;
              const a       = PALETTE[facIdx % PALETTE.length];
              const teachers = teacherMap[d.id] ?? 0;
              const subjects = subjectMap[d.id] ?? 0;
              return (
                <div key={d.id}
                  className={`group flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-150${detailBase ? " cursor-pointer" : ""}`}
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = a.border; e.currentTarget.style.boxShadow = `0 2px 12px ${a.bg}`; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; }}
                  onClick={detailBase ? () => navigate(`${detailBase}/departments/${d.id}`) : undefined}
                >
                  {/* Icon */}
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl text-[11px] font-bold flex-shrink-0"
                    style={{ background: a.bg, color: a.color }}>
                    {d.code.slice(0, 3).toUpperCase()}
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{d.name_tg}</p>
                    <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{d.name_ru}</p>
                  </div>

                  {/* Faculty badge */}
                  {d.faculty && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0"
                      style={{ background: a.bg, color: a.color }}>
                      <Building2 className="h-2.5 w-2.5" />{d.faculty.code}
                    </span>
                  )}

                  {/* Stats pills */}
                  <div className="hidden md:flex items-center gap-2 flex-shrink-0">
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg"
                      style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                      <Users className="h-3 w-3" />{teachers}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg"
                      style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                      <FlaskConical className="h-3 w-3" />{subjects}
                    </span>
                  </div>

                  <ChevronRight className="h-4 w-4 flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: a.color }} />

                  {/* Dropdown */}
                  <div onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon"
                          className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
                        {detailBase && (
                          <DropdownMenuItem onClick={() => navigate(`${detailBase}/departments/${d.id}`)}
                            className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                            <ChevronRight className="h-3.5 w-3.5" /> Кушодан
                          </DropdownMenuItem>
                        )}
                        {canWrite && (
                          <>
                            <DropdownMenuItem onClick={(e) => openEdit(d, e)}
                              className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                              <Edit2 className="h-3.5 w-3.5" /> Таҳрир
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={(e) => archive(d, e)}
                              className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
                              <Archive className="h-3.5 w-3.5" /> Архив
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialog */}
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <GraduationCap className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">
                {editTarget ? "Таҳрири кафедра" : "Кафедраи нав"}
              </DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Факултет <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
              </Label>
              <Select value={form.faculty_id} onValueChange={(v) => setForm({ ...form, faculty_id: v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger>
                <SelectContent>
                  {faculties.map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" placeholder="Кафедраи информатика..." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" placeholder="INF" maxLength={8} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи русӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]" placeholder="Кафедра информатики..." />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rounded-xl text-[13px] resize-none" rows={2} />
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
    </>
  );
}
