// Shared by the interactive/user-triggered AI functions (ai-assistant,
// ai-chat, library-chat). Fails OPEN on any internal error — a bug in rate
// limiting or moderation logging must never block a legitimate AI request.
// deno-lint-ignore no-explicit-any
type AdminClient = any;

export interface RateLimitResult { allowed: boolean; reason?: string }

export async function checkAiRateLimit(admin: AdminClient, userId: string, role: string): Promise<RateLimitResult> {
  try {
    const { data: access } = await admin
      .from("ai_role_access")
      .select("max_messages_per_day, max_tokens_per_day")
      .eq("role_name", role)
      .maybeSingle();
    if (!access || (access.max_messages_per_day == null && access.max_tokens_per_day == null)) {
      return { allowed: true };
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const { data: rows } = await admin
      .from("ai_logs")
      .select("tokens_used")
      .eq("user_id", userId)
      .gte("created_at", todayStart.toISOString());

    const count = rows?.length ?? 0;
    // deno-lint-ignore no-explicit-any
    const tokens = (rows ?? []).reduce((s: number, r: any) => s + (r.tokens_used ?? 0), 0);

    if (access.max_messages_per_day != null && count >= access.max_messages_per_day) {
      return { allowed: false, reason: `Ҳадди рӯзонаи паёмҳо (${access.max_messages_per_day}) расид. Лутфан пагоҳ дубора кӯшиш кунед.` };
    }
    if (access.max_tokens_per_day != null && tokens >= access.max_tokens_per_day) {
      return { allowed: false, reason: `Ҳадди рӯзонаи токенҳо расид. Лутфан пагоҳ дубора кӯшиш кунед.` };
    }
    return { allowed: true };
  } catch (e) {
    console.warn("[aiGovernance] rate-limit check failed, allowing by default:", e);
    return { allowed: true };
  }
}

export interface ModerationFlagParams {
  sourceOperation: string;
  userId?: string | null;
  actorEmail?: string | null;
  patternMatched: string;
  messageExcerpt: string;
  sessionId?: string | null;
}

export async function logModerationFlag(admin: AdminClient, p: ModerationFlagParams): Promise<void> {
  try {
    await admin.from("ai_moderation_flags").insert({
      source_operation: p.sourceOperation,
      user_id: p.userId ?? null,
      actor_email: p.actorEmail ?? null,
      pattern_matched: p.patternMatched,
      message_excerpt: p.messageExcerpt.slice(0, 500),
      session_id: p.sessionId ?? null,
    });
  } catch (e) {
    console.warn("[aiGovernance] moderation flag insert failed (non-fatal):", e);
  }
}
