-- QR-based self-service student intake: registrar generates a one-time
-- invite (scoped to a group/faculty/course, with an auto-assigned real
-- student_id_number), the student scans the QR on their own phone (no
-- account needed) and fills in their own data, which comes back to the
-- registrar to review/edit and confirm — confirmation reuses the existing
-- admin-create-student edge function unchanged.
--
-- This table is reached two ways:
--   1. By the registrar's authenticated session (RLS below governs this).
--   2. By the two PUBLIC edge functions (student-intake-get/-submit), which
--      use a service-role client and enforce access by validating the
--      random `token` server-side — RLS is never asked to model an
--      anonymous student, since none exists until confirmation.

CREATE TYPE public.student_intake_status AS ENUM ('pending', 'submitted', 'confirmed', 'cancelled');

CREATE TABLE public.student_intake_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  status public.student_intake_status NOT NULL DEFAULT 'pending',

  -- set by the registrar at QR-creation time
  student_id_number text NOT NULL UNIQUE,
  group_id uuid NOT NULL REFERENCES public.groups(id),
  faculty_id uuid NOT NULL REFERENCES public.faculties(id),
  department_id uuid REFERENCES public.departments(id),
  course integer NOT NULL,
  study_form public.study_form NOT NULL DEFAULT 'full_time',
  funding_type public.funding_type NOT NULL DEFAULT 'budget',
  admission_year integer NOT NULL,
  education_level public.education_level NOT NULL DEFAULT 'bachelor',

  -- filled in by the student themselves on submit
  email text,
  first_name text,
  last_name text,
  middle_name text,
  phone text,
  birth_date date,
  passport_number text,
  address text,
  citizenship text,
  pin text,
  specialty text,
  gender text,
  graduation_year integer,
  social_category public.social_category DEFAULT 'none',
  previous_institution_name text,
  previous_institution_type public.prior_institution_type,
  previous_graduation_year integer,
  previous_education_level text,
  certificate_number text,
  residence_country text DEFAULT 'TJ',
  residence_region text,
  residence_district text,
  residence_city_village text,
  father_full_name text,
  father_phone text,
  father_occupation text,
  father_workplace text,
  father_status public.person_life_status,
  mother_full_name text,
  mother_phone text,
  mother_occupation text,
  mother_workplace text,
  mother_status public.person_life_status,
  family_size integer,
  birth_order integer,
  family_status text,

  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  submitted_at timestamptz,
  confirmed_at timestamptz,
  confirmed_by uuid REFERENCES auth.users(id),
  confirmed_student_id uuid REFERENCES public.students(id)
);

CREATE INDEX ix_sir_status ON public.student_intake_requests(status);

ALTER TABLE public.student_intake_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sir_select" ON public.student_intake_requests FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean']::app_role[]));

CREATE POLICY "sir_modify" ON public.student_intake_requests FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin','rector','registrar','dean']::app_role[]));
