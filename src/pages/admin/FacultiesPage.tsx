import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  Building2, Plus, Edit2, Search, Users, BookOpen,
  ChevronRight, Loader2, GraduationCap, Users2, RefreshCw,
  MoreVertical, X, Archive, Hash, Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useNavigate, useLocation } from "react-router-dom";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Faculty {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null;
  created_at: string; updated_at: string;
}
interface FacultyStats {
  facId:    string;
  depts:    number;
  groups:   number;
  teachers: number;
  students: number;
}

// ─── Palette ──────────────────────────────────────────────────────────────────

const PALETTE = [
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.25)" },
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.25)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.25)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.25)" },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.25)" },
  { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.25)" },
  { bg: "hsl(142 64% 38% / 0.12)", color: "hsl(142 58% 30%)", border: "hsl(142 58% 30% / 0.25)" },
  { bg: "hsl(22  90% 52% / 0.12)", color: "hsl(22  82% 40%)",  border: "hsl(22  82% 40% / 0.25)" },
];
const accent = (idx: number) => PALETTE[idx % PALETTE.length];

// ─── FacultyCard ──────────────────────────────────────────────────────────────

function FacultyCard({
  fac, stats, idx, onNavigate, onEdit, onArchive, canWrite,
}: {
  fac: Faculty; stats?: FacultyStats; idx: number;
  onNavigate?: () => void; onEdit: (e?: React.MouseEvent) => void; onArchive: (e?: React.MouseEvent) => void; canWrite: boolean;
}) {
  const a = accent(idx);

  const STATS = [
    { icon: GraduationCap, value: stats?.depts    ?? 0, label: "Кафедра" },
    { icon: Users2,        value: stats?.groups   ?? 0, label: "Гурӯҳ"   },
    { icon: BookOpen,      value: stats?.teachers ?? 0, label: "Устод"   },
    { icon: Users,         value: stats?.students ?? 0, label: "Д/ҷӯ"    },
  ];

  return (
    <div
      className={`group/card relative flex flex-col rounded-2xl overflow-hidden transition-all duration-200${onNavigate ? " cursor-pointer" : ""}`}
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = a.border;
        e.currentTarget.style.boxShadow   = `0 8px 32px ${a.bg}`;
        e.currentTarget.style.transform   = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "hsl(var(--border))";
        e.currentTarget.style.boxShadow   = "";
        e.currentTarget.style.transform   = "";
      }}
      onClick={onNavigate}
    >
      {/* Colored accent strip */}
      <div style={{ height: "3px", background: a.color }} />

      <div className="flex flex-col gap-4 p-5">

        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="h-12 w-12 flex items-center justify-center rounded-2xl text-[13px] font-bold flex-shrink-0 shadow-sm"
              style={{ background: a.bg, color: a.color, border: `1.5px solid ${a.border}` }}
            >
              {fac.code.slice(0, 3).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="text-[14px] font-bold leading-snug truncate pr-1"
                style={{ color: "hsl(var(--foreground))" }}>
                {fac.name_tg}
              </h3>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-md"
                  style={{ background: a.bg, color: a.color }}
                >
                  <Hash className="h-2.5 w-2.5" />{fac.code}
                </span>
                <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {new Date(fac.created_at).getFullYear()} й.
                </span>
              </div>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()} className="flex-shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon"
                  className="h-7 w-7 rounded-lg opacity-0 group-hover/card:opacity-100 transition-opacity">
                  <MoreVertical className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
                {onNavigate && (
                  <DropdownMenuItem onClick={onNavigate}
                    className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                    <ChevronRight className="h-3.5 w-3.5" /> Кушодан
                  </DropdownMenuItem>
                )}
                {canWrite && (
                  <>
                    <DropdownMenuItem onClick={onEdit}
                      className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                      <Edit2 className="h-3.5 w-3.5" /> Таҳрир
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onArchive}
                      className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
                      <Archive className="h-3.5 w-3.5" /> Архив кардан
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Description */}
        <p className="text-[11.5px] leading-relaxed line-clamp-2 min-h-[2.6rem]"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          {fac.description || fac.name_ru}
        </p>

        {/* Stats grid */}
        <div className="grid grid-cols-4 gap-1.5">
          {STATS.map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl"
              style={{ background: a.bg }}
            >
              <s.icon style={{ width: 13, height: 13, color: a.color }} strokeWidth={2} />
              <span className="text-[18px] font-bold tabular-nums leading-none"
                style={{ color: a.color }}>
                {s.value}
              </span>
              <span className="text-[9.5px] font-medium leading-none"
                style={{ color: a.color, opacity: 0.75 }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>

        {/* Footer CTA */}
        {onNavigate && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onNavigate(); }}
            className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl text-[12.5px] font-semibold transition-all duration-150 group-hover/card:gap-2.5"
            style={{ background: a.bg, color: a.color, border: `1px solid ${a.border}` }}
            onMouseEnter={(e) => { e.currentTarget.style.background = a.color; e.currentTarget.style.color = "white"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = a.bg; e.currentTarget.style.color = a.color; }}
          >
            Кушодани факултет
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover/card:translate-x-0.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── FacultiesPage ────────────────────────────────────────────────────────────

export default function FacultiesPage() {
  const { user: currentUser, hasAnyRole } = useAuth();
  const canWrite               = hasAnyRole(["super_admin"]);
  const location                = useLocation();
  // FacultyDetailPage only exists under /super-admin — registrar has no
  // detail route for faculties, so the click-through is disabled there.
  const detailBase              = location.pathname.startsWith("/super-admin") ? "/super-admin" : null;
  const { confirm, dialog }   = useConfirm();
  const navigate              = useNavigate();
  const searchRef             = useRef<HTMLInputElement>(null);

  // Data
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [statsMap,  setStatsMap]  = useState<Record<string, FacultyStats>>({});
  const [loading,   setLoading]   = useState(true);

  // Filters
  const [search, setSearch] = useState("");

  // Create/edit dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Faculty | null>(null);
  const [form,       setForm]       = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [saving,     setSaving]     = useState(false);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); openCreate(); }
      if (e.key === "f" || e.key === "F") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: facs },
        { data: depts },
        { data: grps },
        { data: teachers },
        { data: students },
      ] = await Promise.all([
        supabase.from("faculties").select("*").is("deleted_at", null).order("code"),
        supabase.from("departments").select("id, faculty_id").is("deleted_at", null),
        supabase.from("groups").select("id, faculty_id").is("deleted_at", null),
        supabase.from("user_roles").select("faculty_id").in("role", ["teacher","head_of_department"] as any[]).is("revoked_at", null),
        supabase.from("students").select("faculty_id").is("deleted_at", null),
      ]);

      setFaculties((facs ?? []) as Faculty[]);

      const sm: Record<string, FacultyStats> = {};
      for (const f of facs ?? []) {
        sm[f.id] = {
          facId:    f.id,
          depts:    (depts    ?? []).filter((d: any) => d.faculty_id === f.id).length,
          groups:   (grps     ?? []).filter((g: any) => g.faculty_id === f.id).length,
          teachers: (teachers ?? []).filter((t: any) => t.faculty_id === f.id).length,
          students: (students ?? []).filter((s: any) => s.faculty_id === f.id).length,
        };
      }
      setStatsMap(sm);
    } catch (e: any) {
      toast.error(e.message || "Хатои боргузории факултетҳо");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Aggregated totals
  const totals = useMemo(() => ({
    faculties: faculties.length,
    depts:    Object.values(statsMap).reduce((s, v) => s + v.depts,    0),
    groups:   Object.values(statsMap).reduce((s, v) => s + v.groups,   0),
    teachers: Object.values(statsMap).reduce((s, v) => s + v.teachers, 0),
    students: Object.values(statsMap).reduce((s, v) => s + v.students, 0),
  }), [faculties, statsMap]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return faculties;
    return faculties.filter(
      (f) => f.name_tg.toLowerCase().includes(q) || f.name_ru.toLowerCase().includes(q) || f.code.toLowerCase().includes(q),
    );
  }, [faculties, search]);

  // Handlers
  const openCreate = () => {
    setEditTarget(null);
    setForm({ name_tg: "", name_ru: "", code: "", description: "" });
    setDialogOpen(true);
  };
  const openEdit = (f: Faculty, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditTarget(f);
    setForm({ name_tg: f.name_tg, name_ru: f.name_ru, code: f.code, description: f.description ?? "" });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!form.name_tg || !form.name_ru || !form.code) {
      toast.error("Ҳамаи майдонҳои лозимиро пур кунед"); return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        const { error } = await supabase.from("faculties").update({
          name_tg: form.name_tg, name_ru: form.name_ru,
          code: form.code.toUpperCase(), description: form.description || null,
        }).eq("id", editTarget.id);
        if (error) throw error;
        await logAudit({ action: "faculty.updated", resource_type: "faculties", resource_id: editTarget.id,
          details: form, user_id: currentUser?.id });
        toast.success("Факултет навсозӣ шуд");
      } else {
        const { data, error } = await supabase.from("faculties").insert({
          name_tg: form.name_tg, name_ru: form.name_ru,
          code: form.code.toUpperCase(), description: form.description || null,
        }).select("id").single();
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate"))
            throw new Error(`Коди «${form.code.toUpperCase()}» аллакай мавҷуд аст`);
          throw error;
        }
        await logAudit({ action: "faculty.created", resource_type: "faculties", resource_id: data?.id,
          details: form, user_id: currentUser?.id });
        toast.success("Факултет сохта шуд");
      }
      setDialogOpen(false);
      void load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const archive = async (f: Faculty, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({
      title: "Факултетро архив кардан?",
      description: `«${f.name_tg}» аз феҳрист хориҷ мешавад. Маълумот нигоҳ дошта мешавад.`,
      destructive: true,
    }))) return;
    try {
      const { error } = await supabase.from("faculties").update({ deleted_at: new Date().toISOString() }).eq("id", f.id);
      if (error) throw error;
      await logAudit({ action: "faculty.archived", resource_type: "faculties", resource_id: f.id,
        details: { name: f.name_tg }, user_id: currentUser?.id });
      toast.success("Факултет архив карда шуд");
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {dialog}

      <div className="space-y-5 w-full">

        {/* ── Header ─────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
                Факултетҳо
              </h1>
              {!loading && (
                <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {totals.faculties} факултет
                </span>
              )}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Сохтори академии донишгоҳ ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono"
                style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>N</kbd> илова ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono"
                style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>F</kbd> ҷустуҷӯ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => void load()} className="h-9 w-9 rounded-xl" disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            {canWrite && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Факултети нав
              </Button>
            )}
          </div>
        </div>

        {/* ── Summary bar ────────────────────────────────────────────── */}
        {!loading && (
          <div
            className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
          >
            {[
              { icon: Building2,     label: "Факултет",  value: totals.faculties, color: "hsl(217 80% 48%)" },
              { icon: GraduationCap, label: "Кафедра",   value: totals.depts,     color: "hsl(263 76% 52%)" },
              { icon: Users2,        label: "Гурӯҳ",     value: totals.groups,    color: "hsl(160 68% 30%)" },
              { icon: BookOpen,      label: "Устод",     value: totals.teachers,  color: "hsl(38 84% 38%)"  },
              { icon: Users,         label: "Донишҷӯ",   value: totals.students,  color: "hsl(346 72% 42%)" },
            ].map((s, i) => (
              <div key={s.label} className="flex items-center gap-3">
                {i > 0 && <div className="hidden sm:block w-px h-8 flex-shrink-0" style={{ background: "hsl(var(--border))" }} />}
                <div>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <s.icon style={{ width: 13, height: 13, color: s.color }} />
                    <span className="text-[18px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                      {s.value}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Search ─────────────────────────────────────────────────── */}
        <div
          className="flex items-center gap-2 p-2 rounded-xl"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none"
              style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              ref={searchRef}
              type="text"
              placeholder="Ҷустуҷӯ бо ном ё код..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-[13px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }}
            />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")}
              className="flex items-center gap-1 text-[11.5px] px-2.5 py-1.5 rounded-lg transition-colors hover:bg-[hsl(var(--accent))]"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3.5 w-3.5" /> Тоза
            </button>
          )}
        </div>

        {/* ── Faculty grid ────────────────────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="p-5 rounded-2xl space-y-4"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="flex items-start gap-3">
                  <Skeleton className="h-10 w-10 rounded-2xl" />
                  <div className="flex-1 space-y-1.5 pt-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-2 w-full rounded-full" />
                <Skeleton className="h-9 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <div className="h-16 w-16 rounded-3xl flex items-center justify-center"
              style={{ background: "hsl(var(--muted))" }}>
              <Building2 className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <div className="text-center">
              <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                {search ? "Факултет ёфт нашуд" : "Факултетҳо мавҷуд нестанд"}
              </p>
              <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                {search ? `«${search}» — дархостро тағйир деҳ` : "Аввалин факултетро илова кунед"}
              </p>
            </div>
            {!search && canWrite && (
              <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                <Plus className="h-3.5 w-3.5" /> Факултети нав
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((fac, i) => {
              const globalIdx = faculties.findIndex((f) => f.id === fac.id);
              return (
                <FacultyCard
                  key={fac.id}
                  fac={fac}
                  stats={statsMap[fac.id]}
                  idx={globalIdx}
                  onNavigate={detailBase ? () => navigate(`${detailBase}/faculties/${fac.id}`) : undefined}
                  onEdit={(e) => { void openEdit(fac, e as never); }}
                  onArchive={(e) => { void archive(fac, e as never); }}
                  canWrite={canWrite}
                />
              );
            })}

            {/* Add new tile */}
            {canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl transition-all duration-200 group/add"
                style={{ border: "2px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "hsl(var(--primary)/0.4)";
                  e.currentTarget.style.background  = "hsl(var(--primary)/0.03)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "hsl(var(--border))";
                  e.currentTarget.style.background  = "";
                }}
              >
                <div className="h-10 w-10 flex items-center justify-center rounded-2xl"
                  style={{ background: "hsl(var(--muted))" }}>
                  <Plus className="h-5 w-5 group-hover/add:text-[hsl(var(--primary))] transition-colors" />
                </div>
                <p className="text-[13px] font-semibold group-hover/add:text-[hsl(var(--foreground))] transition-colors">
                  Факултети нав илова кун
                </p>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Create / Edit dialog ────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(217 91% 60% / 0.1)" }}>
                <Building2 className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">
                  {editTarget ? "Таҳрири факултет" : "Факултети нав"}
                </DialogTitle>
                <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {editTarget ? editTarget.name_tg : "Факултети навро илова кунед"}
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input
                  placeholder="Факултети информатика..."
                  value={form.name_tg}
                  onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input
                  placeholder="ITF"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase"
                  maxLength={8}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Номи русӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
              </Label>
              <Input
                placeholder="Факультет информатики..."
                value={form.name_ru}
                onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Тавсиф
              </Label>
              <Textarea
                placeholder="Шарҳи мухтасари факултет..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rounded-xl text-[13px] resize-none"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2"
            style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setDialogOpen(false)} className="rounded-xl text-[13px]">
              Бекор
            </Button>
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
