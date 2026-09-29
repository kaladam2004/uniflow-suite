-- Function/RPC 054: public.data_import_rollback
-- Source: migration 097 (20260905090456_d34915d6-a41e-44ed-a1b9-7cdc80012ae9.sql) — last of 2 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): yes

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
