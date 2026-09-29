-- Function/RPC 013: public.student_exam_eligible
-- Source: migration 006 (20260420000002_part2_library_dorm_tests_archive.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.student_exam_eligible(_student_id UUID, _semester_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_block_setting BOOLEAN;
  v_contract_status public.contract_status;
BEGIN
  -- Check system setting
  SELECT (value->>'enabled')::boolean INTO v_block_setting
  FROM public.system_settings WHERE key = 'exam_block_unverified_contract';

  IF NOT COALESCE(v_block_setting, true) THEN RETURN true; END IF;

  -- Check contract status for current academic year
  SELECT sc.status INTO v_contract_status
  FROM public.student_contracts sc
  JOIN public.academic_years ay ON ay.is_current = true
  WHERE sc.student_id = _student_id AND sc.academic_year_id = ay.id
  LIMIT 1;

  RETURN COALESCE(v_contract_status = 'verified', false);
END;
$$;
