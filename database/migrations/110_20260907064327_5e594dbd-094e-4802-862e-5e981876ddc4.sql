DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN (
      'dorm_notify_student','dorm_submit_application','dorm_cancel_application',
      'dorm_review_application','dorm_allocate_from_waitlist','dorm_check_in',
      'dorm_transfer_resident','dorm_evict_resident','trg_dorm_application_history')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    IF r.sig::text NOT LIKE 'dorm_notify_student%' AND r.sig::text NOT LIKE 'trg_%' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', r.sig);
    END IF;
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;