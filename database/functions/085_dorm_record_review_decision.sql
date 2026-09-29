-- Function/RPC 085: public.dorm_record_review_decision
-- Source: migration 143 (20260909150225_6e54ee6b-7c65-4ff8-9351-7c49d177ac2d.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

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
