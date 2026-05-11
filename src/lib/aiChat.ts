import { SupabaseClient } from "@supabase/supabase-js";

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

/** Send a message to the ai-chat edge function and return the reply text. */
export async function sendAIMessage(
  supabase: SupabaseClient,
  message: string,
  userRole: string,
  history: ChatHistoryItem[] = [],
  mode: "general" | "system" = "system"
): Promise<string> {
  const { data, error } = await supabase.functions.invoke("ai-chat", {
    body: { message, role: userRole, history, mode },
  });

  if (error) {
    console.error("ai-chat error:", error);
    throw new Error(error.message ?? "AI сервис дастрас нест");
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return (data as { reply: string }).reply ?? "";
}
