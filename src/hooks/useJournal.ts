import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type AttStatus = Database["public"]["Enums"]["attendance_status"];
type GradeKind = Database["public"]["Enums"]["grade_kind"];

export interface Lesson {
  id: string;
  group_id: string;
  subject_id: string;
  teacher_id: string;
  weekday: string;
  time_slot_id: string;
  semester_id: string;
}

export interface StudentWithProfile {
  id: string;
  user_id: string;
  student_id_number: string;
  first_name?: string;
  last_name?: string;
}

export interface JournalInstance {
  id: string;
  lesson_date: string;
  topic: string | null;
  schedule_lesson_id: string;
}

export const useJournal = () => {
  const queryClient = useQueryClient();

  // 1. Fetch current semester
  const useCurrentSemester = () => useQuery({
    queryKey: ["semesters", "current"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("semesters")
        .select("*")
        .eq("is_current", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    }
  });

  // 2. Fetch lessons based on role
  const useLessons = (primaryRole: string, userId: string, facultyId?: string) => useQuery({
    queryKey: ["journal", "lessons", primaryRole, userId],
    queryFn: async () => {
      let query = supabase
        .from("schedule_lessons")
        .select(`
          *,
          group:groups(name),
          subject:subjects(name_tg, name_ru)
        `);
      
      const { data: semester } = await supabase
        .from("semesters")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();
      
      if (semester) {
        query = query.eq("semester_id", semester.id);
      }

      if (primaryRole === "teacher") {
        query = query.eq("teacher_id", userId);
      } else if (facultyId && (primaryRole === "dean" || primaryRole === "vice_dean")) {
        const { data: groups } = await supabase.from("groups").select("id").eq("faculty_id", facultyId);
        if (groups) {
          query = query.in("group_id", groups.map(g => g.id));
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as any[];
    },
    enabled: !!primaryRole && !!userId
  });

  // 3. Fetch students for a group
  const useGroupStudents = (groupId?: string) => useQuery({
    queryKey: ["groups", groupId, "students"],
    queryFn: async () => {
      if (!groupId) return [];
      const { data: studs, error: studErr } = await supabase
        .from("students")
        .select("id, user_id, student_id_number")
        .eq("group_id", groupId)
        .is("deleted_at", null);
      
      if (studErr) throw studErr;
      if (!studs) return [];

      const userIds = studs.map(s => s.user_id);
      const { data: profs, error: profErr } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", userIds);
      
      if (profErr) throw profErr;

      return studs.map(s => {
        const p = profs?.find(p => p.user_id === s.user_id);
        return { ...s, first_name: p?.first_name, last_name: p?.last_name };
      }).sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? "")) as StudentWithProfile[];
    },
    enabled: !!groupId
  });

  // 4. Fetch/Create lesson instance
  const useLessonInstance = (lessonId?: string, date?: string) => useQuery({
    queryKey: ["journal", "instance", lessonId, date],
    queryFn: async () => {
      if (!lessonId || !date) return null;
      
      const { data, error } = await supabase
        .from("lesson_instances")
        .select("*")
        .eq("schedule_lesson_id", lessonId)
        .eq("lesson_date", date)
        .maybeSingle();
      
      if (error) throw error;
      
      if (!data) {
        // We don't automatically create here to keep it pure. 
        // Component will call create mutation if needed.
        return null;
      }
      
      return data as JournalInstance;
    },
    enabled: !!lessonId && !!date
  });

  // 5. Fetch attendance and grades for an instance
  const useInstanceData = (instanceId?: string) => useQuery({
    queryKey: ["journal", "instance-data", instanceId],
    queryFn: async () => {
      if (!instanceId) return { attendance: {}, grades: {} };

      const [attRes, gradeRes] = await Promise.all([
        supabase.from("attendance").select("*").eq("lesson_instance_id", instanceId),
        supabase.from("current_grades").select("*").eq("lesson_instance_id", instanceId)
      ]);

      if (attRes.error) throw attRes.error;
      if (gradeRes.error) throw gradeRes.error;

      const attendance: Record<string, AttStatus> = {};
      const notes: Record<string, string> = {};
      attRes.data?.forEach(a => {
        attendance[a.student_id] = a.status;
        notes[a.student_id] = a.notes || "";
      });

      const grades: Record<string, { grade: number; kind: GradeKind }> = {};
      gradeRes.data?.forEach(g => {
        grades[g.student_id] = { grade: Number(g.grade), kind: g.kind };
      });

      return { attendance, notes, grades };
    },
    enabled: !!instanceId
  });

  // 6. Mutations
  const createInstance = useMutation({
    mutationFn: async ({ lessonId, date, topic }: { lessonId: string, date: string, topic?: string }) => {
      const { data, error } = await supabase
        .from("lesson_instances")
        .insert({ schedule_lesson_id: lessonId, lesson_date: date, topic: topic || null })
        .select()
        .single();
      if (error) throw error;
      return data as JournalInstance;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["journal", "instance", data.schedule_lesson_id, data.lesson_date] });
    }
  });

  const saveJournalData = useMutation({
    mutationFn: async ({ 
      instanceId, 
      topic, 
      attendanceRows, 
      gradeRows 
    }: { 
      instanceId: string, 
      topic?: string,
      attendanceRows: any[],
      gradeRows: any[]
    }) => {
      const promises = [];

      if (topic !== undefined) {
        promises.push(supabase.from("lesson_instances").update({ topic: topic || null }).eq("id", instanceId));
      }

      if (attendanceRows.length > 0) {
        promises.push(supabase.from("attendance").upsert(attendanceRows, { onConflict: "lesson_instance_id,student_id" }));
      }

      // Grades are handled as a clear-and-insert for simplicity/consistency with original code
      // but upsert is better if we have a unique constraint.
      if (gradeRows.length > 0 || true) { // Always clear if we have rows to ensure consistency
        await supabase.from("current_grades").delete().eq("lesson_instance_id", instanceId);
        if (gradeRows.length > 0) {
          promises.push(supabase.from("current_grades").insert(gradeRows));
        }
      }

      const results = await Promise.all(promises);
      const firstError = results.find(r => r.error);
      if (firstError) throw firstError.error;
      
      return true;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["journal", "instance-data", variables.instanceId] });
      toast.success("Дандаго бо муваффақият захира шуд");
    },
    onError: (error: any) => {
      toast.error(error.message);
    }
  });

  return {
    useCurrentSemester,
    useLessons,
    useGroupStudents,
    useLessonInstance,
    useInstanceData,
    createInstance,
    saveJournalData
  };
};
