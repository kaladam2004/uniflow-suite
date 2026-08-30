import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  Building2, Search, Users, BookOpen,
  ChevronRight, GraduationCap, Users2, RefreshCw, Hash,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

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

// ─── Palette (айнан ҳамон рангҳои /super-admin/faculties) ─────────────────────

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

// ─── FacultyCard (танҳо намоиш — ягон менюи амал нест) ─────────────────────────

function FacultyCard({ fac, stats, idx, onNavigate }: { fac: Faculty; stats?: FacultyStats; idx: number; onNavigate: () => void }) {
  const a = accent(idx);

  const STATS = [
    { icon: GraduationCap, value: stats?.depts    ?? 0, label: "Кафедра" },
    { icon: Users2,        value: stats?.groups   ?? 0, label: "Гурӯҳ"   },
    { icon: BookOpen,      value: stats?.teachers ?? 0, label: "Устод"   },
    { icon: Users,         value: stats?.students ?? 0, label: "Д/ҷӯ"    },
  ];

  return (
    <div
      className="group/card relative flex flex-col rounded-2xl cursor-pointer overflow-hidden transition-all duration-200"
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
      <div style={{ height: "3px", background: a.color }} />

      <div className="flex flex-col gap-4 p-5">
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
        </div>

        <p className="text-[11.5px] leading-relaxed line-clamp-2 min-h-[2.6rem]"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          {fac.description || fac.name_ru}
        </p>

        <div className="grid grid-cols-4 gap-1.5">
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-1 py-2.5 rounded-xl" style={{ background: a.bg }}>
              <s.icon style={{ width: 13, height: 13, color: a.color }} strokeWidth={2} />
              <span className="text-[18px] font-bold tabular-nums leading-none" style={{ color: a.color }}>{s.value}</span>
              <span className="text-[9.5px] font-medium leading-none" style={{ color: a.color, opacity: 0.75 }}>{s.label}</span>
            </div>
          ))}
        </div>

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
      </div>
    </div>
  );
}

// ─── RegistrarFacultiesPage ────────────────────────────────────────────────────

export default function RegistrarFacultiesPage() {
  const navigate  = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);

  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [statsMap,  setStatsMap]  = useState<Record<string, FacultyStats>>({});
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState("");

  // "F" — фокуси ҷустуҷӯ (бидуни "N", зеро эҷоди чиз дар ин саҳифа нест)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "f" || e.key === "F") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: facs }, { data: depts }, { data: grps }, { data: teachers }, { data: students },
      ] = await Promise.all([
        supabase.from("faculties").select("*").is("deleted_at", null).order("code"),
        supabase.from("departments").select("id, faculty_id").is("deleted_at", null),
        supabase.from("groups").select("id, faculty_id").is("deleted_at", null),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        supabase.from("user_roles").select("faculty_id").in("role", ["teacher", "head_of_department"] as any[]).is("revoked_at", null),
        supabase.from("students").select("faculty_id").is("deleted_at", null),
      ]);

      setFaculties((facs ?? []) as Faculty[]);

      const sm: Record<string, FacultyStats> = {};
      for (const f of facs ?? []) {
        sm[f.id] = {
          facId:    f.id,
          depts:    (depts    ?? []).filter(d => d.faculty_id === f.id).length,
          groups:   (grps     ?? []).filter(g => g.faculty_id === f.id).length,
          teachers: (teachers ?? []).filter(t => t.faculty_id === f.id).length,
          students: (students ?? []).filter(s => s.faculty_id === f.id).length,
        };
      }
      setStatsMap(sm);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои боргузории факултетҳо");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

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

  // ── Render ────────────────────────────────────────────────────────────────

  return (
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
              style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>F</kbd> ҷустуҷӯ
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => void load()} className="h-9 w-9 rounded-xl" disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* ── Summary bar ────────────────────────────────────────────── */}
      {!loading && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-2xl"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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
                  <span className="text-[18px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Search ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 p-2 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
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
      </div>

      {/* ── Faculty grid ────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-5 rounded-2xl space-y-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-start gap-3">
                <Skeleton className="h-10 w-10 rounded-2xl" />
                <div className="flex-1 space-y-1.5 pt-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-9 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Building2 className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <div className="text-center">
            <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {search ? "Факултет ёфт нашуд" : "Факултетҳо мавҷуд нестанд"}
            </p>
            <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
              {search ? `«${search}» — дархостро тағйир деҳ` : ""}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((fac) => {
            const globalIdx = faculties.findIndex((f) => f.id === fac.id);
            return (
              <FacultyCard
                key={fac.id}
                fac={fac}
                stats={statsMap[fac.id]}
                idx={globalIdx}
                onNavigate={() => navigate(`/registrar/faculties/${fac.id}`)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
