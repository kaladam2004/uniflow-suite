-- Function/RPC 018: public.score_to_point
-- Source: migration 008 (20260420000004_completion_logic.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.score_to_point(score NUMERIC)
RETURNS NUMERIC AS $$
BEGIN
  IF score >= 90 THEN RETURN 4.0;
  ELSIF score >= 80 THEN RETURN 3.0;
  ELSIF score >= 70 THEN RETURN 2.0;
  ELSIF score >= 60 THEN RETURN 1.0;
  ELSE RETURN 0.0;
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;
