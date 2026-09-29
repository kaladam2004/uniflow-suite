-- Function/RPC 086: public.dorm_save_priority_policy
-- Source: migration 143 (20260909150225_6e54ee6b-7c65-4ff8-9351-7c49d177ac2d.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

CREATE OR REPLACE FUNCTION public.dorm_save_priority_policy(
  p_policy_id uuid, p_weights jsonb, p_rules jsonb, p_campus_lat numeric DEFAULT NULL,
  p_campus_lng numeric DEFAULT NULL, p_legal_basis text DEFAULT NULL
) RETURNS public.dorm_priority_policies
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.dorm_priority_policies;
BEGIN
  IF NOT (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()) THEN
    RAISE EXCEPTION 'Иҷозат нест';
  END IF;
  UPDATE public.dorm_priority_policies
     SET weights = p_weights, rules = p_rules, campus_lat = p_campus_lat, campus_lng = p_campus_lng,
         legal_basis = COALESCE(p_legal_basis, legal_basis), is_configured = true
   WHERE id = p_policy_id RETURNING * INTO r;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Қоида ёфт нашуд'; END IF;
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_values)
  VALUES (auth.uid(), 'dorm_policy_saved', 'dorm_priority_policies', r.id,
          jsonb_build_object('weights', p_weights, 'rules', p_rules));
  RETURN r;
END; $$;
