-- 1. Schema extensions
ALTER TABLE public.dormitories
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS gender text NOT NULL DEFAULT 'mixed',
  ADD COLUMN IF NOT EXISTS floors integer NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS phone text;

DO $$ BEGIN
  ALTER TABLE public.dormitories ADD CONSTRAINT dormitories_gender_check CHECK (gender IN ('male','female','mixed'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS ux_dormitories_code ON public.dormitories(code) WHERE code IS NOT NULL;

ALTER TABLE public.dorm_applications
  ADD COLUMN IF NOT EXISTS documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid,
  ADD COLUMN IF NOT EXISTS data_source text NOT NULL DEFAULT 'app';

ALTER TABLE public.dorm_allocations
  ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS checked_out_at timestamptz,
  ADD COLUMN IF NOT EXISTS end_reason text,
  ADD COLUMN IF NOT EXISTS previous_bed_id uuid REFERENCES public.dorm_beds(id),
  ADD COLUMN IF NOT EXISTS data_source text NOT NULL DEFAULT 'app';

-- one active allocation per student
CREATE UNIQUE INDEX IF NOT EXISTS ux_dorm_alloc_active_student
  ON public.dorm_allocations(student_id) WHERE is_active = true;

-- 2. Missing RLS policies on dorm_rooms
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dorm_rooms TO authenticated;
GRANT ALL ON public.dorm_rooms TO service_role;
ALTER TABLE public.dorm_rooms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS drm_select ON public.dorm_rooms;
CREATE POLICY drm_select ON public.dorm_rooms FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS drm_modify ON public.dorm_rooms;
CREATE POLICY drm_modify ON public.dorm_rooms TO authenticated
  USING (has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]))
  WITH CHECK (has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]));

