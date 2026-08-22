import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchSettings, upsertSetting, logSettingsAudit, fetchSettingsAuditLog,
  fetchAcademicSnapshot, fetchFinanceSnapshot, type SettingRow,
} from "@/pages/admin/system-control/lib/api";
import { getErrorMessage, isMissingColumnError } from "@/pages/rector/communications/useCommunicationCenterData";

/**
 * useGovernanceData — манбаи ягонаи ҳақиқат барои University Governance &
 * Control Center-и Ректор (/rector/settings). Функсияҳои асосии
 * system_settings (fetchSettings/upsertSetting/logSettingsAudit) ва
 * снапшотҳои академӣ/молиявӣ АЙНАН аз admin/system-control/lib/api.ts-и
 * Супер Админ reuse мешаванд — ҳеҷ нусхабардорӣ нест.
 *
 * Марзи воқеӣ (санҷидашуда дар RLS-и зинда): Ректор метавонад ФАҚАТ 4
 * калиди сиёсати академӣ (registration_open, nb_threshold_pct,
 * exam_block_unverified_contract, rector_approval_required)-ро тағйир
 * диҳад (миграцияи 20260714000003). Ҳама танзимоти дигар (maintenance_mode,
 * 2FA ва ғ.) танҳо аз они Супер Админ мемонанд. Барои чизе ки Ректор
 * бевосита карда наметавонад (додан/гирифтани нақш), ӯ дар governance_requests
 * дархост эҷод мекунад — Супер Админ иҷро мекунад. user_roles ҳеҷ гоҳ аз
 * ин саҳифа бевосита навишта намешавад.
 */

export const ACADEMIC_POLICY_KEYS = ["registration_open", "nb_threshold_pct", "exam_block_unverified_contract", "rector_approval_required"] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

export interface RoleRegisterRow {
  id: string; role: string; user_id: string; granted_at: string; revoked_at: string | null;
  faculty_id: string | null; department_id: string | null; group_id: string | null;
  userName: string; facultyName: string | null; departmentName: string | null;
}
export interface GovernanceRequest {
  id: string; request_type: string; title: string; description: string | null;
  target_user_id: string | null; target_role: string | null; target_faculty_id: string | null; target_department_id: string | null;
  status: "pending" | "approved" | "rejected" | "executed"; requested_by: string;
  reviewed_by: string | null; reviewed_at: string | null; review_note: string | null; created_at: string;
}

