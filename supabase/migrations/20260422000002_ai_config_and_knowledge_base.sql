-- ============================================================
-- SMART UMS — AI Chat Environment Configuration
-- Конфигурасёни тибиёти API ва дигар танзимотҳо
-- ============================================================

-- ============================================================
-- STEP 1: UPDATE API KEYS
-- ============================================================

-- Update GROQ API Key (Recommended - Free Tier Available)
-- Get from: https://console.groq.com
UPDATE public.ai_config 
SET api_key = 'gsk_YOUR_GROQ_API_KEY_HERE'
WHERE api_provider = 'groq' AND is_active = TRUE;

-- ============================================================
-- STEP 2: ALTERNATIVE API PROVIDERS (Choose one)
-- ============================================================

-- Option A: Add OpenAI API Configuration
-- Get from: https://platform.openai.com/api-keys
INSERT INTO public.ai_config (api_provider, api_key, model_name, temperature, max_tokens, is_active)
VALUES (
  'openai',
  'sk_YOUR_OPENAI_API_KEY_HERE',
  'gpt-4',
  0.7,
  1024,
  FALSE -- Set to TRUE if you want to use OpenAI instead
) ON CONFLICT DO NOTHING;

-- Option B: Add Anthropic API Configuration
-- Get from: https://console.anthropic.com/
INSERT INTO public.ai_config (api_provider, api_key, model_name, temperature, max_tokens, is_active)
VALUES (
  'anthropic',
  'sk-ant-YOUR_ANTHROPIC_API_KEY_HERE',
  'claude-3-sonnet-20240229',
  0.7,
  1024,
  FALSE -- Set to TRUE if you want to use Anthropic instead
) ON CONFLICT DO NOTHING;

-- ============================================================
-- STEP 3: CUSTOMIZE ROLE-BASED SYSTEM PROMPTS
-- ============================================================

-- Student System Prompt (Tajik)
UPDATE public.ai_role_access 
SET custom_system_prompt = 'Ту як ёрии AI барои талабаҳо. Маслиҳатҳо дар бораи курсҳо, таъминот, имтиҳонҳо ва амурҳои донишҷӯён бидеҳ. Танҳо маълумоти ходи донишҷӯ дохил кун. Масъалаҳо ба доғди талябунанда раҷъа дих.'
WHERE role_name = 'student';

-- Teacher System Prompt (Tajik)
UPDATE public.ai_role_access 
SET custom_system_prompt = 'Ту як ёрии AI барои омузгорон. Дар тайёрории материали курс, танзимории таълим, баҳогирии талабаҳо ва аналитикаи натиҷаҳо кӯмак бидеҳ. Бадиҳҳаҳои амалӣ барои беҳтар кардани самарабахшӣ пешниҳод кун.'
WHERE role_name = 'teacher';

-- Parent System Prompt (Tajik)
UPDATE public.ai_role_access 
SET custom_system_prompt = 'Ту як ёрии AI барои волидон. Маълумоти бошидар пешрафти фарзанд, оценкаҳо, масъалаҳо ва рӯйхати фарҷомӣ бидеҳ. Содадон ва қабилиҳушён кур.'
WHERE role_name = 'parent';

-- Registrar System Prompt (Tajik)
UPDATE public.ai_role_access 
SET custom_system_prompt = 'Ту як ёрии AI барои расми регистратур. Аналитика, отчетҳо, маълумоти донишҷӯён ва омузгорон, расмиёти фарғам ҳамчун дар система дастрас мӣ. Лист ҷамъи аҳамятӣ таҳия кун.'
WHERE role_name = 'registrar';

-- ============================================================
-- STEP 4: SETUP KNOWLEDGE BASE WITH MULTILINGUAL CONTENT
-- ============================================================

-- Academic Resources (Tajik)
INSERT INTO public.chat_knowledge_base (
  title,
  content,
  category,
  language,
  visible_to_roles,
  keywords,
  created_by
) VALUES (
  'Қоидаҳои академии',
  'Дар донишгоҳ, донишҷӯён бояд:
1. Қисмҳои гаҳи ҳазури зиёд намонанд
2. Таъхири 15 дақиқа аз худи сабақ ғаблӣ номасъул буланд
3. Фарғаму телҳо дар вақти мақрас рӯзғор кунанд
4. Қоидаҳои академии ва ад-дӣбӣ риёя кунанд',
  'academic',
  'tg',
  ARRAY['student', 'teacher', 'parent'],
  ARRAY['қоидаҳо', 'академи', 'сабоқ'],
  NULL
);

