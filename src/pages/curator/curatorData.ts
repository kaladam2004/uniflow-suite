import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type CuratorSubject = {
  id: string;
  name_tg: string;
  teacher?: { first_name?: string | null; last_name?: string | null } | null;
  hours_per_week?: number | null;
  source: "schedule" | "rating" | "load";
};

export type CuratorStudent = {
  id: string;
  student_id_number?: string | null;
  status?: string | null;
  course?: number | null;
  funding_type?: string | null;
  profile?: {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    phone?: string | null;
    avatar_url?: string | null;
  } | null;
};

export function useCurrentSemester(queryKey = "curator-active-semester") {
  return useQuery({
    queryKey: [queryKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("semesters")
        .select("id, type, start_date, end_date, is_current")
        .eq("is_current", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useCuratorStudents(groupId: string | null, includeContacts = false) {
  return useQuery({
    queryKey: ["curator-students", groupId, includeContacts],
    enabled: !!groupId,
    queryFn: async () => {
      const profileFields = includeContacts
        ? "first_name, last_name, email, phone, avatar_url"
        : "first_name, last_name, avatar_url";
      const { data, error } = await supabase
        .from("students")
        .select(`id, student_id_number, status, course, funding_type, profile:profiles!students_profile_fkey(${profileFields})`)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as CuratorStudent[];
    },
  });
}

export function useCuratorSubjects(groupId: string | null, semesterId?: string | null) {
  return useQuery({
    queryKey: ["curator-subjects", groupId, semesterId],
    enabled: !!groupId && !!semesterId,
    queryFn: async () => {
      const [scheduled, rated, loads] = await Promise.all([
        supabase
          .from("schedule_lessons")
          .select("subject:subjects(id, name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name)")
          .eq("group_id", groupId!)
          .eq("semester_id", semesterId!),
        supabase
          .from("ratings")
          .select("subject:subjects(id, name_tg)")
          .eq("group_id", groupId!)
          .eq("semester_id", semesterId!),
        supabase
          .from("teacher_loads")
          .select("subject:subjects(id, name_tg), teacher:profiles(first_name, last_name), hours_per_week")
          .eq("group_id", groupId!)
          .eq("semester_id", semesterId!)
          .is("deleted_at", null),
      ]);

      const firstError = scheduled.error ?? rated.error ?? loads.error;
      if (firstError) throw firstError;

      const map = new Map<string, CuratorSubject>();
      const add = (subject: any, source: CuratorSubject["source"], teacher?: any, hours?: number | null) => {
        if (!subject?.id) return;
        const existing = map.get(subject.id);
        map.set(subject.id, {
          id: subject.id,
          name_tg: subject.name_tg ?? "—",
          teacher: existing?.teacher ?? teacher ?? null,
          hours_per_week: existing?.hours_per_week ?? hours ?? null,
          source: existing?.source === "schedule" ? "schedule" : source,
        });
      };

      (scheduled.data ?? []).forEach((row: any) => add(row.subject, "schedule", row.teacher));
      (rated.data ?? []).forEach((row: any) => add(row.subject, "rating"));
      (loads.data ?? []).forEach((row: any) => add(row.subject, "load", row.teacher, row.hours_per_week));

      return Array.from(map.values()).sort((a, b) => a.name_tg.localeCompare(b.name_tg, "tg"));
    },
  });
}

export const studentName = (student: CuratorStudent | any) =>
  `${student.profile?.last_name ?? ""} ${student.profile?.first_name ?? ""}`.trim() || "—";

export const formatTeacher = (teacher?: { first_name?: string | null; last_name?: string | null } | null) => {
  if (!teacher) return "—";
  const initial = teacher.first_name ? `${teacher.first_name[0]}.` : "";
  return `${teacher.last_name ?? ""} ${initial}`.trim() || "—";
};
