-- ============================================================================
-- Дастрасии хониши Ректор ба Маркази китобхона
--
-- teacher_book_submissions ва book_download_logs дар ду миграцияи
-- такрории пешина (20260420000002 ва 20260420122238) ду маротиба
-- эълон шудаанд — ҳарду ҳамон номи policy-ро (tbs_select / bdl_select)
-- истифода кардаанд, аз ин рӯ ҳолати воқеии зинда номуайян аст (ҳамон
-- масъалае, ки барои system_settings ва assets ёфт шуда буд). Барои
-- бехатарӣ policy-ро бо DROP IF EXISTS + CREATE аз нав месозем — ин
-- амал новобаста аз он ки кадоме аз ду миграция иҷро шуда буд, натиҷаи
-- якхела медиҳад. Танҳо SELECT дубора сохта мешавад — INSERT/UPDATE/
-- DELETE policy-ҳо дахлнопазир мемонанд.
-- ============================================================================

DROP POLICY IF EXISTS tbs_select ON public.teacher_book_submissions;
CREATE POLICY tbs_select ON public.teacher_book_submissions FOR SELECT TO authenticated
  USING (
    teacher_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian','dean','rector']::app_role[])
  );

DROP POLICY IF EXISTS bdl_select ON public.book_download_logs;
CREATE POLICY bdl_select ON public.book_download_logs FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','librarian','rector']::app_role[])
  );
