import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface GroupMember { id: string; idNumber: string; name: string }

export function useGroupMembers(groupId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["perf-group-members", groupId],
    enabled: enabled && !!groupId,
    queryFn: async (): Promise<GroupMember[]> => {
      const { data: studs } = await supabase.from("students")
        .select("id, user_id, student_id_number").eq("group_id", groupId!).is("deleted_at", null);
      const userIds = (studs ?? []).map(s => s.user_id);
      let profiles: { user_id: string; first_name: string | null; last_name: string | null }[] = [];
      if (userIds.length) {
        const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
        profiles = data ?? [];
      }
      return (studs ?? []).map(s => {
        const p = profiles.find(x => x.user_id === s.user_id);
        return { id: s.id, idNumber: s.student_id_number, name: (`${p?.last_name ?? ""} ${p?.first_name ?? ""}`.trim()) || "Донишҷӯ" };
      });
    },
  });
}
