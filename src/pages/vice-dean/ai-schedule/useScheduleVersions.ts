import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type ScheduleVersionStatus = "draft" | "pending_approval" | "approved" | "published" | "rejected";

export interface ScheduleVersionRow {
  id: string;
  group_id: string;
  group_name: string;
  semester_id: string;
  version_no: number;
  status: ScheduleVersionStatus;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  submitted_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  generated_by: string | null;
  submitted_by: string | null;
  approved_by: string | null;
  rejected_by: string | null;
}

export function useOwnFacultyId() {
  const { roles } = useAuth();
  return roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id ?? null;
}

export function useScheduleVersions(facultyId: string | null) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["schedule-versions", facultyId],
    queryFn: async (): Promise<ScheduleVersionRow[]> => {
      const { data: groupsRaw, error: groupsErr } = await supabase
        .from("groups").select("id, name").eq("faculty_id", facultyId!).eq("is_active", true).is("deleted_at", null);
      if (groupsErr) throw groupsErr;
      const groupIds = (groupsRaw ?? []).map((g) => g.id);
      const groupNameById = new Map((groupsRaw ?? []).map((g) => [g.id, g.name]));
      if (groupIds.length === 0) return [];

      const { data, error } = await supabase
        .from("schedule_versions")
        .select("id, group_id, semester_id, version_no, status, is_active, notes, created_at, submitted_at, approved_at, rejected_at, rejection_reason, generated_by, submitted_by, approved_by, rejected_by")
        .in("group_id", groupIds)
        .order("created_at", { ascending: false });
      if (error) throw error;

      return (data ?? []).map((v) => ({ ...v, group_name: groupNameById.get(v.group_id) ?? v.group_id })) as ScheduleVersionRow[];
    },
    enabled: !!facultyId,
    retry: false,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["schedule-versions", facultyId] });

  return { ...query, invalidate };
}

export function useScheduleVersionActors(rows: ScheduleVersionRow[] | undefined) {
  const userIds = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows ?? []) {
      if (r.generated_by) s.add(r.generated_by);
      if (r.submitted_by) s.add(r.submitted_by);
      if (r.approved_by) s.add(r.approved_by);
      if (r.rejected_by) s.add(r.rejected_by);
    }
    return [...s];
  }, [rows]);

  return useQuery({
    queryKey: ["schedule-version-actors", userIds.join(",")],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      return new Map((data ?? []).map((p) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")]));
    },
    enabled: userIds.length > 0,
  });
}
