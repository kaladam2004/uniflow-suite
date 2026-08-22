import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const WEEKDAY_LABEL: Record<string, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе", thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

export interface ClassroomRow {
  id: string; building: string; number: string; capacity: number; type: string; faculty_id: string | null;
  condition: string; has_projector: boolean; has_smart_board: boolean; floor: number | null;
}
export interface LessonSlotRow {
  id: string; classroom_id: string; weekday: string; week_type: string;
  time_slot: { start_time: string; end_time: string } | null;
  subject: { name_tg: string } | null; group: { name: string } | null;
}
export interface UpcomingExamRow { id: string; classroom_id: string; exam_date: string; subject: { name_tg: string } | null; group: { name: string } | null }

const MAX_SLOTS_PER_WEEK = 7 * 6;

export function useRectorAuditoriumsData() {
  const { data: semester } = useQuery({
    queryKey: ["ra-current-semester"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }).limit(20);
      return (data ?? []).find(s => s.is_current) ?? (data ?? [])[0] ?? null;
    },
  });

  const { data: classrooms = [], isLoading: loadingRooms } = useQuery({
    queryKey: ["ra-classrooms"],
    queryFn: async () => {
      const { data, error } = await supabase.from("classrooms").select("id, building, number, capacity, type, faculty_id, condition, has_projector, has_smart_board, floor").is("deleted_at", null).order("building").order("floor").order("number");
      if (error) return [];
      return (data ?? []) as unknown as ClassroomRow[];
    },
  });

  const { data: lessons = [], isLoading: loadingLessons } = useQuery({
    queryKey: ["ra-lessons", semester?.id],
    enabled: !!semester?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("schedule_lessons")
        .select("id, classroom_id, weekday, week_type, time_slot:time_slots(start_time, end_time), subject:subjects(name_tg), group:groups(name)")
        .eq("semester_id", semester!.id);
      if (error) return [];
      return (data ?? []) as unknown as LessonSlotRow[];
    },
  });

  const { data: upcomingExams = [] } = useQuery({
    queryKey: ["ra-upcoming-exams"],
    queryFn: async () => {
      const now = new Date();
      const in14 = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const { data, error } = await supabase.from("exams")
        .select("id, classroom_id, exam_date, subject:subjects(name_tg), group:groups(name)")
        .gte("exam_date", now.toISOString()).lte("exam_date", in14.toISOString())
        .not("classroom_id", "is", null)
        .order("exam_date");
      if (error) return [];
      return (data ?? []) as unknown as UpcomingExamRow[];
    },
  });

  const occupancy = useMemo(() => {
    const m = new Map<string, number>();
    lessons.forEach(l => { if (l.classroom_id) m.set(l.classroom_id, (m.get(l.classroom_id) ?? 0) + 1); });
    return m;
  }, [lessons]);

  const lessonsForRoom = (classroomId: string) => lessons.filter(l => l.classroom_id === classroomId);
  const examsForRoom = (classroomId: string) => upcomingExams.filter(e => e.classroom_id === classroomId);

  const byBuildingFloor = useMemo(() => {
    const buildings = new Map<string, Map<string, ClassroomRow[]>>();
    classrooms.forEach(c => {
      const floorKey = c.floor != null ? `${c.floor}-қабат` : "Ошёнаи номаълум";
      if (!buildings.has(c.building)) buildings.set(c.building, new Map());
      const floors = buildings.get(c.building)!;
      if (!floors.has(floorKey)) floors.set(floorKey, []);
      floors.get(floorKey)!.push(c);
    });
    return [...buildings.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([building, floors]) => ({
      building,
      floors: [...floors.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([floor, rooms]) => ({ floor, rooms })),
    }));
  }, [classrooms]);

  const underRepairCount = classrooms.filter(c => c.condition !== "good").length;

  return {
    isLoading: loadingRooms || loadingLessons,
    semester, classrooms, occupancy, lessonsForRoom, examsForRoom, byBuildingFloor, underRepairCount, upcomingExams,
    maxSlotsPerWeek: MAX_SLOTS_PER_WEEK,
  };
}