-- 3. Notification helper
CREATE OR REPLACE FUNCTION public.dorm_notify_student(_student_id uuid, _title text, _body text, _type text, _link text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid;
BEGIN
  SELECT user_id INTO v_uid FROM public.students WHERE id = _student_id;
  IF v_uid IS NULL THEN RETURN; END IF;
  INSERT INTO public.notifications(user_id, title, body, type, link)
  VALUES (v_uid, _title, _body, _type, _link);
END; $$;

-- 4. Automatic status history
CREATE OR REPLACE FUNCTION public.trg_dorm_application_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.dorm_application_history(application_id, old_status, new_status, reviewed_by, review_notes)
    VALUES (NEW.id, NULL, NEW.status, auth.uid(), NEW.review_notes);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.dorm_application_history(application_id, old_status, new_status, reviewed_by, review_notes)
    VALUES (NEW.id, OLD.status, NEW.status, COALESCE(NEW.reviewed_by, auth.uid()),
            COALESCE(NEW.rejection_reason, NEW.review_notes));
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_dorm_app_history ON public.dorm_applications;
CREATE TRIGGER trg_dorm_app_history AFTER INSERT OR UPDATE ON public.dorm_applications
FOR EACH ROW EXECUTE FUNCTION public.trg_dorm_application_history();

-- 5. Student submits an application
CREATE OR REPLACE FUNCTION public.dorm_submit_application(
  p_reason text, p_preferred_room_type smallint DEFAULT NULL, p_phone text DEFAULT NULL,
  p_desired_start_date date DEFAULT NULL, p_documents jsonb DEFAULT '[]'::jsonb, p_extra_notes text DEFAULT NULL)
RETURNS public.dorm_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_student_id uuid; v_year uuid; v_app public.dorm_applications%ROWTYPE;
BEGIN
  SELECT id INTO v_student_id FROM public.students WHERE user_id = auth.uid();
  IF v_student_id IS NULL THEN RAISE EXCEPTION 'student profile not found'; END IF;

  IF EXISTS (SELECT 1 FROM public.dorm_applications
             WHERE student_id = v_student_id AND deleted_at IS NULL AND cancelled_at IS NULL
               AND status IN ('submitted','under_review','approved','waitlisted','allocated')) THEN
    RAISE EXCEPTION 'active application already exists';
  END IF;

  SELECT id INTO v_year FROM public.academic_years WHERE is_current = true LIMIT 1;

  INSERT INTO public.dorm_applications(student_id, academic_year_id, reason, preferred_room_type,
    phone, desired_start_date, documents, extra_notes, status, data_source)
  VALUES (v_student_id, v_year, p_reason, p_preferred_room_type, p_phone, p_desired_start_date,
    COALESCE(p_documents,'[]'::jsonb), p_extra_notes, 'submitted', 'app')
  RETURNING * INTO v_app;
  RETURN v_app;
END; $$;

-- 6. Cancel application (student's own, or manager)
CREATE OR REPLACE FUNCTION public.dorm_cancel_application(p_application_id uuid, p_reason text DEFAULT NULL)
RETURNS public.dorm_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_app public.dorm_applications%ROWTYPE; v_owner uuid;
BEGIN
  SELECT * INTO v_app FROM public.dorm_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'application not found'; END IF;
  SELECT user_id INTO v_owner FROM public.students WHERE id = v_app.student_id;

  IF v_owner IS DISTINCT FROM auth.uid()
     AND NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  IF v_app.status = 'allocated' THEN RAISE EXCEPTION 'allocated application cannot be cancelled'; END IF;

  UPDATE public.dorm_applications
  SET cancelled_at = now(), cancelled_by = auth.uid(), status = 'rejected',
      rejection_reason = COALESCE(p_reason, 'Бекор карда шуд'), updated_at = now()
  WHERE id = p_application_id RETURNING * INTO v_app;

  PERFORM public.dorm_notify_student(v_app.student_id, 'Дархости хобгоҳ бекор карда шуд',
    COALESCE(p_reason,'Дархост бекор карда шуд'), 'warning', '/student/dormitory');
  RETURN v_app;
END; $$;

-- 7. Review with notification + rejection reason
CREATE OR REPLACE FUNCTION public.dorm_review_application(
  p_application_id uuid, p_new_status dorm_app_status, p_review_notes text DEFAULT NULL)
RETURNS public.dorm_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_app public.dorm_applications%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_app FROM public.dorm_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND OR v_app.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'application not found'; END IF;
  IF v_app.status = 'allocated' THEN RAISE EXCEPTION 'application already allocated'; END IF;
  IF p_new_status NOT IN ('under_review','approved','rejected','waitlisted') THEN
    RAISE EXCEPTION 'invalid target status';
  END IF;

  UPDATE public.dorm_applications
  SET status = p_new_status, reviewed_by = auth.uid(), reviewed_at = now(),
      review_notes = COALESCE(p_review_notes, review_notes),
      rejection_reason = CASE WHEN p_new_status = 'rejected' THEN COALESCE(p_review_notes, rejection_reason) ELSE rejection_reason END,
      updated_at = now()
  WHERE id = p_application_id RETURNING * INTO v_app;

  PERFORM public.dorm_notify_student(v_app.student_id,
    CASE p_new_status
      WHEN 'approved' THEN 'Дархости хобгоҳ тасдиқ шуд'
      WHEN 'rejected' THEN 'Дархости хобгоҳ рад шуд'
      WHEN 'waitlisted' THEN 'Дархост ба рӯйхати интизорӣ гузошта шуд'
      ELSE 'Дархости хобгоҳ дар баррасӣ аст' END,
    COALESCE(p_review_notes, ''),
    CASE WHEN p_new_status = 'rejected' THEN 'error' WHEN p_new_status = 'approved' THEN 'success' ELSE 'info' END,
    '/student/dormitory');
  RETURN v_app;
END; $$;

-- 8. Allocation with gender rules + notification
CREATE OR REPLACE FUNCTION public.dorm_allocate_from_waitlist(
  p_application_id uuid, p_bed_id uuid, p_review_notes text DEFAULT NULL)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_app public.dorm_applications%ROWTYPE; v_bed public.dorm_beds%ROWTYPE;
  v_alloc public.dorm_allocations%ROWTYPE;
  v_student_gender text; v_room_gender text; v_dorm_gender text;
  v_room text; v_dorm text; v_cap int; v_occupied int;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_app FROM public.dorm_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND OR v_app.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'application not found'; END IF;
  IF v_app.status NOT IN ('approved','waitlisted') THEN
    RAISE EXCEPTION 'application not allocatable (status=%)', v_app.status;
  END IF;
  IF EXISTS (SELECT 1 FROM public.dorm_allocations WHERE student_id = v_app.student_id AND is_active) THEN
    RAISE EXCEPTION 'student already has an active allocation';
  END IF;

  SELECT * INTO v_bed FROM public.dorm_beds WHERE id = p_bed_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'bed not found'; END IF;
  IF v_bed.status <> 'free' THEN RAISE EXCEPTION 'bed is not free'; END IF;

  SELECT s.gender INTO v_student_gender FROM public.students s WHERE s.id = v_app.student_id;
  SELECT r.gender, r.room_number, r.capacity, d.gender, d.name
    INTO v_room_gender, v_room, v_cap, v_dorm_gender, v_dorm
  FROM public.dorm_rooms r JOIN public.dormitories d ON d.id = r.dormitory_id
  WHERE r.id = v_bed.room_id;

  IF v_room_gender IS NOT NULL AND v_room_gender <> 'any' AND v_student_gender IS NOT NULL
     AND v_student_gender <> v_room_gender THEN
    RAISE EXCEPTION 'gender mismatch: room accepts % only', v_room_gender;
  END IF;
  IF v_dorm_gender IS NOT NULL AND v_dorm_gender <> 'mixed' AND v_student_gender IS NOT NULL
     AND v_student_gender <> v_dorm_gender THEN
    RAISE EXCEPTION 'gender mismatch: dormitory accepts % only', v_dorm_gender;
  END IF;

  SELECT count(*) INTO v_occupied FROM public.dorm_allocations a
  JOIN public.dorm_beds b ON b.id = a.bed_id
  WHERE b.room_id = v_bed.room_id AND a.is_active;
  IF v_occupied >= v_cap THEN RAISE EXCEPTION 'room capacity exceeded'; END IF;

  UPDATE public.dorm_beds SET status = 'occupied', updated_at = now() WHERE id = p_bed_id;
  UPDATE public.dorm_applications
  SET status = 'allocated', reviewed_by = auth.uid(), reviewed_at = now(),
      review_notes = COALESCE(p_review_notes, review_notes), updated_at = now()
  WHERE id = p_application_id;

  INSERT INTO public.dorm_allocations(application_id, student_id, bed_id, start_date, is_active)
  VALUES (p_application_id, v_app.student_id, p_bed_id, CURRENT_DATE, true)
  RETURNING * INTO v_alloc;

  PERFORM public.dorm_notify_student(v_app.student_id, 'Ба шумо ҷой дар хобгоҳ дода шуд',
    v_dorm || ', ҳуҷраи ' || v_room || ', кати ' || v_bed.bed_number, 'success', '/student/dormitory');
  RETURN v_alloc;
END; $$;

-- 9. Check-in
CREATE OR REPLACE FUNCTION public.dorm_check_in(p_allocation_id uuid)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_alloc public.dorm_allocations%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  UPDATE public.dorm_allocations SET checked_in_at = COALESCE(checked_in_at, now()), updated_at = now()
  WHERE id = p_allocation_id AND is_active RETURNING * INTO v_alloc;
  IF NOT FOUND THEN RAISE EXCEPTION 'active allocation not found'; END IF;
  PERFORM public.dorm_notify_student(v_alloc.student_id, 'Воридшавӣ ба хобгоҳ қайд шуд', '', 'success', '/student/dormitory');
  RETURN v_alloc;
END; $$;

-- 10. Transfer to another bed
CREATE OR REPLACE FUNCTION public.dorm_transfer_resident(p_allocation_id uuid, p_new_bed_id uuid, p_notes text DEFAULT NULL)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_alloc public.dorm_allocations%ROWTYPE; v_bed public.dorm_beds%ROWTYPE;
  v_student_gender text; v_room_gender text; v_room text; v_dorm text; v_old_bed uuid;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_alloc FROM public.dorm_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND OR NOT v_alloc.is_active THEN RAISE EXCEPTION 'active allocation not found'; END IF;
  IF v_alloc.bed_id = p_new_bed_id THEN RAISE EXCEPTION 'same bed'; END IF;

  SELECT * INTO v_bed FROM public.dorm_beds WHERE id = p_new_bed_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'bed not found'; END IF;
  IF v_bed.status <> 'free' THEN RAISE EXCEPTION 'bed is not free'; END IF;

  SELECT s.gender INTO v_student_gender FROM public.students s WHERE s.id = v_alloc.student_id;
  SELECT r.gender, r.room_number, d.name INTO v_room_gender, v_room, v_dorm
  FROM public.dorm_rooms r JOIN public.dormitories d ON d.id = r.dormitory_id WHERE r.id = v_bed.room_id;
  IF v_room_gender IS NOT NULL AND v_room_gender <> 'any' AND v_student_gender IS NOT NULL
     AND v_student_gender <> v_room_gender THEN
    RAISE EXCEPTION 'gender mismatch: room accepts % only', v_room_gender;
  END IF;

  v_old_bed := v_alloc.bed_id;
  UPDATE public.dorm_beds SET status = 'free', updated_at = now() WHERE id = v_old_bed;
  UPDATE public.dorm_beds SET status = 'occupied', updated_at = now() WHERE id = p_new_bed_id;
  UPDATE public.dorm_allocations
  SET bed_id = p_new_bed_id, previous_bed_id = v_old_bed,
      notes = COALESCE(p_notes, notes), updated_at = now()
  WHERE id = p_allocation_id RETURNING * INTO v_alloc;

  PERFORM public.dorm_notify_student(v_alloc.student_id, 'Шумо ба ҷои дигар интиқол дода шудед',
    v_dorm || ', ҳуҷраи ' || v_room || ', кати ' || v_bed.bed_number, 'info', '/student/dormitory');
  RETURN v_alloc;
END; $$;

-- 11. Eviction / check-out with notification
CREATE OR REPLACE FUNCTION public.dorm_evict_resident(p_allocation_id uuid, p_notes text DEFAULT NULL)
RETURNS public.dorm_allocations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_alloc public.dorm_allocations%ROWTYPE;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','rector','dormitory_manager']::app_role[]) THEN
    RAISE EXCEPTION 'permission denied';
  END IF;
  SELECT * INTO v_alloc FROM public.dorm_allocations WHERE id = p_allocation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'allocation not found'; END IF;
  IF v_alloc.is_active IS DISTINCT FROM true THEN RAISE EXCEPTION 'allocation already inactive'; END IF;

  UPDATE public.dorm_allocations
  SET is_active = false, end_date = CURRENT_DATE, checked_out_at = now(),
      end_reason = COALESCE(p_notes, 'checkout'), notes = COALESCE(p_notes, notes), updated_at = now()
  WHERE id = p_allocation_id RETURNING * INTO v_alloc;

  UPDATE public.dorm_beds SET status = 'free', updated_at = now() WHERE id = v_alloc.bed_id;

  PERFORM public.dorm_notify_student(v_alloc.student_id, 'Хориҷшавӣ аз хобгоҳ',
    COALESCE(p_notes,''), 'warning', '/student/dormitory');
  RETURN v_alloc;
END; $$;