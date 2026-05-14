import { SupabaseClient } from "@supabase/supabase-js";

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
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
    console.error(`${functionName} error:`, error);
    throw new Error(error.message ?? "AI сервис дастрас нест");
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return (data as { reply?: string; answer?: string }).reply ?? (data as { answer?: string }).answer ?? "";
}
