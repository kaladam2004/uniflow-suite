-- ============================================================================
-- Риштаи ҷавобҳои шикоят (complaint_replies)
--
-- submitter метавонад ба шикояти худ ҷавоб нависад; Ректор/Супер Админ
-- метавонанд қайди дохилӣ (is_internal_note) илова кунанд, ки
-- submitter намебинад. Нақшҳои масъул (dormitory_manager/librarian/
-- dean оила) ТАНҲО SELECT доранд — UI-и триаж барои онҳо ҳанӯз сохта
-- нашудааст (мисли худи ҷадвали complaints), бинобар ин ҳуқуқи навишт
-- барояшон дода намешавад.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.complaint_replies (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id     UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  author_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body             TEXT NOT NULL,
  is_internal_note BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.complaint_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cr_select ON public.complaint_replies;
CREATE POLICY cr_select ON public.complaint_replies FOR SELECT TO authenticated
USING (
  (NOT is_internal_note AND EXISTS (SELECT 1 FROM public.complaints c WHERE c.id = complaint_id AND c.submitter_id = auth.uid()))
  OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[])
  OR EXISTS (
    SELECT 1 FROM public.complaints c WHERE c.id = complaint_id AND (
      (c.category = 'dormitory' AND public.has_any_role(auth.uid(), ARRAY['dormitory_manager']::app_role[]))
      OR (c.category = 'library'   AND public.has_any_role(auth.uid(), ARRAY['librarian']::app_role[]))
      OR (c.category = 'academic'  AND public.has_any_role(auth.uid(), ARRAY['dean','vice_dean','head_of_department']::app_role[]))
    )
  )
);

DROP POLICY IF EXISTS cr_insert_submitter ON public.complaint_replies;
CREATE POLICY cr_insert_submitter ON public.complaint_replies FOR INSERT TO authenticated
WITH CHECK (
  author_id = auth.uid() AND NOT is_internal_note
  AND EXISTS (SELECT 1 FROM public.complaints c WHERE c.id = complaint_id AND c.submitter_id = auth.uid())
);

DROP POLICY IF EXISTS cr_insert_rector_note ON public.complaint_replies;
CREATE POLICY cr_insert_rector_note ON public.complaint_replies FOR INSERT TO authenticated
WITH CHECK (author_id = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

CREATE INDEX IF NOT EXISTS ix_cr_complaint ON public.complaint_replies(complaint_id);
