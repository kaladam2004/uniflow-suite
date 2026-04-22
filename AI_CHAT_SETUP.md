# 🤖 Multilingual AI Chat System - SMART UMS

Системаи чатбои AI бисёзбона бо дастраси рол-асос, сухани чумбандӣ, ва функсионалитеи пешрафта.

## 📋 Мавзӯъҳо

- [SQL Migrations](#sql-migrations)
- [TypeScript API](#typescript-api)
- [React Component](#react-component)
- [Setup Instructions](#setup-instructions)
- [API Keys](#api-keys)
- [Testing](#testing)

---

## 🗄️ SQL Migrations

### Файлҳои SQL барои ворид кардани Supabase SQL Editor:

#### 1. **`20260422000001_ai_chat_multilingual_system.sql`**
Файли асосии миграция, ки созад:
- Таблаҳои чатбот (sessions, messages, knowledge_base)
- Конфигурасёни роли-асос (role access control)
- Функсионҳои SQL (language detection, session creation)
- Row Level Security (RLS) policies
- Triggers ва indexes

**Ворид кунед аввал!**

#### 2. **`20260422000002_ai_config_and_knowledge_base.sql`**
Конфигурасён ва маълумоти тавсифӣ:
- API Keys configuration (GROQ, OpenAI, Anthropic)
- Knowledge base articles (Tajik/Russian)
- Role-based system prompts
- Verification queries

**Баъди аввалин миграция ворид кунед.**

---

## 🔑 API Keys

### Аввал! Ин дарвозаҳо ба SQL Editor Supabase ворид кунед:

```sql
-- Groq (Рекомендирано - Free Tier)
UPDATE public.ai_config 
SET api_key = 'gsk_YOUR_GROQ_API_KEY_HERE'
WHERE api_provider = 'groq' AND is_active = TRUE;
```

### Чӣ гуна ки API Keys ба даст овариҳ:

#### **Groq API (Рекомендирано)**
1. Берави https://console.groq.com
2. "API Keys" ба клик кунед
3. "Create API Key" интихоб кунед
4. API Key копи кунед

#### **OpenAI API** (Alternative)
1. Берави https://platform.openai.com/api-keys
2. "Create new secret key" клик кунед
3. API Key копи кунед

#### **Anthropic API** (Alternative)
1. Берави https://console.anthropic.com/
2. "API Keys" кунед
3. API Key копи кунед

---

## 💻 TypeScript API

### Imports:
```typescript
import {
  detectLanguage,
  getSystemPromptForRole,
  getRoleAccessLimits,
  createChatSession,
  sendChatMessage,
  getChatHistory,
  getUserChatSessions,
  archiveChatSession,
  checkMessageQuota,
} from '@/lib/aiChat';
```

### Usage Examples:

#### 1. **Чатро созоед (Create Session)**
```typescript
const session = await createChatSession(
  supabase,
  userId,           // UUID
  'student',        // role
  'My First Chat',  // title
  'tg',             // language: 'en'|'ru'|'tg'|'fa'|'uz'
  { student_id: '...' } // context data
);
```

#### 2. **Пиём фиристед (Send Message)**
```typescript
const response = await sendChatMessage(
  supabase,
  sessionId,
  userId,
  'Салом! Ман дар дарси математика мушкилї дарам.',
  'student' // userRole
);
```

#### 3. **Таърихи чат ба даст овариҳ (Get History)**
```typescript
const messages = await getChatHistory(supabase, sessionId);
messages.forEach(msg => {
  console.log(`${msg.role}: ${msg.message_text}`);
});
```

#### 4. **Сахни пиём ба даст овариҳ (Get User Sessions)**
```typescript
const sessions = await getUserChatSessions(supabase, userId, 10);
```

#### 5. **Ҳади рӯзанаро санҷед (Check Quota)**
```typescript
const quota = await checkMessageQuota(supabase, userId, 'student');
console.log(`${quota.messagesUsed}/${quota.limit} messages used`);
```

---

## 🎨 React Component

### File: `src/components/ai/MultilingualChat.tsx`

### Basic Usage:
```typescript
import { MultilingualChat } from '@/components/ai/MultilingualChat';
import { useSupabaseClient } from '@supabase/auth-helpers-react';

export function ChatPage() {
  const supabase = useSupabaseClient();
  const userId = 'user-uuid';
  const userRole = 'student';

  return (
    <MultilingualChat
      supabase={supabase}
      userId={userId}
      userRole={userRole}
      initialSessionId={undefined}
    />
  );
}
```

### Features:
✅ Real-time language detection
✅ Multi-language support (EN, RU, TG, FA, UZ)
✅ Role-based access control
✅ Daily message quota tracking
✅ Auto-scroll to latest message
✅ Loading state & error handling

---

## 🚀 Setup Instructions

### Step 1: SQL Migrations (Supabase SQL Editor)

1. Берави Supabase project > SQL Editor
2. "New Query" клик кунед
3. Содахои `20260422000001_ai_chat_multilingual_system.sql` копи кунед
4. "Run" ё `Cmd+Enter` клик кунед
5. ожар сўхан буш боло "success"

Дубора:
1. "New Query" клик кунед
2. Содахои `20260422000002_ai_config_and_knowledge_base.sql` копи кунед
3. "Run" клик кунед

### Step 2: Update API Key

```sql
-- Groq (recommended)
UPDATE public.ai_config 
SET api_key = 'gsk_YOUR_ACTUAL_KEY'
WHERE api_provider = 'groq' AND is_active = TRUE;
```

### Step 3: Verify Setup

```sql
-- Check configuration
SELECT api_provider, model_name, is_active FROM public.ai_config;

-- Check role access
SELECT role_name, max_messages_per_day, data_visibility FROM public.ai_role_access;

-- Check knowledge base
SELECT COUNT(*) as articles, COUNT(DISTINCT language) as languages
FROM public.chat_knowledge_base;
```

### Step 4: Use in React

```typescript
import { MultilingualChat } from '@/components/ai/MultilingualChat';

export default function AIChatPage() {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [userRole, setUserRole] = useState('student');

  return (
    <div className="h-screen">
      <MultilingualChat
        supabase={supabase}
        userId={user?.id || ''}
        userRole={userRole}
      />
    </div>
  );
}
```

---

## 📊 Database Schema

### Core Tables:

| Table | Purpose |
|-------|---------|
| `chat_sessions` | User chat sessions |
| `chat_messages` | Individual messages |
| `ai_config` | API configuration |
| `ai_role_access` | Role-based permissions |
| `chat_knowledge_base` | AI training data |
| `language_settings` | User preferences |
| `chat_analytics` | Usage statistics |

### Role-Based Access:

| Role | Messages/Day | Tokens/Day | Data Access |
|------|--------------|-----------|-------------|
| student | 100 | 50,000 | Own data |
| teacher | 200 | 100,000 | Department |
| parent | 50 | 25,000 | Own data |
| registrar | 150 | 75,000 | All data |
| curator | 150 | 75,000 | Department |
| admin | 500 | 250,000 | All data |

---

## 🌐 Supported Languages

| Code | Language | Autolection |
|------|----------|------------|
| `en` | English | ✅ |
| `ru` | Russian (Русский) | ✅ |
| `tg` | Tajik (Тоҷикӣ) | ✅ |
| `fa` | Persian/Farsi (فارسی) | ✅ |
| `uz` | Uzbek (Ўзбек) | ✅ |

---

## 🔒 Security Features

✅ Row Level Security (RLS) - Users can only access their data
✅ Role-based access control - Different permissions per role
✅ API key encryption in database
✅ Rate limiting via daily quotas
✅ Data visibility restrictions

---

## 🧪 Testing

### Test Query:
```sql
-- Create test chat session
SELECT public.create_chat_session(
  auth.uid(),
  'student',
  'Test Chat',
  'tg',
  '{"test": true}'::jsonb
);

-- Log test message
SELECT public.log_chat_message(
  'session-uuid-here',
  auth.uid(),
  'user'::chat_message_role,
  'Салом!',
  'tg'
);
```

---

## 🐛 Troubleshooting

### Error: "No active AI configuration found"
```sql
-- Check if config exists
SELECT * FROM public.ai_config WHERE is_active = TRUE;
-- If empty, run the second migration
```

### Error: "RLS policy violation"
- Make sure you're authenticated
- Check that user_id matches auth.uid()
- Verify role permissions in ai_role_access

### Error: "API key invalid"
- Verify key format matches provider requirements
- Update with correct key from console
- Check that api_provider is set correctly

---

## 📞 Support

For issues or questions:
1. Check Supabase logs: Settings > Logs
2. Run SQL verification queries
3. Check user permissions in ai_role_access

---

## 📄 Files Summary

```
/supabase/migrations/
  ├── 20260422000001_ai_chat_multilingual_system.sql (Main setup)
  └── 20260422000002_ai_config_and_knowledge_base.sql (Config & data)

/src/
  ├── lib/aiChat.ts (TypeScript API)
  └── components/ai/MultilingualChat.tsx (React UI)
```

---

**Ба дарҷаи нишондод: Ин система поймон ва аз рӯи дастраси рол кор мекунад.** 🎉