export function useGovernanceData() {
  const { user } = useAuth();
  const qc = useQueryClient();

  /* ── Танзимоти сиёсати академӣ (reuse аз Супер Админ) ── */
  const { data: policySettings = {}, isLoading: settingsLoading } = useQuery({
    queryKey: ["gov-settings"],
    queryFn: () => fetchSettings([...ACADEMIC_POLICY_KEYS]),
  });
  const { data: settingsAudit = [] } = useQuery({
    queryKey: ["gov-settings-audit"],
    queryFn: () => fetchSettingsAuditLog(40),
  });
  const { data: academicSnapshot } = useQuery({ queryKey: ["gov-academic"], queryFn: fetchAcademicSnapshot });
  const { data: financeSnapshot } = useQuery({ queryKey: ["gov-finance"], queryFn: fetchFinanceSnapshot });

  const savePolicySetting = useMutation({
    mutationFn: async ({ key, value, description }: { key: string; value: unknown; description?: string }) => {
      await upsertSetting(key, value, description);
      await logSettingsAudit("rector_policy_updated", key, { value });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["gov-settings"] }); qc.invalidateQueries({ queryKey: ["gov-settings-audit"] }); },
  });

  /* ── Сохтор: факултет/кафедра/гурӯҳ + сарони мафқуд ── */
  const { data: faculties = [] } = useQuery({
    queryKey: ["gov-faculties"],
    queryFn: async () => { const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg"); return data ?? []; },
  });
  const { data: departments = [] } = useQuery({
    queryKey: ["gov-departments"],
    queryFn: async () => { const { data } = await supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null).order("name_tg"); return data ?? []; },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ["gov-groups"],
    queryFn: async () => { const { count } = await supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null); return count ?? 0; },
  });

  /* ── Феҳристи нақшҳои роҳбарӣ/маъмурӣ (rector дорои дастрасии глобалӣ
     аст) — донишҷӯён/волидайн махсусан хориҷ карда шуданд: ҳазорон
     буда, барои "раҳбарии сохторӣ" маънои идоракунӣ надоранд. ── */
  const { data: allRoles = [] } = useQuery({
    queryKey: ["gov-user-roles"],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("id, role, user_id, granted_at, revoked_at, faculty_id, department_id, group_id")
        .is("revoked_at", null).not("role", "in", "(student,parent)").order("granted_at", { ascending: false });
      return data ?? [];
    },
  });
  const roleUserIds = useMemo(() => [...new Set(allRoles.map(r => r.user_id))], [allRoles]);
  const { data: roleProfiles = [] } = useQuery({
    queryKey: ["gov-role-profiles", roleUserIds.join(",")],
    queryFn: async () => { const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", roleUserIds); return data ?? []; },
    enabled: roleUserIds.length > 0,
  });

  const roleRegister: RoleRegisterRow[] = useMemo(() => allRoles.map(r => {
    const p = roleProfiles.find(x => x.user_id === r.user_id);
    return {
      ...r,
      userName: p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—") : "—",
      facultyName: r.faculty_id ? faculties.find(f => f.id === r.faculty_id)?.name_tg ?? null : null,
      departmentName: r.department_id ? departments.find(d => d.id === r.department_id)?.name_tg ?? null : null,
    };
  }), [allRoles, roleProfiles, faculties, departments]);

  const missingDeans = useMemo(() => faculties.filter(f => !allRoles.some(r => r.role === "dean" && r.faculty_id === f.id)), [faculties, allRoles]);
  const missingHeads = useMemo(() => departments.filter(d => !allRoles.some(r => r.role === "head_of_department" && r.department_id === d.id)), [departments, allRoles]);

  const roleCounts = useMemo(() => {
    const m = new Map<string, number>();
    allRoles.forEach(r => m.set(r.role, (m.get(r.role) ?? 0) + 1));
    return m;
  }, [allRoles]);

  /* ── Хобгоҳ ── */
  const { data: dormStats = { capacity: 0, allocated: 0, pending: 0 } } = useQuery({
    queryKey: ["gov-dorm"],
    queryFn: async () => {
      const [{ data: rooms }, { data: apps }] = await Promise.all([
        supabase.from("dorm_rooms").select("capacity"),
        supabase.from("dorm_applications").select("status").is("deleted_at", null),
      ]);
      const capacity = (rooms ?? []).reduce((s, r) => s + (r.capacity ?? 0), 0);
      const allocated = (apps ?? []).filter(a => a.status === "allocated").length;
      const pending = (apps ?? []).filter(a => a.status === "submitted" || a.status === "under_review").length;
      return { capacity, allocated, pending };
    },
  });

  /* ── Китобхона ── */
  const { data: libraryStats = { books: 0, pending: 0 } } = useQuery({
    queryKey: ["gov-library"],
    queryFn: async () => {
      const [{ count: books }, { data: subs }] = await Promise.all([
        supabase.from("books").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("is_published", true),
        fromTable("teacher_book_submissions").select("status"),
      ]);
      const pending = ((subs ?? []) as { status: string }[]).filter(s => s.status !== "approved" && s.status !== "rejected").length;
      return { books: books ?? 0, pending };
    },
  });

  /* ── Тасдиқҳои дар интизор (танҳо шумора — амали воқеӣ дар /rector/curriculum) ── */
  const { data: pendingCurricula = 0 } = useQuery({
    queryKey: ["gov-pending-curricula"],
    queryFn: async () => { const { count } = await supabase.from("curriculum_plans").select("id", { count: "exact", head: true }).eq("status", "draft").is("deleted_at", null); return count ?? 0; },
  });

  /* ── Дархостҳои идоракунӣ (delegation / emergency) ── */
  const { data: governanceRequests = [] } = useQuery({
    queryKey: ["gov-requests"],
    queryFn: async (): Promise<GovernanceRequest[]> => {
      const { data, error } = await fromTable("governance_requests").select("*").order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as GovernanceRequest[];
    },
  });

  const createRequest = useMutation({
    mutationFn: async (payload: { request_type: string; title: string; description: string | null; target_user_id?: string | null; target_role?: string | null; target_faculty_id?: string | null; target_department_id?: string | null }) => {
      const { error } = await fromTable("governance_requests").insert({ ...payload, requested_by: user!.id, status: "pending" });
      if (error) throw error;
      await logSettingsAudit("governance_request_created", null, { title: payload.title, type: payload.request_type });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gov-requests"] }),
  });
  const cancelRequest = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await fromTable("governance_requests").update({ status: "rejected", review_note: "Аз тарафи дархосткунанда бекор шуд" }).eq("id", id).eq("status", "pending");
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gov-requests"] }),
  });

  /* ── Иртибот (reuse аз ҷадвали воқеии announcements-и Маркази иртибот) ── */
  const { data: commStats = { active: 0, urgent: 0 } } = useQuery({
    queryKey: ["gov-comm"],
    queryFn: async () => {
      const { data } = await supabase.from("announcements").select("expires_at, priority").is("deleted_at", null).eq("is_published", true).limit(2000);
      const now = Date.now();
      const rows = (data ?? []) as unknown as { expires_at: string | null; priority?: string }[];
      const active = rows.filter(a => !a.expires_at || new Date(a.expires_at).getTime() >= now).length;
      const urgent = rows.filter(a => a.priority === "urgent").length;
      return { active, urgent };
    },
  });

  /* ── Феҳристи қарорҳои Ректор — аз audit_logs-и воқеӣ, на ҷадвали нав ── */
  const { data: rectorDecisions = [] } = useQuery({
    queryKey: ["gov-decisions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("id, actor_id, action, entity_type, entity_id, new_values, created_at")
        .in("entity_type", ["system_settings", "governance_requests", "curriculum_plan", "announcement", "calendar_event", "strategic_targets"])
        .order("created_at", { ascending: false }).limit(60);
      if (error) return [];
      return data ?? [];
    },
  });

  /* ── Паёми фавқулода (reuse-и ҳамон ҷадвали announcements) ── */
  const emergencyBroadcast = useMutation({
    mutationFn: async (payload: { title: string; body: string }) => {
      const base = { title: payload.title, body: payload.body, audience: "all", is_pinned: true, is_published: true, author_id: user!.id };
      let { error } = await supabase.from("announcements").insert({ ...base, priority: "urgent", category: "urgent" } as never);
      if (error && isMissingColumnError(error)) ({ error } = await supabase.from("announcements").insert(base as never));
      if (error) throw new Error(getErrorMessage(error));
      await logSettingsAudit("emergency_broadcast", null, { title: payload.title });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["gov-comm"] }),
  });

  const isLoading = settingsLoading || faculties.length === 0;

  return {
    isLoading,
    policySettings: policySettings as Record<string, SettingRow>, savePolicySetting, settingsAudit,
    academicSnapshot, financeSnapshot,
    faculties, departments, groupCount: groups,
    roleRegister, roleCounts, missingDeans, missingHeads,
    dormStats, libraryStats, pendingCurricula,
    governanceRequests, createRequest, cancelRequest,
    commStats, rectorDecisions, emergencyBroadcast,
  };
}
