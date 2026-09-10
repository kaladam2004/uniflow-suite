-- Lets the student upload their own documents DURING the QR self-service
-- intake, before any real account/student_id exists — student_documents
-- gains an alternative intake_request_id link (student_id stays required
-- for the already-working registrar-created-student flow, but is now
-- nullable so an intake-phase row can omit it). Once the registrar
-- confirms an intake request, the app re-points these rows to the new
-- real student_id (see RegistrarAdmissionPage.tsx submit()).
--
-- Storage RLS can't cleanly express "anonymous caller who knows this one
-- token" — same reasoning as student-intake-get/-submit — so file upload
-- goes through a new edge function (student-intake-upload-document) using
-- a service-role client after validating the token server-side, exactly
-- like the other two public intake endpoints. RLS below only has to widen
-- who is allowed to plain-INSERT with a service-role client, which is
-- already unrestricted — it's the SELECT policy (for the registrar's
-- review UI) and the unique constraints that actually need to change.

ALTER TABLE public.student_documents
  ALTER COLUMN student_id DROP NOT NULL,
  ADD COLUMN intake_request_id uuid REFERENCES public.student_intake_requests(id) ON DELETE CASCADE,
  ADD CONSTRAINT student_documents_owner_check
    CHECK (student_id IS NOT NULL OR intake_request_id IS NOT NULL);

-- The original UNIQUE(student_id, doc_type) only makes sense while
-- student_id is populated; replace it with two partial unique indexes so
-- both a confirmed student's docs and an in-flight intake's docs stay
-- one-per-type.
ALTER TABLE public.student_documents DROP CONSTRAINT IF EXISTS student_documents_student_id_doc_type_key;
CREATE UNIQUE INDEX student_documents_student_doc_type_uq
  ON public.student_documents (student_id, doc_type) WHERE student_id IS NOT NULL;
CREATE UNIQUE INDEX student_documents_intake_doc_type_uq
  ON public.student_documents (intake_request_id, doc_type) WHERE intake_request_id IS NOT NULL;

-- Registrar/dean/curator/dorm-staff/super_admin can now also see documents
-- attached to a not-yet-confirmed intake request (needed for the
-- "Баррасӣ" review dialog before the real student exists).
DROP POLICY IF EXISTS "sd_select" ON public.student_documents;
CREATE POLICY "sd_select" ON public.student_documents FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_documents.student_id AND s.user_id = auth.uid())
  OR public.has_any_role(auth.uid(), ARRAY['super_admin', 'registrar']::app_role[])
  OR public.is_dorm_staff(auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
     AND ur.role = 'curator'::app_role AND ur.group_id = s.group_id
    WHERE s.id = student_documents.student_id
  )
  OR EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.user_roles ur ON ur.user_id = auth.uid() AND ur.revoked_at IS NULL
     AND ur.role = 'dean'::app_role AND ur.faculty_id = s.faculty_id
    WHERE s.id = student_documents.student_id
  )
  OR (student_documents.intake_request_id IS NOT NULL
      AND public.has_any_role(auth.uid(), ARRAY['super_admin', 'rector', 'registrar', 'dean']::app_role[]))
);
