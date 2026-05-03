import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Returns the single group the current user is curator of (with faculty info).
 * If user has multiple curator assignments, returns the first one — by spec,
 * curators see only one group, no selector.
 */
export function useCuratorGroup() {
  const { user } = useAuth();

  const { data: curatorRole, isLoading: roleLoading } = useQuery({
    queryKey: ["curator-role", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("group_id, faculty_id")
        .eq("user_id", user!.id)
        .eq("role", "curator")
        .is("revoked_at", null)
        .not("group_id", "is", null)
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const groupId = curatorRole?.group_id ?? null;

  const { data: group, isLoading: groupLoading } = useQuery({
    queryKey: ["curator-group-info", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, name, code, course, faculty_id, faculty:faculties(name_tg)")
        .eq("id", groupId!)
        .maybeSingle();
      return data;
    },
  });

  return { groupId, group, loading: roleLoading || groupLoading };
}
