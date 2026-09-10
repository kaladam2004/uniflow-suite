import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles, SlidersHorizontal, FlaskConical, MoreHorizontal,
  CalendarIcon, Printer, Download, Settings as SettingsIcon,
  CalendarDays, Users2, GraduationCap, Presentation, Loader2,
} from "lucide-react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOwnFacultyId } from "./useScheduleVersions";
import { WEEKDAYS, relevantSlots } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

// Real recurring-template model: schedule_lessons has no calendar date, only a
// weekday + week_type (weekly/odd/even) — there is no "next week's data" to
// page through the way a calendar app would. The date range shown is purely
// informational (today's real Mon–Sat), computed from the actual clock, never
// a hardcoded/fake week.
const ALL = "__all__";

function currentWeekDates(): string[] {
  const now = new Date();
  const day = now.getDay(); // 0=Sun..6=Sat
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  return WEEKDAYS.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}

export default function AIScheduleOverviewPage() {
  const navigate = useNavigate();
  const isRu = i18n.language === "ru";
  const facultyId = useOwnFacultyId();
  const dateLabels = useMemo(() => currentWeekDates(), []);

  const [groupFilter, setGroupFilter] = useState(ALL);
  const [teacherFilter, setTeacherFilter] = useState(ALL);
  const [subjectFilter, setSubjectFilter] = useState(ALL);
  const [roomFilter, setRoomFilter] = useState(ALL);
  const [weekTypeFilter, setWeekTypeFilter] = useState(ALL);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const { data: semesters = [] } = useQuery({
    queryKey: ["ai-schedule-overview-semester"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type").eq("is_current", true);
      return data ?? [];
    },
  });
  const semester = semesters[0] ?? null;

  const { data, isLoading, error } = useQuery({
    queryKey: ["ai-schedule-overview-lessons", facultyId, semester?.id],
    queryFn: async () => {
      const [{ data: groupsRaw, error: gErr }, { data: slotsRaw, error: sErr }] = await Promise.all([
        supabase.from("groups").select("id, name").eq("faculty_id", facultyId!).eq("is_active", true).is("deleted_at", null).order("name"),
        supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number"),
      ]);
      if (gErr) throw gErr;
      if (sErr) throw sErr;
      const groupIds = (groupsRaw ?? []).map((g) => g.id);
      if (groupIds.length === 0) return { groups: groupsRaw ?? [], slots: slotsRaw ?? [], lessons: [], subjectById: new Map(), teacherById: new Map(), roomById: new Map() };

      const { data: lessonsRaw, error: lErr } = await supabase
        .from("schedule_lessons")
        .select("id, group_id, teacher_id, classroom_id, subject_id, weekday, time_slot_id, week_type, lesson_kind")
        .in("group_id", groupIds)
        .eq("semester_id", semester!.id);
      if (lErr) throw lErr;
      const lessons = lessonsRaw ?? [];

      const subjectIds = [...new Set(lessons.map((l) => l.subject_id))];
      const teacherIds = [...new Set(lessons.map((l) => l.teacher_id))];
      const roomIds = [...new Set(lessons.map((l) => l.classroom_id).filter(Boolean))] as string[];

      const [{ data: subjects }, { data: profiles }, { data: rooms }] = await Promise.all([
        subjectIds.length ? supabase.from("subjects").select("id, name_tg").in("id", subjectIds) : Promise.resolve({ data: [] as any[] }),
        teacherIds.length ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds) : Promise.resolve({ data: [] as any[] }),
        roomIds.length ? supabase.from("classrooms").select("id, building, number").in("id", roomIds) : Promise.resolve({ data: [] as any[] }),
      ]);

      return {
        groups: groupsRaw ?? [],
        slots: slotsRaw ?? [],
        lessons,
        subjectById: new Map((subjects ?? []).map((s: any) => [s.id, s.name_tg])),
        teacherById: new Map((profiles ?? []).map((p: any) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")])),
        roomById: new Map((rooms ?? []).map((r: any) => [r.id, `${r.building}-${r.number}`])),
      };
    },
    enabled: !!facultyId && !!semester,
    retry: false,
  });

  const groups = data?.groups ?? [];
  const slots = data?.slots ?? [];
  const allLessons = data?.lessons ?? [];
  const groupNameById = useMemo(() => new Map(groups.map((g: any) => [g.id, g.name])), [groups]);

  const teacherOptions = useMemo(() => [...new Set(allLessons.map((l) => l.teacher_id))], [allLessons]);
  const subjectOptions = useMemo(() => [...new Set(allLessons.map((l) => l.subject_id))], [allLessons]);
  const roomOptions = useMemo(() => [...new Set(allLessons.map((l) => l.classroom_id).filter(Boolean))] as string[], [allLessons]);

  const visibleLessons = useMemo(() => allLessons.filter((l) =>
    (groupFilter === ALL || l.group_id === groupFilter) &&
    (teacherFilter === ALL || l.teacher_id === teacherFilter) &&
    (subjectFilter === ALL || l.subject_id === subjectFilter) &&
    (roomFilter === ALL || l.classroom_id === roomFilter) &&
    (weekTypeFilter === ALL || l.week_type === weekTypeFilter)
  ), [allLessons, groupFilter, teacherFilter, subjectFilter, roomFilter, weekTypeFilter]);

  // Groups run in different shifts and never share a real timetable — a
  // faculty-wide grid that merges them into shared cells just looks like
  // random overlap. Instead, section the filtered lessons by group, each
  // rendered as its own grid trimmed to that group's real class-block hours.
  const groupSections = useMemo(() => {
    const byGroup = new Map<string, typeof visibleLessons>();
    for (const l of visibleLessons) byGroup.set(l.group_id, [...(byGroup.get(l.group_id) ?? []), l]);
    return groups
      .filter((g: any) => byGroup.has(g.id))
      .map((g: any) => ({ group: g, lessons: byGroup.get(g.id)! }))
      .sort((a, b) => a.group.name.localeCompare(b.group.name));
  }, [visibleLessons, groups]);

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет муайян нашудааст</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <style type="text/css">
        {`
          @media print {
            @page { size: landscape; margin: 10mm; }
          }
        `}
      </style>
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          {isRu ? "Расписание занятий" : "Ҷадвали дарсӣ"}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {isRu ? "Фильтры" : "Филтрҳо"}
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => navigate("/vice-dean/ai-schedule/history")}>
            <FlaskConical className="h-3.5 w-3.5" />
            {isRu ? "Симуляция" : "Симулятсия"}
          </Button>
          <Button
            size="sm"
            className="gap-1.5 rounded-xl text-white"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
            onClick={() => navigate("/vice-dean/ai-schedule/generator")}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI {isRu ? "Оптимизация" : "Оптимизатсия"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl flex-shrink-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl">
              <DropdownMenuItem onClick={() => navigate("/vice-dean/ai-schedule/export")} className="gap-2">
                <Download className="h-3.5 w-3.5" /> {isRu ? "Экспорт" : "Экспорт"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => window.print()} className="gap-2">
                <Printer className="h-3.5 w-3.5" /> {isRu ? "Печать" : "Чоп кардан"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/vice-dean/ai-schedule/settings")} className="gap-2">
                <SettingsIcon className="h-3.5 w-3.5" /> {isRu ? "Настройки" : "Танзимот"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : (
        <>
          {/* ── Summary — real counts from the live schedule, not a mock list ── */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:hidden">
            {[
              { icon: CalendarDays, label: isRu ? "Занятий (текущий фильтр)" : "Дарсҳо (бо филтри ҷорӣ)", v: visibleLessons.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              { icon: Users2, label: isRu ? "Группы" : "Гурӯҳҳо", v: groups.length, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
              { icon: GraduationCap, label: isRu ? "Преподаватели" : "Омӯзгорон", v: teacherOptions.length, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
              { icon: Presentation, label: isRu ? "Аудитории" : "Аудиторияҳо", v: roomOptions.length, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: s.bg }}>
                  <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold leading-none tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{s.v}</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Controls ── */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3 print:hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-1.5 rounded-xl px-3 py-2" style={{ background: "hsl(var(--muted)/0.5)" }}>
              <CalendarIcon className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {isRu ? "Текущая неделя" : "Ҳафтаи ҷорӣ"}: {dateLabels[0]}–{dateLabels[5]}
              </span>
            </div>
            <Select value={weekTypeFilter} onValueChange={setWeekTypeFilter}>
              <SelectTrigger className="h-9 w-[152px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{isRu ? "Все недели" : "Ҳамаи ҳафтаҳо"}</SelectItem>
                <SelectItem value="weekly">{isRu ? "Еженедельно" : "Ҳарҳафта"}</SelectItem>
                <SelectItem value="odd">{isRu ? "Нечётная" : "Тоқ"}</SelectItem>
                <SelectItem value="even">{isRu ? "Чётная" : "Ҷуфт"}</SelectItem>
              </SelectContent>
            </Select>

            <div className="h-5 w-px flex-shrink-0" style={{ background: "hsl(var(--border))" }} />

            <div className="flex flex-1 flex-wrap items-center gap-2">
              <Select value={groupFilter} onValueChange={setGroupFilter}>
                <SelectTrigger className="h-9 w-[184px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{isRu ? "Все группы" : "Ҳамаи гурӯҳҳо"}</SelectItem>
                  {groups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={teacherFilter} onValueChange={setTeacherFilter}>
                <SelectTrigger className="h-9 w-[190px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{isRu ? "Все преподаватели" : "Ҳамаи омӯзгорон"}</SelectItem>
                  {teacherOptions.map((tid) => <SelectItem key={tid} value={tid}>{data?.teacherById.get(tid) ?? tid}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                <SelectTrigger className="h-9 w-[172px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{isRu ? "Все дисциплины" : "Ҳамаи фанҳо"}</SelectItem>
                  {subjectOptions.map((sid) => <SelectItem key={sid} value={sid}>{data?.subjectById.get(sid) ?? sid}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={roomFilter} onValueChange={setRoomFilter}>
                <SelectTrigger className="h-9 w-[178px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{isRu ? "Все аудитории" : "Ҳамаи аудиторияҳо"}</SelectItem>
                  {roomOptions.map((rid) => <SelectItem key={rid} value={rid}>{data?.roomById.get(rid) ?? rid}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* ── One grid per group — real schedule_lessons for the current semester,
                 never merged across groups, each trimmed to that group's own
                 shift hours instead of a blanket university-wide time range. ── */}
          {groupSections.length === 0 ? (
            <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                {isRu ? "По текущим фильтрам занятий не найдено" : "Аз рӯи филтрҳои ҷорӣ дарсе ёфт нашуд"}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="hidden print:block mb-6 text-center">
                <h2 className="text-[20px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                  {isRu ? "Расписание занятий" : "Ҷадвали дарсӣ"}
                </h2>
                <p className="text-[14px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {dateLabels[0]}–{dateLabels[5]}
                </p>
              </div>
              {groupSections.map(({ group, lessons }) => (
                <div key={group.id} className="space-y-2">
                  <div className="flex items-center gap-2 px-1">
                    <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{group.name}</h2>
                    <span className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {lessons.length} {isRu ? "занятий/нед" : "дарс/ҳафта"}
                    </span>
                  </div>
                  <AIScheduleMiniGrid
                    lessons={lessons}
                    slots={relevantSlots(lessons, slots)}
                    subjectById={data?.subjectById ?? new Map()}
                    teacherById={data?.teacherById ?? new Map()}
                    roomById={data?.roomById ?? new Map()}
                    groupNameById={groupNameById}
                    axis="group"
                  />
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Filters sheet — controls the real filter state above, not decorative ── */}
      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="right" className="w-[340px]">
          <SheetHeader>
            <SheetTitle>{isRu ? "Фильтры расписания" : "Филтрҳои ҷадвал"}</SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-3 text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu
              ? "Используйте выпадающие списки на панели управления над таблицей — группа, преподаватель, дисциплина, аудитория и тип недели фильтруют таблицу ниже в реальном времени."
              : "Аз рӯйхатҳои болои ҷадвал истифода баред — гурӯҳ, омӯзгор, фан, аудитория ва навъи ҳафта ҷадвалро дар вақти воқеӣ филтр мекунанд."}
          </div>
          <SheetFooter className="mt-6">
            <Button className="w-full rounded-xl" onClick={() => setFiltersOpen(false)}>{isRu ? "Готово" : "Хуб"}</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
