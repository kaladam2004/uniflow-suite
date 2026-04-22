import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface ChatMessage {
  id?: string;
  session_id: string;
  user_id: string;
  role: 'user' | 'assistant' | 'system';
  message_text: string;
  language: 'en' | 'ru' | 'tg' | 'fa' | 'uz';
  detected_language?: 'en' | 'ru' | 'tg' | 'fa' | 'uz';
  tokens_used?: number;
  created_at?: string;
}

interface ChatSession {
  id: string;
  user_id: string;
  title: string;
  language: 'en' | 'ru' | 'tg' | 'fa' | 'uz';
  user_role: string;
  context_data: Record<string, any>;
  message_count: number;
  last_activity: string;
  status: 'active' | 'archived' | 'closed';
  created_at: string;
  updated_at: string;
}

interface AIConfig {
  api_provider: 'groq' | 'openai' | 'anthropic';
  api_key: string;
  model_name: string;
  temperature: number;
  max_tokens: number;
  is_active: boolean;
}

interface RoleAccess {
  role_name: string;
  can_access_chat: boolean;
  data_visibility: 'own' | 'department' | 'all';
  max_messages_per_day: number;
  max_tokens_per_day: number;
  custom_system_prompt: string;
}

type LanguageCode = 'en' | 'ru' | 'tg' | 'fa' | 'uz';

const LANGUAGE_KEYWORDS: Record<LanguageCode, string[]> = {
  tg: ['ӣ', 'ҷ', 'ғ', 'ҳ', 'ҡ', 'ӣ', 'салом', 'қаломро', 'ман', 'мебинам'],
  ru: ['ы', 'ё', 'э', 'ц', 'ч', 'ш', 'щ', 'привет', 'спасибо', 'пожалуйста'],
  en: ['hello', 'thank', 'please', 'question', 'answer'],
  fa: ['ی', 'ع', 'غ', 'ص', 'ض', 'ط', 'ظ', 'ح', 'خ', 'سلام', 'ممنون'],
  uz: ['ў', 'ғ', 'ҳ', 'салом', 'рахмат', 'илтимос'],
};

/**
 * Detect message language based on content
 */
export function detectLanguage(text: string): LanguageCode {
  let scores: Record<LanguageCode, number> = {
    en: 0,
    ru: 0,
    tg: 0,
    fa: 0,
    uz: 0,
  };

  // Check for language-specific characters and keywords
  const langChecks = [
    {
      lang: 'tg' as LanguageCode,
      regex: /[ӣҷғҳҡ]/g,
    },
    {
      lang: 'ru' as LanguageCode,
      regex: /[ыёэцчшщ]/g,
    },
    {
      lang: 'fa' as LanguageCode,
      regex: /[\u0600-\u06FF]/g, // Arabic script
    },
    {
      lang: 'uz' as LanguageCode,
      regex: /[ўғҳ]/g,
    },
    {
      lang: 'en' as LanguageCode,
      regex: /[a-zA-Z]{3,}/g,
    },
  ];

  // Score based on character detection
  langChecks.forEach(({ lang, regex }) => {
    const matches = text.match(regex) || [];
    scores[lang] += matches.length * 2;
  });

  // Score based on keyword detection
  Object.entries(LANGUAGE_KEYWORDS).forEach(([lang, keywords]) => {
    keywords.forEach((keyword) => {
      if (text.toLowerCase().includes(keyword.toLowerCase())) {
        scores[lang as LanguageCode] += 3;
      }
    });
  });

  // Return language with highest score
  const detected = Object.entries(scores).sort(([, a], [, b]) => b - a)[0];
  return (detected?.[0] as LanguageCode) || 'en';
}

/**
 * Get system prompt for a specific role
 */
export async function getSystemPromptForRole(
  supabase: SupabaseClient<any, 'public', any>,
  role: string
): Promise<string> {
  const { data, error } = await supabase
    .from('ai_role_access')
    .select('custom_system_prompt')
    .eq('role_name', role)
    .single();

  if (error || !data) {
    // Default system prompt if role not found
    return 'You are a helpful AI assistant. Answer questions helpfully and accurately.';
  }

  return (data as any).custom_system_prompt || '';
}

/**
 * Get role-based access limits
 */
export async function getRoleAccessLimits(
  supabase: SupabaseClient<any, 'public', any>,
  role: string
): Promise<RoleAccess | null> {
  const { data, error } = await supabase
    .from('ai_role_access')
    .select('*')
    .eq('role_name', role)
    .single();

  if (error || !data) {
    return null;
  }

  return data as RoleAccess;
}

/**
 * Create a new chat session
 */
export async function createChatSession(
  supabase: SupabaseClient<any, 'public', any>,
  userId: string,
  role: string,
  title: string = '',
  language: LanguageCode = 'en',
  contextData: Record<string, any> = {}
): Promise<ChatSession | null> {
  const { data, error } = await (supabase.rpc as any)('create_chat_session', {
    p_user_id: userId,
    p_role: role,
    p_title: title,
    p_language: language,
    p_context_data: contextData,
  }).single();

  if (error) {
    console.error('Failed to create chat session:', error);
    return null;
  }

  // Return the created session
  const { data: session } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('id', data)
    .single();

  return session as ChatSession | null;
}

/**
 * Send a chat message and get response from AI
 */
