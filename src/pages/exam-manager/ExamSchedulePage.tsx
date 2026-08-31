import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CalendarDays, Search, X, Clock, Building2,
  BookOpen, Calendar, List, LayoutList,
  AlertTriangle, ChevronLeft, ChevronRight, GanttChartSquare,
} from "lucide-react";
import { format, startOfWeek, addDays, addWeeks, subWeeks } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Copied verbatim from ExamSessionsPage.tsx — keep in sync.
const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, string> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

// Real exam_status enum values only — draft/scheduled/active/completed/archived.
const STATUS_LABELS: Record<string, string> = {
  draft: "Лоиҳа",
  scheduled: "Банақша гирифташуда",
  active: "Ҷараён дорад",
  completed: "Тамомшуда",
  archived: "Бойгонӣ",
};

const STATUS_TONES: Record<string, string> = {
  draft: "neutral",
  scheduled: "info",
  active: "warn",
  completed: "success",
  archived: "neutral",
};

const TONE_STYLES: Record<string, { color: string; bg: string }> = {
  info: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  success: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  warn: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  rose: { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  violet: { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  neutral: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const tone = (t: string) => TONE_STYLES[t] ?? TONE_STYLES.neutral;

const WEEKDAYS_TG = ["Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе", "Якшанбе"];

const displayTitle = (e: any) => `${e.subject?.name_tg ?? "—"} — ${e.group?.name ?? "—"}`;

// Client-side mirror (display-only) of the real server-side conflict trigger:
// flags exams that share a classroom or an examiner with an overlapping
// [exam_date, exam_date + duration_minutes) window. The actual prevention
// happens at save-time in ExamSessionsPage.tsx / ExamRetakesPage.tsx.
function computeConflicts(list: any[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const add = (id: string, msg: string) => {
    const arr = map.get(id) ?? [];
    if (!arr.includes(msg)) arr.push(msg);
    map.set(id, arr);
  };
  const windows = list
    .filter((e) => e.exam_date)
    .map((e) => {
      const start = new Date(e.exam_date).getTime();
      const end = start + (Number(e.duration_minutes) || 90) * 60000;
      return { ...e, _start: start, _end: end };
    });
  for (let i = 0; i < windows.length; i++) {
    for (let j = i + 1; j < windows.length; j++) {
      const a = windows[i];
      const b = windows[j];
      const overlaps = a._start < b._end && b._start < a._end;
      if (!overlaps) continue;
      if (a.classroom_id && a.classroom_id === b.classroom_id) {
        add(a.id, "Бархӯрди толор бо имтиҳони дигар");
        add(b.id, "Бархӯрди толор бо имтиҳони дигар");
      }
      if (a.examiner_id && a.examiner_id === b.examiner_id) {
        add(a.id, "Бархӯрди вақти имтиҳонсанҷ");
        add(b.id, "Бархӯрди вақти имтиҳонсанҷ");
      }
    }
  }
  return map;
}

export default function ExamSchedulePage() {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("current");
  const [viewMode, setViewMode] = useState<"week" | "list">("week");
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-schedule"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, start_date, is_current").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const selectedSemesterId = useMemo(() => {
    if (semesterFilter === "current") return (semesters as any[]).find((s) => s.is_current)?.id ?? (semesters as any[])[0]?.id;
    return semesterFilter;
  }, [semesterFilter, semesters]);

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-list-schedule"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exams-schedule", selectedSemesterId, groupFilter],
    enabled: !!selectedSemesterId,
    queryFn: async () => {
      let q = supabase
        .from("exams")
        .select("id, semester_id, subject_id, group_id, examiner_id, classroom_id, exam_date, duration_minutes, session, status, is_published, notes, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(building, number)")
        .eq("semester_id", selectedSemesterId!)
        .order("exam_date", { ascending: true });
      if (groupFilter !== "all") q = q.eq("group_id", groupFilter);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exams as any[];
    return (exams as any[]).filter((e) =>
      `${e.subject?.name_tg ?? ""} ${e.subject?.code ?? ""} ${e.group?.name ?? ""} ${e.classroom ? `${e.classroom.building}-${e.classroom.number}` : ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [exams, search]);

  const weekEnd = useMemo(() => addDays(weekStart, 7), [weekStart]);

  const weekExams = useMemo(() => {
    const startMs = weekStart.getTime();
    const endMs = weekEnd.getTime();
    return (filteredExams as any[]).filter((e) => {
      if (!e.exam_date) return false;
      const t = new Date(e.exam_date).getTime();
      return t >= startMs && t < endMs;
    });
  }, [filteredExams, weekStart, weekEnd]);

  const weekConflicts = useMemo(() => computeConflicts(weekExams), [weekExams]);
  const listConflicts = useMemo(() => computeConflicts(filteredExams as any[]), [filteredExams]);

  const stats = useMemo(() => ({
    thisWeek: weekExams.length,
    noClassroom: weekExams.filter((e) => !e.classroom_id).length,
    conflicts: weekConflicts.size,
  }), [weekExams, weekConflicts]);

  const examsByDay = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const day = addDays(weekStart, i);
      const dayExams = weekExams
        .filter((e) => {
          const d = new Date(e.exam_date);
          return d.getFullYear() === day.getFullYear() && d.getMonth() === day.getMonth() && d.getDate() === day.getDate();
        })
        .sort((a, b) => new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime());
      return { day, dayExams };
    });
  }, [weekExams, weekStart]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, any[]> = {};
    (filteredExams as any[]).forEach((e) => {
      const key = e.exam_date ? format(new Date(e.exam_date), "yyyy-MM-dd") : "no-date";
      if (!groups[key]) groups[key] = [];
      groups[key].push(e);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredExams]);

  const mainStats = [
    { label: "Имтиҳонҳои ин ҳафта", value: stats.thisWeek, icon: CalendarDays, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Бе толор", value: stats.noClassroom, icon: Building2, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: "Бархӯрдҳои ошкоршуда", value: stats.conflicts, icon: AlertTriangle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
  ];

  const renderExamCard = (e: any, conflictMsgs: string[] | undefined) => {
    const sTone = tone(SESSION_TONES[e.session]);
    const stTone = tone(STATUS_TONES[e.status]);
    const hasConflict = !!conflictMsgs?.length;
    return (
      <div
        key={e.id}
        onClick={() => navigate(`/exam-manager/sessions/${e.id}`)}
        className="flex items-center gap-3.5 px-4 py-3.5 flex-wrap cursor-pointer transition-colors"
        style={hasConflict ? { background: "hsl(0 78% 52% / 0.05)" } : undefined}
        onMouseEnter={(ev) => { ev.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
        onMouseLeave={(ev) => { ev.currentTarget.style.background = hasConflict ? "hsl(0 78% 52% / 0.05)" : "transparent"; }}
      >
        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: sTone.bg }}>
          <BookOpen className="h-4 w-4" style={{ color: sTone.color }} />
        </div>

        <div className="min-w-[160px] flex-1">
          <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
            {displayTitle(e)}
          </p>
          <p className="text-[10.5px] font-semibold tracking-wide mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {e.subject?.code ?? "—"}
          </p>
        </div>

        <div className="hidden md:flex flex-col">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            <Clock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy HH:mm") : "—"}
          </div>
          <div className="text-[10.5px] font-medium mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {e.duration_minutes} дақ.
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          <Building2 className="h-3.5 w-3.5" />
          {e.classroom ? `${e.classroom.building}-${e.classroom.number}` : "Толор таъин нашуд"}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {hasConflict && (
            <Badge
              className="font-semibold rounded-lg text-[10px] border-0 gap-1"
              style={{ background: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" }}
              title={conflictMsgs!.join(" · ")}
            >
              <AlertTriangle className="h-3 w-3" />
              {conflictMsgs![0]}
            </Badge>
          )}
          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
            {SESSION_LABELS[e.session] ?? e.session}
          </Badge>
          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: stTone.bg, color: stTone.color }}>
            {STATUS_LABELS[e.status] ?? e.status}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали имтиҳонҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Нақшаи ҳафтаинаи имтиҳонҳо ва тақсимоти толорҳо</p>
        </div>

        <div className="flex items-center rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          <button
            type="button"
            onClick={() => setViewMode("week")}
            className="h-9 px-3.5 flex items-center gap-1.5 text-[12px] font-semibold transition-colors"
            style={viewMode === "week"
              ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
              : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
          >
            <LayoutList className="h-3.5 w-3.5" />
            Ҳафтагӣ
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className="h-9 px-3.5 flex items-center gap-1.5 text-[12px] font-semibold transition-colors"
            style={viewMode === "list"
              ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
              : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
          >
            <List className="h-3.5 w-3.5" />
            Рӯйхат
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {isLoading ? <Skeleton className="h-5 w-8" /> : s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[220px]"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Фан, гурӯҳ, толор..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }}
            />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")}
              className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <Select value={semesterFilter} onValueChange={setSemesterFilter}>
          <SelectTrigger className="h-10 w-full sm:w-[170px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Семестр" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="current">Семестри ҷорӣ</SelectItem>
            {(semesters as any[]).map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.type === "autumn" ? "Тирамоҳ" : s.type === "spring" ? "Баҳор" : "Тобистон"} {new Date(s.start_date).getFullYear()}{s.is_current ? " · ҷорӣ" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={groupFilter} onValueChange={setGroupFilter}>
          <SelectTrigger className="h-10 w-full sm:w-[170px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Гурӯҳ" />
          </SelectTrigger>
          <SelectContent className="max-h-[300px]">
            <SelectItem value="all">Ҳамаи гурӯҳҳо</SelectItem>
            {(groups as any[]).map((g) => (
              <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Week navigator */}
      {viewMode === "week" && (
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => setWeekStart((w) => subWeeks(w, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => setWeekStart((w) => addWeeks(w, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 rounded-lg text-[11.5px] font-semibold" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
              Ин ҳафта
            </Button>
          </div>
          <div className="flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            {format(weekStart, "dd.MM")} – {format(addDays(weekStart, 6), "dd.MM.yyyy")}
          </div>
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-5 w-32 rounded-lg" />
              <div className="grid grid-cols-1 gap-3">
                {Array.from({ length: 2 }).map((_, j) => <Skeleton key={j} className="h-20 w-full rounded-2xl" />)}
              </div>
            </div>
          ))}
        </div>
      ) : viewMode === "week" ? (
        stats.thisWeek === 0 && filteredExams.length === 0 ? (
          <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px dashed hsl(var(--border))" }}>
            <CalendarDays className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <div className="text-center">
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҷадвал ёфт нашуд</p>
              <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Барои интихоби додашуда ягон имтиҳон ба нақша гирифта нашудааст</p>
            </div>
            <Button variant="outline" size="sm" className="rounded-xl mt-1" onClick={() => { setSearch(""); setGroupFilter("all"); }}>
              Тоза кардани филтр
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {examsByDay.map(({ day, dayExams }) => (
              <div key={day.toISOString()} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    {WEEKDAYS_TG[(day.getDay() + 6) % 7]}
                  </span>
                  <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {format(day, "dd.MM.yyyy")}
                  </span>
                  <span className="ml-auto text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                    {dayExams.length}
                  </span>
                </div>
                {dayExams.length === 0 ? (
                  <div className="px-4 py-5">
                    <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ягон имтиҳон нест</p>
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                    {dayExams.map((e) => renderExamCard(e, weekConflicts.get(e.id)))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : filteredExams.length === 0 ? (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px dashed hsl(var(--border))" }}>
          <CalendarDays className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <div className="text-center">
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҷадвал ёфт нашуд</p>
            <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Барои интихоби додашуда ягон имтиҳон ба нақша гирифта нашудааст</p>
          </div>
          <Button variant="outline" size="sm" className="rounded-xl mt-1" onClick={() => { setSearch(""); setGroupFilter("all"); }}>
            Тоза кардани филтр
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([date, dateExams]) => (
            <div key={date} className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <span className="text-[11.5px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {date === "no-date" ? "Сана таъин нашудааст" : format(new Date(date), "dd MMMM yyyy")}
                </span>
                <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{dateExams.length}</span>
              </div>

              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                  {dateExams.map((e) => renderExamCard(e, listConflicts.get(e.id)))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Conflict legend / honest disclosure */}
      <div className="rounded-2xl p-4 flex items-start gap-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(0 78% 52% / 0.1)" }}>
          <GanttChartSquare className="h-4 w-4" style={{ color: "hsl(0 72% 44%)" }} />
        </div>
        <div>
          <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Огоҳии бархӯрд</p>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Имтиҳонҳое, ки дар ин намо як толор ё як имтиҳонсанҷро дар вақти ҳамзамон истифода мебаранд, бо тамғаи сурх нишон дода мешаванд.
            Ин танҳо огоҳии инъикосӣ дар ин ҷадвал аст — санҷиши ниҳоӣ ва пешгирии бархӯрд ҳангоми сабти имтиҳон дар система анҷом дода мешавад.
          </p>
        </div>
      </div>
    </div>
  );
}
