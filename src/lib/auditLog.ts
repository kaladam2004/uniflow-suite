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

    // Эзоҳ: audit_logs воқеан ин сутунҳоро дорад (на "details"/"user_id"/
    // "resource_type"/"resource_id" — онҳо дар ягон миграция вуҷуд надоранд):
    // actor_id, action, entity_type, entity_id, old_values, new_values.
    await supabase.from("audit_logs").insert({
      actor_id: userId,
      action: params.action,
      entity_type: params.resource_type ?? "unknown",
      entity_id: params.resource_id ?? null,
      new_values: (params.details ?? {}) as never,
    } as never);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[auditLog] failed:", err);
  }
}
