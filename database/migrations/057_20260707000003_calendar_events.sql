-- ════════════════════════════════════════════════════════════════════════
-- calendar_events  (custom events for Academic Calendar)
-- ════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.calendar_events (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT        NOT NULL,
  description   TEXT,
  type          TEXT        NOT NULL DEFAULT 'event',
  -- 'meeting' | 'holiday' | 'event' | 'seminar' | 'reminder'
  start_at      TIMESTAMPTZ NOT NULL,
  end_at        TIMESTAMPTZ NOT NULL,
  all_day       BOOLEAN     NOT NULL DEFAULT false,
  location      TEXT,
  classroom_id  UUID        REFERENCES public.classrooms(id) ON DELETE SET NULL,
  group_id      UUID        REFERENCES public.groups(id)    ON DELETE SET NULL,
  faculty_id    UUID        REFERENCES public.faculties(id)  ON DELETE SET NULL,
  is_recurring  BOOLEAN     NOT NULL DEFAULT false,
  recur_rule    TEXT,
  created_by    UUID        REFERENCES auth.users(id)        ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cal_events_select ON public.calendar_events;
DROP POLICY IF EXISTS cal_events_insert ON public.calendar_events;
DROP POLICY IF EXISTS cal_events_update ON public.calendar_events;
DROP POLICY IF EXISTS cal_events_delete ON public.calendar_events;

-- All authenticated users can see events
CREATE POLICY cal_events_select ON public.calendar_events
  FOR SELECT TO authenticated USING (true);

-- Admins / senior roles OR the event creator can insert / update / delete
CREATE POLICY cal_events_insert ON public.calendar_events
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_any_role(auth.uid(),
      ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department']::public.app_role[])
    OR created_by = auth.uid()
  );

CREATE POLICY cal_events_update ON public.calendar_events
  FOR UPDATE TO authenticated
  USING (
    public.has_any_role(auth.uid(),
      ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department']::public.app_role[])
    OR created_by = auth.uid()
  );

CREATE POLICY cal_events_delete ON public.calendar_events
  FOR DELETE TO authenticated
  USING (
    public.has_any_role(auth.uid(),
      ARRAY['super_admin','rector','academic_council','dean','vice_dean','head_of_department']::public.app_role[])
    OR created_by = auth.uid()
  );

CREATE INDEX IF NOT EXISTS idx_cal_events_start    ON public.calendar_events(start_at);
CREATE INDEX IF NOT EXISTS idx_cal_events_end      ON public.calendar_events(end_at);
CREATE INDEX IF NOT EXISTS idx_cal_events_type     ON public.calendar_events(type);
CREATE INDEX IF NOT EXISTS idx_cal_events_created  ON public.calendar_events(created_by);
