import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subMonths, addMonths, differenceInDays, eachDayOfInterval, startOfMonth, endOfMonth } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import {
  BookOpen, Users, CheckCircle2, AlertCircle, Clock3,
  ChevronDown, ChevronRight, ChevronLeft, Search, Eye, Bell,
  FileSpreadsheet, RefreshCw, X, Filter, BarChart3,
  BookUser, Building2, TrendingDown, AlertTriangle, GraduationCap,
  UserCheck, UserX, Timer, CalendarDays, TrendingUp, Percent,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import * as XLSX from "xlsx";

/* ─── Ҳолатҳо ─── */
type JStatus = "active" | "slow" | "empty" | "no_schedule";
type ViewMode = "group" | "teacher" | "problem";

const STATUS_CFG: Record<JStatus, { label: string; color: string; bg: string; icon: any }> = {
  active:      { label: "Фаъол",     color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.1)", icon: CheckCircle2 },
  slow:        { label: "Суст",      color: "hsl(38 92% 32%)",  bg: "hsl(45 93% 47% / 0.1)",  icon: Clock3       },
  empty:       { label: "Холӣ",      color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.1)",   icon: AlertCircle  },
  no_schedule: { label: "Ҷадвал нест", color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted)/0.4)", icon: AlertTriangle },
};

const WEEKDAY_IDX = ["sun","mon","tue","wed","thu","fri","sat"] as const;

