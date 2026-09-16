import { SupabaseClient } from "@supabase/supabase-js";
import { ensureFreshSession, SESSION_EXPIRED_MESSAGE } from "@/lib/aiChat";

type TranscriptEvent =
  | { type: "transcript.text.delta"; delta?: string }
  | { type: "transcript.text.done"; text?: string }
  | { type: "error"; error?: string; message?: string };

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.clone().json();
    return String(body?.error ?? body?.message ?? `Хатои табдили овоз (${response.status})`);
  } catch {
    const text = await response.text().catch(() => "");
    return text || `Хатои табдили овоз (${response.status})`;
  }
}

/**
 * Calls the streaming voice function directly so incoming transcript fragments
 * keep the browser/function connection active instead of waiting for one large
 * JSON response that can hit the platform idle timeout.
 */
export async function transcribeVoice(
  supabase: SupabaseClient,
  recording: { base64: string; mimeType: string },
): Promise<string> {
  if (!(await ensureFreshSession(supabase))) throw new Error(SESSION_EXPIRED_MESSAGE);

  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error(SESSION_EXPIRED_MESSAGE);

  const baseUrl = import.meta.env.VITE_SUPABASE_URL;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) {
    throw new Error("Хидмати овоз танзим нашудааст.");
  }

  const response = await fetch(`${baseUrl}/functions/v1/voice-to-text`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: publishableKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ audioBase64: recording.base64, mimeType: recording.mimeType }),
  });

  if (!response.ok) {
    if (response.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
    throw new Error(await readError(response));
  }

  if (!response.body) throw new Error("Ҷавоби хидмати овоз холӣ буд.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let transcript = "";

  const consumeLine = (line: string) => {
    if (!line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;

    let event: TranscriptEvent;
    try {
      event = JSON.parse(payload) as TranscriptEvent;
    } catch {
      return;
    }

    if (event.type === "error") {
      throw new Error(event.error ?? event.message ?? "Хатогӣ ҳангоми коркарди овоз");
    }
    if (event.type === "transcript.text.delta" && event.delta) transcript += event.delta;
    if (event.type === "transcript.text.done" && typeof event.text === "string") transcript = event.text;
  };

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    lines.forEach(consumeLine);
    if (done) break;
  }
  if (buffer.trim()) consumeLine(buffer.trim());

  return transcript.trim();
}