-- Function/RPC 017: public.protect_finalized_grades
-- Source: migration 008 (20260420000004_completion_logic.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.protect_finalized_grades()
RETURNS TRIGGER AS $$
BEGIN
  -- If final score already exists and not being changed by a recalculation process
  IF OLD.final_score IS NOT NULL AND NEW.final_score <> OLD.final_score THEN
    IF NEW.recalculated_by IS NULL OR NEW.recalculated_at = OLD.recalculated_at THEN
      RAISE EXCEPTION 'Манипулятсия бо баҳои ниҳоӣ мамнӯъ аст. Танҳо ислоҳи расмӣ иҷозат дода мешавад.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
