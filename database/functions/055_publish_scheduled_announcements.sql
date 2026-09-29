-- Function/RPC 055: public.publish_scheduled_announcements
-- Source: migration 098 (20260905090736_f278ac82-9791-4ac6-b7a1-6c22ddbf97c2.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.publish_scheduled_announcements()
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.announcements
  SET is_published = true, published_at = COALESCE(published_at, now())
  WHERE is_published = false AND archived_at IS NULL AND deleted_at IS NULL
    AND published_at IS NOT NULL AND published_at <= now();
$$;
