import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

export const CATEGORY_HANDLER_ROLES: Record<string, string[]> = {
  dormitory: ["dormitory_manager"],
  library: ["librarian"],
  academic: ["dean", "vice_dean", "head_of_department"],
  discipline: [],
  other: [],
};

export interface ComplaintRow {
  id: string; category: string; subject: string; description: string; status: string; priority: string;
  created_at: string; submitter_id: string; assigned_to: string | null; attachment_url: string | null; attachment_name: string | null; due_date: string | null;
}
export interface ComplaintReplyRow { id: string; complaint_id: string; author_id: string; body: string; is_internal_note: boolean; created_at: string }
export interface HandlerCandidate { user_id: string; role: string; name: string }

function daysSince(dateStr: string) { return Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)); }

export function useRectorComplaintsData() {
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ["rector-complaints"],
    queryFn: async () => {
      const { data, error } = await fromTable("complaints").select("id, category, subject, description, status, priority, created_at, submitter_id, assigned_to, attachment_url, attachment_name, due_date").order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as ComplaintRow[];
    },
  });

  const peopleIds = useMemo(() => [...new Set([...complaints.map(c => c.submitter_id), ...complaints.map(c => c.assigned_to).filter(Boolean) as string[]])], [complaints]);
  const { data: profiles = [] } = useQuery({
    queryKey: ["rector-complaints-profiles", peopleIds.join(",")],
    enabled: peopleIds.length > 0,
    queryFn: async () => { const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", peopleIds); return data ?? []; },
  });
  const personName = (userId: string | null) => {
    if (!userId) return null;
    const p = profiles.find(pr => pr.user_id === userId);
    return p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || null : null;
  };

  const { data: handlerRoleRows = [] } = useQuery({
    queryKey: ["rector-complaints-handler-roles"],
    queryFn: async () => {
      const roles = ["dormitory_manager", "librarian", "dean", "vice_dean", "head_of_department"] satisfies AppRole[];
      const { data } = await supabase.from("user_roles").select("user_id, role").in("role", roles).is("revoked_at", null);
      return data ?? [];
    },
  });
  const handlerUserIds = useMemo(() => [...new Set(handlerRoleRows.map(r => r.user_id))], [handlerRoleRows]);
  const { data: handlerProfiles = [] } = useQuery({
    queryKey: ["rector-complaints-handler-profiles", handlerUserIds.join(",")],
    enabled: handlerUserIds.length > 0,
    queryFn: async () => { const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", handlerUserIds); return data ?? []; },
  });
  function candidatesForCategory(category: string): HandlerCandidate[] {
    const roles = CATEGORY_HANDLER_ROLES[category] ?? [];
    return handlerRoleRows.filter(r => roles.includes(r.role)).map(r => {
      const p = handlerProfiles.find(pr => pr.user_id === r.user_id);
      return { user_id: r.user_id, role: r.role, name: p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : "—" };
    });
  }

  const assignHandler = useMutation({
    mutationFn: async ({ id, userId }: { id: string; userId: string | null }) => {
      const { error } = await fromTable("complaints").update({ assigned_to: userId }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rector-complaints"] }),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const payload: Record<string, unknown> = { status };
      if (status === "resolved" || status === "rejected") payload.resolved_at = new Date().toISOString();
      const { error } = await fromTable("complaints").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rector-complaints"] }),
  });

  const addInternalNote = useMutation({
    mutationFn: async ({ complaintId, body }: { complaintId: string; body: string }) => {
      const { error } = await fromTable("complaint_replies").insert({ complaint_id: complaintId, author_id: user!.id, body, is_internal_note: true });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => qc.invalidateQueries({ queryKey: ["rector-complaint-replies", vars.complaintId] }),
  });

  const unresolved = complaints.filter(c => c.status === "submitted" || c.status === "in_review");
  const overdue = unresolved.filter(c => c.due_date && new Date(c.due_date) < new Date());
  const dueSoon = unresolved.filter(c => {
    if (!c.due_date) return false;
    const hoursLeft = (new Date(c.due_date).getTime() - Date.now()) / (1000 * 60 * 60);
    return hoursLeft >= 0 && hoursLeft <= 48;
  });
  const categoryBreakdown = useMemo(() => {
    const m = new Map<string, number>();
    unresolved.forEach(c => m.set(c.category, (m.get(c.category) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [unresolved]);

  return {
    isLoading, complaints, unresolved, overdue, dueSoon, categoryBreakdown,
    personName, candidatesForCategory, assignHandler, updateStatus, addInternalNote,
  };
}

export function useComplaintReplies(complaintId: string | null) {
  return useQuery({
    queryKey: ["rector-complaint-replies", complaintId],
    enabled: !!complaintId,
    queryFn: async () => {
      const { data, error } = await fromTable("complaint_replies").select("id, complaint_id, author_id, body, is_internal_note, created_at").eq("complaint_id", complaintId).order("created_at", { ascending: true });
      if (error) return [];
      return (data ?? []) as ComplaintReplyRow[];
    },
  });
}

export { daysSince };
