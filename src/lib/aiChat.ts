import { SupabaseClient } from "@supabase/supabase-js";

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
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
  const { data, error } = await supabase.functions.invoke(functionName, { body });

  if (error) {
    const status = (error as { context?: Response })?.context?.status;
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
