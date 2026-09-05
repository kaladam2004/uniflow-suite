import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ScheduleDraftConflict {
  version_no: number;
  status: "pending_approval" | "approved";
}

/**
 * Warns when a group has an in-flight AI Schedule draft (submitted for
 * approval, or approved but not yet published) so a direct edit made via
 * the legacy schedule pages (SchedulePage / DeanSchedulePage /
 * HodSchedulePage) doesn't silently conflict with it. This is the
 * early, soft warning; the hard backstop is publish_schedule_version's
 * base_fingerprint staleness check, which refuses to publish over a
 * live schedule that changed after the draft was captured.
 */
export function useScheduleDraftConflicts(groupIds: string[], semesterId: string | null | undefined) {
  const key = groupIds.slice().sort().join(",");
  return useQuery({
    queryKey: ["schedule-draft-conflicts", key, semesterId],
    queryFn: async (): Promise<Map<string, ScheduleDraftConflict>> => {
      const { data, error } = await supabase
        .from("schedule_versions")
        .select("group_id, semester_id, version_no, status")
        .in("group_id", groupIds)
        .eq("semester_id", semesterId!)
        .in("status", ["pending_approval", "approved"])
        .order("version_no", { ascending: false });
      if (error) throw error;
      const map = new Map<string, ScheduleDraftConflict>();
      for (const row of data ?? []) {
        if (!map.has(row.group_id)) {
          map.set(row.group_id, { version_no: row.version_no, status: row.status as ScheduleDraftConflict["status"] });
        }
      }
      return map;
    },
    enabled: groupIds.length > 0 && !!semesterId,
    staleTime: 30_000,
  });
}
