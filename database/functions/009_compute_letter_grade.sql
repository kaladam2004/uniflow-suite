-- Function/RPC 009: public.compute_letter_grade
-- Source: migration 003 (20260419160717_752b68fe-5522-4874-b1c0-8ac325a8bf6f.sql) — last of 2 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.compute_letter_grade(_score NUMERIC)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN _score IS NULL THEN NULL
    WHEN _score >= 90 THEN 'A'
    WHEN _score >= 76 THEN 'B'
    WHEN _score >= 70 THEN 'C'
    WHEN _score >= 50 THEN 'D'
    ELSE 'F'
  END;
$$;
