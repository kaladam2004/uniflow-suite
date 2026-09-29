-- Function/RPC 053: public.data_import_commit
-- Source: migration 097 (20260905090456_d34915d6-a41e-44ed-a1b9-7cdc80012ae9.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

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
