-- Function/RPC 027: public.update_message_count
-- Source: migration 016 (20260422000001_ai_chat_multilingual_system.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.update_message_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.chat_sessions 
    SET message_count = message_count + 1,
        updated_at = now(),
        last_activity = now()
    WHERE id = NEW.session_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
