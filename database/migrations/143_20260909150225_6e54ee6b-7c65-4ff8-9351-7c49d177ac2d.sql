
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

CREATE OR REPLACE FUNCTION public.dorm_record_review_decision(
  p_application_id uuid, p_human_decision text, p_override_reason text DEFAULT NULL, p_notes text DEFAULT NULL
) RETURNS public.dorm_review_decisions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.dorm_review_decisions; s public.dorm_application_scores;
BEGIN
  IF NOT (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()) THEN
    RAISE EXCEPTION 'Иҷозат нест';
  END IF;
  SELECT * INTO s FROM public.dorm_application_scores WHERE application_id = p_application_id;
  INSERT INTO public.dorm_review_decisions
    (application_id, actor_id, ai_recommendation, ai_score, ai_policy_version, human_decision, agreed_with_ai, override_reason, notes)
  VALUES (p_application_id, auth.uid(), s.recommendation, s.total_score, s.policy_version, p_human_decision,
          CASE WHEN s.recommendation IS NULL THEN NULL ELSE s.recommendation = p_human_decision END,
          p_override_reason, p_notes)
  RETURNING * INTO d;
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_values)
  VALUES (auth.uid(), 'dorm_review_decision', 'dorm_applications', p_application_id,
          jsonb_build_object('human_decision', p_human_decision, 'ai_recommendation', s.recommendation, 'ai_score', s.total_score));
  RETURN d;
END; $$;

REVOKE ALL ON FUNCTION public.dorm_save_priority_policy(uuid, jsonb, jsonb, numeric, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.dorm_activate_priority_policy(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.dorm_record_review_decision(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dorm_save_priority_policy(uuid, jsonb, jsonb, numeric, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dorm_activate_priority_policy(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dorm_record_review_decision(uuid, text, text, text) TO authenticated;
