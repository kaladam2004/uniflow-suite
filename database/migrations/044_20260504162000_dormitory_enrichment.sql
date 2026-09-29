-- ============================================================
-- Dormitory enrichment:
-- 1) dormitories: add computed rooms_2_bed / rooms_4_bed
-- 2) dorm_rooms: enforce capacity IN (2,4) + trigger sync
-- 3) dorm_applications: add preferred_room_type, phone,
--    desired_start_date, extra_notes
-- ============================================================

-- ── 1. Dormitories: computed breakdown columns ────────────────
ALTER TABLE public.dormitories ADD COLUMN IF NOT EXISTS rooms_2_bed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.dormitories ADD COLUMN IF NOT EXISTS rooms_4_bed INTEGER NOT NULL DEFAULT 0;

-- ── 2. dorm_rooms: normalise capacity to 2 or 4 ─────────────
-- Round any odd legacy values before adding the constraint.
UPDATE public.dorm_rooms
SET capacity = CASE WHEN capacity <= 3 THEN 2 ELSE 4 END
WHERE capacity NOT IN (2, 4);

ALTER TABLE public.dorm_rooms DROP CONSTRAINT IF EXISTS chk_dorm_room_capacity;
ALTER TABLE public.dorm_rooms
  ADD CONSTRAINT chk_dorm_room_capacity CHECK (capacity IN (2, 4));

-- ── 3. Trigger: keep rooms_2_bed / rooms_4_bed / total_rooms in sync ──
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

DROP TRIGGER IF EXISTS trg_dorm_rooms_sync_counts ON public.dorm_rooms;
CREATE TRIGGER trg_dorm_rooms_sync_counts
AFTER INSERT OR UPDATE OR DELETE ON public.dorm_rooms
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_dormitory_room_counts();

-- ── 4. Backfill current counts for existing data ─────────────
UPDATE public.dormitories d
SET
  rooms_2_bed = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = d.id AND r.capacity = 2),
  rooms_4_bed = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = d.id AND r.capacity = 4),
  total_rooms = (SELECT COUNT(*) FROM public.dorm_rooms r WHERE r.dormitory_id = d.id);

-- ── 5. dorm_applications: application-level fields ───────────
ALTER TABLE public.dorm_applications
  ADD COLUMN IF NOT EXISTS preferred_room_type SMALLINT
    CHECK (preferred_room_type IN (2, 4));

ALTER TABLE public.dorm_applications
  ADD COLUMN IF NOT EXISTS phone TEXT;

ALTER TABLE public.dorm_applications
  ADD COLUMN IF NOT EXISTS desired_start_date DATE;

ALTER TABLE public.dorm_applications
  ADD COLUMN IF NOT EXISTS extra_notes TEXT;
