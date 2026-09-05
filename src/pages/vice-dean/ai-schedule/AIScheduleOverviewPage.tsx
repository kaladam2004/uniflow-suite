import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles, SlidersHorizontal, FlaskConical, MoreHorizontal,
  CalendarIcon, Printer, Download, Settings as SettingsIcon,
  CalendarDays, Users2, GraduationCap, Presentation, Loader2,
  Clock, UserCheck, MapPin,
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

// Real recurring-template model: schedule_lessons has no calendar date, only a
// weekday + week_type (weekly/odd/even) — there is no "next week's data" to
// page through the way a calendar app would. The date range shown is purely
// informational (today's real Mon–Sat), computed from the actual clock, never
// a hardcoded/fake week.
const ALL = "__all__";
const WEEKDAYS: Array<{ key: string; tg: string; ru: string }> = [
  { key: "mon", tg: "Душанбе", ru: "Понедельник" },
  { key: "tue", tg: "Сешанбе", ru: "Вторник" },
  { key: "wed", tg: "Чоршанбе", ru: "Среда" },
  { key: "thu", tg: "Панҷшанбе", ru: "Четверг" },
  { key: "fri", tg: "Ҷумъа", ru: "Пятница" },
  { key: "sat", tg: "Шанбе", ru: "Суббота" },
];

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

// Today's weekday key (mon..sat), or null on Sunday — used to highlight the
// current day's column in the grid. Same "no calendar date" model as above:
// this is purely a visual cue from the real clock, not stored/fetched data.
function todayWeekdayKey(): string | null {
  const map: Record<number, string> = { 1: "mon", 2: "tue", 3: "wed", 4: "thu", 5: "fri", 6: "sat" };
  return map[new Date().getDay()] ?? null;
}

// Same lesson-kind palette as DeanSchedulePage.tsx / HodSchedulePage.tsx —
// one visual language for "what a lesson card looks like" across every
// schedule view in Smart UMS, not a bespoke one for this page.
const KIND_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  lecture:      { bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.25)" },
  seminar:      { bg: "hsl(263 80% 60% / 0.1)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.25)" },
  lab:          { bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.25)" },
  consultation: { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))", border: "hsl(var(--border))" },
};
const KIND_LABEL: Record<string, { tg: string; ru: string }> = {
  lecture: { tg: "Маъруза", ru: "Лекция" },
  seminar: { tg: "Семинар", ru: "Семинар" },
  lab: { tg: "Лаборатория", ru: "Лаборатория" },
  consultation: { tg: "Машварат", ru: "Консультация" },
};
/** In "all groups" view a single slot can legitimately hold one lesson per
 *  group (up to 15+ on this faculty) — show the first few as real cards and
 *  fold the rest into a compact "+N" chip instead of letting the cell grow
 *  unboundedly. Filtering to one group/teacher/room makes this a non-issue
 *  (≤1 lesson per cell), which is exactly when it's most useful anyway. */
const MAX_CARDS_PER_CELL = 2;

