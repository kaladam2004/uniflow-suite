-- Function/RPC 011: public.compute_verbal_label
-- Source: migration 005 (20260420000001_part1_profiles_and_core_business.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.compute_verbal_label(_score NUMERIC)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN _score IS NULL THEN NULL
    WHEN _score >= 90 THEN 'Аъло'
    WHEN _score >= 76 THEN 'Хуб'
    WHEN _score >= 70 THEN 'Қаноатбахш'
    WHEN _score >= 50 THEN 'Заиф'
    ELSE 'Қаноатбахш нест'
  END;
$$;
