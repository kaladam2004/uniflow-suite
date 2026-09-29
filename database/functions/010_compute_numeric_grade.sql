-- Function/RPC 010: public.compute_numeric_grade
-- Source: migration 005 (20260420000001_part1_profiles_and_core_business.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.compute_numeric_grade(_score NUMERIC)
RETURNS SMALLINT
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN _score IS NULL THEN NULL
    WHEN _score >= 90 THEN 5
    WHEN _score >= 76 THEN 4
    WHEN _score >= 70 THEN 3
    WHEN _score >= 50 THEN 2
    ELSE 1
  END;
$$;
