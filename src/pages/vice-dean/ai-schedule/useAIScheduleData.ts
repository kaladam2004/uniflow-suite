import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOwnFacultyId } from "./useScheduleVersions";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

export const WEEKDAYS: Array<{ key: Weekday; tg: string; ru: string }> = [
  { key: "mon", tg: "Душанбе", ru: "Понедельник" },
  { key: "tue", tg: "Сешанбе", ru: "Вторник" },
  { key: "wed", tg: "Чоршанбе", ru: "Среда" },
  { key: "thu", tg: "Панҷшанбе", ru: "Четверг" },
  { key: "fri", tg: "Ҷумъа", ru: "Пятница" },
  { key: "sat", tg: "Шанбе", ru: "Суббота" },
];

// Today's weekday key (mon..sat), or null on Sunday — the single source of
// "which column is today" for every grid in the AI Schedule Center (Overview,
// Week View, and every By-X drill-down via AIScheduleMiniGrid), so they all
// highlight the same day the same way instead of each computing it locally.
export function todayWeekdayKey(): Weekday | null {
  const map: Record<number, Weekday> = { 1: "mon", 2: "tue", 3: "wed", 4: "thu", 5: "fri", 6: "sat" };
  return map[new Date().getDay()] ?? null;
}

// One lesson-kind palette for every schedule grid in Smart UMS — matches
// DeanSchedulePage.tsx / HodSchedulePage.tsx exactly, so a lesson card looks
// the same regardless of which page it's rendered on.
export const KIND_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  lecture:      { bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.25)" },
  seminar:      { bg: "hsl(263 80% 60% / 0.1)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.25)" },
  lab:          { bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.25)" },
  consultation: { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))", border: "hsl(var(--border))" },
};
export const KIND_LABEL: Record<string, { tg: string; ru: string }> = {
  lecture: { tg: "Маъруза", ru: "Лекция" },
  seminar: { tg: "Семинар", ru: "Семинар" },
  lab: { tg: "Лаборатория", ru: "Лаборатория" },
  consultation: { tg: "Машварат", ru: "Консультация" },
};
/** In an unfiltered ("all X") grid, one cell can legitimately hold more than
 *  one lesson — show the first few as real cards and fold the rest into a
 *  compact "+N" chip instead of letting the cell grow unboundedly. */
export const MAX_CARDS_PER_CELL = 2;

export interface AIScheduleLesson {
  id: string;
  group_id: string;
  teacher_id: string;
  classroom_id: string | null;
  subject_id: string;
  weekday: string;
  time_slot_id: string;
  week_type: string;
  lesson_kind: string;
}

export interface TimeSlot { id: string; slot_number: number; start_time: string; end_time: string }
export interface GroupRow { id: string; name: string; code: string; course: number }
export interface RoomRow { id: string; building: string; number: string; type: string; capacity: number }

/** Groups run in different shifts (morning/afternoon), each with its own
 *  time_slots rows — a group's real schedule never spans the university's
 *  full slot list. Trims the universal slot list down to just the slots a
 *  given set of lessons actually uses, so a single-group/single-shift grid
 *  shows that group's real class-block hours instead of a blanket 8:00–17:50
 *  padded with rows that group never meets in. */
export function relevantSlots(lessons: AIScheduleLesson[], slots: TimeSlot[]): TimeSlot[] {
  const usedIds = new Set(lessons.map((l) => l.time_slot_id));
  return slots.filter((s) => usedIds.has(s.id));
}

/**
 * Shared data fetch for the AI Schedule Center's "views" (Overview, Week,
 * Day, By-Group/Teacher/Room): one faculty's current-semester schedule_lessons
 * plus the lookup tables needed to label them. Every one of those pages reads
 * the same live schedule_lessons rows — extracted here so each view differs
 * only in how it slices/presents the data, not in how it's fetched.
 */
export function useAIScheduleData() {
  const facultyId = useOwnFacultyId();

  const { data: semesters = [] } = useQuery({
    queryKey: ["ai-schedule-current-semester"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type").eq("is_current", true);
      return data ?? [];
    },
  });
  const semester = semesters[0] ?? null;

  const query = useQuery({
    queryKey: ["ai-schedule-shared-data", facultyId, semester?.id],
    queryFn: async () => {
      const [{ data: groupsRaw, error: gErr }, { data: slotsRaw, error: sErr }, { data: roomsRaw, error: rmErr }] = await Promise.all([
        supabase.from("groups").select("id, name, code, course").eq("faculty_id", facultyId!).eq("is_active", true).is("deleted_at", null).order("name"),
        supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number"),
        supabase.from("classrooms").select("id, building, number, type, capacity").eq("is_active", true).is("deleted_at", null).or(`faculty_id.eq.${facultyId},faculty_id.is.null`),
      ]);
      if (gErr) throw gErr;
      if (sErr) throw sErr;
      if (rmErr) throw rmErr;

      const groups = (groupsRaw ?? []) as GroupRow[];
      const groupIds = groups.map((g) => g.id);
      const empty = {
        groups, slots: (slotsRaw ?? []) as TimeSlot[], rooms: (roomsRaw ?? []) as RoomRow[],
        lessons: [] as AIScheduleLesson[], subjectById: new Map<string, string>(),
        teacherById: new Map<string, string>(), roomById: new Map<string, string>(),
        teacherIds: [] as string[],
      };
      if (groupIds.length === 0 || !semester) return empty;

      const { data: lessonsRaw, error: lErr } = await supabase
        .from("schedule_lessons")
        .select("id, group_id, teacher_id, classroom_id, subject_id, weekday, time_slot_id, week_type, lesson_kind")
        .in("group_id", groupIds)
        .eq("semester_id", semester.id);
      if (lErr) throw lErr;
      const lessons = (lessonsRaw ?? []) as AIScheduleLesson[];

      const subjectIds = [...new Set(lessons.map((l) => l.subject_id))];
      const teacherIds = [...new Set(lessons.map((l) => l.teacher_id))];

      const [{ data: subjects }, { data: profiles }] = await Promise.all([
        subjectIds.length ? supabase.from("subjects").select("id, name_tg").in("id", subjectIds) : Promise.resolve({ data: [] as { id: string; name_tg: string }[] }),
        teacherIds.length ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds) : Promise.resolve({ data: [] as { user_id: string; first_name: string | null; last_name: string | null }[] }),
      ]);

      return {
        groups, slots: (slotsRaw ?? []) as TimeSlot[], rooms: (roomsRaw ?? []) as RoomRow[], lessons,
        subjectById: new Map((subjects ?? []).map((s) => [s.id, s.name_tg])),
        teacherById: new Map((profiles ?? []).map((p) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")])),
        roomById: new Map((roomsRaw ?? []).map((r: RoomRow) => [r.id, `${r.building}-${r.number}`])),
        teacherIds,
      };
    },
    enabled: !!facultyId && !!semester,
    retry: false,
  });

  const groupNameById = useMemo(
    () => new Map((query.data?.groups ?? []).map((g) => [g.id, g.name])),
    [query.data?.groups],
  );

  return { facultyId, semester, groupNameById, ...query };
}
