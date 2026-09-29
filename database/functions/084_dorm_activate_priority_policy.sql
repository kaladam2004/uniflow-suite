-- Function/RPC 084: public.dorm_activate_priority_policy
-- Source: migration 143 (20260909150225_6e54ee6b-7c65-4ff8-9351-7c49d177ac2d.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_activate_priority_policy(p_policy_id uuid)
RETURNS public.dorm_priority_policies
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.dorm_priority_policies;
BEGIN
  IF NOT (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()) THEN
    RAISE EXCEPTION 'Иҷозат нест';
  END IF;
  SELECT * INTO r FROM public.dorm_priority_policies WHERE id = p_policy_id;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Қоида ёфт нашуд'; END IF;
  IF NOT r.is_configured THEN RAISE EXCEPTION 'Қоида ҳанӯз танзим нашудааст'; END IF;
  UPDATE public.dorm_priority_policies SET is_active = false WHERE is_active;
  UPDATE public.dorm_priority_policies
     SET is_active = true, activated_by = auth.uid(), activated_at = now()
   WHERE id = p_policy_id RETURNING * INTO r;
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_values)
  VALUES (auth.uid(), 'dorm_policy_activated', 'dorm_priority_policies', r.id,
          jsonb_build_object('version', r.version));
  RETURN r;
END; $$;
