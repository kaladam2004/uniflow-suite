-- Function/RPC 063: public.touch_schedule_change_requests_updated_at
-- Source: migration 104 (20260905180000_schedule_change_requests.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.touch_schedule_change_requests_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
