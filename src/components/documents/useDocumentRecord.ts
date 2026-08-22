/**
 * useDocumentRecord — воқеан як манбаи ягона барои гирифтани ҳуҷҷат аз рӯи
 * (type,id), якхела барои Rector Document Viewer ва Super Admin Document
 * Viewer. Ҳар ду ҳамин хатогии PostgREST-ро дур мезананд: xxx_id, ки ба
 * auth.users(id) ишора мекунад (на profiles мустақим), embed намешавад —
 * барои syllabus/book_submission/announcement/dorm_application алоҳида
 * профил (аз ҷумла reviewed_by/issued_by воқеӣ, барои имзои санад) merge
 * мешавад.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DocType } from "@/pages/rector/documents/shared";

export function useDocumentRecord(type: DocType | undefined, id: string | undefined) {
  return useQuery({
    queryKey: ["doc-viewer", type, id],
    enabled: !!type && !!id,
    queryFn: async (): Promise<Record<string, unknown> | null> => {
      if (!type || !id) return null;
      const fetchProfile = async (uid: string | null | undefined) => {
        if (!uid) return null;
        const { data } = await supabase.from("profiles").select("first_name, last_name").eq("user_id", uid).maybeSingle();
        return data;
      };
      let q;
      switch (type) {
        case "order": {
          q = supabase.from("student_orders").select("*, student:students(id, student_id_number, profile:profiles(first_name,last_name), faculty:faculties(id,name_tg), group:groups(name))").eq("id", id).maybeSingle();
          const { data, error } = await q;
          if (error) throw error;
          if (!data) return null;
          const issuer = await fetchProfile((data as { issued_by?: string }).issued_by);
          const creator = await fetchProfile((data as { created_by?: string }).created_by);
          return { ...(data as Record<string, unknown>), issuer, creator };
        }
        case "syllabus": {
          q = supabase.from("syllabi").select("*, subject:subjects(name_tg, code), group:groups(name), teacher_load:teacher_loads(teacher_id)").eq("id", id).maybeSingle();
          const { data, error } = await q;
          if (error) throw error;
          if (!data) return null;
          const tl = (data as Record<string, unknown>).teacher_load as { teacher_id: string } | null;
          const teacher = await fetchProfile(tl?.teacher_id);
          const reviewer = await fetchProfile((data as { reviewed_by?: string }).reviewed_by);
          return { ...(data as Record<string, unknown>), teacher_load: { teacher }, reviewer };
        }
        case "book_submission": {
          q = supabase.from("teacher_book_submissions").select("*").eq("id", id).maybeSingle();
          const { data, error } = await q;
          if (error) throw error;
          if (!data) return null;
          const teacher = await fetchProfile((data as { teacher_id?: string }).teacher_id);
          const reviewer = await fetchProfile((data as { reviewed_by?: string }).reviewed_by);
          return { ...(data as Record<string, unknown>), teacher, reviewer };
        }
        case "announcement": {
          q = supabase.from("announcements").select("*, faculty:faculties(id,name_tg)").eq("id", id).maybeSingle();
          const { data, error } = await q;
          if (error) throw error;
          if (!data) return null;
          const author = await fetchProfile((data as { author_id?: string }).author_id);
          return { ...(data as Record<string, unknown>), author, status: (data as { is_published?: boolean }).is_published ? "published" : "draft" };
        }
        case "dorm_application": {
          q = supabase.from("dorm_applications").select("*, student:students(id, student_id_number, profile:profiles(first_name,last_name,avatar_url), faculty:faculties(id,name_tg))").eq("id", id).maybeSingle();
          const { data, error } = await q;
          if (error) throw error;
          if (!data) return null;
          const reviewer = await fetchProfile((data as { reviewed_by?: string }).reviewed_by);
          return { ...(data as Record<string, unknown>), reviewer };
        }
        case "curriculum_plan": {
          q = supabase.from("curriculum_plans").select("*, faculty:faculties(id,name_tg)").eq("id", id).maybeSingle();
          const { data, error } = await q;
          if (error) throw error;
          if (!data) return null;
          const approver = await fetchProfile((data as { approved_by?: string }).approved_by);
          return { ...(data as Record<string, unknown>), approver };
        }
        case "contract":
          q = supabase.from("student_contracts").select("*, student:students(id, student_id_number, profile:profiles(first_name,last_name), faculty:faculties(id,name_tg))").eq("id", id).maybeSingle();
          break;
        default:
          return null;
      }
      const { data, error } = await q;
      if (error) throw error;
      return data as Record<string, unknown> | null;
    },
  });
}

export interface AuditRow { id: string; action: string; created_at: string; new_values: Record<string, unknown> | null; actor_id: string | null }
export interface ActorProfile { user_id: string; first_name: string | null; last_name: string | null }

export function useDocumentAuditTrail(table: string | undefined, id: string | undefined) {
  const auditQuery = useQuery({
    queryKey: ["doc-viewer-audit", table, id],
    enabled: !!table && !!id,
    queryFn: async (): Promise<AuditRow[]> => {
      const { data } = await supabase.from("audit_logs")
        .select("id, action, created_at, new_values, actor_id")
        .eq("entity_type", table!).eq("entity_id", id!)
        .order("created_at", { ascending: false }).limit(20);
      return (data ?? []) as unknown as AuditRow[];
    },
  });
  const auditRows = auditQuery.data;
  const actorsQuery = useQuery({
    queryKey: ["doc-viewer-actors", (auditRows ?? []).map(r => r.actor_id).join(",")],
    enabled: (auditRows ?? []).some(r => r.actor_id),
    queryFn: async (): Promise<ActorProfile[]> => {
      const ids = [...new Set((auditRows ?? []).map(r => r.actor_id).filter((x): x is string => !!x))];
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
      return (data ?? []) as ActorProfile[];
    },
  });
  const actorName = (uid: string | null) => {
    if (!uid) return "—";
    const p = actorsQuery.data?.find(a => a.user_id === uid);
    return p ? (`${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—") : "—";
  };
  return { auditRows, actorName };
}
