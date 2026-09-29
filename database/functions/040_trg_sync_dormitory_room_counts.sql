-- Function/RPC 040: public.trg_sync_dormitory_room_counts
-- Source: migration 044 (20260504162000_dormitory_enrichment.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.trg_sync_dormitory_room_counts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dorm_id UUID;
BEGIN
  -- When the room moved to a different dormitory, also refresh the old one
  IF TG_OP = 'UPDATE' AND OLD.dormitory_id IS DISTINCT FROM NEW.dormitory_id THEN
    UPDATE public.dormitories
    SET
      rooms_2_bed = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = OLD.dormitory_id AND r.capacity = 2),
      rooms_4_bed = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = OLD.dormitory_id AND r.capacity = 4),
      total_rooms = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = OLD.dormitory_id)
    WHERE id = OLD.dormitory_id;
  END IF;

  v_dorm_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.dormitory_id ELSE NEW.dormitory_id END;

  UPDATE public.dormitories
  SET
    rooms_2_bed = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = v_dorm_id AND r.capacity = 2),
    rooms_4_bed = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = v_dorm_id AND r.capacity = 4),
    total_rooms = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = v_dorm_id)
  WHERE id = v_dorm_id;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
