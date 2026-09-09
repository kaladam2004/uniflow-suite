import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface GroupDetailRow {
  id: string; code: string; name: string;
  course: number; enrollment_year: number | null;
  is_active: boolean; faculty_id: string;
  curator_id: string | null;
  created_at: string;
}
export interface GroupDetailFaculty { id: string; name_tg: string; code: string }
export interface GroupDetailCurator { user_id: string; first_name: string | null; last_name: string | null; email: string | null }
export interface GroupDetailStudent {
  id: string; user_id: string; student_id_number: string;
  first_name: string | null; last_name: string | null; email: string | null; phone: string | null;
  course: number; status: string; gpa: number | null;
  study_form: string | null; funding_type: string | null;
}

/**
 * Shared data loader for the admin and rector group-detail pages
 * (previously two near-identical copies of this same query sequence).
 */
export function useGroupDetail(id: string | undefined) {
  const [grp, setGrp] = useState<GroupDetailRow | null>(null);
  const [faculty, setFaculty] = useState<GroupDetailFaculty | null>(null);
  const [curator, setCurator] = useState<GroupDetailCurator | null>(null);
  const [students, setStudents] = useState<GroupDetailStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { data: grpData } = await supabase
        .from("groups").select("*").eq("id", id).is("deleted_at", null).single();
      if (!grpData) { setNotFound(true); return; }
      setGrp(grpData as GroupDetailRow);

      const { data: facData } = await supabase
        .from("faculties").select("id, name_tg, code").eq("id", grpData.faculty_id).single();
      setFaculty(facData as GroupDetailFaculty);

      if (grpData.curator_id) {
        const { data: curData } = await supabase
          .from("profiles").select("user_id, first_name, last_name, email")
          .eq("user_id", grpData.curator_id).single();
        setCurator(curData as GroupDetailCurator);
      } else {
        setCurator(null);
      }

      const { data: stuRows } = await supabase
        .from("students")
        .select("id, user_id, student_id_number, course, status, gpa, study_form, funding_type, profiles(first_name, last_name, email, phone)")
        .eq("group_id", id)
        .is("deleted_at", null)
        .order("student_id_number");

      setStudents((stuRows ?? []).map((s: any) => ({
        id: s.id, user_id: s.user_id,
        student_id_number: s.student_id_number,
        first_name: s.profiles?.first_name ?? null,
        last_name:  s.profiles?.last_name  ?? null,
        email:      s.profiles?.email      ?? null,
        phone:      s.profiles?.phone      ?? null,
        study_form: s.study_form, funding_type: s.funding_type,
        course: s.course, status: s.status, gpa: s.gpa,
      })));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  return { grp, faculty, curator, students, loading, notFound, reload: load };
}
