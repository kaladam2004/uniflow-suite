-- ============================================================================
-- Дастрасии хониши Ректор ба фаъолияти AI Китобхона (ai_logs)
--
-- library-chat edge function ҳар муроҷиатро ба ai_logs бо
-- operation='library_chat' сабт мекунад (воқеӣ, аллакай кор мекунад).
-- ai_logs_admin (FOR ALL) танҳо барои super_admin аст. Ин ҷо policy-и
-- иловагӣ месозем, ки Ректор ТАНҲО сабтҳои library_chat-ро бинад — на
-- тамоми фаъолияти AI-и система (он дар ихтиёри Security/AI Ops Center
-- мемонад).
-- ============================================================================

DROP POLICY IF EXISTS ai_logs_rector_library_select ON public.ai_logs;
CREATE POLICY ai_logs_rector_library_select ON public.ai_logs FOR SELECT TO authenticated
  USING (
    operation = 'library_chat'
    AND public.has_any_role(auth.uid(), ARRAY['rector']::app_role[])
  );
