import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CalendarDays, Search, RefreshCw, ChevronDown, ChevronRight, Building2,
  Users2, BookOpen, AlertTriangle, CheckCircle2, X, GraduationCap, FileCheck2, RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo, useRef } from "react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = {
  lecture: "Маъруза", seminar: "Семинар", lab: "Лаборатория", consultation: "Консултатсия",
};

const SEMESTER_LABEL: Record<string, string> = { autumn: "тирамоҳ", spring: "баҳор" };

export default function AcademicCouncilSchedulePage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [semesterFilter, setSemesterFilter] = useState<string>("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Full semester history (not just is_current) plus the real calendar
  // fields — start/end, exam window, retake windows — so this page actually
  // shows an academic calendar, not just a lesson-load monitor.
  const { data: allSemesters = [] } = useQuery({
    queryKey: ["ac-sched", "semesters-all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, is_current, start_date, end_date, exam_start, exam_end, r1_start, r1_end, r2_start, r2_end, academic_year:academic_years(name)")
        .order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const currentSemester = useMemo(
    () => (allSemesters as any[]).find((s) => s.id === semesterFilter) ?? (allSemesters as any[]).find((s) => s.is_current) ?? (allSemesters as any[])[0],
    [allSemesters, semesterFilter],
  );
  const semesterId = currentSemester?.id;

  const { data: faculties = [], isLoading: facLoading } = useQuery({
    queryKey: ["ac-sched", "faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["ac-sched", "groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id, course").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: lessons = [], isLoading: lessonsLoading } = useQuery({
    queryKey: ["ac-sched", "lessons", semesterId],
    enabled: !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday, lesson_kind, group_id, teacher_id, subject_id")
        .eq("semester_id", semesterId);
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["ac-sched", "subjects"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["ac-sched", "teachers"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name");
      return data ?? [];
    },
  });

  const isLoading = facLoading || lessonsLoading;
  const refreshAll = () => qc.invalidateQueries({ queryKey: ["ac-sched"] });

  const groupMap = useMemo(() => new Map((groups as any[]).map((g) => [g.id, g.name])), [groups]);
  const groupToFaculty = useMemo(() => new Map((groups as any[]).map((g) => [g.id, g.faculty_id])), [groups]);
  const subjectMap = useMemo(() => new Map((subjects as any[]).map((s) => [s.id, s.name_tg])), [subjects]);
  const teacherMap = useMemo(
    () => new Map((teachers as any[]).map((t) => [t.user_id, `${t.last_name ?? ""} ${t.first_name ?? ""}`.trim() || "Устоди номаълум"])),
    [teachers],
  );

  const facultyLessonCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of lessons as any[]) {
      const fid = groupToFaculty.get(l.group_id);
      if (fid) counts[fid] = (counts[fid] ?? 0) + 1;
    }
    return counts;
  }, [lessons, groupToFaculty]);

  const groupCountByFaculty = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const g of groups as any[]) counts[g.faculty_id] = (counts[g.faculty_id] ?? 0) + 1;
    return counts;
  }, [groups]);

  // Per-faculty drill-down: lessons grouped by subject + teacher, with the groups and lesson-kind mix behind each.
  const breakdownByFaculty = useMemo(() => {
    type Entry = { subjectId: string; teacherId: string; groupIds: Set<string>; count: number; kinds: Record<string, number> };
    const byFaculty: Record<string, Map<string, Entry>> = {};
    for (const l of lessons as any[]) {
      const fid = groupToFaculty.get(l.group_id);
      if (!fid) continue;
      if (!byFaculty[fid]) byFaculty[fid] = new Map();
      const key = `${l.subject_id}|${l.teacher_id}`;
      let entry = byFaculty[fid].get(key);
      if (!entry) {
        entry = { subjectId: l.subject_id, teacherId: l.teacher_id, groupIds: new Set(), count: 0, kinds: {} };
        byFaculty[fid].set(key, entry);
      }
      entry.groupIds.add(l.group_id);
      entry.count += 1;
      entry.kinds[l.lesson_kind] = (entry.kinds[l.lesson_kind] ?? 0) + 1;
    }
    const result: Record<string, Array<{ subjectId: string; teacherId: string; groupIds: string[]; count: number; kinds: Record<string, number> }>> = {};
    for (const [fid, entries] of Object.entries(byFaculty)) {
      result[fid] = Array.from(entries.values())
        .map((e) => ({ ...e, groupIds: Array.from(e.groupIds) }))
        .sort((a, b) => b.count - a.count);
    }
    return result;
  }, [lessons, groupToFaculty]);

  const filteredFaculties = useMemo(
    () => (faculties as any[]).filter((f) => f.name_tg.toLowerCase().includes(search.toLowerCase())),
    [faculties, search],
  );

  const totals = useMemo(() => {
    const gapFaculties = (faculties as any[]).filter(
      (f) => (groupCountByFaculty[f.id] ?? 0) > 0 && (facultyLessonCounts[f.id] ?? 0) === 0,
    ).length;
    return {
      faculties: (faculties as any[]).length,
      lessons: (lessons as any[]).length,
      groups: (groups as any[]).length,
      gaps: gapFaculties,
    };
  }, [faculties, groups, lessons, groupCountByFaculty, facultyLessonCounts]);

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Назорати ҷадвали дарсӣ</h1>
            {!isLoading && (
              <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{filteredFaculties.length} факултет</span>
            )}
          </div>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Назорати зичӣ ва пуррагии ҷадвали дарсии факултетҳо
            {currentSemester ? ` — семестри ${SEMESTER_LABEL[currentSemester.type] ?? currentSemester.type}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={semesterId ?? ""} onValueChange={setSemesterFilter}>
            <SelectTrigger className="h-9 w-[200px] rounded-xl text-[12.5px]">
              <SelectValue placeholder="Семестр" />
            </SelectTrigger>
            <SelectContent>
              {(allSemesters as any[]).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.academic_year?.name ?? ""} · {SEMESTER_LABEL[s.type] ?? s.type}{s.is_current ? " · ҷорӣ" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={refreshAll} className="h-9 w-9 rounded-xl" disabled={isLoading}>
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Academic calendar timeline — the actual "calendar" this page is named for */}
      {currentSemester && (
        <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[13px] font-bold flex items-center gap-2 mb-4" style={{ color: "hsl(var(--foreground))" }}>
            <GraduationCap className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            Тақвими семестр — {currentSemester.academic_year?.name} ({SEMESTER_LABEL[currentSemester.type] ?? currentSemester.type})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: CalendarDays, label: "Давомнокии семестр", from: currentSemester.start_date, to: currentSemester.end_date, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              { icon: FileCheck2, label: "Сессияи имтиҳонот", from: currentSemester.exam_start, to: currentSemester.exam_end, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
              { icon: RotateCcw, label: "Такрории 1", from: currentSemester.r1_start, to: currentSemester.r1_end, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
              { icon: RotateCcw, label: "Такрории 2", from: currentSemester.r2_start, to: currentSemester.r2_end, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
            ].map((p) => (
              <div key={p.label} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)" }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: p.bg }}>
                  <p.icon style={{ width: 16, height: 16, color: p.color }} strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{p.label}</p>
                  {p.from && p.to ? (
                    <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                      {format(new Date(p.from), "dd.MM")} – {format(new Date(p.to), "dd.MM.yyyy")}
                    </p>
                  ) : (
                    <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Танзим нашудааст</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary */}
      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Building2,     label: "Ҷамъи факултет", value: totals.faculties, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
            { icon: CalendarDays,  label: "Дарсҳои бор карда", value: totals.lessons, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
            { icon: AlertTriangle, label: "Ҷадвал бор нашудааст", value: totals.gaps, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
            { icon: Users2,        label: "Ҷамъи гурӯҳ", value: totals.groups, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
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

      {/* Search */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input ref={searchRef} type="text" placeholder="Ҷустуҷӯи факултет..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")}
              className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Faculty list */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="p-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[13px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <CalendarDays className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            Ҷадвали факултетҳо ({filteredFaculties.length})
          </h3>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
          </div>
        ) : filteredFaculties.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
              <CalendarDays className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              {search ? "Факултет ёфт нашуд" : "Факултет мавҷуд нест"}
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filteredFaculties.map((f: any) => {
              const lessonCount = facultyLessonCounts[f.id] ?? 0;
              const groupCount = groupCountByFaculty[f.id] ?? 0;
              const isGap = groupCount > 0 && lessonCount === 0;
              const isExpanded = expandedId === f.id;
              const breakdown = breakdownByFaculty[f.id] ?? [];

              return (
                <div key={f.id}>
                  <button
                    type="button"
                    onClick={() => lessonCount > 0 && setExpandedId(isExpanded ? null : f.id)}
                    className={cn(
                      "w-full flex items-center gap-4 px-4 py-3.5 text-left transition-colors",
                      lessonCount > 0 && "hover:bg-[hsl(var(--accent)/0.4)] cursor-pointer",
                    )}
                  >
                    <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                      <Building2 className="h-4.5 w-4.5" style={{ color: "hsl(217 80% 48%)" }} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{f.name_tg}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{groupCount} гурӯҳ</p>
                    </div>

                    <div className="hidden sm:flex flex-col items-end w-[80px] flex-shrink-0">
                      <span className="text-[15px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{lessonCount}</span>
                      <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>дарс</span>
                    </div>

                    <div className="flex-shrink-0">
                      {isGap ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-1 rounded-lg"
                          style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>
                          <AlertTriangle className="h-3 w-3" /> Ҷадвал бор нашудааст
                        </span>
                      ) : lessonCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-1 rounded-lg"
                          style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                          <CheckCircle2 className="h-3 w-3" /> Дар ҷадвал
                        </span>
                      ) : (
                        <span className="text-[10.5px] font-medium px-2 py-1 rounded-lg"
                          style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                          Гурӯҳ нест
                        </span>
                      )}
                    </div>

                    <div className="w-5 flex-shrink-0 flex justify-end">
                      {lessonCount > 0 && (
                        isExpanded
                          ? <ChevronDown className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                          : <ChevronRight className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                      )}
                    </div>
                  </button>

                  {isExpanded && lessonCount > 0 && (
                    <div className="px-4 pb-4 pt-1 space-y-1.5" style={{ background: "hsl(var(--muted)/0.3)" }}>
                      {breakdown.map((entry) => (
                        <div key={`${entry.subjectId}|${entry.teacherId}`}
                          className="flex items-center gap-3 py-2 px-3 rounded-xl"
                          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                          <div className="h-8 w-8 flex items-center justify-center rounded-lg flex-shrink-0"
                            style={{ background: "hsl(263 80% 60% / 0.12)" }}>
                            <BookOpen className="h-3.5 w-3.5" style={{ color: "hsl(263 76% 52%)" }} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>
                              {subjectMap.get(entry.subjectId) ?? "Фанни номаълум"}
                            </p>
                            <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                              {teacherMap.get(entry.teacherId) ?? "Устоди номаълум"} · {entry.groupIds.map((gid) => groupMap.get(gid) ?? "—").join(", ")}
                            </p>
                          </div>
                          <div className="hidden md:flex items-center gap-1 flex-shrink-0">
                            {Object.entries(entry.kinds).map(([k, c]) => (
                              <span key={k} className="text-[10px] font-medium px-1.5 py-0.5 rounded-md"
                                style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                                {KIND_LABEL[k] ?? k} ×{c}
                              </span>
                            ))}
                          </div>
                          <span className="text-[13px] font-bold tabular-nums flex-shrink-0" style={{ color: "hsl(var(--foreground))" }}>
                            {entry.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
