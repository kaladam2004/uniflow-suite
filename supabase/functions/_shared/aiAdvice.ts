// Shared "short prose advice" helper for the ai-schedule-* functions
// (generate/optimize/validate): a fail-silent, optional AI narrative on top
// of a deterministic result the AI never controls. Tries Lovable Gateway
// first (shared credit pool, may be refilled later), then falls through to
// Gemini direct, then GROQ direct — same chain as ai-quiz-grade, so a
// provider that's out of credit or down never blocks the caller, it just
// silently hands off to the next one.
import { getConfiguredModel, isProviderDisabled } from "./aiConfig.ts";
import { getGeminiApiKey, callGeminiChat } from "./geminiClient.ts";
import { logAiOperation } from "./aiLog.ts";

// deno-lint-ignore no-explicit-any
type AdminClient = any;

export async function getShortAiAdvice(params: {
  admin: AdminClient;
  userId: string;
  userEmail?: string | null;
  operation: string;
  systemPrompt: string;
  userContent: string;
  maxOutputTokens?: number;
}): Promise<string | undefined> {
  const { admin, userId, userEmail, operation, systemPrompt, userContent } = params;
  const maxOutputTokens = params.maxOutputTokens ?? 300;
  const t0 = Date.now();

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (LOVABLE_API_KEY) {
    const model = await getConfiguredModel(admin, "lovable", "google/gemini-3.7-flash-lite");
    try {
      const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
        }),
      });
      if (resp.ok) {
        const j = await resp.json();
        const text = j?.choices?.[0]?.message?.content?.trim();
        if (text) {
          await logAiOperation(admin, {
            userId, actorEmail: userEmail, operation, model,
            tokensUsed: j.usage?.total_tokens, status: "success", durationMs: Date.now() - t0,
          });
          return text;
        }
      } else {
        console.warn(`[aiAdvice] Lovable failed for ${operation}:`, resp.status);
      }
    } catch (e) {
      console.warn(`[aiAdvice] Lovable error for ${operation}:`, e);
    }
  }

  const GEMINI_API_KEY = getGeminiApiKey();
  if (GEMINI_API_KEY && !(await isProviderDisabled(admin, "gemini"))) {
    const model = await getConfiguredModel(admin, "gemini", "gemini-3.7-flash");
    const result = await callGeminiChat(
      GEMINI_API_KEY, model,
      [{ role: "system", content: systemPrompt }, { role: "user", content: userContent }],
      { temperature: 0.3, maxOutputTokens },
    );
    if (result.ok && result.text?.trim()) {
      await logAiOperation(admin, {
        userId, actorEmail: userEmail, operation, model,
        tokensUsed: result.tokensUsed, status: "success", durationMs: Date.now() - t0,
      });
      return result.text.trim();
    }
    console.warn(`[aiAdvice] Gemini failed for ${operation}:`, result.status, result.errorText?.slice(0, 200));
  }

  const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
  if (GROQ_API_KEY && !(await isProviderDisabled(admin, "groq"))) {
    const model = await getConfiguredModel(admin, "groq", "openai/gpt-oss-120b");
    try {
      const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
          temperature: 0.3,
          max_tokens: maxOutputTokens,
        }),
      });
      if (resp.ok) {
        const j = await resp.json();
        const text = j.choices?.[0]?.message?.content?.trim();
        if (text) {
          await logAiOperation(admin, {
            userId, actorEmail: userEmail, operation, model,
            tokensUsed: j.usage?.total_tokens, status: "success", durationMs: Date.now() - t0,
          });
          return text;
        }
      } else {
        console.warn(`[aiAdvice] GROQ failed for ${operation}:`, resp.status);
      }
    } catch (e) {
      console.warn(`[aiAdvice] GROQ error for ${operation}:`, e);
    }
  }

  await logAiOperation(admin, {
    userId, actorEmail: userEmail, operation,
    status: "failed", errorMsg: "all_providers_failed", durationMs: Date.now() - t0,
  });
  return undefined;
}
