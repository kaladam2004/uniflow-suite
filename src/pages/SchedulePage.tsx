import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";
import {
  BookOpen, FlaskConical, Users, Clock,
  ChevronDown, ChevronRight, Search, Loader2,
  Plus, Printer, Download, AlertTriangle, X,
  ZoomIn, ZoomOut, Maximize2, Minimize2,
  UserCheck, MapPin, Trash2, Copy,
  PanelLeftClose, PanelLeftOpen,
  BookUser, Building2, Edit2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { useScheduleDraftConflicts } from "@/hooks/useScheduleDraftConflicts";
import { ScheduleDraftConflictBanner } from "@/components/schedule/ScheduleDraftConflictBanner";

/* ─── Constants ─── */
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type Day = typeof DAYS[number];

const DAY_FULL: Record<Day, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const KIND_LBL: Record<string, string> = {
  lecture: "Лексия", seminar: "Семинар",
  lab: "Лаборатория", consultation: "Машварат",
};

const PAL = {
  lecture:      { bg: "hsl(221 83% 53% / 0.08)", color: "hsl(221 83% 44%)", bar: "hsl(221 83% 53%)", icon: BookOpen      },
  seminar:      { bg: "hsl(262 83% 58% / 0.08)", color: "hsl(262 83% 46%)", bar: "hsl(262 83% 58%)", icon: Users         },
  lab:          { bg: "hsl(142 71% 45% / 0.08)", color: "hsl(142 71% 34%)", bar: "hsl(142 71% 45%)", icon: FlaskConical  },
  consultation: { bg: "hsl(45 93% 47% / 0.08)",  color: "hsl(38 92% 32%)",  bar: "hsl(45 93% 47%)",  icon: Clock         },
} as const;
const pal = (k: string) => PAL[k as keyof typeof PAL] ?? PAL.lecture;

const ZOOMS = [0.65, 0.8, 1, 1.2, 1.5];
type ViewMode = "group" | "teacher" | "classroom";

interface CtxMenu { x: number; y: number; lesson: any }

/* ══════════════════════════════════════════════════════════════════ */
export default function SchedulePage() {
  const { primaryRole } = useAuth();
  const qc = useQueryClient();
  const canEdit = ["super_admin", "vice_dean", "dean", "registrar"].includes(primaryRole ?? "");

  /* ─── State ─── */
  const [semId,        setSemId]        = useState("");
  const [weekType,     setWeekType]     = useState<"all"|"weekly"|"odd"|"even">("all");
  const [viewMode,     setViewMode]     = useState<ViewMode>("group");
  const [selectedIds,  setSelectedIds]  = useState<Partial<Record<ViewMode, string>>>({});
  const [sidebarOpen,  setSidebarOpen]  = useState(true);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [sideSearch,   setSideSearch]   = useState("");
  const [expandedFacs, setExpandedFacs] = useState<Set<string>>(new Set());
  const [zoomIdx,      setZoomIdx]      = useState(2);
  const [fullscreen,   setFullscreen]   = useState(false);
  const [editing,      setEditing]      = useState<any>(null);
  const [activeLesson, setActiveLesson] = useState<any>(null);
  const [selected,     setSelected]     = useState<Set<string>>(new Set());
  const [ctxMenu,      setCtxMenu]      = useState<CtxMenu | null>(null);
  const [clipboard,    setClipboard]    = useState<any | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);
  const zoom     = ZOOMS[zoomIdx];
  const cellMinH = Math.round(88 * zoom);
  const selId    = selectedIds[viewMode] ?? null;

  /* ─── Fullscreen ─── */
  useEffect(() => {
    const fn = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fn);
    return () => document.removeEventListener("fullscreenchange", fn);
  }, []);

  const toggleFull = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : workspaceRef.current?.requestFullscreen();

  /* ─── Keyboard shortcuts ─── */
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.key === "Escape") { setSelected(new Set()); setCtxMenu(null); }

      if (!inInput && (e.key === "Delete" || e.key === "Backspace") && selected.size > 0 && !editing) {
        e.preventDefault(); deleteSelected();
      }
      if (e.ctrlKey && e.key === "c" && selected.size > 0) {
        const ids = [...selected];
        toast.success(`${ids.length} дарс нусхабардорӣ шуд`);
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [selected, editing]);

  /* ─── Queries ─── */
  const { data: semesters = [] } = useQuery({
    queryKey: ["sem-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("*").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  useEffect(() => {
    if ((semesters as any[]).length && !semId) {
      const cur = (semesters as any[]).find((s: any) => s.is_current) ?? semesters[0];
      setSemId((cur as any).id);
    }
  }, [semesters]);

  const { data: faculties = [] } = useQuery({
    queryKey: ["fac-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id,name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  useEffect(() => {
    if ((faculties as any[]).length)
      setExpandedFacs(new Set((faculties as any[]).map((f: any) => f.id)));
  }, [faculties]);

  const { data: groups = [] } = useQuery({
    queryKey: ["grp-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id,name,course,faculty_id").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["tch-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id,first_name,last_name").order("last_name");
      return data ?? [];
    },
  });

  const { data: rooms = [] } = useQuery({
    queryKey: ["rm-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("*").is("deleted_at", null).order("building");
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["sub-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id,name_tg,code").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: slots = [] } = useQuery({
    queryKey: ["slot-ws"],
    queryFn: async () => {
      const { data } = await supabase.from("time_slots").select("*").order("slot_number");
      return data ?? [];
    },
  });

  const { data: rawLessons = [], isLoading, refetch } = useQuery({
    queryKey: ["les-ws", semId],
    enabled: !!semId,
    queryFn: async () => {
      const { data } = await supabase.from("schedule_lessons").select("*").eq("semester_id", semId);
      return data ?? [];
    },
  });

  /* ─── Auto-select first entity per view ─── */
  useEffect(() => {
    if (viewMode === "group" && !selectedIds.group && (groups as any[]).length)
      setSelectedIds(p => ({ ...p, group: (groups as any[])[0].id }));
  }, [groups, selectedIds.group, viewMode]);

  useEffect(() => {
    if (viewMode === "teacher" && !selectedIds.teacher && (teachers as any[]).length)
      setSelectedIds(p => ({ ...p, teacher: (teachers as any[])[0].user_id }));
  }, [teachers, selectedIds.teacher, viewMode]);

  useEffect(() => {
    if (viewMode === "classroom" && !selectedIds.classroom && (rooms as any[]).length)
      setSelectedIds(p => ({ ...p, classroom: (rooms as any[])[0].id }));
  }, [rooms, selectedIds.classroom, viewMode]);

  /* ─── Enrichment maps ─── */
  const subjMap  = useMemo(() => new Map((subjects  as any[]).map((s: any) => [s.id,      s])), [subjects]);
  const tchMap   = useMemo(() => new Map((teachers  as any[]).map((t: any) => [t.user_id, t])), [teachers]);
  const rmMap    = useMemo(() => new Map((rooms     as any[]).map((r: any) => [r.id,      r])), [rooms]);
  const grpMap   = useMemo(() => new Map((groups    as any[]).map((g: any) => [g.id,      g])), [groups]);

  const lessons = useMemo(() =>
    (rawLessons as any[]).map((l: any) => ({
      ...l,
      subject:   subjMap.get(l.subject_id),
      teacher:   tchMap.get(l.teacher_id),
      classroom: rmMap.get(l.classroom_id),
      group:     grpMap.get(l.group_id),
    })),
    [rawLessons, subjMap, tchMap, rmMap, grpMap]
  );

  const shown = useMemo(() => {
    if (weekType === "all") return lessons;
    return lessons.filter((l: any) => l.week_type === "weekly" || l.week_type === weekType);
  }, [lessons, weekType]);

  /* ─── Unified cell map (prefix: g/t/r) ─── */
  const cellMap = useMemo(() => {
    const m = new Map<string, any[]>();
    const add = (k: string, l: any) => { if (!m.has(k)) m.set(k, []); m.get(k)!.push(l); };
    shown.forEach((l: any) => {
      add(`g|${l.group_id}|${l.weekday}|${l.time_slot_id}`, l);
      if (l.teacher_id)   add(`t|${l.teacher_id}|${l.weekday}|${l.time_slot_id}`, l);
      if (l.classroom_id) add(`r|${l.classroom_id}|${l.weekday}|${l.time_slot_id}`, l);
    });
    return m;
  }, [shown]);

  /* ─── Conflict detection ─── */
  const conflicts = useMemo(() => {
    const ids = new Set<string>();
    const byT = new Map<string, string[]>();
    const byR = new Map<string, string[]>();
    shown.forEach((l: any) => {
      if (l.teacher_id) {
        const k = `${l.teacher_id}|${l.weekday}|${l.time_slot_id}`;
        if (!byT.has(k)) byT.set(k, []); byT.get(k)!.push(l.id);
      }
      if (l.classroom_id) {
        const k = `${l.classroom_id}|${l.weekday}|${l.time_slot_id}`;
        if (!byR.has(k)) byR.set(k, []); byR.get(k)!.push(l.id);
      }
    });
    byT.forEach(a => { if (a.length > 1) a.forEach(id => ids.add(id)); });
    byR.forEach(a => { if (a.length > 1) a.forEach(id => ids.add(id)); });
    return ids;
  }, [shown]);

  /* ─── Conflict details (for panel) ─── */
  const conflictDetails = useMemo(() => {
    const result: { type: "teacher"|"room"; label: string; lessons: any[] }[] = [];
    const byT = new Map<string, any[]>();
    const byR = new Map<string, any[]>();
    shown.forEach((l: any) => {
      if (l.teacher_id) {
        const k = `${l.teacher_id}|${l.weekday}|${l.time_slot_id}`;
        if (!byT.has(k)) byT.set(k, []); byT.get(k)!.push(l);
      }
      if (l.classroom_id) {
        const k = `${l.classroom_id}|${l.weekday}|${l.time_slot_id}`;
        if (!byR.has(k)) byR.set(k, []); byR.get(k)!.push(l);
      }
    });
    byT.forEach((ls) => {
      if (ls.length > 1) {
        const t = ls[0].teacher;
        result.push({ type: "teacher", label: t ? `${t.last_name} ${t.first_name?.[0]}.` : "?", lessons: ls });
      }
    });
    byR.forEach((ls) => {
      if (ls.length > 1) {
        const r = ls[0].classroom;
        result.push({ type: "room", label: r ? `${r.building}-${r.number}` : "?", lessons: ls });
      }
    });
    return result;
  }, [shown]);

  /* ─── Sidebar data per view ─── */
  const sidebarItems = useMemo(() => {
    const q = sideSearch.toLowerCase();
    if (viewMode === "teacher") {
      return (teachers as any[]).filter((t: any) => `${t.last_name} ${t.first_name}`.toLowerCase().includes(q));
    }
    if (viewMode === "classroom") {
      return (rooms as any[]).filter((r: any) => `${r.building}-${r.number}`.toLowerCase().includes(q));
    }
    return [];
  }, [viewMode, teachers, rooms, sideSearch]);

  const facultyTree = useMemo(() => {
    const q = sideSearch.toLowerCase();
    return (faculties as any[]).map((f: any) => {
      const fg = (groups as any[]).filter((g: any) => g.faculty_id === f.id);
      const courses = [...new Set(fg.map((g: any) => g.course as number))].sort((a, b) => a - b);
      return {
        ...f,
        courses: courses.map(c => ({
          course: c,
          groups: fg.filter((g: any) => g.course === c && (!q || g.name.toLowerCase().includes(q)))
            .sort((a: any, b: any) => a.name.localeCompare(b.name)),
        })).filter(c => c.groups.length > 0),
      };
    }).filter(f => f.courses.length > 0);
  }, [faculties, groups, sideSearch]);

  /* ─── Selected entity info ─── */
  const selectedEntity = useMemo(() => {
    if (viewMode === "group") return grpMap.get(selId ?? "");
    if (viewMode === "teacher") return tchMap.get(selId ?? "");
    if (viewMode === "classroom") return rmMap.get(selId ?? "");
    return null;
  }, [viewMode, selId, grpMap, tchMap, rmMap]);

  const entityLabel = useMemo(() => {
    if (!selectedEntity) return "";
    if (viewMode === "group") return selectedEntity.name;
    if (viewMode === "teacher") return `${selectedEntity.last_name} ${selectedEntity.first_name}`;
    if (viewMode === "classroom") return `${selectedEntity.building}-${selectedEntity.number}`;
    return "";
  }, [selectedEntity, viewMode]);

  const prefix = viewMode === "group" ? "g" : viewMode === "teacher" ? "t" : "r";

  const draftConflictGroupIds = useMemo(
    () => (viewMode === "group" && selId ? [selId] : []),
    [viewMode, selId],
  );
  const { data: draftConflicts } = useScheduleDraftConflicts(draftConflictGroupIds, semId);
  const activeDraftConflict = viewMode === "group" && selId ? draftConflicts?.get(selId) : undefined;

  const gridLessonCount = useMemo(() => {
    if (!selId) return 0;
    return [...cellMap.entries()]
      .filter(([k]) => k.startsWith(`${prefix}|${selId}|`))
      .reduce((acc, [, v]) => acc + v.length, 0);
  }, [cellMap, selId, prefix]);

  /* ─── DnD ─── */
  const handleDragStart = (e: DragStartEvent) => {
    const l = shown.find((x: any) => x.id === e.active.id);
    setActiveLesson(l ?? null);
    setCtxMenu(null);
  };

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveLesson(null);
    if (!e.over || !canEdit || viewMode !== "group") return;
    const lessonId = e.active.id as string;
    const parts = (e.over.id as string).split("|");
    const weekday = parts[2], slotId = parts[3];
    const l = shown.find((x: any) => x.id === lessonId);
    if (!l || (l.weekday === weekday && l.time_slot_id === slotId)) return;
    const { error } = await supabase.from("schedule_lessons")
      .update({ weekday: weekday as any, time_slot_id: slotId }).eq("id", lessonId);
    if (error) { toast.error(error.message); return; }
    toast.success("Дарс гузаронида шуд");
    void logAudit({ action: "schedule_lesson.moved", resource_type: "schedule_lesson", resource_id: lessonId, details: { semester_id: semId, weekday, time_slot_id: slotId } });
    qc.invalidateQueries({ queryKey: ["les-ws", semId] });
  };

  /* ─── Delete selected ─── */
  const deleteSelected = useCallback(async () => {
    if (!selected.size) return;
    const ids = [...selected];
    const { error } = await supabase.from("schedule_lessons").delete().in("id", ids);
    if (error) { toast.error(error.message); return; }
    toast.success(`${ids.length} дарс нест карда шуд`);
    void logAudit({ action: "schedule_lesson.bulk_deleted", resource_type: "schedule_lesson", details: { semester_id: semId, ids } });
    setSelected(new Set());
    qc.invalidateQueries({ queryKey: ["les-ws", semId] });
  }, [selected, semId, qc]);

  /* ─── Context menu handlers ─── */
  const ctxEdit      = () => { if (ctxMenu) { setEditing(ctxMenu.lesson); setCtxMenu(null); } };
  const ctxDuplicate = () => { if (ctxMenu) { setEditing({ ...ctxMenu.lesson, id: undefined }); setCtxMenu(null); } };
  const ctxDelete    = async () => {
    if (!ctxMenu) return;
    const id = ctxMenu.lesson.id;
    setCtxMenu(null);
    await supabase.from("schedule_lessons").delete().eq("id", id);
    toast.success("Дарс нест карда шуд");
    void logAudit({ action: "schedule_lesson.deleted", resource_type: "schedule_lesson", resource_id: id, details: { semester_id: semId } });
    qc.invalidateQueries({ queryKey: ["les-ws", semId] });
  };

  /* ─── Excel export ─── */
  const exportXlsx = () => {
    if (!selId || !(slots as any[]).length) { toast.error("Аввал объектро интихоб кунед"); return; }
    const header = ["Вақт", ...DAYS.map(d => DAY_FULL[d])];
    const rows = (slots as any[]).map((ts: any) => [
      `${ts.slot_number} · ${ts.start_time.slice(0,5)}`,
      ...DAYS.map(d => {
        const ls = cellMap.get(`${prefix}|${selId}|${d}|${ts.id}`) ?? [];
        return ls.map((l: any) => `${l.subject?.name_tg ?? "—"} (${KIND_LBL[l.lesson_kind]})`).join("; ");
      }),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, entityLabel || "Ҷадвал");
    XLSX.writeFile(wb, `Ҷадвал_${entityLabel || "export"}.xlsx`);
  };

  /* ─── Click outside context menu ─── */
  useEffect(() => {
    if (!ctxMenu) return;
    const fn = () => setCtxMenu(null);
    setTimeout(() => window.addEventListener("click", fn), 0);
    return () => window.removeEventListener("click", fn);
  }, [ctxMenu]);

  /* ═══════════════════════ RENDER ════════════════════════ */
  return (
    <>
      <style>{`
        @media print {
          @page { size: landscape; margin: 5mm; }
          .no-print { display: none !important; }
        }
        .drop-cell { transition: background 100ms ease; }
        .drop-cell:hover { background: hsl(var(--muted) / 0.25) !important; }
        .lesson-card { transition: box-shadow 120ms ease, transform 120ms ease; }
        .lesson-card:hover { box-shadow: var(--md-elev-2) !important; transform: translateY(-1px); }
        @keyframes fadeIn { from { opacity:0; transform:scale(0.96) translateY(-4px); } to { opacity:1; transform:scale(1) translateY(0); } }
      `}</style>

      <div
        ref={workspaceRef}
        className="-mx-4 md:-mx-7 -my-5 md:-my-7 no-print"
        style={{
          height: "calc(100vh - 56px)",
          display: "flex", flexDirection: "column",
          overflow: "hidden",
          background: "hsl(var(--background))",
        }}
        onClick={() => { setCtxMenu(null); setSelected(new Set()); }}
      >
        <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>

          {/* ══ TOOLBAR (40px) ══ */}
          <div
            className="flex items-center gap-1 px-2 flex-shrink-0 no-print"
            style={{
              height: 40,
              borderBottom: "1px solid hsl(var(--border))",
              background: "hsl(var(--card))",
              boxShadow: "var(--md-elev-1)",
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Sidebar toggle */}
            <Btn icon={sidebarOpen ? PanelLeftClose : PanelLeftOpen} onClick={() => setSidebarOpen(v => !v)} />
            <Sep />

            {/* Split view tabs */}
            <div className="flex items-center rounded-md overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              {([
                { mode: "group",     icon: Users,     label: "Гурӯҳ"     },
                { mode: "teacher",   icon: BookUser,  label: "Устод"     },
                { mode: "classroom", icon: Building2, label: "Аудитория" },
              ] as const).map((v, i) => (
                <button
                  key={v.mode}
                  onClick={() => setViewMode(v.mode)}
                  className="flex items-center gap-1.5 px-2.5 h-7 text-[11px] font-semibold transition-all"
                  style={{
                    background: viewMode === v.mode ? "hsl(var(--primary))" : "transparent",
                    color: viewMode === v.mode ? "hsl(var(--primary-foreground))" : "hsl(var(--muted-foreground))",
                    borderLeft: i > 0 ? "1px solid hsl(var(--border))" : "none",
                  }}
                >
                  <v.icon style={{ width: 12, height: 12 }} />{v.label}
                </button>
              ))}
            </div>
            <Sep />

            {/* Semester */}
            <Select value={semId} onValueChange={setSemId}>
              <SelectTrigger className="h-7 rounded-md text-[11px]" style={{ minWidth: 150, maxWidth: 200, flexShrink: 0 }}>
                <SelectValue placeholder="Семестр..." />
              </SelectTrigger>
              <SelectContent>
                {(semesters as any[]).map((s: any) => (
                  <SelectItem key={s.id} value={s.id} className="text-[11px]">
                    {s.academic_year} — {s.type}{s.is_current ? " ★" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Week type */}
            <div className="flex items-center rounded-md overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              {(["all", "weekly", "odd", "even"] as const).map((wt, i) => (
                <button key={wt} onClick={() => setWeekType(wt)}
                  className="h-7 px-2 text-[10.5px] font-semibold transition-all"
                  style={{
                    background: weekType === wt ? "hsl(var(--accent))" : "transparent",
                    color: weekType === wt ? "hsl(var(--accent-foreground))" : "hsl(var(--muted-foreground))",
                    borderLeft: i > 0 ? "1px solid hsl(var(--border))" : "none",
                    fontWeight: weekType === wt ? 700 : 500,
                  }}
                >
                  {wt === "all" ? "Ҳама" : wt === "weekly" ? "Доимӣ" : wt === "odd" ? "Тоқ" : "Ҷуфт"}
                </button>
              ))}
            </div>

            <div className="flex-1" />

            {/* Conflict badge */}
            {conflicts.size > 0 && (
              <button
                onClick={e => { e.stopPropagation(); setConflictOpen(v => !v); }}
                className="flex items-center gap-1 px-2 h-7 rounded-md transition-all"
                style={{
                  background: conflictOpen ? "hsl(0 84% 52% / 0.15)" : "hsl(0 84% 52% / 0.08)",
                  border: "1px solid hsl(0 84% 52% / 0.25)",
                }}
              >
                <AlertTriangle style={{ width: 12, height: 12, color: "hsl(0 84% 42%)" }} />
                <span style={{ fontSize: 10.5, fontWeight: 700, color: "hsl(0 84% 42%)" }}>
                  {conflicts.size} зиддият
                </span>
              </button>
            )}

            <Sep />

            {/* Print */}
            <Btn icon={Printer} onClick={() => window.print()} title="Чоп (Ctrl+P)" />
            {/* Export */}
            <Btn icon={Download} onClick={exportXlsx} title="Excel-га юкла" />
            {/* Delete selected */}
            {selected.size > 0 && canEdit && (
              <Btn icon={Trash2} onClick={deleteSelected} title="Нест кун (Delete)"
                color="hsl(0 84% 44%)" />
            )}
            {/* Add */}
            {canEdit && (
              <button
                onClick={e => { e.stopPropagation(); setEditing({}); }}
                className="flex items-center gap-1 px-2.5 h-7 rounded-md text-[11px] font-semibold transition-all"
                style={{
                  background: "hsl(var(--primary))",
                  color: "hsl(var(--primary-foreground))",
                }}
              >
                <Plus style={{ width: 12, height: 12 }} />Дарс
              </button>
            )}
            <Sep />

            {/* Zoom */}
            <Btn icon={ZoomOut} onClick={() => setZoomIdx(i => Math.max(0, i - 1))} disabled={zoomIdx === 0} />
            <span style={{ fontSize: 10.5, fontWeight: 700, color: "hsl(var(--muted-foreground))", minWidth: 32, textAlign: "center" }}>
              {Math.round(zoom * 100)}%
            </span>
            <Btn icon={ZoomIn} onClick={() => setZoomIdx(i => Math.min(ZOOMS.length - 1, i + 1))} disabled={zoomIdx === ZOOMS.length - 1} />
            <Btn icon={fullscreen ? Minimize2 : Maximize2} onClick={toggleFull} />
          </div>

          {/* ══ BODY ══ */}
          <div className="flex flex-1 overflow-hidden">

            {/* ── Left sidebar ── */}
            {sidebarOpen && (
              <aside
                className="flex flex-col flex-shrink-0 no-print"
                style={{
                  width: 196,
                  borderRight: "1px solid hsl(var(--border))",
                  background: "hsl(var(--card))",
                  overflow: "hidden",
                }}
                onClick={e => e.stopPropagation()}
              >
                {/* Search */}
                <div className="px-2 py-2 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 pointer-events-none"
                      style={{ color: "hsl(var(--muted-foreground))" }} />
                    <Input value={sideSearch} onChange={e => setSideSearch(e.target.value)}
                      placeholder={viewMode === "group" ? "Гурӯҳ..." : viewMode === "teacher" ? "Устод..." : "Аудитория..."}
                      className="h-7 pl-6 text-[11px] rounded-md" />
                  </div>
                </div>

                {/* List */}
                <div className="flex-1 overflow-y-auto">
                  {isLoading
                    ? <div className="flex justify-center py-6"><Loader2 className="h-4 w-4 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
                    : viewMode === "group"
                      ? <GroupTree tree={facultyTree} selectedId={selId} expandedFacs={expandedFacs}
                          onToggleFac={id => setExpandedFacs(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; })}
                          onSelect={id => setSelectedIds(p => ({ ...p, group: id }))}
                          cellMap={cellMap} conflicts={conflicts} />
                      : <FlatList items={sidebarItems} viewMode={viewMode} selectedId={selId}
                          onSelect={id => setSelectedIds(p => ({ ...p, [viewMode]: id }))}
                          cellMap={cellMap} prefix={viewMode === "teacher" ? "t" : "r"} />
                  }
                </div>
              </aside>
            )}

            {/* ── Timetable ── */}
            <div className="flex-1 overflow-auto" style={{ background: "hsl(var(--background))" }}>
              {activeDraftConflict && (
                <div className="p-2 no-print">
                  <ScheduleDraftConflictBanner conflict={activeDraftConflict} />
                </div>
              )}
              {isLoading ? (
                <div className="flex items-center justify-center h-full gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Бор мешавад...</span>
                </div>
              ) : selId ? (
                <Grid
                  prefix={prefix} entityId={selId}
                  slots={slots as any[]} cellMap={cellMap}
                  conflicts={conflicts} selected={selected} setSelected={setSelected}
                  canEdit={canEdit && viewMode === "group"}
                  onEdit={setEditing} onCtxMenu={setCtxMenu}
                  activeLesson={activeLesson} cellMinH={cellMinH}
                  viewMode={viewMode}
                />
              ) : (
                <div className="flex items-center justify-center h-full flex-col gap-2">
                  <Users style={{ width: 40, height: 40, color: "hsl(var(--muted-foreground)/0.3)" }} />
                  <span className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхат бор мешавад...</span>
                </div>
              )}
            </div>

            {/* ── Conflict panel ── */}
            {conflictOpen && conflictDetails.length > 0 && (
              <aside
                className="flex flex-col flex-shrink-0 no-print"
                style={{
                  width: 230,
                  borderLeft: "1px solid hsl(var(--border))",
                  background: "hsl(var(--card))",
                  overflow: "hidden",
                }}
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-3 py-2.5 flex-shrink-0"
                  style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle style={{ width: 13, height: 13, color: "hsl(0 84% 42%)" }} />
                    <span className="text-[12px] font-bold" style={{ color: "hsl(0 84% 42%)" }}>
                      Зиддиятҳо ({conflictDetails.length})
                    </span>
                  </div>
                  <button onClick={() => setConflictOpen(false)}
                    className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-[hsl(var(--accent))]">
                    <X style={{ width: 12, height: 12, color: "hsl(var(--muted-foreground))" }} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto py-1.5 space-y-1.5 px-2">
                  {conflictDetails.map((c, i) => (
                    <div key={i} className="rounded-lg p-2.5"
                      style={{ background: "hsl(0 84% 52% / 0.06)", border: "1px solid hsl(0 84% 52% / 0.15)" }}>
                      <div className="flex items-center gap-1 mb-1.5">
                        {c.type === "teacher" ? <UserCheck style={{ width: 10, height: 10, color: "hsl(0 84% 42%)" }} /> : <MapPin style={{ width: 10, height: 10, color: "hsl(0 84% 42%)" }} />}
                        <span className="text-[10px] font-bold" style={{ color: "hsl(0 84% 42%)" }}>{c.label}</span>
                      </div>
                      {c.lessons.map((l: any) => (
                        <div key={l.id} className="text-[10px] mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {DAY_FULL[l.weekday as Day]}, {l.subject?.name_tg?.slice(0, 20)}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </aside>
            )}
          </div>

          {/* ══ STATUS BAR (28px) ══ */}
          <div
            className="flex items-center px-3 gap-3 flex-shrink-0 no-print"
            style={{
              height: 28,
              borderTop: "1px solid hsl(var(--border))",
              background: "hsl(var(--card))",
              fontSize: 10.5,
            }}
            onClick={e => e.stopPropagation()}
          >
            <span style={{ fontWeight: 600, color: "hsl(var(--foreground))" }}>
              {entityLabel || "—"}
            </span>
            <span style={{ color: "hsl(var(--muted-foreground))" }}>·</span>
            <span style={{ color: "hsl(var(--muted-foreground))" }}>{gridLessonCount} дарс</span>
            {selected.size > 0 && (
              <>
                <span style={{ color: "hsl(var(--muted-foreground))" }}>·</span>
                <span style={{ color: "hsl(221 83% 44%)", fontWeight: 600 }}>{selected.size} интихоб шуд</span>
              </>
            )}
            <div className="flex-1" />
            {conflicts.size > 0 && (
              <span style={{ color: "hsl(0 84% 42%)", fontWeight: 700 }}>{conflicts.size} зиддият</span>
            )}
            <span style={{ color: "hsl(var(--muted-foreground)/0.6)" }}>
              Esc = тоза · Del = нест · Click+Ctrl = интихоб
            </span>
          </div>

          <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.3,0,0,1)" }}>
            {activeLesson && <CardOverlay lesson={activeLesson} />}
          </DragOverlay>
        </DndContext>
      </div>

      {/* ── Context menu ── */}
      {ctxMenu && (
        <div
          style={{
            position: "fixed", zIndex: 9999,
            left: ctxMenu.x, top: ctxMenu.y,
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: 10,
            boxShadow: "var(--md-elev-3)",
            minWidth: 160, padding: "4px",
            animation: "fadeIn 80ms ease",
          }}
          onClick={e => e.stopPropagation()}
        >
          <CtxItem icon={Edit2}  label="Таҳрир кун"  onClick={ctxEdit} />
          <CtxItem icon={Copy}   label="Такрор кун"  onClick={ctxDuplicate} />
          <div style={{ height: 1, margin: "3px 6px", background: "hsl(var(--border))" }} />
          <CtxItem icon={Trash2} label="Нест кун" onClick={ctxDelete} danger />
        </div>
      )}

      {/* ── Lesson dialog ── */}
      {editing !== null && (
        <LessonDialog
          editing={editing} semId={semId}
          subjects={subjects as any[]} teachers={teachers as any[]}
          rooms={rooms as any[]} groups={groups as any[]} slots={slots as any[]}
          onClose={() => setEditing(null)} refetch={refetch}
        />
      )}
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* TOOLBAR HELPERS                                                    */
/* ══════════════════════════════════════════════════════════════════ */
function Btn({ icon: Icon, onClick, title, disabled, color }: {
  icon: any; onClick?: () => void; title?: string; disabled?: boolean; color?: string;
}) {
  return (
    <button
      onClick={e => { e.stopPropagation(); onClick?.(); }}
      disabled={disabled}
      title={title}
      className="h-7 w-7 rounded-md flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))] disabled:opacity-40"
    >
      <Icon style={{ width: 14, height: 14, color: color ?? "hsl(var(--muted-foreground))" }} />
    </button>
  );
}
function Sep() {
  return <div style={{ width: 1, height: 18, background: "hsl(var(--border))", flexShrink: 0, margin: "0 2px" }} />;
}
function CtxItem({ icon: Icon, label, onClick, danger }: { icon: any; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-md text-[12px] transition-colors hover:bg-[hsl(var(--accent))]"
      style={{ color: danger ? "hsl(0 84% 44%)" : "hsl(var(--foreground))" }}>
      <Icon style={{ width: 12, height: 12 }} />{label}
    </button>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* SIDEBAR: Group tree                                                */
/* ══════════════════════════════════════════════════════════════════ */
function GroupTree({ tree, selectedId, expandedFacs, onToggleFac, onSelect, cellMap, conflicts }: {
  tree: any[]; selectedId: string | null;
  expandedFacs: Set<string>; onToggleFac: (id: string) => void;
  onSelect: (id: string) => void;
  cellMap: Map<string, any[]>; conflicts: Set<string>;
}) {
  return (
    <div className="py-1">
      {tree.map((fac: any) => {
        const exp = expandedFacs.has(fac.id);
        return (
          <div key={fac.id}>
            <button onClick={() => onToggleFac(fac.id)}
              className="w-full flex items-center gap-1.5 px-2 py-1.5 text-left hover:bg-[hsl(var(--accent)/0.5)] transition-colors">
              {exp ? <ChevronDown style={{ width: 11, height: 11, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                   : <ChevronRight style={{ width: 11, height: 11, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />}
              <span className="text-[11px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                {fac.name_tg}
              </span>
            </button>
            {exp && fac.courses.map((c: any) => (
              <div key={c.course}>
                <div className="px-5 py-0.5">
                  <span className="text-[9.5px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {c.course}-курс
                  </span>
                </div>
                {c.groups.map((g: any) => {
                  const cnt = [...cellMap.entries()].filter(([k]) => k.startsWith(`g|${g.id}|`)).reduce((a, [, v]) => a + v.length, 0);
                  const hasConflict = [...cellMap.entries()].filter(([k]) => k.startsWith(`g|${g.id}|`)).some(([, v]) => v.some((l: any) => conflicts.has(l.id)));
                  const isSel = g.id === selectedId;
                  return (
                    <button key={g.id} onClick={() => onSelect(g.id)}
                      className="w-full flex items-center gap-1.5 px-3 py-1.5 text-left transition-all"
                      style={{
                        background: isSel ? "hsl(var(--primary)/0.1)" : "transparent",
                        borderLeft: isSel ? "2px solid hsl(var(--primary))" : "2px solid transparent",
                      }}>
                      <Users style={{ width: 11, height: 11, flexShrink: 0, color: isSel ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))" }} />
                      <span className="flex-1 text-[11.5px] font-medium truncate"
                        style={{ color: isSel ? "hsl(var(--primary))" : "hsl(var(--foreground))" }}>
                        {g.name}
                      </span>
                      {hasConflict && <AlertTriangle style={{ width: 9, height: 9, color: "hsl(0 84% 44%)", flexShrink: 0 }} />}
                      {cnt > 0 && (
                        <span className="text-[9.5px] font-bold px-1 rounded"
                          style={{ background: isSel ? "hsl(var(--primary)/0.15)" : "hsl(var(--muted)/0.5)", color: isSel ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))" }}>
                          {cnt}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/* ── Sidebar: flat list (teacher / classroom) ── */
function FlatList({ items, viewMode, selectedId, onSelect, cellMap, prefix }: {
  items: any[]; viewMode: ViewMode; selectedId: string | null;
  onSelect: (id: string) => void; cellMap: Map<string, any[]>; prefix: string;
}) {
  const getId = (item: any) => viewMode === "teacher" ? item.user_id : item.id;
  const getLabel = (item: any) => viewMode === "teacher"
    ? `${item.last_name} ${item.first_name}`
    : `${item.building}-${item.number}`;

  return (
    <div className="py-1">
      {items.map((item: any) => {
        const id = getId(item);
        const isSel = id === selectedId;
        const cnt = [...cellMap.entries()].filter(([k]) => k.startsWith(`${prefix}|${id}|`)).reduce((a, [, v]) => a + v.length, 0);
        return (
          <button key={id} onClick={() => onSelect(id)}
            className="w-full flex items-center gap-1.5 px-3 py-1.5 text-left transition-all"
            style={{
              background: isSel ? "hsl(var(--primary)/0.1)" : "transparent",
              borderLeft: isSel ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            }}>
            <span className="flex-1 text-[11.5px] font-medium truncate"
              style={{ color: isSel ? "hsl(var(--primary))" : "hsl(var(--foreground))" }}>
              {getLabel(item)}
            </span>
            {cnt > 0 && (
              <span className="text-[9.5px] font-bold px-1 rounded"
                style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--muted-foreground))" }}>
                {cnt}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* TIMETABLE GRID                                                     */
/* ══════════════════════════════════════════════════════════════════ */
function Grid({ prefix, entityId, slots, cellMap, conflicts, selected, setSelected,
  canEdit, onEdit, onCtxMenu, activeLesson, cellMinH, viewMode }: {
  prefix: string; entityId: string; slots: any[];
  cellMap: Map<string, any[]>; conflicts: Set<string>;
  selected: Set<string>; setSelected: (s: Set<string>) => void;
  canEdit: boolean; onEdit: (l: any) => void;
  onCtxMenu: (m: any) => void;
  activeLesson: any; cellMinH: number; viewMode: ViewMode;
}) {
  return (
    <div style={{ minWidth: 800 }}>
      {/* Days header — sticky */}
      <div style={{ display: "grid", gridTemplateColumns: "72px repeat(6, 1fr)", position: "sticky", top: 0, zIndex: 20, background: "hsl(var(--card))", borderBottom: "2px solid hsl(var(--primary)/0.2)", boxShadow: "var(--md-elev-1)" }}>
        {/* Top-left corner */}
        <div style={{ padding: "10px 8px", textAlign: "center", borderRight: "1px solid hsl(var(--border))" }}>
          <span style={{ fontSize: 9.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "hsl(var(--muted-foreground))" }}>Вақт</span>
        </div>
        {DAYS.map(d => (
          <div key={d} style={{
            padding: "10px 6px", textAlign: "center",
            borderLeft: "1px solid hsl(var(--border))",
            fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))",
          }}>
            {DAY_FULL[d]}
          </div>
        ))}
      </div>

      {/* Rows */}
      {slots.map((ts: any, idx: number) => (
        <div key={ts.id} style={{
          display: "grid", gridTemplateColumns: "72px repeat(6, 1fr)",
          borderBottom: idx < slots.length - 1 ? "1px solid hsl(var(--border))" : "none",
          minHeight: cellMinH,
        }}>
          {/* Time column — sticky left */}
          <div style={{
            position: "sticky", left: 0, zIndex: 5,
            background: "hsl(var(--card))",
            borderRight: "1px solid hsl(var(--border))",
            display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", padding: "8px 4px",
          }}>
            <div style={{
              width: 24, height: 24, borderRadius: 6,
              background: "hsl(var(--primary)/0.1)",
              display: "flex", alignItems: "center", justifyContent: "center",
              marginBottom: 4,
            }}>
              <span style={{ fontSize: 11, fontWeight: 900, color: "hsl(var(--primary))" }}>{ts.slot_number}</span>
            </div>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{ts.start_time.slice(0,5)}</span>
            <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{ts.end_time.slice(0,5)}</span>
          </div>

          {DAYS.map(d => {
            const cellId = `${prefix}|${entityId}|${d}|${ts.id}`;
            const lessons = cellMap.get(cellId) ?? [];
            return (
              <DropCell
                key={d} id={cellId} lessons={lessons}
                conflicts={conflicts} selected={selected} setSelected={setSelected}
                canEdit={canEdit} onEdit={onEdit} onCtxMenu={onCtxMenu}
                activeLesson={activeLesson} cellMap={cellMap} cellMinH={cellMinH}
                viewMode={viewMode}
              />
            );
          })}
        </div>
      ))}

      <div style={{ height: 48 }} />
    </div>
  );
}

/* ── Droppable cell ── */
function DropCell({ id, lessons, conflicts, selected, setSelected,
  canEdit, onEdit, onCtxMenu, activeLesson, cellMap, cellMinH, viewMode }: {
  id: string; lessons: any[]; conflicts: Set<string>;
  selected: Set<string>; setSelected: (s: Set<string>) => void;
  canEdit: boolean; onEdit: (l: any) => void; onCtxMenu: (m: any) => void;
  activeLesson: any; cellMap: Map<string, any[]>; cellMinH: number;
  viewMode: ViewMode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });

  const wouldConflict = useMemo(() => {
    if (!activeLesson || !isOver) return false;
    const parts = id.split("|");
    const day = parts[2], slot = parts[3];
    if (activeLesson.teacher_id) {
      const tk = `t|${activeLesson.teacher_id}|${day}|${slot}`;
      const ex = cellMap.get(tk) ?? [];
      if (ex.some((l: any) => l.id !== activeLesson.id)) return true;
    }
    if (activeLesson.classroom_id) {
      const rk = `r|${activeLesson.classroom_id}|${day}|${slot}`;
      const ex = cellMap.get(rk) ?? [];
      if (ex.some((l: any) => l.id !== activeLesson.id)) return true;
    }
    return false;
  }, [activeLesson, isOver, id, cellMap]);

  const bg = wouldConflict
    ? "hsl(0 84% 52% / 0.09)"
    : isOver
      ? "hsl(var(--primary)/0.06)"
      : "transparent";

  return (
    <div
      ref={setNodeRef}
      className="drop-cell"
      style={{
        borderLeft: "1px solid hsl(var(--border))",
        padding: 3,
        minHeight: cellMinH,
        background: bg,
        outline: wouldConflict ? "1.5px inset hsl(0 84% 52% / 0.4)" : undefined,
        display: "flex", flexDirection: "column", gap: 3,
        position: "relative",
      }}
    >
      {lessons.map((l: any) => (
        <LCard
          key={l.id} lesson={l}
          hasConflict={conflicts.has(l.id)}
          isSelected={selected.has(l.id)}
          canEdit={canEdit}
          onEdit={onEdit}
          onCtxMenu={onCtxMenu}
          onSelect={(id, e) => {
            e.stopPropagation();
            setSelected((() => {
              const next = new Set(selected);
              if (e.ctrlKey || e.metaKey) {
                next.has(id) ? next.delete(id) : next.add(id);
              } else {
                if (next.has(id) && next.size === 1) { next.clear(); }
                else { next.clear(); next.add(id); }
              }
              return next;
            })());
          }}
          viewMode={viewMode}
        />
      ))}

      {isOver && !wouldConflict && lessons.length === 0 && (
        <div style={{
          flex: 1, minHeight: cellMinH - 12,
          border: "2px dashed hsl(var(--primary)/0.3)",
          borderRadius: 8, display: "flex",
          alignItems: "center", justifyContent: "center",
        }}>
          <Plus style={{ width: 14, height: 14, color: "hsl(var(--primary)/0.4)" }} />
        </div>
      )}

      {isOver && wouldConflict && (
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          pointerEvents: "none",
        }}>
          <AlertTriangle style={{ width: 20, height: 20, color: "hsl(0 84% 44% / 0.6)" }} />
        </div>
      )}
    </div>
  );
}

/* ── Lesson card (draggable, aSc style) ── */
function LCard({ lesson, hasConflict, isSelected, canEdit, onEdit, onCtxMenu, onSelect, viewMode }: {
  lesson: any; hasConflict: boolean; isSelected: boolean;
  canEdit: boolean; onEdit: (l: any) => void;
  onCtxMenu: (m: any) => void;
  onSelect: (id: string, e: React.MouseEvent) => void;
  viewMode: ViewMode;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lesson.id, data: { lesson },
    disabled: !canEdit,
  });
  const p = pal(lesson.lesson_kind);
  const Icon = p.icon;

  const line2 = useMemo(() => {
    if (viewMode === "teacher") return lesson.group?.name;
    if (viewMode === "classroom") return lesson.group?.name;
    return lesson.teacher ? `${lesson.teacher.last_name} ${lesson.teacher.first_name?.[0] ?? ""}.` : null;
  }, [lesson, viewMode]);

  const line3 = useMemo(() => {
    if (viewMode === "teacher") return lesson.classroom ? `${lesson.classroom.building}-${lesson.classroom.number}` : null;
    if (viewMode === "classroom") return lesson.teacher ? `${lesson.teacher.last_name} ${lesson.teacher.first_name?.[0] ?? ""}.` : null;
    return lesson.classroom ? `${lesson.classroom.building}-${lesson.classroom.number}` : null;
  }, [lesson, viewMode]);

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className="lesson-card"
      onClick={e => { e.stopPropagation(); onSelect(lesson.id, e); }}
      onDoubleClick={e => { e.stopPropagation(); if (canEdit) onEdit(lesson); }}
      onContextMenu={e => { e.preventDefault(); e.stopPropagation(); if (canEdit) onCtxMenu({ x: e.clientX, y: e.clientY, lesson }); }}
      style={{
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.15 : 1,
        background: hasConflict ? "hsl(0 84% 52% / 0.07)" : p.bg,
        borderLeft: `3px solid ${hasConflict ? "hsl(0 84% 52%)" : p.bar}`,
        borderRadius: 8,
        padding: "6px 8px 7px",
        cursor: canEdit ? (isDragging ? "grabbing" : "grab") : "default",
        boxShadow: isSelected
          ? `0 0 0 2px hsl(var(--primary)), var(--md-elev-1)`
          : hasConflict
            ? `0 0 0 1px hsl(0 84% 52% / 0.3), var(--md-elev-1)`
            : "var(--md-elev-1)",
        outline: "none",
        touchAction: "none",
        userSelect: "none",
        position: "relative",
        transition: "opacity 150ms ease, box-shadow 120ms ease",
      }}
    >
      {/* Type badge */}
      <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 4 }}>
        <Icon style={{ width: 9, height: 9, color: hasConflict ? "hsl(0 84% 42%)" : p.color, flexShrink: 0 }} />
        <span style={{
          fontSize: 8.5, fontWeight: 800, textTransform: "uppercase",
          letterSpacing: "0.07em",
          color: hasConflict ? "hsl(0 84% 42%)" : p.color,
        }}>
          {KIND_LBL[lesson.lesson_kind]}
          {lesson.week_type !== "weekly" ? ` · ${lesson.week_type === "odd" ? "ТОҚ" : "ҶУФТ"}` : ""}
        </span>
        {hasConflict && (
          <AlertTriangle style={{ width: 9, height: 9, color: "hsl(0 84% 42%)", marginLeft: "auto" }} />
        )}
      </div>

      {/* Subject — large */}
      <p style={{
        fontSize: 12, fontWeight: 700, lineHeight: 1.25,
        color: "hsl(var(--foreground))",
        marginBottom: 5,
        overflow: "hidden", display: "-webkit-box",
        WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
      }}>
        {lesson.subject?.name_tg ?? "—"}
      </p>

      {/* Teacher / Group — small */}
      {line2 && (
        <div style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 10, color: "hsl(var(--muted-foreground))", marginBottom: 2 }}>
          <UserCheck style={{ width: 8.5, height: 8.5, flexShrink: 0 }} />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{line2}</span>
        </div>
      )}

      {/* Room — small */}
      {line3 && (
        <div style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
          <MapPin style={{ width: 8.5, height: 8.5, flexShrink: 0 }} />
          <span>{line3}</span>
        </div>
      )}
    </div>
  );
}

/* ── Drag overlay ── */
function CardOverlay({ lesson }: { lesson: any }) {
  const p = pal(lesson.lesson_kind);
  const Icon = p.icon;
  return (
    <div style={{
      background: p.bg, borderLeft: `3px solid ${p.bar}`, borderRadius: 8,
      padding: "6px 8px 7px", boxShadow: "var(--md-elev-4)",
      width: 160, cursor: "grabbing", opacity: 0.96,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 3, marginBottom: 4 }}>
        <Icon style={{ width: 9, height: 9, color: p.color }} />
        <span style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", color: p.color }}>
          {KIND_LBL[lesson.lesson_kind]}
        </span>
      </div>
      <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", lineHeight: 1.25 }}>
        {lesson.subject?.name_tg ?? "—"}
      </p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* LESSON DIALOG                                                      */
/* ══════════════════════════════════════════════════════════════════ */
function LessonDialog({ editing, semId, subjects, teachers, rooms, groups, slots, onClose, refetch }: any) {
  const isEdit = !!editing.id;
  const [form, setForm] = useState({
    weekday:      editing.weekday      ?? "mon",
    time_slot_id: editing.time_slot_id ?? "",
    subject_id:   editing.subject_id   ?? "",
    teacher_id:   editing.teacher_id   ?? "",
    classroom_id: editing.classroom_id ?? "",
    group_id:     editing.group_id     ?? "",
    lesson_kind:  editing.lesson_kind  ?? "lecture",
    week_type:    editing.week_type    ?? "weekly",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string) => (v: string) => setForm(p => ({ ...p, [k]: v }));

  const save = async () => {
    if (!form.subject_id || !form.teacher_id || !form.group_id || !form.time_slot_id) {
      toast.error("Ҳамаи майдонҳои зарурӣро пур кунед"); return;
    }
    setSaving(true);
    const payload = { ...form, semester_id: semId };
    const { error } = isEdit
      ? await supabase.from("schedule_lessons").update(payload).eq("id", editing.id)
      : await supabase.from("schedule_lessons").insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(isEdit ? "Навсозӣ шуд" : "Дарс илова шуд");
    void logAudit({ action: isEdit ? "schedule_lesson.updated" : "schedule_lesson.created", resource_type: "schedule_lesson", resource_id: editing.id, details: { semester_id: semId, group_id: form.group_id, weekday: form.weekday, time_slot_id: form.time_slot_id } });
    refetch(); onClose();
  };

  const del = async () => {
    if (!editing.id) return;
    setSaving(true);
    await supabase.from("schedule_lessons").delete().eq("id", editing.id);
    setSaving(false);
    toast.success("Нест карда шуд");
    void logAudit({ action: "schedule_lesson.deleted", resource_type: "schedule_lesson", resource_id: editing.id, details: { semester_id: semId } });
    refetch(); onClose();
  };

  const FIELDS = [
    { label: "Рӯзи ҳафта", key: "weekday", options: DAYS.map(d => ({ id: d, label: DAY_FULL[d] })) },
    { label: "Вақти дарс", key: "time_slot_id", options: slots.map((s: any) => ({ id: s.id, label: `${s.slot_number}-дарс · ${s.start_time.slice(0,5)}–${s.end_time.slice(0,5)}` })) },
    { label: "Гурӯҳ",      key: "group_id",     options: groups.map((g: any) => ({ id: g.id, label: g.name })) },
    { label: "Фан",        key: "subject_id",   options: subjects.map((s: any) => ({ id: s.id, label: s.name_tg })) },
    { label: "Устод",      key: "teacher_id",   options: teachers.map((t: any) => ({ id: t.user_id, label: `${t.last_name} ${t.first_name}` })) },
    { label: "Аудитория (ихтиёрӣ)", key: "classroom_id", options: rooms.map((r: any) => ({ id: r.id, label: `${r.building}-${r.number}${r.capacity ? ` · ${r.capacity} ҷ.` : ""}` })) },
  ];

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden" style={{ background: "hsl(var(--card))" }}>
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {isEdit ? "Дарсро таҳрир кун" : "Дарси нав"}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-4 space-y-3 max-h-[65vh] overflow-y-auto">
          {FIELDS.map(row => (
            <DRow key={row.key} label={row.label}>
              <Select value={(form as any)[row.key] ?? ""} onValueChange={set(row.key)}>
                <SelectTrigger className="h-9 rounded-xl text-[12px]">
                  <SelectValue placeholder="Интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="max-h-52">
                  {row.options.map((o: any) => (
                    <SelectItem key={o.id} value={o.id} className="text-[12px]">{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DRow>
          ))}

          <div className="grid grid-cols-2 gap-3">
            <DRow label="Навъи дарс">
              <Select value={form.lesson_kind} onValueChange={set("lesson_kind")}>
                <SelectTrigger className="h-9 rounded-xl text-[12px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(KIND_LBL).map(([k, l]) => (
                    <SelectItem key={k} value={k} className="text-[12px]">{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DRow>
            <DRow label="Ҳафтагӣ">
              <Select value={form.week_type} onValueChange={set("week_type")}>
                <SelectTrigger className="h-9 rounded-xl text-[12px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly" className="text-[12px]">Ҳар ҳафта</SelectItem>
                  <SelectItem value="odd"    className="text-[12px]">Тоқ</SelectItem>
                  <SelectItem value="even"   className="text-[12px]">Ҷуфт</SelectItem>
                </SelectContent>
              </Select>
            </DRow>
          </div>
        </div>

        <DialogFooter className="px-6 pb-5 pt-1 flex items-center gap-2">
          {isEdit && (
            <button onClick={del} disabled={saving}
              className="mr-auto px-3 h-9 rounded-xl text-[12px] font-semibold transition-colors hover:bg-[hsl(0_84%_52%/0.1)]"
              style={{ color: "hsl(0 84% 44%)", border: "1px solid hsl(0 84% 52% / 0.3)" }}>
              Нест кун
            </button>
          )}
          <button onClick={onClose} disabled={saving}
            className="px-3 h-9 rounded-xl text-[12px] font-semibold transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
            Бекор
          </button>
          <button onClick={save} disabled={saving}
            className="px-4 h-9 rounded-xl text-[12px] font-semibold min-w-[100px] flex items-center justify-center gap-1.5"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
            {saving ? <Loader2 style={{ width: 13, height: 13, animation: "spin 1s linear infinite" }} /> : isEdit ? "Захира кун" : "Илова кун"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DRow({ label, children }: { label: string; children: any }) {
  return (
    <div className="space-y-1">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide"
        style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
      {children}
    </div>
  );
}
