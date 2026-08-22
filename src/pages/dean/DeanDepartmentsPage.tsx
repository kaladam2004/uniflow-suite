import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  GraduationCap, Plus, Edit2, Search, Users, Archive, Check,
  RefreshCw, MoreVertical, X, FlaskConical, ChevronRight, Loader2, Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useNavigate, useLocation } from "react-router-dom";

interface Department {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
}

const ACCENT = { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)", border: "hsl(258 76% 50% / 0.3)" };

export default function DeanDepartmentsPage() {
  const { user: authUser, roles, hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(["dean", "vice_dean"]);
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { confirm, dialog } = useConfirm();
  const searchRef = useRef<HTMLInputElement>(null);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [teacherMap, setTeacherMap] = useState<Record<string, number>>({});
  const [subjectMap, setSubjectMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [dlgOpen, setDlgOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Department | null>(null);
  const [form, setForm] = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [saving, setSaving] = useState(false);

  const openCreate = useCallback(() => {
    setEditTarget(null);
    setForm({ name_tg: "", name_ru: "", code: "", description: "" });
    setDlgOpen(true);
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); openCreate(); }
      if (e.key === "f" || e.key === "F") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [openCreate]);

  const load = useCallback(async () => {
    if (!facultyId) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data: depts } = await supabase
        .from("departments").select("id, code, name_tg, name_ru, description, faculty_id")
        .eq("faculty_id", facultyId).is("deleted_at", null).order("code");
      setDepartments((depts ?? []) as Department[]);

      const deptIds = (depts ?? []).map((d) => d.id);
      if (deptIds.length === 0) { setTeacherMap({}); setSubjectMap({}); return; }

      const [{ data: roleRows }, { data: subjectRows }] = await Promise.all([
        supabase.from("user_roles").select("department_id").in("department_id", deptIds)
          .in("role", ["teacher", "head_of_department"]).is("revoked_at", null),
        supabase.from("subjects").select("department_id").in("department_id", deptIds).is("deleted_at", null),
      ]);
      const tm: Record<string, number> = {};
      (roleRows ?? []).forEach((r) => { if (r.department_id) tm[r.department_id] = (tm[r.department_id] ?? 0) + 1; });
      setTeacherMap(tm);
      const sm: Record<string, number> = {};
      (subjectRows ?? []).forEach((r) => { if (r.department_id) sm[r.department_id] = (sm[r.department_id] ?? 0) + 1; });
      setSubjectMap(sm);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    } finally { setLoading(false); }
  }, [facultyId]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    depts: departments.length,
    teachers: Object.values(teacherMap).reduce((a, b) => a + b, 0),
    subjects: Object.values(subjectMap).reduce((a, b) => a + b, 0),
  }), [departments, teacherMap, subjectMap]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return departments.filter((d) => `${d.name_tg} ${d.name_ru} ${d.code}`.toLowerCase().includes(q));
  }, [departments, search]);

  const openEdit = (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditTarget(d);
    setForm({ name_tg: d.name_tg, name_ru: d.name_ru, code: d.code, description: d.description ?? "" });
    setDlgOpen(true);
  };

  const save = async () => {
    if (!form.name_tg || !form.name_ru || !form.code) { toast.error("Ҳамаи майдонҳоро пур кунед"); return; }
    if (!facultyId) return;
    setSaving(true);
    try {
      const payload = {
        name_tg: form.name_tg, name_ru: form.name_ru,
        code: form.code.toUpperCase(), description: form.description || null,
        faculty_id: facultyId,
      };
      if (editTarget) {
        const { error } = await supabase.from("departments").update(payload).eq("id", editTarget.id);
        if (error) throw error;
        await logAudit({ action: "department.updated", resource_type: "departments", resource_id: editTarget.id, details: payload, user_id: authUser?.id });
        toast.success("Кафедра навсозӣ шуд");
      } else {
        const { error } = await supabase.from("departments").insert(payload);
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate")) throw new Error(`Коди «${payload.code}» аллакай мавҷуд аст`);
          throw error;
        }
        await logAudit({ action: "department.created", resource_type: "departments", details: payload, user_id: authUser?.id });
        toast.success("Кафедра сохта шуд");
      }
      setDlgOpen(false); void load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSaving(false); }
  };

  const archive = async (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({ title: "Кафедраро архив кардан?", description: `«${d.name_tg}» аз феҳрист хориҷ мешавад.`, destructive: true }))) return;
    try {
      const { error } = await supabase.from("departments").update({ deleted_at: new Date().toISOString() }).eq("id", d.id);
      if (error) throw error;
      await logAudit({ action: "department.archived", resource_type: "departments", resource_id: d.id, details: { name: d.name_tg }, user_id: authUser?.id });
      toast.success("Архив карда шуд");
      void load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); }
  };

  return (
    <>
      {dialog}
      <div className="space-y-5 w-full">

        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Кафедраҳо</h1>
              {!loading && <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{totals.depts} кафедра</span>}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Сохтори академии факултет ·{" "}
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
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: GraduationCap, label: "Кафедраҳо", value: totals.depts },
              { icon: Users, label: "Устодон", value: totals.teachers },
              { icon: FlaskConical, label: "Фанҳо", value: totals.subjects },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: ACCENT.bg }}>
                  <s.icon style={{ width: 16, height: 16, color: ACCENT.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Search */}
        <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input ref={searchRef} type="text" placeholder="Ҷустуҷӯ бо ном ё код..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
              <GraduationCap className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {search ? "Кафедра ёфт нашуд" : "Кафедраҳо мавҷуд нестанд"}
            </p>
            {!search && canWrite && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Кафедраи нав
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((d) => (
              <div key={d.id}
                className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl cursor-pointer transition-all duration-150"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = ACCENT.border; e.currentTarget.style.boxShadow = `0 2px 12px ${ACCENT.bg}`; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; }}
                onClick={() => navigate(`/${base}/departments/${d.id}`)}>
                <div className="h-10 w-10 flex items-center justify-center rounded-xl text-[11px] font-bold flex-shrink-0" style={{ background: ACCENT.bg, color: ACCENT.color }}>
                  {d.code.slice(0, 3).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{d.name_tg}</p>
                  <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{d.name_ru}</p>
                </div>
                <div className="hidden md:flex items-center gap-2 flex-shrink-0">
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                    <Users className="h-3 w-3" />{teacherMap[d.id] ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                    <FlaskConical className="h-3 w-3" />{subjectMap[d.id] ?? 0}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: ACCENT.color }} />
                <div onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
                      <DropdownMenuItem onClick={() => navigate(`/${base}/departments/${d.id}`)} className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                        <ChevronRight className="h-3.5 w-3.5" /> Кушодан
                      </DropdownMenuItem>
                      {canWrite && (
                        <>
                          <DropdownMenuItem onClick={(e) => openEdit(d, e)} className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                            <Edit2 className="h-3.5 w-3.5" /> Таҳрир
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={(e) => archive(d, e)} className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
                            <Archive className="h-3.5 w-3.5" /> Архив
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dialog */}
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: ACCENT.bg }}>
                {editTarget ? <Edit2 className="h-5 w-5" style={{ color: ACCENT.color }} /> : <Building2 className="h-5 w-5" style={{ color: ACCENT.color }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">{editTarget ? "Таҳрири кафедра" : "Кафедраи нав"}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} className="h-10 rounded-xl text-[13px]" placeholder="Кафедраи информатика..." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="h-10 rounded-xl text-[13px] font-mono uppercase" placeholder="INF" maxLength={8} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи русӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} className="h-10 rounded-xl text-[13px]" placeholder="Кафедра информатики..." />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl text-[13px] resize-none" rows={2} />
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
