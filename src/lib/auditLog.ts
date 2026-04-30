import { supabase } from "@/integrations/supabase/client";

export interface AuditLogParams {
  action: string;
  resource_type?: string;
  resource_id?: string;
  details?: Record<string, unknown>;
  user_id?: string;
}

/**
 * Insert a row into public.audit_logs.
 * Resilient: never throws — audit failures must not block business actions.
 */
export async function logAudit(params: AuditLogParams): Promise<void> {
  try {
    const userId =
      params.user_id ?? (await supabase.auth.getUser()).data.user?.id ?? null;

    await supabase.from("audit_logs").insert({
      user_id: userId,
      actor_id: userId,
      action: params.action,
      resource_type: params.resource_type ?? null,
      entity_type: params.resource_type ?? null,
      resource_id: params.resource_id ?? null,
      entity_id: params.resource_id ?? null,
      details: (params.details ?? {}) as never,
    } as never);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[auditLog] failed:", err);
  }
}
