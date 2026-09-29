-- ============================================================
-- SMART UMS — AI Chat Multilingual System
-- Система чатбои AI бисёзбона бо дастрасии рол-асос
-- ============================================================

-- ============================================================
-- 0. ENABLE EXTENSIONS
-- ============================================================

-- Enable pgvector extension for embeddings (optional)
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 1. ENUM TYPES
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.chat_language AS ENUM ('en','ru','tg','fa','uz');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.chat_message_role AS ENUM ('user','assistant','system');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.chat_session_status AS ENUM ('active','archived','closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- 2. AI CONFIGURATION TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ai_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_provider TEXT NOT NULL DEFAULT 'groq', -- 'groq', 'openai', 'anthropic'
  api_key TEXT NOT NULL,
  model_name TEXT NOT NULL DEFAULT 'mixtral-8x7b-32768',
  temperature FLOAT DEFAULT 0.7,
  max_tokens INT DEFAULT 1024,
  system_prompt TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

-- ============================================================
-- 3. LANGUAGE DETECTION & SETTINGS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.language_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_language chat_language NOT NULL DEFAULT 'en',
  auto_detect_language BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id)
);

-- ============================================================
-- 4. AI CHAT SESSIONS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT,
  language chat_language NOT NULL DEFAULT 'en',
  status chat_session_status DEFAULT 'active',
  user_role TEXT NOT NULL, -- 'student', 'teacher', 'admin', 'parent', etc.
  
  -- Role-based data context
  context_data JSONB DEFAULT '{}'::jsonb, -- Хранит контекст для рол (student_id, course_id, etc.)
  
  -- Statistics
  message_count INT DEFAULT 0,
  last_activity TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  archived_at TIMESTAMP WITH TIME ZONE,
  
  CONSTRAINT session_user_role CHECK (user_role IN ('student', 'teacher', 'admin', 'parent', 'registrar', 'curator', 'head_of_department', 'test_center'))
);

-- ============================================================
-- 5. CHAT MESSAGES TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  
  role chat_message_role NOT NULL,
  language chat_language NOT NULL DEFAULT 'en',
  
  -- Content
  message_text TEXT NOT NULL,
  
  -- Metadata
  tokens_used INT,
  response_time_ms INT,
  
  -- Detected entities/intent
  detected_language chat_language,
  confidence FLOAT, -- Language detection confidence
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================================
-- 6. ROLE-BASED AI ACCESS CONTROL TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ai_role_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_name TEXT NOT NULL UNIQUE,
  
  -- Permissions
  can_access_chat BOOLEAN DEFAULT TRUE,
  can_access_knowledge_base BOOLEAN DEFAULT TRUE,
  can_export_chat BOOLEAN DEFAULT FALSE,
  can_create_course_content BOOLEAN DEFAULT FALSE,
  can_analyze_results BOOLEAN DEFAULT FALSE,
  
  -- Data access rules
  data_visibility TEXT NOT NULL DEFAULT 'own', -- 'own', 'department', 'all'
  max_messages_per_day INT,
  max_tokens_per_day INT,
  
  -- Custom system prompt
  custom_system_prompt TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================================
