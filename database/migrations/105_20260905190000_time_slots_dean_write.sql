-- Allow dean/vice_dean to manage time_slots directly from the AI Schedule
-- Settings page (previously write access was super_admin/rector only, so
-- the Settings page could only toggle which EXISTING slots belong to which
-- shift — it could never create, resize, or remove a slot itself).
--
-- time_slots is genuinely global (no faculty_id column — every faculty's
-- schedule_lessons references the same rows), so this does widen a
-- vice_dean/dean's write access beyond their own faculty. The existing
-- `time_slot_id UUID NOT NULL REFERENCES public.time_slots(id) ON DELETE
-- RESTRICT` on schedule_lessons (see 20260419160653) is the real safety
-- net: Postgres refuses to delete a slot that's still referenced by ANY
-- faculty's live schedule, so one dean cannot silently break another
-- faculty's timetable by deleting a slot out from under it — they get a
-- clear foreign-key error instead. The frontend surfaces that error as a
-- readable message rather than a raw Postgres code.
DROP POLICY IF EXISTS "ts_modify" ON public.time_slots;
CREATE POLICY "ts_modify" ON public.time_slots FOR ALL TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','dean','vice_dean']::app_role[]));
