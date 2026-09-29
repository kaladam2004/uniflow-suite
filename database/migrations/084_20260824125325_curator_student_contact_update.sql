-- Curator profile-edit: the "Таҳрири маълумоти тамос" dialog on
-- /shared/students/:id already worked for profiles.phone thanks to
-- profiles_update_curator_group (20260503194140), but students.address
-- and students.notes had no curator UPDATE path — students_modify is
-- restricted to super_admin/registrar/dean. Add a narrow, UPDATE-only
-- policy scoped to the curator's own group, reusing curator_group_ids().

CREATE POLICY "students_update_curator_group"
ON public.students FOR UPDATE
TO authenticated
USING (
  deleted_at IS NULL
  AND group_id IN (SELECT public.curator_group_ids(auth.uid()))
)
WITH CHECK (
  deleted_at IS NULL
  AND group_id IN (SELECT public.curator_group_ids(auth.uid()))
);
