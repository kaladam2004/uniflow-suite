CREATE TABLE IF NOT EXISTS public.data_export_jobs (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_keys   JSONB       NOT NULL,
  mode           TEXT        NOT NULL DEFAULT 'full',
  format         TEXT        NOT NULL,
  filters        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  row_count      INTEGER     NOT NULL DEFAULT 0,
  size_bytes     BIGINT      NOT NULL DEFAULT 0,
  status         TEXT        NOT NULL DEFAULT 'completed',
  storage_path   TEXT,
  requested_by   UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at   TIMESTAMPTZ,
  download_count INTEGER     NOT NULL DEFAULT 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.data_export_jobs TO authenticated;
GRANT ALL ON public.data_export_jobs TO service_role;
ALTER TABLE public.data_export_jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS data_export_jobs_admin ON public.data_export_jobs;
CREATE POLICY data_export_jobs_admin ON public.data_export_jobs
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_data_export_jobs_created ON public.data_export_jobs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.data_import_jobs (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_key       TEXT        NOT NULL,
  mapping           JSONB       NOT NULL DEFAULT '{}'::jsonb,
  conflict_strategy TEXT        NOT NULL DEFAULT 'skip',
  total_rows        INTEGER     NOT NULL DEFAULT 0,
  success_rows      INTEGER     NOT NULL DEFAULT 0,
  skipped_rows      INTEGER     NOT NULL DEFAULT 0,
  error_rows        INTEGER     NOT NULL DEFAULT 0,
  status            TEXT        NOT NULL DEFAULT 'dry_run',
  inserted_ids      JSONB       NOT NULL DEFAULT '[]'::jsonb,
  updated_snapshots JSONB       NOT NULL DEFAULT '[]'::jsonb,
  errors            JSONB       NOT NULL DEFAULT '[]'::jsonb,
  created_by        UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  committed_at      TIMESTAMPTZ,
  rolled_back_at    TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.data_import_jobs TO authenticated;
GRANT ALL ON public.data_import_jobs TO service_role;
ALTER TABLE public.data_import_jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS data_import_jobs_admin ON public.data_import_jobs;
CREATE POLICY data_import_jobs_admin ON public.data_import_jobs
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_data_import_jobs_created ON public.data_import_jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_data_import_jobs_status  ON public.data_import_jobs(status);

CREATE TABLE IF NOT EXISTS public.data_export_schedules (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_keys  JSONB       NOT NULL,
  format        TEXT        NOT NULL DEFAULT 'xlsx',
  frequency     TEXT        NOT NULL DEFAULT 'daily',
  next_run_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_run_at   TIMESTAMPTZ,
  is_active     BOOLEAN     NOT NULL DEFAULT true,
  created_by    UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.data_export_schedules TO authenticated;
GRANT ALL ON public.data_export_schedules TO service_role;
ALTER TABLE public.data_export_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS data_export_schedules_admin ON public.data_export_schedules;
CREATE POLICY data_export_schedules_admin ON public.data_export_schedules
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_data_export_schedules_next ON public.data_export_schedules(next_run_at) WHERE is_active;

DROP POLICY IF EXISTS data_exchange_bucket_admin ON storage.objects;
CREATE POLICY data_exchange_bucket_admin ON storage.objects
  FOR ALL TO authenticated
  USING      (bucket_id = 'data-exchange' AND public.current_user_is_super_admin())
  WITH CHECK (bucket_id = 'data-exchange' AND public.current_user_is_super_admin());

CREATE TABLE IF NOT EXISTS public.data_import_dataset_meta (
  dataset_key     TEXT    PRIMARY KEY,
  target_table    TEXT    NOT NULL,
  unique_columns  TEXT[]  NOT NULL,
  allowed_columns TEXT[]  NOT NULL,
  fk_lookups      JSONB   NOT NULL DEFAULT '{}'::jsonb,
  allow_create    BOOLEAN NOT NULL DEFAULT true
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.data_import_dataset_meta TO authenticated;
GRANT ALL ON public.data_import_dataset_meta TO service_role;
ALTER TABLE public.data_import_dataset_meta ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS data_import_dataset_meta_admin ON public.data_import_dataset_meta;
CREATE POLICY data_import_dataset_meta_admin ON public.data_import_dataset_meta
  FOR ALL TO authenticated
  USING (public.current_user_is_super_admin()) WITH CHECK (public.current_user_is_super_admin());

INSERT INTO public.data_import_dataset_meta (dataset_key, target_table, unique_columns, allowed_columns, fk_lookups, allow_create) VALUES
  ('students', 'students', ARRAY['student_id_number'],
   ARRAY['group_id','course','status','funding_type','education_level','study_form','social_category','address','notes'],
   '{"group_code": {"table":"groups","match_col":"code","select_col":"id","target_col":"group_id"}}'::jsonb, false),
  ('groups', 'groups', ARRAY['code'],
   ARRAY['code','name','faculty_id','course','enrollment_year','is_active'],
   '{"faculty_code": {"table":"faculties","match_col":"code","select_col":"id","target_col":"faculty_id"}}'::jsonb, true),
  ('subjects', 'subjects', ARRAY['code'],
   ARRAY['code','name_tg','name_ru','department_id','description'],
   '{"department_code": {"table":"departments","match_col":"code","select_col":"id","target_col":"department_id"}}'::jsonb, true),
  ('classrooms', 'classrooms', ARRAY['building','number'],
   ARRAY['building','number','capacity','type','faculty_id','is_active','notes'],
   '{"faculty_code": {"table":"faculties","match_col":"code","select_col":"id","target_col":"faculty_id"}}'::jsonb, true),
  ('ratings', 'ratings', ARRAY['student_id','subject_id','semester_id','kind'],
   ARRAY['student_id','subject_id','group_id','semester_id','score','kind','notes'],
   '{"student_id_number": {"table":"students","match_col":"student_id_number","select_col":"id","target_col":"student_id"},
     "subject_code":      {"table":"subjects","match_col":"code","select_col":"id","target_col":"subject_id"},
     "group_code":        {"table":"groups","match_col":"code","select_col":"id","target_col":"group_id"}}'::jsonb, true),
  ('student_contracts', 'student_contracts', ARRAY['student_id','academic_year_id'],
   ARRAY['student_id','academic_year_id','amount','paid_amount','balance_amount','currency','status','contract_number','contract_date','notes'],
   '{"student_id_number": {"table":"students","match_col":"student_id_number","select_col":"id","target_col":"student_id"},
     "academic_year_name":{"table":"academic_years","match_col":"name","select_col":"id","target_col":"academic_year_id"}}'::jsonb, true),
  ('scholarships', 'scholarships', ARRAY['student_id','academic_year_id','type'],
   ARRAY['student_id','academic_year_id','type','amount','currency','status','start_date','end_date','reason'],
   '{"student_id_number": {"table":"students","match_col":"student_id_number","select_col":"id","target_col":"student_id"},
     "academic_year_name":{"table":"academic_years","match_col":"name","select_col":"id","target_col":"academic_year_id"}}'::jsonb, true),
  ('payroll_entries', 'payroll_entries', ARRAY['staff_user_id','period_year','period_month'],
   ARRAY['staff_user_id','period_month','period_year','base_salary','bonuses','deductions','net_amount','currency','status'],
   '{"staff_email": {"table":"profiles","match_col":"email","select_col":"user_id","target_col":"staff_user_id"}}'::jsonb, true),
  ('dorm_applications', 'dorm_applications', ARRAY['student_id','academic_year_id'],
   ARRAY['student_id','academic_year_id','desired_start_date','preferred_room_type','reason','phone','status'],
   '{"student_id_number": {"table":"students","match_col":"student_id_number","select_col":"id","target_col":"student_id"},
     "academic_year_name":{"table":"academic_years","match_col":"name","select_col":"id","target_col":"academic_year_id"}}'::jsonb, true),
  ('books', 'books', ARRAY['isbn'],
   ARRAY['title','author','isbn','category_id','language','publisher','pages','publish_year'],
   '{"category_name": {"table":"book_categories","match_col":"name_tg","select_col":"id","target_col":"category_id"}}'::jsonb, true),
  ('assets', 'assets', ARRAY['inventory_number'],
   ARRAY['name','category','inventory_number','location','faculty_id','purchase_date','purchase_value','currency','condition','status','notes'],
   '{"faculty_code": {"table":"faculties","match_col":"code","select_col":"id","target_col":"faculty_id"}}'::jsonb, true),
  ('applicants', 'applicants', ARRAY['national_id'],
   ARRAY['full_name','birth_date','national_id','phone','email','address','desired_faculty_id','desired_program','education_level','previous_school','exam_score','status'],
   '{"desired_faculty_code": {"table":"faculties","match_col":"code","select_col":"id","target_col":"desired_faculty_id"}}'::jsonb, true)
ON CONFLICT (dataset_key) DO UPDATE SET
  target_table    = EXCLUDED.target_table,
  unique_columns  = EXCLUDED.unique_columns,
  allowed_columns = EXCLUDED.allowed_columns,
  fk_lookups      = EXCLUDED.fk_lookups,
  allow_create    = EXCLUDED.allow_create;

CREATE OR REPLACE FUNCTION public.data_import_commit(
  p_dataset_key       TEXT,
  p_rows              JSONB,
  p_conflict_strategy TEXT    DEFAULT 'skip',
  p_dry_run           BOOLEAN DEFAULT true
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_meta          public.data_import_dataset_meta%ROWTYPE;
  v_row           JSONB;
  v_idx           INTEGER := 0;
  v_success       INTEGER := 0;
  v_skipped       INTEGER := 0;
  v_errors        JSONB   := '[]'::jsonb;
  v_inserted_ids  JSONB   := '[]'::jsonb;
  v_updated_snaps JSONB   := '[]'::jsonb;
  v_job_id        UUID;
  v_lookup_key    TEXT;
  v_lookup_spec   JSONB;
  v_resolved      TEXT;
  v_row_err       TEXT;
  v_match_cols    TEXT[];
  v_match_vals    TEXT[];
  v_existing_id   UUID;
  v_ins_cols      TEXT[];
  v_ins_vals      TEXT[];
  v_col           TEXT;
  v_action        TEXT;
  v_old_row       JSONB;
  v_new_id        UUID;
  v_upd_vals      TEXT[];
BEGIN
  IF NOT public.current_user_is_super_admin() THEN
    RAISE EXCEPTION 'Иҷозат нест: танҳо Супер-админ метавонад воридот кунад' USING ERRCODE = '42501';
  END IF;
  IF p_conflict_strategy NOT IN ('skip','overwrite','create') THEN
    RAISE EXCEPTION 'Стратегияи номаълум: %', p_conflict_strategy;
  END IF;

  SELECT * INTO v_meta FROM public.data_import_dataset_meta WHERE dataset_key = p_dataset_key;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Намуди маълумот барои воридот номаълум аст: %', p_dataset_key USING ERRCODE = '22023';
  END IF;

  BEGIN
    <<row_loop>>
    FOR v_row IN SELECT * FROM jsonb_array_elements(p_rows)
    LOOP
      v_idx := v_idx + 1;
      v_row_err := NULL;

      FOR v_lookup_key, v_lookup_spec IN SELECT * FROM jsonb_each(v_meta.fk_lookups)
      LOOP
        IF (v_row ? v_lookup_key) AND NULLIF(v_row->>v_lookup_key, '') IS NOT NULL THEN
          v_resolved := NULL;
          EXECUTE format(
            'SELECT %I::text FROM public.%I WHERE %I = $1',
            v_lookup_spec->>'select_col', v_lookup_spec->>'table', v_lookup_spec->>'match_col'
          ) INTO v_resolved USING (v_row->>v_lookup_key);
          IF v_resolved IS NULL THEN
            v_row_err := format('"%s" ёфт нашуд: %s', v_lookup_key, v_row->>v_lookup_key);
            EXIT;
          END IF;
          v_row := jsonb_set(v_row, ARRAY[v_lookup_spec->>'target_col'], to_jsonb(v_resolved));
        END IF;
      END LOOP;

      IF v_row_err IS NOT NULL THEN
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'message', v_row_err);
        CONTINUE row_loop;
      END IF;

      v_match_cols := v_meta.unique_columns;
      v_match_vals := ARRAY[]::TEXT[];
      FOREACH v_col IN ARRAY v_match_cols LOOP
        v_match_vals := array_append(v_match_vals, v_row->>v_col);
      END LOOP;

      v_existing_id := NULL;
      BEGIN
        EXECUTE format(
          'SELECT id FROM public.%I WHERE %s',
          v_meta.target_table,
          (SELECT string_agg(format('%I = %L', c, v_match_vals[ord]), ' AND ')
           FROM unnest(v_match_cols) WITH ORDINALITY AS u(c, ord))
        ) INTO v_existing_id;
      EXCEPTION WHEN OTHERS THEN
        v_existing_id := NULL;
      END;

      v_action := CASE
        WHEN p_conflict_strategy = 'create' THEN 'insert'
        WHEN v_existing_id IS NOT NULL AND p_conflict_strategy = 'overwrite' THEN 'update'
        WHEN v_existing_id IS NOT NULL THEN 'skip'
        ELSE 'insert'
      END;

      IF v_action = 'skip' THEN
        v_skipped := v_skipped + 1;
        CONTINUE row_loop;
      END IF;

      IF v_action = 'insert' AND NOT v_meta.allow_create THEN
        v_errors := v_errors || jsonb_build_object('row', v_idx,
          'message', 'Сабти нав аз ин ҷо сохта намешавад — аввал онро аз саҳифаи дахлдор эҷод кунед');
        CONTINUE row_loop;
      END IF;

      v_ins_cols := ARRAY[]::TEXT[];
      v_ins_vals := ARRAY[]::TEXT[];
      FOREACH v_col IN ARRAY v_meta.allowed_columns LOOP
        IF v_row ? v_col THEN
          v_ins_cols := array_append(v_ins_cols, v_col);
          v_ins_vals := array_append(v_ins_vals, v_row->>v_col);
        END IF;
      END LOOP;

      IF array_length(v_ins_cols, 1) IS NULL THEN
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'message', 'Ягон сутуни муайяншуда нест');
        CONTINUE row_loop;
      END IF;

      BEGIN
        IF v_action = 'update' THEN
          EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id = $1', v_meta.target_table)
            INTO v_old_row USING v_existing_id;
          EXECUTE format(
            'UPDATE public.%I SET %s WHERE id = %L',
            v_meta.target_table,
            (SELECT string_agg(format('%I = %L', c, v_ins_vals[ord]), ', ')
             FROM unnest(v_ins_cols) WITH ORDINALITY AS u(c, ord)),
            v_existing_id
          );
          v_updated_snaps := v_updated_snaps || jsonb_build_object('id', v_existing_id::text, 'old_values', v_old_row);
          v_success := v_success + 1;
        ELSE
          EXECUTE format(
            'INSERT INTO public.%I (%s) VALUES (%s) RETURNING id',
            v_meta.target_table,
            (SELECT string_agg(quote_ident(c), ', ') FROM unnest(v_ins_cols) c),
            (SELECT string_agg(quote_nullable(v_ins_vals[ord]), ', ')
             FROM unnest(v_ins_cols) WITH ORDINALITY AS u(c, ord))
          ) INTO v_new_id;
          v_inserted_ids := v_inserted_ids || to_jsonb(v_new_id::text);
          v_success := v_success + 1;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'message', SQLERRM);
      END;
    END LOOP row_loop;

    IF p_dry_run THEN
      RAISE EXCEPTION 'DRY_RUN_ROLLBACK' USING ERRCODE = 'P0001';
    END IF;
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    NULL;
  END;

  IF NOT p_dry_run THEN
    INSERT INTO public.data_import_jobs
      (dataset_key, mapping, conflict_strategy, total_rows, success_rows, skipped_rows, error_rows,
       status, inserted_ids, updated_snapshots, errors, created_by, committed_at)
    VALUES
      (p_dataset_key, '{}'::jsonb, p_conflict_strategy, v_idx, v_success, v_skipped, jsonb_array_length(v_errors),
       'committed', v_inserted_ids, v_updated_snaps, v_errors, auth.uid(), now())
    RETURNING id INTO v_job_id;

    INSERT INTO public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, new_values)
    VALUES (auth.uid(), (SELECT email FROM auth.users WHERE id = auth.uid()),
      'data_import_commit', 'data_exchange', v_job_id,
      jsonb_build_object('dataset_key', p_dataset_key, 'success_rows', v_success, 'error_rows', jsonb_array_length(v_errors)));
  END IF;

  RETURN jsonb_build_object(
    'job_id', v_job_id, 'dry_run', p_dry_run, 'total_rows', v_idx,
    'success_rows', v_success, 'skipped_rows', v_skipped,
    'error_rows', jsonb_array_length(v_errors), 'errors', v_errors,
    'inserted_count', jsonb_array_length(v_inserted_ids), 'updated_count', jsonb_array_length(v_updated_snaps)
  );
END; $$;

REVOKE EXECUTE ON FUNCTION public.data_import_commit(TEXT, JSONB, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.data_import_commit(TEXT, JSONB, TEXT, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.data_import_rollback(p_job_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_job      public.data_import_jobs%ROWTYPE;
  v_meta     public.data_import_dataset_meta%ROWTYPE;
  v_id       TEXT;
  v_snap     JSONB;
  v_deleted  INTEGER := 0;
  v_restored INTEGER := 0;
BEGIN
  IF NOT public.current_user_is_super_admin() THEN
    RAISE EXCEPTION 'Иҷозат нест' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_job FROM public.data_import_jobs WHERE id = p_job_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ҷараёни воридот ёфт нашуд: %', p_job_id;
  END IF;
  IF v_job.status <> 'committed' THEN
    RAISE EXCEPTION 'Танҳо воридоти тасдиқшуда бекор карда мешавад (ҳолати ҷорӣ: %)', v_job.status;
  END IF;
  SELECT * INTO v_meta FROM public.data_import_dataset_meta WHERE dataset_key = v_job.dataset_key;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Танзимоти намуди маълумот ёфт нашуд: %', v_job.dataset_key;
  END IF;

  FOR v_id IN SELECT * FROM jsonb_array_elements_text(v_job.inserted_ids)
  LOOP
    EXECUTE format('DELETE FROM public.%I WHERE id = $1', v_meta.target_table) USING v_id::uuid;
    v_deleted := v_deleted + 1;
  END LOOP;

  FOR v_snap IN SELECT * FROM jsonb_array_elements(v_job.updated_snapshots)
  LOOP
    EXECUTE format(
      'UPDATE public.%I SET %s WHERE id = $1',
      v_meta.target_table,
      (SELECT string_agg(format('%I = %L', key, value #>> '{}'), ', ')
       FROM jsonb_each(v_snap->'old_values') WHERE key <> 'id')
    ) USING (v_snap->>'id')::uuid;
    v_restored := v_restored + 1;
  END LOOP;

  UPDATE public.data_import_jobs SET status = 'rolled_back', rolled_back_at = now() WHERE id = p_job_id;

  INSERT INTO public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, new_values)
  VALUES (auth.uid(), (SELECT email FROM auth.users WHERE id = auth.uid()),
    'data_import_rollback', 'data_exchange', p_job_id,
    jsonb_build_object('dataset_key', v_job.dataset_key, 'deleted', v_deleted, 'restored', v_restored));

  RETURN jsonb_build_object('deleted', v_deleted, 'restored', v_restored);
END; $$;

REVOKE EXECUTE ON FUNCTION public.data_import_rollback(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.data_import_rollback(UUID) TO authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;