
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
