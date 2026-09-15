import { SupabaseClient } from "@supabase/supabase-js";

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

let sessionRecovery: Promise<string | null> | null = null;

async function clearInvalidSession(supabase: SupabaseClient): Promise<null> {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // The local auth state may already have been removed by the auth client.
  }
  return null;
}

async function recoverSession(supabase: SupabaseClient): Promise<string | null> {
  if (sessionRecovery) return sessionRecovery;

  sessionRecovery = (async () => {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error || !data.session?.access_token) return clearInvalidSession(supabase);

      const token = data.session.access_token;
      const { data: verified, error: verifyError } = await supabase.auth.getUser(token);
      if (verifyError || !verified.user) return clearInvalidSession(supabase);
      return token;
    } catch {
      return clearInvalidSession(supabase);
    }
  })().finally(() => {
    sessionRecovery = null;
  });

  return sessionRecovery;
}

/**
 * Make sure a valid (non-expired) access token exists before calling an AI
 * edge function. A stale token is the usual cause of `401 Unauthorized`.
 * Returns false when the user really is signed out.
 */
export async function ensureFreshSession(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) return false;

    const session = data.session;
    const expiresAt = (session.expires_at ?? 0) * 1000;
    if (expiresAt && expiresAt - Date.now() < 60_000) {
      return !!(await recoverSession(supabase));
    }

    // getSession only reads the locally cached token. Verify it with Auth so a
    // revoked/deleted session cannot reach an Edge Function and produce 401.
    const { data: verified, error: verifyError } = await supabase.auth.getUser(session.access_token);
    if (!verifyError && verified.user) return true;
    return !!(await recoverSession(supabase));
  } catch {
    await clearInvalidSession(supabase);
    return false;
  }
}

export const SESSION_EXPIRED_MESSAGE =
  "Сессияи шумо ба охир расид. Лутфан дубора ворид шавед.";

async function getAccessToken(supabase: SupabaseClient, forceRefresh = false): Promise<string | null> {
  if (forceRefresh) {
    return recoverSession(supabase);
  }

  if (!(await ensureFreshSession(supabase))) return null;
  const { data, error } = await supabase.auth.getSession();
  return error ? null : data.session?.access_token ?? null;
}

async function invokeAuthenticated(
  supabase: SupabaseClient,
  functionName: string,
  body: Record<string, unknown>,
) {
  let token = await getAccessToken(supabase);
  if (!token) throw new Error(SESSION_EXPIRED_MESSAGE);

  let result = await supabase.functions.invoke(functionName, {
    body,
    headers: { Authorization: `Bearer ${token}` },
  });

  if ((result.error as { context?: Response } | null)?.context?.status === 401) {
    token = await getAccessToken(supabase, true);
    if (!token) throw new Error(SESSION_EXPIRED_MESSAGE);
    result = await supabase.functions.invoke(functionName, {
      body,
      headers: { Authorization: `Bearer ${token}` },
    });
    if ((result.error as { context?: Response } | null)?.context?.status === 401) {
      await clearInvalidSession(supabase);
      throw new Error(SESSION_EXPIRED_MESSAGE);
    }
  }

  return result;
}

/**
 * Single entry point for every `ai-assistant` call: refreshes a stale access
 * token first (the usual cause of `401 Unauthorized`) and throws a readable
 * message when the user really is signed out.
 */
export async function invokeAIAssistant(
  supabase: SupabaseClient,
  body: Record<string, unknown>,
): Promise<string | null> {
  const { data, error } = await invokeAuthenticated(supabase, "ai-assistant", body);
  if (error) {
    const status = (error as { context?: Response })?.context?.status;
    if (status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
    throw new Error(await readFunctionError(error));
  }
  const reply = (data as { reply?: string; answer?: string } | null)?.reply
    ?? (data as { answer?: string } | null)?.answer;
  return typeof reply === "string" && reply.trim() ? reply.trim() : null;
}

/** Extract the human-readable message an edge function returned with a non-2xx status. */
async function readFunctionError(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response })?.context;
  try {
    if (ctx && typeof ctx.json === "function") {
      const body = await ctx.clone().json();
      if (body?.error) return String(body.error);
    }
  } catch { /* ignore */ }
  return (error as { message?: string })?.message ?? "AI сервис дастрас нест";
}

/** Send a message to the production role-aware AI assistant and return the reply text. */
export async function sendAIMessage(
  supabase: SupabaseClient,
  message: string,
  userRole: string,
  history: ChatHistoryItem[] = [],
  mode: "general" | "system" = "system"
): Promise<string> {
  const functionName = mode === "general" ? "ai-chat" : "ai-assistant";
  const body = mode === "general"
    ? { message, role: userRole, history, mode }
    : { question: message, role: userRole, history };
  const { data, error } = await invokeAuthenticated(supabase, functionName, body);

  if (error) {
    const status = (error as { context?: Response })?.context?.status;
    if (status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
    // 402 (credits exhausted) and 429 (rate limit) are expected, non-bug
    // conditions — surface them to the user but don't report as runtime errors.
    if (status === 402 || status === 429) {
      console.warn(`${functionName}: AI budget/rate limit (${status})`);
    } else {
      console.error(`${functionName} error:`, error);
    }
    throw new Error(await readFunctionError(error));
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return (data as { reply?: string; answer?: string }).reply ?? (data as { answer?: string }).answer ?? "";
}
