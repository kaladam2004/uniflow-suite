-- Function/RPC 047: public.set_complaint_due_date
-- Source: migration 079 (20260715000010_complaints_sla_and_due_date.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.set_complaint_due_date()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.due_date IS NULL THEN
    NEW.due_date := (NEW.created_at::date) + CASE NEW.priority
      WHEN 'high' THEN 2 WHEN 'low' THEN 10 ELSE 5 END;
  END IF;
  RETURN NEW;
END;
$$;
