-- Function/RPC 025: public.log_chat_message
-- Source: migration 016 (20260422000001_ai_chat_multilingual_system.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.log_chat_message(
  p_session_id UUID,
  p_user_id UUID,
  p_role chat_message_role,
  p_message_text TEXT,
  p_language chat_language DEFAULT 'en',
  p_tokens_used INT DEFAULT 0
)
RETURNS UUID AS $$
DECLARE
  v_message_id UUID;
  v_detected_lang chat_language;
BEGIN
  -- Detect language
  v_detected_lang := public.detect_message_language(p_message_text);
  
  INSERT INTO public.chat_messages (
    session_id,
    user_id,
    role,
    message_text,
    language,
    detected_language,
    tokens_used
  ) VALUES (
    p_session_id,
    p_user_id,
    p_role,
    p_message_text,
    p_language,
    v_detected_lang,
    p_tokens_used
  )
  RETURNING id INTO v_message_id;
  
  RETURN v_message_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
