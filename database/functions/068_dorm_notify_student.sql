-- Function/RPC 068: public.dorm_notify_student
-- Source: migration 109 (20260907064225_b08b1583-be1f-4925-ad3d-4b52800fc304.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.dorm_notify_student(_student_id uuid, _title text, _body text, _type text, _link text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid;
BEGIN
  SELECT user_id INTO v_uid FROM public.students WHERE id = _student_id;
  IF v_uid IS NULL THEN RETURN; END IF;
  INSERT INTO public.notifications(user_id, title, body, type, link)
  VALUES (v_uid, _title, _body, _type, _link);
END; $$;
