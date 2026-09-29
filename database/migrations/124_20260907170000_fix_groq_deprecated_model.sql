-- GROQ's llama-3.3-70b-versatile was deprecated 2026-06-17 for free/developer-
-- tier keys (confirmed live: ai-ops-status's real ping test against this
-- project's actual GROQ_API_KEY returns HTTP 404 — not 401, ruling out a bad
-- key; a genuinely invalid key returns 401 "Invalid API Key", confirmed by
-- testing the same endpoint with no key at all). Every edge function that
-- calls GROQ (library-chat, ai-chat, syllabus-generate, ai-ops-status's own
-- test) has this deprecated model hardcoded as its fallback — but
-- getConfiguredModel(admin, "groq", fallback) checks public.ai_config FIRST,
-- so inserting a real, currently-active model row here fixes every one of
-- those call sites immediately, with no edge function redeploy needed.
--
-- GROQ's own deprecation notice recommends openai/gpt-oss-120b as the
-- replacement for llama-3.3-70b-versatile (128K context, tool-use support —
-- matches what ai-assistant's tool-calling path needs).
--
-- ai_config never had a unique constraint on api_provider at all — yet
-- getConfiguredModel()/getConfiguredParams() both call
-- .eq("api_provider", provider).eq("is_active", true).maybeSingle(), which
-- throws if it ever finds 2+ matching rows. That was a real, latent bug:
-- nothing stopped two active rows for the same provider from coexisting. A
-- partial unique index (only over is_active=true rows) is the correct fix —
-- it enforces "at most one active config per provider" while still letting
-- inactive/historical rows accumulate for audit purposes.
CREATE UNIQUE INDEX IF NOT EXISTS ux_ai_config_active_provider
  ON public.ai_config (api_provider) WHERE is_active = true;

DO $$
BEGIN
  UPDATE public.ai_config
  SET model_name = 'openai/gpt-oss-120b', updated_at = now()
  WHERE api_provider = 'groq' AND is_active = true;

  IF NOT FOUND THEN
    INSERT INTO public.ai_config (api_provider, model_name, is_active, temperature, max_tokens, api_key)
    VALUES ('groq', 'openai/gpt-oss-120b', true, 0.3, 2048,
            'managed via GROQ_API_KEY Supabase secret, not stored in this table');
  END IF;
END $$;
