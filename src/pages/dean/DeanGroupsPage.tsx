import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  Users2, Plus, Edit2, Search, ChevronRight, Loader2,
  Archive, Check, RefreshCw, MoreVertical, X, Building2,
  Users, CheckCircle2, XCircle, UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useNavigate, useLocation } from "react-router-dom";

interface Group {
  id: string; code: string; name: string;
  course: number; enrollment_year: number | null;
  is_active: boolean; faculty_id: string; curator_id: string | null;
}

const COURSE_PAL: Record<number, { bg: string; color: string; border: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
};
const courseA = (c: number) => COURSE_PAL[c] ?? COURSE_PAL[1];

export default function DeanGroupsPage() {
  const { user: authUser, roles, hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(["dean", "vice_dean"]);
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  const { confirm, dialog } = useConfirm();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const searchRef = useRef<HTMLInputElement>(null);

  const [groups, setGroups] = useState<Group[]>([]);
  const [stuMap, setStuMap] = useState<Record<string, number>>({});
  const [curatorMap, setCuratorMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  const [dlgOpen, setDlgOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Group | null>(null);
  const [form, setForm] = useState({ name: "", code: "", course: "1", enrollment_year: String(new Date().getFullYear()), is_active: true });
  const [saving, setSaving] = useState(false);

  const openCreate = useCallback(() => {
    setEditTarget(null);
    setForm({ name: "", code: "", course: "1", enrollment_year: String(new Date().getFullYear()), is_active: true });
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
      const { data: grps } = await supabase
        .from("groups").select("id, code, name, course, enrollment_year, is_active, faculty_id, curator_id")
        .eq("faculty_id", facultyId).is("deleted_at", null).order("course").order("name");
      setGroups((grps ?? []) as Group[]);

      const groupIds = (grps ?? []).map((g) => g.id);
      if (groupIds.length > 0) {
        const { data: stuRows } = await supabase.from("students").select("group_id").in("group_id", groupIds).is("deleted_at", null);
        const sm: Record<string, number> = {};
        (stuRows ?? []).forEach((s) => { if (s.group_id) sm[s.group_id] = (sm[s.group_id] ?? 0) + 1; });
        setStuMap(sm);
      } else { setStuMap({}); }

      const curatorIds = [...new Set((grps ?? []).map((g) => g.curator_id).filter((x): x is string => !!x))];
      if (curatorIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", curatorIds);
        const cm: Record<string, string> = {};
        (profs ?? []).forEach((p) => { cm[p.user_id] = `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim(); });
        setCuratorMap(cm);
      } else { setCuratorMap({}); }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    } finally { setLoading(false); }
  }, [facultyId]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    total: groups.length,
    active: groups.filter((g) => g.is_active).length,
    inactive: groups.filter((g) => !g.is_active).length,
    students: Object.values(stuMap).reduce((a, b) => a + b, 0),
  }), [groups, stuMap]);

  const allCourses = useMemo(() => [...new Set(groups.map((g) => g.course))].sort(), [groups]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return groups.filter((g) => (courseFilter === "all" || g.course === +courseFilter) && `${g.name} ${g.code}`.toLowerCase().includes(q));
  }, [groups, search, courseFilter]);

  const openEdit = (g: Group, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditTarget(g);
    setForm({ name: g.name, code: g.code, course: String(g.course), enrollment_year: g.enrollment_year ? String(g.enrollment_year) : "", is_active: g.is_active });
    setDlgOpen(true);
  };

  const save = async () => {
    if (!form.name || !form.code || !facultyId) { toast.error("Ном ва кодро дохил кунед"); return; }
    setSaving(true);
    try {
      const payload = { name: form.name, code: form.code.toUpperCase(), faculty_id: facultyId, course: +form.course, enrollment_year: form.enrollment_year ? +form.enrollment_year : null, is_active: form.is_active };
      if (editTarget) {
        const { error } = await supabase.from("groups").update(payload).eq("id", editTarget.id);
        if (error) throw error;
        await logAudit({ action: "group.updated", resource_type: "groups", resource_id: editTarget.id, details: payload, user_id: authUser?.id });
        toast.success("Гурӯҳ навсозӣ шуд");
      } else {
        const { error } = await supabase.from("groups").insert(payload);
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate")) throw new Error(`Коди «${payload.code}» аллакай мавҷуд аст`);
          throw error;
        }
        await logAudit({ action: "group.created", resource_type: "groups", details: payload, user_id: authUser?.id });
        toast.success("Гурӯҳ сохта шуд");
      }
      setDlgOpen(false); void load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSaving(false); }
  };

  const archive = async (g: Group, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({ title: "Гурӯҳро архив кардан?", description: `«${g.name}»`, destructive: true }))) return;
    try {
      const { error } = await supabase.from("groups").update({ deleted_at: new Date().toISOString() }).eq("id", g.id);
      if (error) throw error;
      await logAudit({ action: "group.archived", resource_type: "groups", resource_id: g.id, details: { name: g.name }, user_id: authUser?.id });
      toast.success("Архив карда шуд"); void load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); }
  };

  return (
    <>
      {dialog}
      <div className="space-y-5 w-full">

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳҳо</h1>
              {!loading && <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{totals.total} гурӯҳ</span>}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Гурӯҳҳои академии факултет ·{" "}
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
                <Plus className="h-3.5 w-3.5" /> Гурӯҳи нав
              </Button>
            )}
          </div>
        </div>

        {!loading && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Users2, label: "Ҷамъ гурӯҳ", value: totals.total, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              { icon: CheckCircle2, label: "Фаъол", value: totals.active, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
              { icon: XCircle, label: "Ғайрифаъол", value: totals.inactive, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
              { icon: Users, label: "Донишҷӯён", value: totals.students, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input ref={searchRef} type="text" placeholder="Ном ё код..." value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
            </div>
            {search && (
              <button type="button" onClick={() => setSearch("")} className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => setCourseFilter("all")}
              className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
              style={courseFilter === "all" ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
              Ҳама
            </button>
            {allCourses.map((c) => {
              const a = courseA(c);
              const isOn = courseFilter === String(c);
              return (
                <button key={c} type="button" onClick={() => setCourseFilter(isOn ? "all" : String(c))}
                  className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                  style={isOn ? { background: a.bg, color: a.color, border: `1px solid ${a.border}` } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  {c}-курс
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
              <Users2 className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {search || courseFilter !== "all" ? "Гурӯҳ ёфт нашуд" : "Гурӯҳҳо мавҷуд нестанд"}
            </p>
            {!search && courseFilter === "all" && canWrite && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Гурӯҳи нав
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map((g) => {
              const a = courseA(g.course);
              const stu = stuMap[g.id] ?? 0;
              const curatorName = g.curator_id ? curatorMap[g.curator_id] : null;
              return (
                <div key={g.id}
                  className="group/card relative flex flex-col rounded-2xl overflow-hidden cursor-pointer transition-all duration-200"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = a.border; e.currentTarget.style.boxShadow = `0 8px 24px ${a.bg}`; e.currentTarget.style.transform = "translateY(-1px)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; e.currentTarget.style.transform = ""; }}
                  onClick={() => navigate(`/${base}/groups/${g.id}`)}>
                  <div style={{ height: "3px", background: a.color }} />
                  <div className="flex flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-11 w-11 flex items-center justify-center rounded-xl text-[18px] font-bold flex-shrink-0" style={{ background: a.bg, color: a.color }}>{g.course}</div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{g.name}</p>
                          <p className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{g.code}</p>
                        </div>
                      </div>
                      <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-0 group-hover/card:opacity-100 transition-opacity flex-shrink-0">
                              <MoreVertical className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
                            <DropdownMenuItem onClick={() => navigate(`/${base}/groups/${g.id}`)} className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                              <ChevronRight className="h-3.5 w-3.5" /> Кушодан
                            </DropdownMenuItem>
                            {canWrite && (
                              <>
                                <DropdownMenuItem onClick={(e) => openEdit(g, e)} className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                                  <Edit2 className="h-3.5 w-3.5" /> Таҳрир
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={(e) => archive(g, e)} className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
                                  <Archive className="h-3.5 w-3.5" /> Архив
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-lg" style={{ background: curatorName ? "hsl(var(--muted)/0.6)" : "hsl(38 92% 50% / 0.1)", color: curatorName ? "hsl(var(--muted-foreground))" : "hsl(38 84% 38%)" }}>
                        <UserCheck className="h-2.5 w-2.5" />{curatorName ?? "бе куратор"}
                      </span>
                      {g.enrollment_year && <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{g.enrollment_year} й.</span>}
                      {!g.is_active && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>Ғайрифаъол</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-auto">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: a.color }}>
                        <Users style={{ width: 13, height: 13 }} />{stu} донишҷӯ
                      </span>
                      <span className="text-[11px] font-semibold flex items-center gap-0.5 opacity-0 group-hover/card:opacity-100 transition-opacity" style={{ color: a.color }}>
                        Кушодан <ChevronRight className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={openCreate}
              className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl transition-all duration-200"
              style={{ border: "2px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "hsl(var(--primary)/0.4)"; e.currentTarget.style.background = "hsl(var(--primary)/0.03)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.background = ""; }}>
              <div className="h-10 w-10 flex items-center justify-center rounded-2xl" style={{ background: "hsl(var(--muted))" }}>
                <Plus className="h-5 w-5" />
              </div>
              <p className="text-[13px] font-semibold">Гурӯҳи нав</p>
            </button>
          </div>
        )}
      </div>

      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Users2 className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">{editTarget ? "Таҳрири гурӯҳ" : "Гурӯҳи нав"}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ном <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-xl text-[13px]" placeholder="ИТФ-101" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="h-10 rounded-xl text-[13px] font-mono uppercase" placeholder="ITF-101" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</Label>
                <Select value={form.course} onValueChange={(v) => setForm({ ...form, course: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}-курс</SelectItem>)}</SelectContent>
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
              {editTarget ? "Захира кардан" : "Сохтан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
