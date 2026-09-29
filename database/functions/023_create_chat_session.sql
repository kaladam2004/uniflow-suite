-- Function/RPC 023: public.create_chat_session
-- Source: migration 016 (20260422000001_ai_chat_multilingual_system.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.create_chat_session(
  p_user_id UUID,
  p_role TEXT,
  p_title TEXT DEFAULT NULL,
  p_language chat_language DEFAULT 'en',
  p_context_data JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID AS $$
DECLARE
  v_session_id UUID;
BEGIN
  INSERT INTO public.chat_sessions (
    user_id,
    title,
    language,
    status,
    user_role,
    context_data
  ) VALUES (
    p_user_id,
    COALESCE(p_title, 'Chat - ' || to_char(now(), 'YYYY-MM-DD HH24:MI:SS')),
    p_language,
    'active',
    p_role,
    p_context_data
  )
  RETURNING id INTO v_session_id;
  
  RETURN v_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
