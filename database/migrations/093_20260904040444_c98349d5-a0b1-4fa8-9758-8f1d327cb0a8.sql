-- 1. ai_config — contains API keys. Lock down completely: service_role only.
ALTER TABLE public.ai_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_config FROM anon, authenticated;
GRANT ALL ON public.ai_config TO service_role;

DROP POLICY IF EXISTS "ai_config_service_only" ON public.ai_config;
CREATE POLICY "ai_config_no_client_access"
  ON public.ai_config FOR ALL TO authenticated
  USING (false) WITH CHECK (false);

-- 2. ai_role_access — read for authenticated, write for super_admin.
ALTER TABLE public.ai_role_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_role_access FROM anon;
GRANT SELECT ON public.ai_role_access TO authenticated;
GRANT ALL ON public.ai_role_access TO service_role;

DROP POLICY IF EXISTS "ai_role_access_read" ON public.ai_role_access;
CREATE POLICY "ai_role_access_read"
  ON public.ai_role_access FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "ai_role_access_admin_write" ON public.ai_role_access;
CREATE POLICY "ai_role_access_admin_write"
  ON public.ai_role_access FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'::public.app_role));

-- 3. chat_knowledge_base — role-scoped read, super_admin write.
ALTER TABLE public.chat_knowledge_base ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_knowledge_base FROM anon;
GRANT SELECT ON public.chat_knowledge_base TO authenticated;
GRANT ALL ON public.chat_knowledge_base TO service_role;

DROP POLICY IF EXISTS "chat_kb_read" ON public.chat_knowledge_base;
CREATE POLICY "chat_kb_read"
  ON public.chat_knowledge_base FOR SELECT TO authenticated
  USING (
    visible_to_roles IS NULL
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.revoked_at IS NULL
        AND ur.role::text = ANY (public.chat_knowledge_base.visible_to_roles)
    )
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

DROP POLICY IF EXISTS "chat_kb_admin_write" ON public.chat_knowledge_base;
CREATE POLICY "chat_kb_admin_write"
  ON public.chat_knowledge_base FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'::public.app_role));