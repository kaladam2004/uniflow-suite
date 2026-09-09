
-- 1. POLICY -------------------------------------------------------------
CREATE TABLE public.dorm_priority_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT false,
  is_configured boolean NOT NULL DEFAULT false,
  weights jsonb NOT NULL DEFAULT '{}'::jsonb,
  rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  legal_basis text,
  campus_lat numeric,
  campus_lng numeric,
  activated_by uuid REFERENCES auth.users(id),
  activated_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (version)
);
GRANT SELECT, INSERT, UPDATE ON public.dorm_priority_policies TO authenticated;
GRANT ALL ON public.dorm_priority_policies TO service_role;
ALTER TABLE public.dorm_priority_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dorm staff read policies" ON public.dorm_priority_policies FOR SELECT TO authenticated
  USING (public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));
CREATE POLICY "dorm staff write policies" ON public.dorm_priority_policies FOR ALL TO authenticated
  USING (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin())
  WITH CHECK (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin());
CREATE UNIQUE INDEX dorm_policy_single_active ON public.dorm_priority_policies (is_active) WHERE is_active;

-- 2. GAZETTEER ----------------------------------------------------------
CREATE TABLE public.dorm_geo_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name_tj text NOT NULL,
  name_ru text,
  kind text NOT NULL DEFAULT 'settlement',
  lat numeric NOT NULL,
  lng numeric NOT NULL,
  source text NOT NULL,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dorm_geo_points TO authenticated;
GRANT ALL ON public.dorm_geo_points TO service_role;
ALTER TABLE public.dorm_geo_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read geo points" ON public.dorm_geo_points FOR SELECT TO authenticated USING (true);
CREATE POLICY "dorm staff manage geo points" ON public.dorm_geo_points FOR ALL TO authenticated
  USING (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin())
  WITH CHECK (public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin());

-- 3. ADDRESS RESOLUTION CACHE ------------------------------------------
CREATE TABLE public.dorm_geo_resolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  address_hash text NOT NULL UNIQUE,
  raw_address text NOT NULL,
  matched_point_key text,
  lat numeric,
  lng numeric,
  distance_km numeric,
  travel_minutes numeric,
  travel_method text,
  accessibility text,
  status text NOT NULL DEFAULT 'UNKNOWN',
  provider text NOT NULL DEFAULT 'internal_gazetteer',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.dorm_geo_resolutions TO authenticated;
GRANT ALL ON public.dorm_geo_resolutions TO service_role;
ALTER TABLE public.dorm_geo_resolutions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dorm staff read geo resolutions" ON public.dorm_geo_resolutions FOR SELECT TO authenticated
  USING (public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));

-- 4. SCORES -------------------------------------------------------------
CREATE TABLE public.dorm_application_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES public.dorm_applications(id) ON DELETE CASCADE,
  policy_id uuid REFERENCES public.dorm_priority_policies(id),
  policy_version integer,
  engine_version text NOT NULL,
  total_score numeric,
  max_score numeric,
  components jsonb NOT NULL DEFAULT '[]'::jsonb,
  eligibility jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_completeness numeric,
  unknown_fields text[] NOT NULL DEFAULT '{}',
  explanation text,
  recommendation text NOT NULL DEFAULT 'insufficient_data',
  fairness jsonb NOT NULL DEFAULT '{}'::jsonb,
  computed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.dorm_application_scores TO authenticated;
GRANT ALL ON public.dorm_application_scores TO service_role;
ALTER TABLE public.dorm_application_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dorm staff read scores" ON public.dorm_application_scores FOR SELECT TO authenticated
  USING (public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));
CREATE POLICY "student reads own score" ON public.dorm_application_scores FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.dorm_applications a JOIN public.students s ON s.id = a.student_id
    WHERE a.id = dorm_application_scores.application_id AND s.user_id = auth.uid()
  ));

-- 5. DECISION AUDIT -----------------------------------------------------
CREATE TABLE public.dorm_review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.dorm_applications(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id),
  ai_recommendation text,
  ai_score numeric,
  ai_policy_version integer,
  human_decision text NOT NULL,
  agreed_with_ai boolean,
  override_reason text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.dorm_review_decisions TO authenticated;
GRANT ALL ON public.dorm_review_decisions TO service_role;
ALTER TABLE public.dorm_review_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dorm staff read decisions" ON public.dorm_review_decisions FOR SELECT TO authenticated
  USING (public.is_dorm_staff(auth.uid()) OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector']::app_role[]));
CREATE POLICY "dorm staff insert decisions" ON public.dorm_review_decisions FOR INSERT TO authenticated
  WITH CHECK ((public.is_dorm_staff(auth.uid()) OR public.current_user_is_super_admin()) AND actor_id = auth.uid());

CREATE TRIGGER trg_dorm_policies_updated BEFORE UPDATE ON public.dorm_priority_policies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_dorm_geo_res_updated BEFORE UPDATE ON public.dorm_geo_resolutions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6. RPCs ---------------------------------------------------------------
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
  VALUES (auth.uid(), 'dorm_policy_saved', 'dorm_priority_policies', r.id::text,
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
  VALUES (auth.uid(), 'dorm_policy_activated', 'dorm_priority_policies', r.id::text,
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
  VALUES (auth.uid(), 'dorm_review_decision', 'dorm_applications', p_application_id::text,
          jsonb_build_object('human_decision', p_human_decision, 'ai_recommendation', s.recommendation, 'ai_score', s.total_score));
  RETURN d;
END; $$;

-- 7. Seed unconfigured template policy (NOT active, NOT configured) ------
INSERT INTO public.dorm_priority_policies (version, name, description, is_active, is_configured, weights, rules, legal_basis)
VALUES (1, 'Қоидаи афзалияти хобгоҳ — шаблон', 'Шаблони танзимнашуда. То он даме ки маъмур вазнҳо ва қоидаҳоро тасдиқ ва фаъол накунад, ҳеҷ холи афзалият ҳисоб карда намешавад.',
        false, false,
        '{"distance_km":{"enabled":false,"max_points":0,"source":"MISSING"},"travel_minutes":{"enabled":false,"max_points":0,"source":"MISSING"},"social_category":{"enabled":false,"max_points":0,"source":"MISSING","values":{}},"academic_gpa":{"enabled":false,"max_points":0,"source":"MISSING"},"course_year":{"enabled":false,"max_points":0,"source":"MISSING","values":{}},"application_timing":{"enabled":false,"max_points":0,"source":"MISSING"}}'::jsonb,
        '{"eligibility":{"require_active_student":true,"require_no_active_allocation":true,"require_gender_known":true},"travel_speed_kmh":null,"recommend_thresholds":{"allocate":null,"waitlist":null}}'::jsonb,
        'MISSING — санади расмии донишгоҳ илова нашудааст');
