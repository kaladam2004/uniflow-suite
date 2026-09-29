-- ════════════════════════════════════════════════════════════════════════
-- AI Operations Center — security fixes + new observability tables
-- (idempotent — safe to re-run)
-- ════════════════════════════════════════════════════════════════════════

-- ── 1. Close RLS gap on ai_config (holds provider/model/api_key) ───────
-- Contains a secret column (api_key) — super_admin only, no broad SELECT.
ALTER TABLE public.ai_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_config_admin ON public.ai_config;
CREATE POLICY ai_config_admin ON public.ai_config
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

-- ── 2. Close RLS gap on ai_role_access (per-role AI limits) ─────────────
-- No secrets here — any authenticated user may read the limits that apply
-- to roles (useful for the client to show "N messages left today"), but
-- only super_admin may change them.
ALTER TABLE public.ai_role_access ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_role_access_select ON public.ai_role_access;
CREATE POLICY ai_role_access_select ON public.ai_role_access
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS ai_role_access_modify ON public.ai_role_access;
CREATE POLICY ai_role_access_modify ON public.ai_role_access
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

-- ── 3. Close RLS gap on chat_knowledge_base ─────────────────────────────
-- Content isn't secret — readable by any authenticated user, managed by
-- super_admin only.
ALTER TABLE public.chat_knowledge_base ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS chat_kb_select ON public.chat_knowledge_base;
CREATE POLICY chat_kb_select ON public.chat_knowledge_base
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS chat_kb_modify ON public.chat_knowledge_base;
CREATE POLICY chat_kb_modify ON public.chat_knowledge_base
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());

-- ── 4. ai_moderation_flags — records ai-chat's injection-detector hits ──
CREATE TABLE IF NOT EXISTS public.ai_moderation_flags (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  source_operation TEXT        NOT NULL,
  user_id          UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email      TEXT,
  pattern_matched  TEXT,
  message_excerpt  TEXT,
  session_id       UUID,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_moderation_flags ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_moderation_flags_admin ON public.ai_moderation_flags;
CREATE POLICY ai_moderation_flags_admin ON public.ai_moderation_flags
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_mod_flags_created ON public.ai_moderation_flags(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_mod_flags_op      ON public.ai_moderation_flags(source_operation);

-- ── 5. ai_prompt_versions — versioned snapshots of hardcoded prompts ───
-- The active prompt stays hardcoded in each edge function (see migration
-- plan notes) — this table is for comparison, review, and drafting future
-- versions, not a live source functions read from today.
CREATE TABLE IF NOT EXISTS public.ai_prompt_versions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  function_name     TEXT        NOT NULL,
  prompt_key        TEXT        NOT NULL,
  version_label     TEXT        NOT NULL DEFAULT 'v1-live-snapshot',
  prompt_text       TEXT        NOT NULL,
  is_active_in_code BOOLEAN     NOT NULL DEFAULT true,
  notes             TEXT,
  created_by        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (function_name, prompt_key, version_label)
);
ALTER TABLE public.ai_prompt_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_prompt_versions_admin ON public.ai_prompt_versions;
CREATE POLICY ai_prompt_versions_admin ON public.ai_prompt_versions
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_prompt_versions_fn ON public.ai_prompt_versions(function_name);

-- ── 6. ai_response_cache — keyed cache (library-chat embedding lookups) ─
CREATE TABLE IF NOT EXISTS public.ai_response_cache (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key       TEXT        NOT NULL UNIQUE,
  operation       TEXT        NOT NULL,
  payload_excerpt TEXT,
  response        JSONB       NOT NULL,
  hit_count       INTEGER     NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_hit_at     TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ
);
ALTER TABLE public.ai_response_cache ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_response_cache_admin ON public.ai_response_cache;
CREATE POLICY ai_response_cache_admin ON public.ai_response_cache
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_response_cache_op ON public.ai_response_cache(operation);
CREATE INDEX IF NOT EXISTS idx_ai_response_cache_exp ON public.ai_response_cache(expires_at);

-- Edge functions write to ai_moderation_flags / ai_response_cache / ai_logs
-- using the service-role key, which bypasses RLS by design — these
-- policies only gate access from ordinary authenticated clients (i.e. the
-- Ops Center UI itself).
