import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const MAX_AUDIO_BYTES = 14 * 1024 * 1024;
const ALLOWED_AUDIO_TYPES = new Set(["audio/webm", "audio/mp4", "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav"]);
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const GATEWAY_BLOCKED_STATUSES = new Set([402, 403]);
const DIRECT_TRANSCRIPTION_TIMEOUT_MS = 45_000;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function decodeBase64(value: string): Uint8Array {
  try {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  } catch {
    throw new Error("Файли овозӣ вайрон аст. Лутфан аз нав сабт кунед.");
  }
}

function extensionFor(mimeType: string): string {
  return ({
    "audio/webm": "webm",
    "audio/mp4": "mp4",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
  } as Record<string, string>)[mimeType] ?? "wav";
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter * 1000;
  return 700 * (2 ** attempt) + Math.floor(Math.random() * 250);
}

async function upstreamError(response: Response): Promise<string> {
  const raw = await response.text().catch(() => "");
  try {
    const parsed = JSON.parse(raw);
    return String(parsed?.message ?? parsed?.error?.message ?? parsed?.error ?? raw);
  } catch {
    return raw;
  }
}

function directGeminiKeys(): string[] {
  const keys = [
    Deno.env.get("Gemini2_API_Key"),
    Deno.env.get("Gemini_API_Key"),
    Deno.env.get("GEMINI_API_KEY"),
    Deno.env.get("GOOGLE_API_KEY"),
  ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  return [...new Set(keys)];
}

function directGeminiModels(): string[] {
  const configured = Deno.env.get("VOICE_TRANSCRIPTION_MODEL");
  const models = [
    configured,
    "gemini-flash-latest",
    "gemini-3.6-flash",
    "gemini-2.5-flash",
  ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  return [...new Set(models)];
}

async function transcribeWithDirectGemini(
  apiKey: string,
  model: string,
  audioBase64: string,
  mimeType: string,
): Promise<{ ok: boolean; text?: string; status?: number; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DIRECT_TRANSCRIPTION_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: "Ин сабти овозиро дақиқ ба матн табдил деҳ. Забонро худкор муайян кун. Танҳо матни гуфташударо баргардон, бе шарҳ." },
              { inlineData: { mimeType, data: audioBase64 } },
            ],
          }],
          generationConfig: { temperature: 0, maxOutputTokens: 4096 },
        }),
      },
    );
    if (!response.ok) {
      return { ok: false, status: response.status, error: await response.text().catch(() => "") };
    }
    const result = await response.json();
    const text = result?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim();
    return text
      ? { ok: true, text }
      : { ok: false, status: 422, error: "Овоз шунида нашуд ё нофаҳмо буд." };
  } catch (error: unknown) {
    const message = error instanceof DOMException && error.name === "AbortError"
      ? "Вақти табдили овоз ба охир расид. Лутфан сабти кӯтоҳтар фиристед."
      : error instanceof Error ? error.message : "Хидмати овоз дастрас нест.";
    return { ok: false, status: 503, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

function transcriptStream(text: string): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "transcript.text.done", text })}\n\n`));
      controller.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return jsonResponse({ error: "Усули дархост иҷозат нест." }, 405);

    const authorization = req.headers.get("Authorization");
    const accessToken = authorization?.replace(/^Bearer\s+/i, "").trim();
    if (!accessToken) return jsonResponse({ error: "Unauthorized" }, 401);
    const authClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
      { global: { headers: { Authorization: `Bearer ${accessToken}` } } },
    );
    const { data: userData, error: userError } = await authClient.auth.getUser(accessToken);
    if (userError || !userData.user) return jsonResponse({ error: "Unauthorized" }, 401);

    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > Math.ceil(MAX_AUDIO_BYTES * 4 / 3) + 4096) {
      return jsonResponse({ error: "Сабти овоз аз ҳад калон аст. Онро ба қисмҳои кӯтоҳтар ҷудо кунед." }, 413);
    }

    const payload = await req.json();
    const audioBase64: string | undefined =
      payload?.audioBase64 ?? payload?.audioData ?? payload?.audio;
    const mimeType = String(payload?.mimeType ?? "audio/webm").split(";")[0].toLowerCase();

    if (!audioBase64 || typeof audioBase64 !== "string") return jsonResponse({ error: "Сабти овоз ёфт нашуд." }, 400);
    if (!ALLOWED_AUDIO_TYPES.has(mimeType)) return jsonResponse({ error: "Намуди ин файли овозӣ дастгирӣ намешавад." }, 400);

    const audio = decodeBase64(audioBase64);
    if (audio.byteLength < 2048) return jsonResponse({ error: "Сабт холӣ ё хеле кӯтоҳ аст. Лутфан аз нав сабт кунед." }, 400);
    if (audio.byteLength > MAX_AUDIO_BYTES) return jsonResponse({ error: "Сабти овоз аз ҳад калон аст. Онро ба қисмҳои кӯтоҳтар ҷудо кунед." }, 413);

    // Primary path: direct Gemini with every configured key/model, so a single
    // overloaded model (503) or an exhausted key never fails the recording.
    const keys = directGeminiKeys();
    const models = directGeminiModels();
    const deadline = Date.now() + 110_000;
    let lastDirectError = "";

    outer: for (const model of models) {
      for (const apiKey of keys) {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          if (Date.now() > deadline) break outer;
          const direct = await transcribeWithDirectGemini(apiKey, model, audioBase64, mimeType);
          if (direct.ok && direct.text) return transcriptStream(direct.text);
          lastDirectError = `[${model}/${direct.status ?? "?"}] ${direct.error ?? ""}`;
          console.warn(`voice-to-text: direct Gemini failed ${lastDirectError}`);
          if (direct.status === 422) return jsonResponse({ error: "Овоз шунида нашуд ё нофаҳмо буд." }, 422);
          const retryable = direct.status === 429 || (direct.status ?? 0) >= 500;
          if (!retryable) break;
          await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
        }
      }
    }

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return jsonResponse({ error: "Хидмати овоз муваққатан дастрас нест. Лутфан каме дигар кӯшиш кунед." }, 503);
    }

    let upstream: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const form = new FormData();
      form.append("model", "google/gemini-3.5-transcribe");
      form.append("file", new Blob([audio], { type: mimeType }), `recording.${extensionFor(mimeType)}`);
      form.append("stream", "true");

      upstream = await fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}` },
        body: form,
      });
      if (upstream.ok || !RETRYABLE_STATUSES.has(upstream.status) || attempt === 2) break;
      await upstream.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, retryDelay(upstream as Response, attempt)));
    }

    if (!upstream) return jsonResponse({ error: "Хидмати табдили овоз дастрас нест." }, 503);
    if (!upstream.ok && GATEWAY_BLOCKED_STATUSES.has(upstream.status)) {
      await upstream.body?.cancel();
      return jsonResponse({ error: "Хидмати овоз муваққатан дастрас нест. Лутфан каме дигар кӯшиш кунед." }, 503);
    }
    if (!upstream.ok) {
      const message = await upstreamError(upstream);
      return jsonResponse({ error: message || "Хидмати табдили овоз муваққатан дастрас нест." }, upstream.status);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Хатогӣ ҳангоми коркарди овоз";
    return jsonResponse({ error: message }, 400);
  }
});
