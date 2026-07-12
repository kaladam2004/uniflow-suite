// Shared by every AI edge function. Never throws — a logging bug must never
// block a real AI response. Writes to public.ai_logs using the caller's
// already-created service-role client (bypasses RLS by design, same as the
// rest of each function's own admin writes).
// deno-lint-ignore no-explicit-any
type AdminClient = any;

export interface AiLogParams {
  userId?: string | null;
  actorEmail?: string | null;
  operation: string;
  entityType?: string | null;
  entityId?: string | null;
  model?: string | null;
  tokensUsed?: number | null;
  durationMs?: number | null;
  status: "success" | "failed" | "timeout";
  errorMsg?: string | null;
}

export async function logAiOperation(admin: AdminClient, p: AiLogParams): Promise<void> {
  try {
    await admin.from("ai_logs").insert({
      user_id: p.userId ?? null,
      actor_email: p.actorEmail ?? null,
      operation: p.operation,
      entity_type: p.entityType ?? null,
      entity_id: p.entityId ?? null,
      model: p.model ?? null,
      tokens_used: p.tokensUsed ?? null,
      duration_ms: p.durationMs ?? null,
      status: p.status,
      error_msg: p.errorMsg ?? null,
    });
  } catch (e) {
    console.warn("[aiLog] insert failed (non-fatal):", e);
  }
}
