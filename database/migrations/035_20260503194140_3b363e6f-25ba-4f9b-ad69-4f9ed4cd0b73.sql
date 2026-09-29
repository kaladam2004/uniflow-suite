
-- 1) Storage bucket for homework files (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('homework-files', 'homework-files', false)
ON CONFLICT (id) DO NOTHING;

-- Authenticated users can read homework files
CREATE POLICY "homework_files_read_auth"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'homework-files');

-- Authenticated users can upload to homework-files (path validated by app/RLS on assignments)
CREATE POLICY "homework_files_insert_auth"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'homework-files');

-- Owners (uploaders) can update/delete their own files
CREATE POLICY "homework_files_update_own"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'homework-files' AND owner = auth.uid());

CREATE POLICY "homework_files_delete_own"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'homework-files' AND owner = auth.uid());

-- 2) Helper: groups assigned to current user as curator
CREATE OR REPLACE FUNCTION public.curator_group_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT group_id
  FROM public.user_roles
  WHERE user_id = _user_id
    AND role = 'curator'::public.app_role
    AND revoked_at IS NULL
    AND group_id IS NOT NULL;
$$;

-- 3) Allow curator to update student profiles within their group
CREATE POLICY "profiles_update_curator_group"
ON public.profiles FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.user_id = profiles.user_id
      AND s.deleted_at IS NULL
      AND s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.user_id = profiles.user_id
      AND s.deleted_at IS NULL
      AND s.group_id IN (SELECT public.curator_group_ids(auth.uid()))
  )
);

-- 4) Allow curator to create homework for their group
CREATE POLICY "hw_insert_curator"
ON public.homework_assignments FOR INSERT
TO authenticated
WITH CHECK (
  group_id IN (SELECT public.curator_group_ids(auth.uid()))
);

CREATE POLICY "hw_update_curator"
ON public.homework_assignments FOR UPDATE
TO authenticated
USING (
  teacher_id = auth.uid()
  OR group_id IN (SELECT public.curator_group_ids(auth.uid()))
);