/* ══════════════════════════════════════════════════════════════════ */
export default function SuperAdminJournalPage() {
  /* ─── State ─── */
  const [semId,       setSemId]       = useState("");
  const [viewMode,    setViewMode]    = useState<ViewMode>("group");
  const [search,      setSearch]      = useState("");
  const [filterFac,   setFilterFac]   = useState("all");
  const [filterGrp,   setFilterGrp]   = useState("all");
  const [filterTch,   setFilterTch]   = useState("all");
  const [filterSub,   setFilterSub]   = useState("all");
  const [filterStatus,setFilterStatus]= useState<JStatus | "all">("all");
  const [expanded,    setExpanded]    = useState<Set<string>>(new Set());
  const [openJournal, setOpenJournal] = useState<any | null>(null);
  const [monthDate,   setMonthDate]   = useState(new Date());
  const [filtersOpen, setFiltersOpen] = useState(false);

  /* ─── Queries ─── */
  const { data: semesters = [] } = useQuery({
    queryKey: ["jcc-sems"],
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
    queryKey: ["jcc-fac"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["jcc-grp"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, course, faculty_id").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["jcc-sub"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["jcc-tch"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").order("last_name");
      return data ?? [];
    },
  });

  const { data: loads = [], isLoading: loadsLoading, refetch } = useQuery({
    queryKey: ["jcc-loads", semId],
    enabled: !!semId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, teacher_id, subject_id, group_id, lecture_hours, seminar_hours, lab_hours")
        .eq("semester_id", semId)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: schedLessons = [] } = useQuery({
    queryKey: ["jcc-sched", semId],
    enabled: !!semId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, group_id, subject_id, teacher_id, weekday")
        .eq("semester_id", semId);
      return data ?? [];
    },
  });

  const schedIds = useMemo(() => (schedLessons as any[]).map((s: any) => s.id), [schedLessons]);

  const { data: instances = [], isLoading: instLoading } = useQuery({
    queryKey: ["jcc-inst", semId],
    enabled: schedIds.length > 0,
    queryFn: async () => {
      const CHUNK = 200;
      const all: any[] = [];
      for (let i = 0; i < schedIds.length; i += CHUNK) {
        const chunk = schedIds.slice(i, i + CHUNK);
        const { data } = await supabase
          .from("lesson_instances")
          .select("id, schedule_lesson_id, lesson_date")
          .in("schedule_lesson_id", chunk)
          .order("lesson_date", { ascending: false });
        all.push(...(data ?? []));
      }
      return all;
    },
  });

  /* ─── Enriched journals ─── */
  const subjMap  = useMemo(() => new Map((subjects  as any[]).map((s: any) => [s.id,      s])), [subjects]);
  const grpMap   = useMemo(() => new Map((groups    as any[]).map((g: any) => [g.id,      g])), [groups]);
  const tchMap   = useMemo(() => new Map((teachers  as any[]).map((t: any) => [t.user_id, t])), [teachers]);
  const facMap   = useMemo(() => new Map((faculties as any[]).map((f: any) => [f.id,      f])), [faculties]);

  const schedByLoad = useMemo(() => {
    const m = new Map<string, any[]>();
    (schedLessons as any[]).forEach((sl: any) => {
      const key = `${sl.group_id}|${sl.subject_id}|${sl.teacher_id}`;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(sl);
    });
    return m;
  }, [schedLessons]);

  const instBySchedId = useMemo(() => {
    const m = new Map<string, any[]>();
    (instances as any[]).forEach((inst: any) => {
      if (!m.has(inst.schedule_lesson_id)) m.set(inst.schedule_lesson_id, []);
      m.get(inst.schedule_lesson_id)!.push(inst);
    });
    return m;
  }, [instances]);

  const today = useMemo(() => new Date(), []);

  const journals = useMemo(() => {
    return (loads as any[]).map((load: any) => {
      const subject   = subjMap.get(load.subject_id);
      const group     = grpMap.get(load.group_id);
      const teacher   = tchMap.get(load.teacher_id);
      const faculty   = group ? facMap.get(group.faculty_id) : null;

      const key = `${load.group_id}|${load.subject_id}|${load.teacher_id}`;
      const slList = schedByLoad.get(key) ?? [];

      const allInst = slList.flatMap((sl: any) => instBySchedId.get(sl.id) ?? []);
      const instanceCount = allInst.length;

      const lastDate = allInst.length
        ? allInst.sort((a: any, b: any) => b.lesson_date.localeCompare(a.lesson_date))[0]?.lesson_date
        : null;

      const daysSince = lastDate
        ? differenceInDays(today, new Date(lastDate))
        : Infinity;

      let status: JStatus;
      if (slList.length === 0) status = "no_schedule";
      else if (instanceCount === 0) status = "empty";
      else if (daysSince > 14) status = "slow";
      else status = "active";

      return {
        id: load.id,
        teacher_id: load.teacher_id,
        subject_id: load.subject_id,
        group_id: load.group_id,
        subject,
        group,
        teacher,
        faculty,
        instanceCount,
        lastDate,
        scheduleCount: slList.length,
        totalHours: (load.lecture_hours ?? 0) + (load.seminar_hours ?? 0) + (load.lab_hours ?? 0),
        status,
        daysSince,
      };
    });
  }, [loads, subjMap, grpMap, tchMap, facMap, schedByLoad, instBySchedId, today]);

  /* ─── KPI ─── */
  const kpi = useMemo(() => ({
    total:   journals.length,
    active:  journals.filter(j => j.status === "active").length,
    slow:    journals.filter(j => j.status === "slow").length,
    empty:   journals.filter(j => j.status === "empty").length,
    no_sch:  journals.filter(j => j.status === "no_schedule").length,
  }), [journals]);

  /* ─── Filters ─── */
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return journals.filter(j => {
      if (filterFac !== "all" && j.group?.faculty_id !== filterFac) return false;
      if (filterGrp !== "all" && j.group_id !== filterGrp) return false;
      if (filterTch !== "all" && j.teacher_id !== filterTch) return false;
      if (filterSub !== "all" && j.subject_id !== filterSub) return false;
      if (filterStatus !== "all" && j.status !== filterStatus) return false;
      if (q && !`${j.subject?.name_tg ?? ""} ${j.group?.name ?? ""} ${j.teacher?.last_name ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [journals, search, filterFac, filterGrp, filterTch, filterSub, filterStatus]);

  const hasFilters = filterFac !== "all" || filterGrp !== "all" || filterTch !== "all" || filterSub !== "all" || filterStatus !== "all";

  const clearFilters = () => {
    setFilterFac("all"); setFilterGrp("all"); setFilterTch("all");
    setFilterSub("all"); setFilterStatus("all"); setSearch("");
  };

  /* ─── Group tree for Group view ─── */
  const groupTree = useMemo(() => {
    const byFac = new Map<string, { faculty: any; groups: Map<string, { group: any; journals: any[] }> }>();
    filtered.forEach(j => {
      if (!j.faculty) return;
      if (!byFac.has(j.faculty.id)) byFac.set(j.faculty.id, { faculty: j.faculty, groups: new Map() });
      const facNode = byFac.get(j.faculty.id)!;
      if (!facNode.groups.has(j.group_id)) facNode.groups.set(j.group_id, { group: j.group, journals: [] });
      facNode.groups.get(j.group_id)!.journals.push(j);
    });
    return [...byFac.values()].sort((a, b) => a.faculty.name_tg.localeCompare(b.faculty.name_tg));
  }, [filtered]);

  const teacherTree = useMemo(() => {
    const byTch = new Map<string, { teacher: any; journals: any[] }>();
    filtered.forEach(j => {
      if (!byTch.has(j.teacher_id)) byTch.set(j.teacher_id, { teacher: j.teacher, journals: [] });
      byTch.get(j.teacher_id)!.journals.push(j);
    });
    return [...byTch.values()].sort((a, b) =>
      (a.teacher?.last_name ?? "").localeCompare(b.teacher?.last_name ?? "")
    );
  }, [filtered]);

  const problemJournals = useMemo(() =>
    filtered.filter(j => j.status === "empty" || j.status === "slow" || j.status === "no_schedule")
      .sort((a, b) => {
        const order = { empty: 0, no_schedule: 1, slow: 2, active: 3 };
        return (order[a.status] ?? 3) - (order[b.status] ?? 3);
      }),
    [filtered]
  );

  const toggleExpand = (id: string) =>
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  /* ─── Excel export ─── */
  const exportXlsx = () => {
    const rows = filtered.map(j => ({
      "Факултет":   j.faculty?.name_tg ?? "—",
      "Гурӯҳ":     j.group?.name ?? "—",
      "Фан":        j.subject?.name_tg ?? "—",
      "Омӯзгор":   j.teacher ? `${j.teacher.last_name} ${j.teacher.first_name}` : "—",
      "Дарсҳо":    j.instanceCount,
      "Охирин сабт": j.lastDate ?? "—",
      "Ҳолат":     STATUS_CFG[j.status]?.label ?? "—",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Журналҳо");
    XLSX.writeFile(wb, `Журналҳо_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  /* ─── Notify teacher (placeholder) ─── */
  const sendReminder = (journal: any) => {
    toast.success(`Эслатнома ба ${journal.teacher?.last_name ?? "омӯзгор"} фиристода шуд`);
  };

  const isLoading = loadsLoading || instLoading;

  /* ═══════════════════════ RENDER ════════════════════════ */
  return (
    <div className="w-full space-y-0 -mx-4 md:-mx-7 -mt-5 md:-mt-7" style={{ minHeight: "calc(100vh - 56px)" }}>

      {/* ═══ TOOLBAR ═══ */}
      <div
        className="sticky top-0 z-20 px-4 md:px-7 flex flex-col gap-2 py-3"
        style={{
          background: "hsl(var(--card))",
          borderBottom: "1px solid hsl(var(--border))",
          boxShadow: "var(--md-elev-1)",
        }}
      >
        {/* Row 1: title + actions */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
              Super Admin · Мониторинг
            </p>
            <h1 className="text-[20px] font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              Journal Control Center
            </h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => refetch()}
              className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))] transition-colors">
              <RefreshCw className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>
            <button onClick={exportXlsx}
              className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
              <FileSpreadsheet className="h-3.5 w-3.5" />Excel
            </button>
          </div>
        </div>

        {/* Row 2: filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Semester */}
          <Select value={semId} onValueChange={setSemId}>
            <SelectTrigger className="h-8 rounded-lg text-[11.5px]" style={{ minWidth: 160 }}>
              <SelectValue placeholder="Семестр..." />
            </SelectTrigger>
            <SelectContent>
              {(semesters as any[]).map((s: any) => (
                <SelectItem key={s.id} value={s.id} className="text-[11.5px]">
                  {s.academic_year} — {s.type}{s.is_current ? " ★" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* View mode */}
          <div className="flex items-center rounded-lg overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            {([
              { mode: "group",   icon: Users,       label: "Гурӯҳ"    },
              { mode: "teacher", icon: BookUser,     label: "Устод"    },
              { mode: "problem", icon: TrendingDown, label: "Мушкилот" },
            ] as const).map((v, i) => (
              <button key={v.mode} onClick={() => setViewMode(v.mode)}
                className="flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold transition-all"
                style={{
                  background: viewMode === v.mode ? "hsl(var(--primary))" : "transparent",
                  color: viewMode === v.mode ? "hsl(var(--primary-foreground))" : "hsl(var(--muted-foreground))",
                  borderLeft: i > 0 ? "1px solid hsl(var(--border))" : "none",
                }}>
                <v.icon style={{ width: 12, height: 12 }} />{v.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
              style={{ color: "hsl(var(--muted-foreground))" }} />
            <Input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Фан, гурӯҳ, омӯзгор..."
              className="h-8 pl-8 rounded-lg text-[11.5px]" />
          </div>

          {/* Filter toggle */}
          <button onClick={() => setFiltersOpen(v => !v)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold transition-all"
            style={{
              background: filtersOpen || hasFilters ? "hsl(var(--primary)/0.1)" : "transparent",
              border: "1px solid hsl(var(--border))",
              color: hasFilters ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
            }}>
            <Filter className="h-3.5 w-3.5" />
            Фильтр{hasFilters ? " ✓" : ""}
          </button>

          {hasFilters && (
            <button onClick={clearFilters}
              className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))] transition-colors">
              <X className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>
          )}
        </div>

        {/* Expandable filter row */}
        {filtersOpen && (
          <div className="flex items-center gap-2 flex-wrap pt-1 pb-0.5">
            <FSelect label="Факултет" value={filterFac} onChange={setFilterFac}
              options={(faculties as any[]).map((f: any) => ({ id: f.id, label: f.name_tg }))} />
            <FSelect label="Гурӯҳ" value={filterGrp} onChange={setFilterGrp}
              options={(groups as any[]).map((g: any) => ({ id: g.id, label: g.name }))} />
            <FSelect label="Омӯзгор" value={filterTch} onChange={setFilterTch}
              options={(teachers as any[]).map((t: any) => ({ id: t.user_id, label: `${t.last_name} ${t.first_name}` }))} />
            <FSelect label="Фан" value={filterSub} onChange={setFilterSub}
              options={(subjects as any[]).map((s: any) => ({ id: s.id, label: s.name_tg }))} />
            {/* Status filter */}
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</span>
              <Select value={filterStatus} onValueChange={v => setFilterStatus(v as any)}>
                <SelectTrigger className="h-7 rounded-md text-[11px]" style={{ minWidth: 100 }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-[11px]">Ҳама</SelectItem>
                  {(Object.entries(STATUS_CFG) as any[]).map(([k, v]: any) => (
                    <SelectItem key={k} value={k} className="text-[11px]">{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* ═══ KPI CARDS ═══ */}
      <div className="px-4 md:px-7 py-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        <KpiCard label="Ҷамъи журналҳо" value={kpi.total} icon={BookOpen} color="hsl(221 83% 44%)" bg="hsl(221 83% 53% / 0.08)" />
        <KpiCard label="Фаъол" value={kpi.active} icon={CheckCircle2} color="hsl(142 71% 34%)" bg="hsl(142 71% 45% / 0.08)" />
        <KpiCard label="Суст" value={kpi.slow} icon={Clock3} color="hsl(38 92% 32%)" bg="hsl(45 93% 47% / 0.08)" />
        <KpiCard label="Холӣ" value={kpi.empty} icon={AlertCircle} color="hsl(0 84% 42%)" bg="hsl(0 84% 52% / 0.08)" />
        <KpiCard label="Нишон дода: {n}" value={filtered.length}
          icon={BarChart3} color="hsl(262 83% 46%)" bg="hsl(262 83% 58% / 0.08)"
          labelOverride={`Нишон: ${filtered.length}`} />
      </div>

      {/* ═══ MAIN CONTENT ═══ */}
      <div className="px-4 md:px-7 pb-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20 gap-3">
            <div className="h-5 w-5 rounded-full border-2 animate-spin"
              style={{ borderColor: "hsl(var(--primary))", borderTopColor: "transparent" }} />
            <span className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот бор мешавад...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <BookOpen style={{ width: 40, height: 40, color: "hsl(var(--muted-foreground)/0.3)" }} />
            <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Журнал ёфт нашуд</p>
          </div>
        ) : viewMode === "group" ? (
          <GroupView tree={groupTree} expanded={expanded} onToggle={toggleExpand}
            onView={setOpenJournal} onRemind={sendReminder} />
        ) : viewMode === "teacher" ? (
          <TeacherView tree={teacherTree} expanded={expanded} onToggle={toggleExpand}
            onView={setOpenJournal} onRemind={sendReminder} />
        ) : (
          <ProblemView journals={problemJournals} onView={setOpenJournal} onRemind={sendReminder} />
        )}
      </div>

      {/* ═══ JOURNAL DETAIL DIALOG ═══ */}
      {openJournal && (
        <JournalDetailDialog
          journal={openJournal}
          semId={semId}
          monthDate={monthDate}
          onPrevMonth={() => setMonthDate(d => subMonths(d, 1))}
          onNextMonth={() => setMonthDate(d => addMonths(d, 1))}
          onClose={() => setOpenJournal(null)}
        />
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* GROUP VIEW                                                         */
/* ══════════════════════════════════════════════════════════════════ */
function GroupView({ tree, expanded, onToggle, onView, onRemind }: any) {
  return (
    <div className="space-y-2">
      {tree.map((facNode: any) => {
        const facExp = expanded.has(facNode.faculty.id);
        const facJournals = [...facNode.groups.values()].flatMap((g: any) => g.journals);
        const facStatus = aggStatus(facJournals);
        return (
          <div key={facNode.faculty.id} className="rounded-2xl overflow-hidden"
            style={{ border: "1px solid hsl(var(--border))" }}>
            {/* Faculty header */}
            <button onClick={() => onToggle(facNode.faculty.id)}
              className="w-full flex items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
              style={{ background: "hsl(var(--card))" }}>
              <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "hsl(var(--primary)/0.1)" }}>
                <Building2 style={{ width: 16, height: 16, color: "hsl(var(--primary))" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>
                  {facNode.faculty.name_tg}
                </p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {facNode.groups.size} гурӯҳ · {facJournals.length} журнал
                </p>
              </div>
              <StatusPills journals={facJournals} />
              {facExp ? <ChevronDown style={{ width: 16, height: 16, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                       : <ChevronRight style={{ width: 16, height: 16, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />}
            </button>

            {facExp && (
              <div style={{ borderTop: "1px solid hsl(var(--border))" }}>
                {[...facNode.groups.values()].map((gNode: any) => {
                  const grpExp = expanded.has(gNode.group?.id);
                  return (
                    <div key={gNode.group?.id} style={{ borderBottom: "1px solid hsl(var(--border)/0.5)" }}>
                      {/* Group row */}
                      <button onClick={() => onToggle(gNode.group?.id)}
                        className="w-full flex items-center gap-3 px-6 py-2.5 text-left transition-colors hover:bg-[hsl(var(--accent)/0.3)]"
                        style={{ background: "hsl(var(--background))" }}>
                        <Users style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                        <span className="text-[12.5px] font-semibold flex-1" style={{ color: "hsl(var(--foreground))" }}>
                          {gNode.group?.name} <span className="text-[11px] font-normal" style={{ color: "hsl(var(--muted-foreground))" }}>({gNode.group?.course}-курс)</span>
                        </span>
                        <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {gNode.journals.length} фан
                        </span>
                        <StatusPills journals={gNode.journals} compact />
                        {grpExp ? <ChevronDown style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                                 : <ChevronRight style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />}
                      </button>

                      {grpExp && (
                        <div className="pb-1" style={{ background: "hsl(var(--background))" }}>
                          {gNode.journals.map((j: any) => (
                            <JournalRow key={j.id} journal={j} onView={onView} onRemind={onRemind} indent />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Teacher view ── */
function TeacherView({ tree, expanded, onToggle, onView, onRemind }: any) {
  return (
    <div className="space-y-2">
      {tree.map((tchNode: any) => {
        const id = tchNode.teacher?.user_id ?? "unknown";
        const exp = expanded.has(id);
        return (
          <div key={id} className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            <button onClick={() => onToggle(id)}
              className="w-full flex items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
              style={{ background: "hsl(var(--card))" }}>
              <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "hsl(262 83% 58% / 0.1)" }}>
                <BookUser style={{ width: 16, height: 16, color: "hsl(262 83% 46%)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>
                  {tchNode.teacher?.last_name} {tchNode.teacher?.first_name}
                </p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {tchNode.journals.length} журнал
                </p>
              </div>
              <StatusPills journals={tchNode.journals} />
              {exp ? <ChevronDown style={{ width: 16, height: 16, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                   : <ChevronRight style={{ width: 16, height: 16, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />}
            </button>
            {exp && (
              <div style={{ borderTop: "1px solid hsl(var(--border))" }}>
                {tchNode.journals.map((j: any) => (
                  <JournalRow key={j.id} journal={j} onView={onView} onRemind={onRemind} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Problem view ── */
function ProblemView({ journals, onView, onRemind }: any) {
  return (
    <div className="space-y-1">
      {journals.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-3">
          <CheckCircle2 style={{ width: 40, height: 40, color: "hsl(142 71% 45%)" }} />
          <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҳама журналҳо дуруст пур шудаанд!</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          {journals.map((j: any, i: number) => (
            <div key={j.id} style={{ borderBottom: i < journals.length - 1 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
              <JournalRow journal={j} onView={onView} onRemind={onRemind} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* JOURNAL ROW                                                        */
/* ══════════════════════════════════════════════════════════════════ */
function JournalRow({ journal: j, onView, onRemind, indent = false }: {
  journal: any; onView: (j: any) => void; onRemind: (j: any) => void; indent?: boolean;
}) {
  const cfg = STATUS_CFG[j.status as JStatus];
  const Icon = cfg.icon;

  return (
    <div
      className="group flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-[hsl(var(--accent)/0.3)]"
      style={{
        paddingLeft: indent ? 28 : 20,
        background: "hsl(var(--card))",
        borderLeft: `3px solid ${j.status === "empty" ? "hsl(0 84% 52%)" : j.status === "slow" ? "hsl(45 93% 47%)" : "transparent"}`,
      }}
    >
      {/* Status icon */}
      <Icon style={{ width: 14, height: 14, color: cfg.color, flexShrink: 0 }} />

      {/* Subject */}
      <div className="flex-1 min-w-0">
        <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
          {j.subject?.name_tg ?? "—"}
        </p>
        <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
          {j.teacher ? `${j.teacher.last_name} ${j.teacher.first_name?.[0] ?? ""}.` : "—"}
          {j.group ? ` · ${j.group.name}` : ""}
        </p>
      </div>

      {/* Instance count */}
      <div className="text-center flex-shrink-0" style={{ minWidth: 48 }}>
        <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{j.instanceCount}</p>
        <p className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>дарс</p>
      </div>

      {/* Last date */}
      <div className="text-right flex-shrink-0" style={{ minWidth: 84 }}>
        {j.lastDate ? (
          <>
            <p className="text-[11.5px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
              {format(new Date(j.lastDate), "dd.MM.yyyy")}
            </p>
            <p className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {j.daysSince === Infinity ? "—" : `${j.daysSince} кун`}
            </p>
          </>
        ) : (
          <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Сабт нест</p>
        )}
      </div>

      {/* Status badge */}
      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold flex-shrink-0"
        style={{ background: cfg.bg, color: cfg.color }}>
        {cfg.label}
      </span>

      {/* Actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        <button onClick={() => onView(j)} title="Журналро кушо"
          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))] transition-colors">
          <Eye style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
        </button>
        <button onClick={() => onRemind(j)} title="Эслатнома фирист"
          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))] transition-colors">
          <Bell style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
        </button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════ */
/* JOURNAL DETAIL DIALOG                                              */
/* ══════════════════════════════════════════════════════════════════ */

const ATT_CFG = {
  present: { label: "Ҳ",    full: "Ҳозир", color: "hsl(142 71% 38%)", bg: "hsl(142 71% 45% / 0.12)", dot: "hsl(142 71% 45%)" },
  absent:  { label: "Ғ",    full: "Ғоиб",  color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.12)",   dot: "hsl(0 84% 52%)" },
  late:    { label: "Д",    full: "Дер",   color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.12)",  dot: "hsl(38 92% 44%)" },
  excused: { label: "Уз",   full: "Узр",   color: "hsl(217 91% 44%)", bg: "hsl(217 91% 55% / 0.12)", dot: "hsl(217 91% 55%)" },
} as const;

function initials(fn?: string | null, ln?: string | null) {
  return `${(ln?.[0] ?? "").toUpperCase()}${(fn?.[0] ?? "").toUpperCase()}`;
}

const WEEKDAY_SHORT_TG = ["Якш", "Душ", "Сеш", "Чор", "Панҷ", "Ҷум", "Шан"];
const MONTHS_TG = [
  "Январ", "Феврал", "Март", "Апрел", "Май", "Июн",
  "Июл", "Август", "Сентябр", "Октябр", "Ноябр", "Декабр",
];
function formatMonthTg(d: Date) {
  return `${MONTHS_TG[d.getMonth()]} ${d.getFullYear()}`;
}

function JournalDetailDialog({ journal, semId, monthDate, onPrevMonth, onNextMonth, onClose }: {
  journal: any; semId: string;
  monthDate: Date; onPrevMonth: () => void; onNextMonth: () => void;
  onClose: () => void;
}) {
  const monthKey = format(monthDate, "yyyy-MM");

  /* Schedule lessons */
  const { data: schedLessons = [] } = useQuery({
    queryKey: ["jdd-sched", journal.group_id, journal.subject_id, journal.teacher_id, semId],
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday")
        .eq("semester_id", semId)
        .eq("group_id", journal.group_id)
        .eq("subject_id", journal.subject_id)
        .eq("teacher_id", journal.teacher_id);
      return data ?? [];
    },
  });

  const WDAYS = ["sun","mon","tue","wed","thu","fri","sat"];
  const lessonDates = useMemo(() => {
    if (!(schedLessons as any[]).length) return [];
    const wkSet = new Set((schedLessons as any[]).map((l: any) => l.weekday));
    return eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) })
      .filter((d: Date) => wkSet.has(WDAYS[d.getDay()]));
  }, [schedLessons, monthDate]);

  /* Students */
  const { data: students = [], isLoading: studLoading } = useQuery({
    queryKey: ["jdd-students", journal.group_id],
    queryFn: async () => {
      const { data: studs } = await supabase
        .from("students")
        .select("id, user_id, student_id_number")
        .eq("group_id", journal.group_id)
        .is("deleted_at", null);
      const ids = (studs ?? []).map((s: any) => s.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, avatar_url")
        .in("user_id", ids);
      return (studs ?? []).map((s: any) => {
        const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
        return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name, avatar_url: p?.avatar_url };
      }).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  /* Attendance */
  const dateKeys = lessonDates.map((d: Date) => format(d, "yyyy-MM-dd"));
  const { data: attData = { att: {} as Record<string, string>, topics: {} as Record<string,string> }, isLoading: attLoading } = useQuery({
    queryKey: ["jdd-att", journal.group_id, journal.subject_id, semId, monthKey],
    enabled: (schedLessons as any[]).length > 0 && dateKeys.length > 0,
    queryFn: async () => {
      const slIds = (schedLessons as any[]).map((l: any) => l.id);
      const { data: insts } = await supabase
        .from("lesson_instances")
        .select("id, lesson_date, topic")
        .in("schedule_lesson_id", slIds)
        .gte("lesson_date", dateKeys[0])
        .lte("lesson_date", dateKeys[dateKeys.length - 1]);
      const tMap: Record<string, string> = {};
      (insts ?? []).forEach((i: any) => { if (i.topic) tMap[i.lesson_date] = i.topic; });
      const instIds = (insts ?? []).map((i: any) => i.id);
      if (!instIds.length) return { att: {}, topics: tMap };
      const { data: attRows } = await supabase
        .from("attendance")
        .select("student_id, status, lesson_instance_id")
        .in("lesson_instance_id", instIds);
      const instById = Object.fromEntries((insts ?? []).map((i: any) => [i.id, i.lesson_date]));
      const aMap: Record<string, any> = {};
      (attRows ?? []).forEach((r: any) => {
        const d = instById[r.lesson_instance_id];
        if (d) aMap[`${r.student_id}|${d}`] = r.status;
      });
      return { att: aMap, topics: tMap };
    },
  });

  /* Stats */
  const stats = useMemo(() => {
    let present = 0, absent = 0, late = 0, excused = 0, total = 0;
    (students as any[]).forEach((s: any) => {
      dateKeys.forEach((d) => {
        const v = attData.att[`${s.id}|${d}`];
        if (v === "present") { present++; total++; }
        else if (v === "absent") { absent++; total++; }
        else if (v === "late") { late++; total++; }
        else if (v === "excused") { excused++; total++; }
      });
    });
    const pct = total ? Math.round(((present + late + excused) / total) * 100) : 0;
    return { present, absent, late, excused, total, pct };
  }, [students, dateKeys, attData]);

  const perStudent = useMemo(() => {
    const out: Record<string, { pct: number; present: number; absent: number }> = {};
    (students as any[]).forEach((s: any) => {
      let p = 0, a = 0, l = 0, ex = 0;
      dateKeys.forEach((d) => {
        const v = attData.att[`${s.id}|${d}`];
        if (v === "present") p++;
        else if (v === "absent") a++;
        else if (v === "late") l++;
        else if (v === "excused") ex++;
      });
      const tot = p + a + l + ex;
      out[s.id] = { pct: tot ? Math.round(((p + l + ex) / tot) * 100) : 0, present: p + l + ex, absent: a };
    });
    return out;
  }, [students, dateKeys, attData]);

  const loading = studLoading || attLoading;

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent
        className="p-0 overflow-hidden flex flex-col [&>button]:hidden"
        style={{
          maxWidth: "96vw", width: "96vw",
          maxHeight: "94vh", height: "94vh",
          background: "hsl(var(--background))",
          border: "1px solid hsl(var(--border))",
          borderRadius: 20,
        }}
      >

        {/* ── Premium header ── */}
        <div className="flex-shrink-0" style={{
          background: "linear-gradient(135deg, hsl(221 83% 53% / 0.08) 0%, hsl(262 83% 58% / 0.06) 100%)",
          borderBottom: "1px solid hsl(var(--border))",
        }}>
          {/* Top bar */}
          <div className="flex items-start justify-between px-6 pt-5 pb-0">
            <div className="flex items-start gap-4">
              {/* Subject icon */}
              <div className="h-12 w-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                style={{ background: "hsl(221 83% 53% / 0.12)", border: "1px solid hsl(221 83% 53% / 0.2)" }}>
                <BookOpen style={{ width: 22, height: 22, color: "hsl(221 83% 53%)" }} />
              </div>
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.15em]"
                  style={{ color: "hsl(var(--muted-foreground))" }}>
                  Журнал · Танҳо хондан
                </p>
                <h2 className="text-[19px] font-black leading-tight mt-0.5"
                  style={{ color: "hsl(var(--foreground))" }}>
                  {journal.subject?.name_tg ?? "—"}
                </h2>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {/* Group badge */}
                  <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    style={{ background: "hsl(262 83% 58% / 0.1)", color: "hsl(262 83% 46%)", border: "1px solid hsl(262 83% 58% / 0.2)" }}>
                    <Users style={{ width: 10, height: 10 }} />
                    {journal.group?.name ?? "—"}
                  </span>
                  {/* Teacher badge */}
                  <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    style={{ background: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)", border: "1px solid hsl(142 71% 45% / 0.2)" }}>
                    <GraduationCap style={{ width: 10, height: 10 }} />
                    {journal.teacher ? `${journal.teacher.last_name} ${journal.teacher.first_name?.[0] ?? ""}.` : "—"}
                  </span>
                  {/* Subject code */}
                  {journal.subject?.code && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold"
                      style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                      {journal.subject.code}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Close */}
            <button onClick={onClose}
              className="h-8 w-8 rounded-xl flex items-center justify-center transition-colors flex-shrink-0 mt-1"
              style={{ background: "hsl(var(--muted))" }}
              onMouseEnter={e => (e.currentTarget.style.background = "hsl(var(--accent))")}
              onMouseLeave={e => (e.currentTarget.style.background = "hsl(var(--muted))")}>
              <X style={{ width: 15, height: 15, color: "hsl(var(--muted-foreground))" }} />
            </button>
          </div>

          {/* Stats bar */}
          <div className="flex items-center gap-0 px-6 py-3 mt-3" style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}>
            <StatChip icon={Users} label="Донишҷӯён" value={(students as any[]).length} color="hsl(221 83% 53%)" />
            <StatDivider />
            <StatChip icon={CalendarDays} label="Дарсҳои ин ой" value={lessonDates.length} color="hsl(262 83% 58%)" />
            <StatDivider />
            <StatChip icon={Percent} label="Иштирок" value={`${stats.pct}%`}
              color={stats.pct >= 75 ? "hsl(142 71% 34%)" : stats.pct >= 50 ? "hsl(38 92% 32%)" : "hsl(0 84% 42%)"} />
            <StatDivider />
            <StatChip icon={UserCheck} label="Ҳозир" value={stats.present} color="hsl(142 71% 34%)" />
            <StatDivider />
            <StatChip icon={UserX} label="Ғоиб" value={stats.absent} color="hsl(0 84% 42%)" />
            <StatDivider />
            <StatChip icon={Timer} label="Дер" value={stats.late} color="hsl(38 92% 32%)" />

            {/* Month navigator — pushed to end */}
            <div className="flex items-center gap-1.5 ml-auto">
              <button onClick={onPrevMonth}
                className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={e => (e.currentTarget.style.background = "hsl(var(--accent))")}
                onMouseLeave={e => (e.currentTarget.style.background = "hsl(var(--card))")}>
                <ChevronLeft style={{ width: 14, height: 14, color: "hsl(var(--muted-foreground))" }} />
              </button>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl"
                style={{ background: "hsl(var(--foreground))", minWidth: 130, justifyContent: "center" }}>
                <CalendarDays style={{ width: 12, height: 12, color: "hsl(var(--background))", opacity: 0.7 }} />
                <span className="text-[12px] font-bold" style={{ color: "hsl(var(--background))" }}>
                  {formatMonthTg(monthDate)}
                </span>
              </div>
              <button onClick={onNextMonth}
                className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={e => (e.currentTarget.style.background = "hsl(var(--accent))")}
                onMouseLeave={e => (e.currentTarget.style.background = "hsl(var(--card))")}>
                <ChevronRight style={{ width: 14, height: 14, color: "hsl(var(--muted-foreground))" }} />
              </button>
            </div>
          </div>
        </div>

        {/* ── Attendance Grid ── */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center h-full gap-3"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <RefreshCw style={{ width: 18, height: 18 }} className="animate-spin" />
              <span className="text-[13px] font-semibold">Юклаяпти...</span>
            </div>
          ) : (students as any[]).length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <Users style={{ width: 40, height: 40, color: "hsl(var(--muted-foreground)/0.4)" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
            </div>
          ) : lessonDates.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <CalendarDays style={{ width: 40, height: 40, color: "hsl(var(--muted-foreground)/0.4)" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ин ойда дарс нест</p>
            </div>
          ) : (
            <div style={{ minWidth: "max-content" }}>
              <table style={{ borderCollapse: "collapse", width: "100%" }}>
                {/* Table header */}
                <thead>
                  <tr>
                    {/* Student column */}
                    <th style={{
                      position: "sticky", left: 0, zIndex: 30, top: 0,
                      background: "hsl(var(--card))",
                      borderBottom: "2px solid hsl(var(--border))",
                      borderRight: "1px solid hsl(var(--border))",
                      padding: "10px 16px", textAlign: "left", minWidth: 240,
                    }}>
                      <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase",
                        letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))" }}>
                        Донишҷӯ ({(students as any[]).length})
                      </span>
                    </th>
                    {/* Date columns */}
                    {lessonDates.map((date: Date) => {
                      const dk = format(date, "yyyy-MM-dd");
                      const topic = attData.topics[dk];
                      return (
                        <th key={dk} style={{
                          position: "sticky", top: 0, zIndex: 20,
                          background: "hsl(var(--card))",
                          borderBottom: "2px solid hsl(var(--border))",
                          borderRight: "1px solid hsl(var(--border)/0.5)",
                          padding: "8px 6px", textAlign: "center", minWidth: 72,
                        }}>
                          <p style={{ fontSize: 13, fontWeight: 800, color: "hsl(var(--foreground))" }}>
                            {format(date, "d")}
                          </p>
                          <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", fontWeight: 500, marginTop: 1 }}>
                            {WEEKDAY_SHORT_TG[date.getDay()]}
                          </p>
                          {topic && (
                            <div title={topic} style={{
                              marginTop: 4, fontSize: 9, lineHeight: 1.3,
                              color: "hsl(var(--muted-foreground))", maxWidth: 64,
                              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                              fontStyle: "italic",
                            }}>
                              {topic}
                            </div>
                          )}
                        </th>
                      );
                    })}
                    {/* % column */}
                    <th style={{
                      position: "sticky", right: 0, top: 0, zIndex: 30,
                      background: "hsl(var(--card))",
                      borderBottom: "2px solid hsl(var(--border))",
                      borderLeft: "1px solid hsl(var(--border))",
                      padding: "10px 12px", textAlign: "center", minWidth: 64,
                    }}>
                      <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase",
                        letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))" }}>%</span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {(students as any[]).map((student: any, idx: number) => {
                    const sp = perStudent[student.id] ?? { pct: 0, present: 0, absent: 0 };
                    const pctColor = sp.pct >= 75 ? "hsl(142 71% 34%)" : sp.pct >= 50 ? "hsl(38 92% 32%)" : "hsl(0 84% 42%)";
                    const rowBg = idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card))";

                    return (
                      <tr key={student.id} style={{ background: rowBg }}>
                        {/* Student cell */}
                        <td style={{
                          position: "sticky", left: 0, zIndex: 10,
                          background: rowBg,
                          borderBottom: "1px solid hsl(var(--border)/0.4)",
                          borderRight: "1px solid hsl(var(--border))",
                          padding: "8px 16px",
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <Avatar style={{ width: 30, height: 30, borderRadius: 10, flexShrink: 0 }}>
                              <AvatarImage src={student.avatar_url ?? undefined} />
                              <AvatarFallback style={{
                                fontSize: 10, fontWeight: 800,
                                background: "hsl(221 83% 53% / 0.1)",
                                color: "hsl(221 83% 53%)",
                                borderRadius: 10,
                              }}>
                                {initials(student.first_name, student.last_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div style={{ minWidth: 0 }}>
                              <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 170 }}>
                                {student.last_name} {student.first_name}
                              </p>
                              <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}>
                                {student.student_id_number ?? "—"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Attendance cells */}
                        {dateKeys.map((dk) => {
                          const st = attData.att[`${student.id}|${dk}`] as keyof typeof ATT_CFG | undefined;
                          const cfg = st ? ATT_CFG[st] : null;
                          return (
                            <td key={dk} style={{
                              borderBottom: "1px solid hsl(var(--border)/0.4)",
                              borderRight: "1px solid hsl(var(--border)/0.5)",
                              textAlign: "center", padding: "6px 4px",
                            }}>
                              {cfg ? (
                                <span title={cfg.full} style={{
                                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                                  width: 32, height: 28, borderRadius: 8,
                                  fontSize: 11, fontWeight: 800,
                                  color: cfg.color, background: cfg.bg,
                                }}>
                                  {cfg.label}
                                </span>
                              ) : (
                                <span style={{ color: "hsl(var(--border))", fontSize: 16, lineHeight: 1 }}>—</span>
                              )}
                            </td>
                          );
                        })}

                        {/* % cell */}
                        <td style={{
                          position: "sticky", right: 0, zIndex: 10,
                          background: rowBg,
                          borderBottom: "1px solid hsl(var(--border)/0.4)",
                          borderLeft: "1px solid hsl(var(--border))",
                          textAlign: "center", padding: "8px 12px",
                        }}>
                          <div>
                            <p style={{ fontSize: 13, fontWeight: 800, color: pctColor }}>{sp.pct}%</p>
                            <div style={{ display: "flex", justifyContent: "center", marginTop: 3 }}>
                              <div style={{
                                height: 3, borderRadius: 2, width: 40,
                                background: "hsl(var(--muted))", overflow: "hidden",
                              }}>
                                <div style={{
                                  height: "100%", borderRadius: 2, width: `${sp.pct}%`,
                                  background: pctColor, transition: "width 0.4s ease",
                                }} />
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Summary row */}
                  <tr style={{ background: "hsl(var(--muted)/0.3)", position: "sticky", bottom: 0, zIndex: 15 }}>
                    <td style={{
                      position: "sticky", left: 0, zIndex: 20,
                      background: "hsl(var(--muted)/0.5)",
                      borderTop: "2px solid hsl(var(--border))",
                      borderRight: "1px solid hsl(var(--border))",
                      padding: "8px 16px",
                    }}>
                      <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase",
                        letterSpacing: "0.08em", color: "hsl(var(--muted-foreground))" }}>
                        Ҷамъ
                      </span>
                    </td>
                    {dateKeys.map((dk) => {
                      let p = 0, a = 0, l = 0, ex = 0;
                      (students as any[]).forEach((s: any) => {
                        const v = attData.att[`${s.id}|${dk}`];
                        if (v === "present") p++;
                        else if (v === "absent") a++;
                        else if (v === "late") l++;
                        else if (v === "excused") ex++;
                      });
                      const tot = p + a + l + ex;
                      const pct = tot ? Math.round(((p + l + ex) / tot) * 100) : null;
                      return (
                        <td key={dk} style={{
                          borderTop: "2px solid hsl(var(--border))",
                          borderRight: "1px solid hsl(var(--border)/0.5)",
                          background: "hsl(var(--muted)/0.5)",
                          textAlign: "center", padding: "6px 4px",
                        }}>
                          {pct !== null ? (
                            <span style={{
                              fontSize: 10, fontWeight: 800,
                              color: pct >= 75 ? "hsl(142 71% 34%)" : pct >= 50 ? "hsl(38 92% 32%)" : "hsl(0 84% 42%)",
                            }}>
                              {pct}%
                            </span>
                          ) : (
                            <span style={{ color: "hsl(var(--border))", fontSize: 12 }}>—</span>
                          )}
                        </td>
                      );
                    })}
                    <td style={{
                      position: "sticky", right: 0, zIndex: 20,
                      background: "hsl(var(--muted)/0.5)",
                      borderTop: "2px solid hsl(var(--border))",
                      borderLeft: "1px solid hsl(var(--border))",
                      textAlign: "center", padding: "8px 12px",
                    }}>
                      <p style={{ fontSize: 13, fontWeight: 800,
                        color: stats.pct >= 75 ? "hsl(142 71% 34%)" : stats.pct >= 50 ? "hsl(38 92% 32%)" : "hsl(0 84% 42%)" }}>
                        {stats.pct}%
                      </p>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StatChip({ icon: Icon, label, value, color }: { icon: any; label: string; value: any; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 16px 0 0" }}>
      <div style={{
        width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
        background: `${color}18`, flexShrink: 0,
      }}>
        <Icon style={{ width: 13, height: 13, color }} />
      </div>
      <div>
        <p style={{ fontSize: 15, fontWeight: 800, color, lineHeight: 1 }}>{value}</p>
        <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", fontWeight: 600, marginTop: 1 }}>{label}</p>
      </div>
    </div>
  );
}

function StatDivider() {
  return <div style={{ width: 1, height: 28, background: "hsl(var(--border))", flexShrink: 0, marginRight: 16 }} />;
}

/* ══════════════════════════════════════════════════════════════════ */
/* HELPERS                                                            */
/* ══════════════════════════════════════════════════════════════════ */
function KpiCard({ label, value, icon: Icon, color, bg, labelOverride }: {
  label: string; value: number; icon: any; color: string; bg: string; labelOverride?: string;
}) {
  return (
    <div className="rounded-2xl px-4 py-3 flex items-center gap-3"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: bg }}>
        <Icon style={{ width: 17, height: 17, color }} />
      </div>
      <div>
        <p className="text-[20px] font-black leading-tight" style={{ color }}>{value}</p>
        <p className="text-[10.5px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
          {labelOverride ?? label}
        </p>
      </div>
    </div>
  );
}

function StatusPills({ journals, compact }: { journals: any[]; compact?: boolean }) {
  const cnt = {
    active: journals.filter(j => j.status === "active").length,
    slow:   journals.filter(j => j.status === "slow").length,
    empty:  journals.filter(j => j.status === "empty" || j.status === "no_schedule").length,
  };
  return (
    <div className="flex items-center gap-1 flex-shrink-0">
      {cnt.active > 0 && <Pill v={cnt.active} color="hsl(142 71% 34%)" bg="hsl(142 71% 45% / 0.1)" compact={compact} />}
      {cnt.slow   > 0 && <Pill v={cnt.slow}   color="hsl(38 92% 32%)"  bg="hsl(45 93% 47% / 0.1)"  compact={compact} />}
      {cnt.empty  > 0 && <Pill v={cnt.empty}  color="hsl(0 84% 42%)"   bg="hsl(0 84% 52% / 0.1)"   compact={compact} />}
    </div>
  );
}

function Pill({ v, color, bg, compact }: { v: number; color: string; bg: string; compact?: boolean }) {
  return (
    <span style={{ fontSize: compact ? 9 : 10, fontWeight: 700, color, background: bg, borderRadius: 6, padding: compact ? "1px 4px" : "2px 6px" }}>
      {v}
    </span>
  );
}

function aggStatus(journals: any[]): JStatus {
  if (journals.some(j => j.status === "empty")) return "empty";
  if (journals.some(j => j.status === "slow")) return "slow";
  if (journals.every(j => j.status === "active")) return "active";
  return "no_schedule";
}

function FSelect({ label, value, onChange, options }: {
  label: string; value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wide flex-shrink-0"
        style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-7 rounded-md text-[11px]" style={{ minWidth: 120 }}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-52">
          <SelectItem value="all" className="text-[11px]">Ҳама</SelectItem>
          {options.map(o => (
            <SelectItem key={o.id} value={o.id} className="text-[11px]">{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
