-- Function/RPC 087: public.auto_archive_on_student_status_change
-- Source: migration 144 (20260909160000_auto_archive_on_student_status_change.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.auto_archive_on_student_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status IN ('expelled', 'graduated', 'transferred') THEN
    INSERT INTO public.archive_records (student_id, archive_type, archived_by, notes)
    VALUES (NEW.id, NEW.status::text, auth.uid(), 'Худкор сабт шуд ҳангоми тағйири status');
  END IF;
  RETURN NEW;
END;
$$;
