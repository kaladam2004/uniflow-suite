CREATE POLICY "Vice deans can view profiles"
ON public.profiles
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'vice_dean'::public.app_role));