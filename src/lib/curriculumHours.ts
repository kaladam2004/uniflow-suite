import { supabase } from "@/integrations/supabase/client";

export interface CurriculumHours {
  lecture_hours: number;
  seminar_hours: number;
  lab_hours: number;
}

/**
 * The official lecture/seminar/lab hour split for a subject, resolved via
 * the group's explicit curriculum link (group_schedule_configs.group_id +
 * semester_id -> curriculum_plan_id + curriculum_semester_number, "never
 * auto-guessed" per that column's own migration comment) and
 * curriculum_subjects. Returns null when the group isn't curriculum-linked
 * for that semester, or the subject isn't in that semester's plan — callers
 * should fall back to manual entry rather than silently defaulting to 0,
 * since 0 hours is invisible to the AI scheduler (schedule-readiness and
 * _scheduler.ts both read these three columns directly, never
 * hours_per_week).
 */
export async function fetchCurriculumHours(
  groupId: string,
  semesterId: string,
  subjectId: string,
): Promise<CurriculumHours | null> {
  const { data: cfg } = await supabase
    .from("group_schedule_configs")
    .select("curriculum_plan_id, curriculum_semester_number")
    .eq("group_id", groupId)
    .eq("semester_id", semesterId)
    .maybeSingle();

  if (!cfg?.curriculum_plan_id || !cfg?.curriculum_semester_number) return null;

  const { data: cs } = await supabase
    .from("curriculum_subjects")
    .select("lecture_hours, seminar_hours, lab_hours")
    .eq("curriculum_plan_id", cfg.curriculum_plan_id)
    .eq("semester_number", cfg.curriculum_semester_number)
    .eq("subject_id", subjectId)
    .maybeSingle();

  if (!cs) return null;

  return {
    lecture_hours: cs.lecture_hours ?? 0,
    seminar_hours: cs.seminar_hours ?? 0,
    lab_hours: cs.lab_hours ?? 0,
  };
}
