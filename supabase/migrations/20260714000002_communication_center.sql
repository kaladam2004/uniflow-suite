-- ============================================================================
-- SMART RECTOR COMMUNICATION CENTER — васеъ кардани announcements барои
-- маркази воқеии иртиботи иҷроия: категория, аҳамият, кампания (якчанд
-- аудиторияи ҳамзамон), замима, бойгонӣ, талаби тасдиқ; ва ҷадвали нави
-- announcement_reads барои read/reach/acknowledgement-и воқеӣ.
-- ============================================================================

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'announcement'
    CHECK (category IN ('announcement','news','event','urgent','system')),
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low','normal','high','urgent')),
  ADD COLUMN IF NOT EXISTS campaign_id UUID,
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name TEXT,
  ADD COLUMN IF NOT EXISTS requires_ack BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_announcements_campaign ON public.announcements(campaign_id);
CREATE INDEX IF NOT EXISTS ix_announcements_category ON public.announcements(category);

-- ============================================================================
-- announcement_reads — read/reach/acknowledgement воқеӣ
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.announcement_reads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id  UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  read_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged_at  TIMESTAMPTZ,
  UNIQUE (announcement_id, user_id)
);

ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;

-- Ҳар корбар метавонад қатори худро сабт/навсозӣ кунад (аломати хондан/тасдиқ)
CREATE POLICY "arr_insert_own" ON public.announcement_reads FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "arr_update_own" ON public.announcement_reads FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Хониш: худи корбар, ё муаллиф/роҳбарияти олӣ (барои таҳлили расоӣ)
CREATE POLICY "arr_select" ON public.announcement_reads FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.announcements a WHERE a.id = announcement_id AND a.author_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[])
  );

CREATE INDEX IF NOT EXISTS ix_arr_announcement ON public.announcement_reads(announcement_id);
CREATE INDEX IF NOT EXISTS ix_arr_user ON public.announcement_reads(user_id);

-- ============================================================================
-- Нашри худкор дар вақти барномашуда (best-effort — агар pg_cron дастрас
-- набошад, функсия боқӣ мемонад вале job сабт намешавад; интишор ҳанӯз
-- дастӣ низ кор мекунад).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.publish_scheduled_announcements()
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.announcements
  SET is_published = true, published_at = COALESCE(published_at, now())
  WHERE is_published = false AND archived_at IS NULL AND deleted_at IS NULL
    AND published_at IS NOT NULL AND published_at <= now();
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('publish-scheduled-announcements', '* * * * *', 'SELECT public.publish_scheduled_announcements();');
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- pg_cron дастрас нест ё иҷозат намерасад — хатогиро нодида мегирем,
  -- нашри ҳозира ва дастӣ ҳанӯз бе ин ҳам кор мекунанд.
  NULL;
END $$;

-- ============================================================================
-- Storage: замимаҳои эълон
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('announcement-attachments', 'announcement-attachments', false, 10485760,
  ARRAY['application/pdf','image/png','image/jpeg','image/webp','application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "ann_att_select" ON storage.objects;
CREATE POLICY "ann_att_select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'announcement-attachments');

DROP POLICY IF EXISTS "ann_att_insert" ON storage.objects;
CREATE POLICY "ann_att_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'announcement-attachments' AND public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[]));

DROP POLICY IF EXISTS "ann_att_delete" ON storage.objects;
CREATE POLICY "ann_att_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'announcement-attachments' AND public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean','head_of_department','registrar']::app_role[]));
