-- Function/RPC 024: public.detect_message_language
-- Source: migration 016 (20260422000001_ai_chat_multilingual_system.sql) — last of 1 definition(s); copied verbatim
-- INVOKER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.detect_message_language(message_text TEXT)
RETURNS public.chat_language AS $$
DECLARE
  detected_lang chat_language;
  tajik_keywords INT := 0;
  russian_keywords INT := 0;
  english_keywords INT := 0;
  farsi_keywords INT := 0;
  uzbek_keywords INT := 0;
BEGIN
  -- Simple pattern matching for language detection
  -- This is a basic implementation; consider using pgvector with embeddings for better accuracy
  
  -- Tajik/Dari patterns (Cyrillic)
  IF message_text ~ 'ӣ|ҷ|ғ|ҳ|ҡ|ӣ' THEN tajik_keywords := tajik_keywords + 3; END IF;
  
  -- Russian patterns
  IF message_text ~ 'ы|ё|э|ц|ч|ш|щ' THEN russian_keywords := russian_keywords + 3; END IF;
  IF message_text ~ 'привет|спасибо|пожалуйста' THEN russian_keywords := russian_keywords + 2; END IF;
  
  -- English patterns
  IF message_text ~ '[a-zA-Z]{3,}' THEN english_keywords := english_keywords + 1; END IF;
  
  -- Persian patterns (Arabic script)
  IF message_text ~ 'ی|ع|غ|ص|ض|ط|ظ|ح|خ' THEN farsi_keywords := farsi_keywords + 2; END IF;
  
  -- Uzbek patterns
  IF message_text ~ 'ў|ғ|ҳ' THEN uzbek_keywords := uzbek_keywords + 2; END IF;
  
  -- Determine language based on keyword scores
  IF tajik_keywords >= russian_keywords 
     AND tajik_keywords >= english_keywords 
     AND tajik_keywords >= farsi_keywords 
     AND tajik_keywords >= uzbek_keywords THEN
    detected_lang := 'tg';
  ELSIF russian_keywords >= english_keywords 
        AND russian_keywords >= farsi_keywords 
        AND russian_keywords >= uzbek_keywords THEN
    detected_lang := 'ru';
  ELSIF farsi_keywords >= english_keywords AND farsi_keywords > 0 THEN
    detected_lang := 'fa';
  ELSIF uzbek_keywords > 0 THEN
    detected_lang := 'uz';
  ELSE
    detected_lang := 'en';
  END IF;
  
  RETURN detected_lang;
END;
$$ LANGUAGE plpgsql IMMUTABLE;