export async function sendChatMessage(
  supabase: SupabaseClient<any, 'public', any>,
  sessionId: string | null,
  userId: string,
  messageText: string,
  userRole: string
): Promise<ChatMessage | null> {
  try {
    // 1. Detect language
    const language = detectLanguage(messageText);

    // 2. Log user message (only if sessionId is provided)
    if (sessionId) {
      const userMessageResult = await (supabase.rpc as any)('log_chat_message', {
        p_session_id: sessionId,
        p_user_id: userId,
        p_role: 'user',
        p_message_text: messageText,
        p_language: language,
        p_tokens_used: 0,
      });
    }

    // 3. Get system prompt for role
    const systemPrompt = await getSystemPromptForRole(supabase, userRole);

    // 4. Get AI configuration
    const { data: aiConfig } = await supabase
      .from('ai_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (!aiConfig) {
      console.error('No active AI configuration found');
      return null;
    }

    // 5. Call AI API based on provider
    let aiResponse = '';

    if ((aiConfig as any).api_provider === 'groq') {
      aiResponse = await callGroqAPI(
        messageText,
        systemPrompt,
        language,
        aiConfig as AIConfig
      );
    } else if ((aiConfig as any).api_provider === 'openai') {
      aiResponse = await callOpenAIAPI(
        messageText,
        systemPrompt,
        language,
        aiConfig as AIConfig
      );
    } else if ((aiConfig as any).api_provider === 'anthropic') {
      aiResponse = await callAnthropicAPI(
        messageText,
        systemPrompt,
        language,
        aiConfig as AIConfig
      );
    }

    // 6. Log assistant response (only if sessionId is provided)
    let responseMessageId = null;
    if (sessionId) {
      const { data: responseMessage } = await (supabase.rpc as any)('log_chat_message', {
        p_session_id: sessionId,
        p_user_id: userId,
        p_role: 'assistant',
        p_message_text: aiResponse,
        p_language: language,
        p_tokens_used: 0,
      });
      responseMessageId = responseMessage;
    }

    return {
      id: responseMessageId,
      session_id: sessionId || '',
      user_id: userId,
      role: 'assistant',
      message_text: aiResponse,
      language,
    };
  } catch (error) {
    console.error('Error sending chat message:', error);
    return null;
  }
}

/**
 * Call Groq API
 */
async function callGroqAPI(
  message: string,
  systemPrompt: string,
  language: LanguageCode,
  config: AIConfig
): Promise<string> {
  try {
    // Check if API key is placeholder
    if (config.api_key.includes('PLACEHOLDER') || config.api_key.includes('YOUR_')) {
      console.warn('Groq API key is not configured. Please update it in Supabase.');
      return `[Demo Mode] Шумо гуфтед: "${message}"\n\nБарои ҷавобҳои воқеии AI, лутфан API key Groq ро дахл кунед.`;
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.api_key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model_name,
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
          {
            role: 'user',
            content: message,
          },
        ],
        temperature: config.temperature,
        max_tokens: config.max_tokens,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('Groq API error:', errorData);
      throw new Error(`Groq API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || 'Мен намитавонам ҷавоб дихам.';
  } catch (error) {
    console.error('Groq API error:', error);
    return 'Хатои системаи AI ошор шуд. Лутфан консолро назор кунед.';
  }
}

/**
 * Call OpenAI API
 */
async function callOpenAIAPI(
  message: string,
  systemPrompt: string,
  language: LanguageCode,
  config: AIConfig
): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.api_key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model_name,
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
          {
            role: 'user',
            content: message,
          },
        ],
        temperature: config.temperature,
        max_tokens: config.max_tokens,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || 'Мен намитавонам ҷавоб дихам.';
  } catch (error) {
    console.error('OpenAI API error:', error);
    return 'Хатои системаи AI ошор шуд.';
  }
}

/**
 * Call Anthropic API
 */
async function callAnthropicAPI(
  message: string,
  systemPrompt: string,
  language: LanguageCode,
  config: AIConfig
): Promise<string> {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': config.api_key,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model_name,
        max_tokens: config.max_tokens,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: message,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.content[0]?.text || 'Мен намитавонам ҷавоб дихам.';
  } catch (error) {
    console.error('Anthropic API error:', error);
    return 'Хатои системаи AI ошор шуд.';
  }
}

/**
 * Get chat history for a session
 */
export async function getChatHistory(
  supabase: SupabaseClient<any, 'public', any>,
  sessionId: string
): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Failed to get chat history:', error);
    return [];
  }

  return (data || []) as ChatMessage[];
}

/**
 * Get user's chat sessions
 */
export async function getUserChatSessions(
  supabase: SupabaseClient<any, 'public', any>,
  userId: string,
  limit: number = 20
): Promise<ChatSession[]> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('last_activity', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to get chat sessions:', error);
    return [];
  }

  return (data || []) as ChatSession[];
}

/**
 * Archive a chat session
 */
export async function archiveChatSession(
  supabase: SupabaseClient<any, 'public', any>,
  sessionId: string
): Promise<boolean> {
  const { error } = await (supabase
    .from('chat_sessions')
    .update({ status: 'archived', archived_at: new Date().toISOString() } as any)
    .eq('id', sessionId) as any);

  if (error) {
    console.error('Failed to archive chat session:', error);
    return false;
  }

  return true;
}

/**
 * Check user's daily message quota
 */
export async function checkMessageQuota(
  supabase: SupabaseClient<any, 'public', any>,
  userId: string,
  userRole: string
): Promise<{ canMessage: boolean; messagesUsed: number; limit: number }> {
  // Get role limits
  const roleAccess = await getRoleAccessLimits(supabase, userRole);

  if (!roleAccess) {
    return { canMessage: false, messagesUsed: 0, limit: 0 };
  }

  // Count messages from today
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const { count, error } = await supabase
    .from('chat_messages')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', today.toISOString());

  if (error) {
    console.error('Failed to check message quota:', error);
    return { canMessage: false, messagesUsed: 0, limit: roleAccess.max_messages_per_day };
  }

  const messagesUsed = count || 0;
  const limit = roleAccess.max_messages_per_day;

  return {
    canMessage: messagesUsed < limit,
    messagesUsed,
    limit,
  };
}