-- 7. CHAT KNOWLEDGE BASE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.chat_knowledge_base (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT, -- 'course', 'academic', 'administrative', 'library', 'dormitory'
  
  -- Language versions
  language chat_language NOT NULL DEFAULT 'en',
  
  -- Access control
  visible_to_roles TEXT[] DEFAULT ARRAY['student', 'teacher', 'admin'],
  
  -- Metadata
  -- embedding_vector vector(1536), -- For semantic search (if using pgvector)
  keywords TEXT[],
  
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================================
-- 8. CONVERSATION ANALYTICS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.chat_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  session_id UUID REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  
  -- Metrics
  language_used chat_language,
  message_count INT,
  avg_response_time_ms FLOAT,
  total_tokens_used INT,
  
  -- Sentiment/Classification
  user_satisfaction FLOAT, -- 1-5
  query_type TEXT, -- 'question', 'request', 'feedback'
  topic TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- ============================================================
-- 9. INDEXES FOR PERFORMANCE
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON public.chat_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_status ON public.chat_sessions(status);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_created_at ON public.chat_sessions(created_at);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id ON public.chat_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON public.chat_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON public.chat_messages(created_at);

CREATE INDEX IF NOT EXISTS idx_language_settings_user_id ON public.language_settings(user_id);

CREATE INDEX IF NOT EXISTS idx_chat_knowledge_base_language ON public.chat_knowledge_base(language);
CREATE INDEX IF NOT EXISTS idx_chat_knowledge_base_category ON public.chat_knowledge_base(category);

-- ============================================================
-- 10. INITIAL ROLE-BASED ACCESS CONFIGURATION
-- ============================================================

INSERT INTO public.ai_role_access (role_name, data_visibility, max_messages_per_day, max_tokens_per_day, custom_system_prompt)
VALUES 
  (
    'student',
    'own',
    100,
    50000,
    'Ту як ёрии AI барои талабаҳо. Ба саволҳои академии ҷавоб бидеҳ. Танҳо тӣ маълумоти ходи ҳамагаан дохил кун.'
  ),
  (
    'teacher',
    'department',
    200,
    100000,
    'Ту як ёрии AI барои омузгорон. Дар тайёрории материали курс ва баҳогирии талабаҳо кӯмак бидеҳ.'
  ),
  (
    'parent',
    'own',
    50,
    25000,
    'Ту як ёрии AI барои волидон. Бошидар маълумотҳои прогресси фарзанди хро бидеҳ.'
  ),
  (
    'registrar',
    'all',
    150,
    75000,
    'Ту як ёрии AI барои расми регистратур. Оид ба маьлумоти маъмурї ва аналитика кӯмак бидеҳ.'
  ),
  (
    'curator',
    'department',
    150,
    75000,
    'Ту як ёрии AI барои куратор. Масоили донишҷӯён ва жамъоят ҳал кун.'
  ),
  (
    'admin',
    'all',
    500,
    250000,
    'Ту як ёрии AI қодири каммон. Дар ҳамаи жабҳаҳои системаи SMART UMS кӯмак бидеҳ.'
  ),
  (
    'head_of_department',
    'department',
    200,
    100000,
    'Ту як ёрии AI барои сарфарози кафедра. Дар анализи натиҷаҳо ва планӣрезии курс кӯмак бидеҳ.'
  ),
  (
    'test_center',
    'own',
    150,
    75000,
    'Ту як ёрии AI барои маркази имтиҳон. Маслиҳатҳо бо маълумоти имтиҳон дар робитаи кӯмак бидеҳ.'
  )
ON CONFLICT (role_name) DO NOTHING;

-- ============================================================
-- 11. DEFAULT AI CONFIGURATION (Example - Update with real keys)
-- ============================================================

INSERT INTO public.ai_config (api_provider, api_key, model_name, temperature, max_tokens, system_prompt, is_active)
VALUES 
  (
    'groq',
    'GROQ_API_KEY_PLACEHOLDER', -- Замени на реальный ключ
    'mixtral-8x7b-32768',
    0.7,
    1024,
    'Ту як ёрии AI буда, дар Университети Смарт ҷонибѐри таълим вадорӣ. Ҷавобҳои имлӣ дақиқ ва мафҳум дар забони сўраъ ҷавоб дih. Ҳамеша сӯхан содадон, мадрак ва ёрии мӯҳим биёр.',
    TRUE
  )
ON CONFLICT DO NOTHING;

-- ============================================================
-- 12. ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Enable RLS on all chat tables
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.language_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_analytics ENABLE ROW LEVEL SECURITY;

-- Chat Sessions Policies
CREATE POLICY "Users can view their own sessions" ON public.chat_sessions
  FOR SELECT
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Users can create sessions" ON public.chat_sessions
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own sessions" ON public.chat_sessions
  FOR UPDATE
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

-- Chat Messages Policies
CREATE POLICY "Users can view messages from their sessions" ON public.chat_messages
  FOR SELECT
  USING (
    session_id IN (
      SELECT id FROM public.chat_sessions WHERE user_id = auth.uid()
    ) OR auth.jwt() ->> 'role' = 'admin'
  );

CREATE POLICY "Users can insert messages to their sessions" ON public.chat_messages
  FOR INSERT
  WITH CHECK (
    session_id IN (
      SELECT id FROM public.chat_sessions WHERE user_id = auth.uid()
    )
  );

-- Language Settings Policies
CREATE POLICY "Users can view their language settings" ON public.language_settings
  FOR SELECT
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Users can manage their language settings" ON public.language_settings
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their language settings" ON public.language_settings
  FOR UPDATE
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

-- Chat Analytics Policies
CREATE POLICY "Admins and own user can view analytics" ON public.chat_analytics
  FOR SELECT
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

-- ============================================================
-- 13. LANGUAGE DETECTION FUNCTION
-- ============================================================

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

-- ============================================================
-- 14. TRIGGER FOR AUTO-UPDATING session updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_chat_session_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  NEW.last_activity = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_chat_session_timestamp
BEFORE UPDATE ON public.chat_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_chat_session_timestamp();

-- ============================================================
-- 15. TRIGGER FOR MESSAGE COUNT
-- ============================================================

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

CREATE TRIGGER trigger_message_insert
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.update_message_count();

-- ============================================================
-- 16. FUNCTION TO CREATE CHAT SESSION WITH CONTEXT
-- ============================================================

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

-- ============================================================
-- 17. FUNCTION TO LOG CHAT MESSAGE
-- ============================================================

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

-- ============================================================
-- 18. DOCUMENTATION
-- ============================================================

/*
MULTILINGUAL AI CHATBOT SYSTEM - USAGE GUIDE

API KEYS NEEDED:
1. GROQ_API_KEY - Get from https://console.groq.com (recommended - free tier available)
2. Alternatively: OpenAI API key or Anthropic API key

HOW TO USE:

1. UPDATE AI CONFIG:
   UPDATE public.ai_config 
   SET api_key = 'your_actual_groq_api_key'
   WHERE api_provider = 'groq';

2. CREATE A NEW CHAT SESSION:
   SELECT public.create_chat_session(
     'user-uuid-here',
     'student',
     'My First Chat',
     'tg', -- tajik
     '{"student_id": "...", "course_id": "..."}'::jsonb
   );

3. LOG MESSAGES:
   SELECT public.log_chat_message(
     'session-uuid-here',
     'user-uuid-here',
     'user',
     'Салом! Ман дар дарси математика мушкилї дарам.',
     'tg'
   );

SUPPORTED LANGUAGES:
- 'en' - English
- 'ru' - Russian (Русский)
- 'tg' - Tajik (Тоҷикӣ)
- 'fa' - Persian/Farsi (فارسی)
- 'uz' - Uzbek (Ўзбек)

ROLE-BASED ACCESS:
The system automatically adjusts:
- Maximum messages per day
- Maximum tokens per day
- Data visibility level
- Custom system prompt based on user role

*/