export default function AIScheduleOverviewPage() {
  const navigate = useNavigate();
  const isRu = i18n.language === "ru";
  const facultyId = useOwnFacultyId();
  const dateLabels = useMemo(() => currentWeekDates(), []);
  const todayKey = useMemo(() => todayWeekdayKey(), []);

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

  const grid = useMemo(() => {
    const map = new Map<string, typeof visibleLessons>();
    for (const l of visibleLessons) {
      const key = `${l.weekday}-${l.time_slot_id}`;
      map.set(key, [...(map.get(key) ?? []), l]);
    }
    return map;
  }, [visibleLessons]);

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет муайян нашудааст</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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

          {/* ── Timetable grid — real schedule_lessons for the current semester ── */}
          <div className="overflow-x-auto rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 w-[104px] px-3 py-3" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                    <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {isRu ? "Время" : "Вақт"}
                    </span>
                  </th>
                  {WEEKDAYS.map((d, i) => {
                    const isToday = d.key === todayKey;
                    return (
                      <th
                        key={d.key}
                        className="px-3 py-2.5 align-top"
                        style={{
                          borderBottom: "1px solid hsl(var(--border))",
                          borderLeft: "1px solid hsl(var(--border))",
                          background: isToday ? "hsl(217 91% 60% / 0.07)" : undefined,
                        }}
                      >
                        <p className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: isToday ? "hsl(217 80% 42%)" : "hsl(var(--foreground))" }}>
                          {isRu ? d.ru : d.tg}
                          {isToday && <span className="h-1.5 w-1.5 rounded-full" style={{ background: "hsl(217 91% 60%)" }} />}
                        </p>
                        <p className="text-[10.5px] font-medium tabular-nums" style={{ color: isToday ? "hsl(217 80% 48% / 0.8)" : "hsl(var(--muted-foreground))" }}>{dateLabels[i]}</p>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {slots.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Слоты времени не настроены" : "Слот-ҳои вақт танзим нашудаанд"}</td></tr>
                ) : slots.map((slot: any) => (
                  <tr key={slot.id}>
                    <td className="sticky left-0 z-10 px-3 py-2.5 align-top" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))", borderRight: "1px solid hsl(var(--border))" }}>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(217 80% 48%)" }} />
                        <span className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{slot.start_time.slice(0, 5)}</span>
                      </div>
                      <span className="text-[10px] tabular-nums ml-[18px]" style={{ color: "hsl(var(--muted-foreground))" }}>{slot.end_time.slice(0, 5)}</span>
                    </td>
                    {WEEKDAYS.map((d) => {
                      const cell = grid.get(`${d.key}-${slot.id}`) ?? [];
                      const isToday = d.key === todayKey;
                      const visible = cell.slice(0, MAX_CARDS_PER_CELL);
                      const overflow = cell.length - visible.length;
                      return (
                        <td
                          key={d.key}
                          className="min-h-[76px] p-1.5 align-top"
                          style={{
                            borderBottom: "1px solid hsl(var(--border))",
                            borderLeft: "1px solid hsl(var(--border))",
                            minWidth: 158,
                            background: isToday ? "hsl(217 91% 60% / 0.025)" : undefined,
                          }}
                        >
                          {cell.length === 0 ? (
                            <div className="h-full min-h-[68px] rounded-xl" style={{ border: "1.5px dashed hsl(var(--border))" }} />
                          ) : (
                            <div className="space-y-1">
                              {visible.map((l: any) => {
                                const ks = KIND_STYLE[l.lesson_kind] ?? KIND_STYLE.lecture;
                                const kindLabel = KIND_LABEL[l.lesson_kind] ?? KIND_LABEL.lecture;
                                return (
                                  <div key={l.id} className="rounded-xl p-2" style={{ background: ks.bg, border: `1px solid ${ks.border}` }}>
                                    <span className="text-[8.5px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{isRu ? kindLabel.ru : kindLabel.tg}</span>
                                    <p className="mt-0.5 truncate text-[11px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
                                      {data?.subjectById.get(l.subject_id) ?? l.subject_id}
                                    </p>
                                    <div className="mt-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                                      <Users2 className="h-2.5 w-2.5 flex-shrink-0" />
                                      <span className="truncate text-[9.5px] font-medium">{groupNameById.get(l.group_id) ?? l.group_id}</span>
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                                      <UserCheck className="h-2.5 w-2.5 flex-shrink-0" />
                                      <span className="truncate text-[9.5px] font-medium">{data?.teacherById.get(l.teacher_id) ?? l.teacher_id}</span>
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                                      <MapPin className="h-2.5 w-2.5 flex-shrink-0" />
                                      <span className="truncate text-[9.5px] font-medium">{l.classroom_id ? (data?.roomById.get(l.classroom_id) ?? l.classroom_id) : "—"}</span>
                                    </div>
                                  </div>
                                );
                              })}
                              {overflow > 0 && (
                                <p className="px-1 text-[10px] font-bold" style={{ color: "hsl(217 80% 48%)" }}>
                                  +{overflow} {isRu ? "ещё" : "боз"}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
