import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CalendarDays, Search, X, Clock, MapPin,
  BookOpen, Users, Building2, Sparkles,
  Calendar, LayoutGrid, List,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const SESSION_META: Record<string, { label: string; bg: string; color: string }> = {
  regular:    { label: "Асосӣ",      bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
  retake1:    { label: "Такрорӣ-1",  bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  retake2:    { label: "Такрорӣ-2",  bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)" },
  commission: { label: "Комиссия",   bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)" },
};

const STATUS_META: Record<string, { label: string; bg: string; color: string }> = {
  scheduled:   { label: "Ба нақша гирифташуда", bg: "hsl(var(--muted))",        color: "hsl(var(--muted-foreground))" },
  in_progress: { label: "Дар ҷараён",           bg: "hsl(217 91% 60% / 0.12)",  color: "hsl(217 80% 48%)" },
  completed:   { label: "Анҷомёфта",            bg: "hsl(160 70% 36% / 0.12)",  color: "hsl(160 68% 30%)" },
  cancelled:   { label: "Бекоршуда",            bg: "hsl(0 78% 52% / 0.1)",     color: "hsl(0 72% 44%)" },
};

export default function ExamSchedulePage() {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("current");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Fetch Current Semesters
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-all"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const selectedSemesterId = useMemo(() => {
    if (semesterFilter === "current") return semesters.find(s => s.is_current)?.id || semesters[0]?.id;
    return semesterFilter;
  }, [semesterFilter, semesters]);

  // Fetch Groups
  const { data: groups = [] } = useQuery({
    queryKey: ["groups-list-all"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, code").is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  // Fetch Exams
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exams-schedule", selectedSemesterId, groupFilter],
    enabled: !!selectedSemesterId,
    queryFn: async () => {
      let q = supabase
        .from("exams")
        .select(`
          id, title, exam_date, start_time, end_time, location, session, status, max_score,
          group:groups(id, name, code),
          subject:subjects(id, name_tg, code),
          semester_id
        `)
        .eq("semester_id", selectedSemesterId!)
        .order("exam_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (groupFilter !== "all") q = q.eq("group_id", groupFilter);

      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exams;
    return (exams as any[]).filter(e =>
      `${e.title || ""} ${e.subject?.name_tg || ""} ${e.group?.name || ""} ${e.location || ""}`.toLowerCase().includes(q)
    );
  }, [exams, search]);

  // Group exams by date
  const groupedExams = useMemo(() => {
    const groups: Record<string, any[]> = {};
    filteredExams.forEach((e: any) => {
      const dateKey = e.exam_date || "no-date";
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(e);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredExams]);

  const stats = useMemo(() => {
    const todayStr = format(new Date(), "yyyy-MM-dd");
    const total = (exams as any[]).length;
    const upcoming = (exams as any[]).filter(e => e.exam_date && e.exam_date >= todayStr && e.status !== "cancelled").length;
    const groupsCount = new Set((exams as any[]).map(e => e.group?.id).filter(Boolean)).size;
    const locationsCount = new Set((exams as any[]).map(e => e.location).filter(Boolean)).size;
    return { total, upcoming, groupsCount, locationsCount };
  }, [exams]);

  const mainStats = [
    { label: "Ҳамаи имтиҳонҳо", value: stats.total, icon: CalendarDays, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Пешистода", value: stats.upcoming, icon: Clock, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Гурӯҳҳо", value: stats.groupsCount, icon: Users, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Толорҳо", value: stats.locationsCount, icon: Building2, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали имтиҳонҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Нақшаи баргузории сессияи имтиҳонӣ ва тақсимоти толорҳо</p>
        </div>

        <div className="flex items-center rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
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
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className="h-9 px-3.5 flex items-center gap-1.5 text-[12px] font-semibold transition-colors"
            style={viewMode === "grid"
              ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
              : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Шабака
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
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

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[220px]"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Ҷустуҷӯи имтиҳон, фан, толор..."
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
            {semesters.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.type === 'autumn' ? 'Тирамоҳ' : 'Баҳор'}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={groupFilter} onValueChange={setGroupFilter}>
          <SelectTrigger className="h-10 w-full sm:w-[170px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Гурӯҳ" />
          </SelectTrigger>
          <SelectContent className="max-h-[300px]">
            <SelectItem value="all">Ҳамаи гурӯҳҳо</SelectItem>
            {groups.map((g) => (
              <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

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
      ) : viewMode === "list" ? (
        <div className="space-y-6">
          {groupedExams.map(([date, dateExams]) => (
            <div key={date} className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <span className="text-[11.5px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {date === "no-date" ? "Сана таъин нашудааст" : format(parseISO(date), "dd MMMM yyyy")}
                </span>
                <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{dateExams.length}</span>
              </div>

              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                  {dateExams.map((e) => {
                    const sessionMeta = SESSION_META[e.session] ?? { label: e.session, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
                    const statusMeta = STATUS_META[e.status] ?? { label: e.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
                    return (
                      <div
                        key={e.id}
                        className="flex items-center gap-3.5 px-4 py-3.5 flex-wrap transition-colors"
                        onMouseEnter={(ev) => { ev.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                        onMouseLeave={(ev) => { ev.currentTarget.style.background = "transparent"; }}
                      >
                        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                          <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                        </div>

                        <div className="min-w-[160px] flex-1">
                          <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                            {e.title || e.subject?.name_tg || "Бе ном"}
                          </p>
                          <p className="text-[11px] font-semibold mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {e.group?.name}{e.subject?.code ? ` · ${e.subject.code}` : ""}
                          </p>
                        </div>

                        <div className="hidden md:flex items-center gap-4 px-4" style={{ borderLeft: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))" }}>
                          <div className="text-center">
                            <p className="text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{e.start_time || "—"}</p>
                            <p className="text-[9.5px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Оғоз</p>
                          </div>
                          <div className="text-center">
                            <p className="text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{e.end_time || "—"}</p>
                            <p className="text-[9.5px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Анҷом</p>
                          </div>
                        </div>

                        <div className="hidden sm:flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                          <MapPin className="h-3.5 w-3.5" />
                          {e.location || "Толор таъин нашуда"}
                        </div>

                        <div className="flex items-center gap-2 ml-auto">
                          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sessionMeta.bg, color: sessionMeta.color }}>
                            {sessionMeta.label}
                          </Badge>
                          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: statusMeta.bg, color: statusMeta.color }}>
                            {statusMeta.label}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredExams.map((e: any) => {
            const sessionMeta = SESSION_META[e.session] ?? { label: e.session, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            const statusMeta = STATUS_META[e.status] ?? { label: e.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            return (
              <div key={e.id} className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-1.5 w-full" style={{ background: sessionMeta.color }} />
                <div className="p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: sessionMeta.bg, color: sessionMeta.color }}>
                        {sessionMeta.label}
                      </Badge>
                      <p className="text-[13.5px] font-bold leading-snug line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>
                        {e.title || e.subject?.name_tg || "Бе ном"}
                      </p>
                    </div>
                    <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                      <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        {e.exam_date ? format(parseISO(e.exam_date), "dd.MM.yyyy") : "—"}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        {e.start_time || "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <MapPin className="h-3.5 w-3.5" />
                      {e.location || "Толор таъин нашудааст"}
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                      <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{e.group?.name}</span>
                    </div>
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: statusMeta.bg, color: statusMeta.color }}>
                      {statusMeta.label}
                    </Badge>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Insights */}
      <div className="rounded-2xl p-4 flex items-start gap-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
          <Sparkles className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
        </div>
        <div>
          <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таҳлили ҷадвал</p>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Ҷадвали сессия ба таври автоматӣ барои пешгирӣ аз бархӯрди вақт ва норасоии толорҳо таҳлил карда мешавад. Дар семестри интихобшуда ҳамагӣ {filteredExams.length} имтиҳон ба нақша гирифта шудааст.
          </p>
        </div>
      </div>
    </div>
  );
}
