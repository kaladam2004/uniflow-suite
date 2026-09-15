import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

export interface AuthorityDelegation {
  id: string; granted_by: string; delegate_user_id: string; delegate_role: string;
  faculty_id: string | null; department_id: string | null; scope_type: string; scope_value: Record<string, unknown>;
  valid_from: string; valid_until: string | null; is_active: boolean; created_at: string;
}
export interface DelegateCandidate { user_id: string; role: string; faculty_id: string | null; department_id: string | null; name: string }

export const SCOPE_TYPE_LABEL: Record<string, string> = {
  contract_approval_limit: "Ҳудуди тасдиқи шартнома", discipline_case_authority: "Ваколати парвандаи интизомӣ", dormitory_exception: "Истиснои хобгоҳ",
};

export function useAuthorityDelegations() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: delegations = [], isLoading } = useQuery({
    queryKey: ["gov-delegations"],
    queryFn: async () => {
      const { data, error } = await fromTable("authority_delegations").select("*").order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as AuthorityDelegation[];
    },
  });

  const { data: candidates = [] } = useQuery({
    queryKey: ["gov-delegate-candidates"],
    queryFn: async (): Promise<DelegateCandidate[]> => {
      const { data: roleRows } = await supabase.from("user_roles").select("user_id, role, faculty_id, department_id")
        .in("role", ["dean", "vice_dean", "head_of_department"]).is("revoked_at", null);
      const rows = roleRows ?? [];
      const userIds = [...new Set(rows.map(r => r.user_id))];
      if (userIds.length === 0) return [];
      const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      const profileMap = new Map((profiles ?? []).map(p => [p.user_id, p]));
      return rows.map(r => {
        const p = profileMap.get(r.user_id);
        return { user_id: r.user_id, role: r.role, faculty_id: r.faculty_id, department_id: r.department_id, name: p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : "—" };
      });
    },
  });

  const createDelegation = useMutation({
    mutationFn: async (payload: { delegate_user_id: string; delegate_role: string; faculty_id: string | null; department_id: string | null; scope_type: string; valid_until: string | null }) => {
      if (!user?.id) throw new Error("Сессияи шумо ба охир расид. Лутфан дубора ворид шавед.");
      const { error } = await fromTable("authority_delegations").insert({ ...payload, granted_by: user.id, is_active: true });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gov-delegations"] }),
  });

  const revokeDelegation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await fromTable("authority_delegations").update({ is_active: false, revoked_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gov-delegations"] }),
  });

  return { isLoading, delegations, candidates, createDelegation, revokeDelegation };
}