-- Library Resources (Tajik)
INSERT INTO public.chat_knowledge_base (
  title,
  content,
  category,
  language,
  visible_to_roles,
  keywords
) VALUES (
  'Қаватҳои китобхона',
  'Китобхонаи донишгоҳ рӯзҳои шанбе то чумъаи робити рӯзи 08:00 то 18:00 ва шанбаҳо 09:00 то 14:00 кушода аст.
Донишҷӯён метавонанд:
- Киталбҳо 2 ҳафтаи барои кирояномӣ гирифтанд
- Фазлии 5000 шомӣ барои дер гаштани киталб
- Маъалумаҳои электронӣ бинобинакунанд',
  'library',
  'tg',
  ARRAY['student', 'teacher', 'parent', 'registrar'],
  ARRAY['китобхона', 'китоб', 'ферғам']
);

-- Dormitory Rules (Tajik)
INSERT INTO public.chat_knowledge_base (
  title,
  content,
  category,
  language,
  visible_to_roles,
  keywords
) VALUES (
  'Қоидаҳои хонаи донишҷӯён',
  'Хонаи донишҷӯён қоидаҳо:
1. Қоғишӣ ба сояҳо баъди соати 23:00 манъ аст
2. Њуҷраҳо ҳар рӯз сориҳ мбояд бошанд
3. Меҳмонон танҳо собҳ то шом дохил мешаванд
4. Амурҳои ғаиримајоз қатьан манъ аст',
  'dormitory',
  'tg',
  ARRAY['student', 'curator', 'parent'],
  ARRAY['хона', 'донишҷӯён', 'қоидаҳо']
);

-- Examination Rules (Tajik)
INSERT INTO public.chat_knowledge_base (
  title,
  content,
  category,
  language,
  visible_to_roles,
  keywords
) VALUES (
  'Қоидаҳои имтиҳон',
  'Имтиҳон бо қоидаҳо:
1. Донишҷӯён 15 дақиқа "ҷалсаи имтиҳон" ҳузур бояд ҷавор бошанд
2. Фоҳиши мобилӣ тақрибан манъ
3. Теғ ҷавобҳои беғайроқ нест
4. Қатъи ҳарака ҳангом имтиҳон қатъ кунад',
  'academic',
  'tg',
  ARRAY['student', 'teacher', 'test_center'],
  ARRAY['имтиҳон', 'тест', 'ҷавоб']
);

-- Course Information (Tajik)
INSERT INTO public.chat_knowledge_base (
  title,
  content,
  category,
  language,
  visible_to_roles,
  keywords
) VALUES (
  'Барнамаҳои курс ва расқаҷё',
  'Ҳар курс дорай:
- 3 рубоҳи тест (15% + 15% + 20%)
- 2 РОК (10% + 10%)
- Имтиҳони ниҳоӣ (30%)
Донишҷӯён бояд асор миҳинон барои қабули курс 60 балл ба даст оварад.',
  'academic',
  'tg',
  ARRAY['student', 'teacher', 'registrar'],
  ARRAY['курс', 'рубоҳо', 'балл']
);

-- ============================================================
-- STEP 5: VERIFY CONFIGURATION
-- ============================================================

-- Check Active API Configuration
SELECT 'ACTIVE API CONFIG' as check_name,
       api_provider,
       model_name,
       (CASE WHEN api_key LIKE 'gsk_%' OR api_key LIKE 'sk_%' THEN '✓ API Key Set' ELSE '⚠ API Key NOT SET' END) as status
FROM public.ai_config
WHERE is_active = TRUE;

-- Check Role-Based Access
SELECT 'ROLE ACCESS SUMMARY' as summary,
       role_name,
       max_messages_per_day,
       max_tokens_per_day,
       data_visibility
FROM public.ai_role_access
ORDER BY role_name;

-- Check Knowledge Base
SELECT 'KNOWLEDGE BASE' as summary,
       COUNT(*) as total_articles,
       COUNT(DISTINCT language) as languages,
       COUNT(DISTINCT category) as categories
FROM public.chat_knowledge_base;
