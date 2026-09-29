-- AI Governance Audit — Phase 1 cleanup
-- Removes vestigial ai_config rows from an abandoned "API key stored in DB" design.
-- Live edge functions read provider keys exclusively from Deno env vars
-- (LOVABLE_API_KEY / GROQ_API_KEY / GEMINI_API_KEY) — ai_config.api_key is never
-- read at request time, so these inactive rows are pure hygiene debris, not a
-- live config path. Safe no-op if already cleaned up.

DELETE FROM public.ai_config
WHERE api_provider IN ('openai', 'anthropic')
  AND is_active = FALSE
  AND api_key IN ('sk_YOUR_OPENAI_API_KEY_HERE', 'sk-ant-YOUR_ANTHROPIC_API_KEY_HERE');
