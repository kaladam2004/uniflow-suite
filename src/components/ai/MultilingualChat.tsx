import React, { useState, useEffect, useRef } from 'react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  sendChatMessage,
  getChatHistory,
  getUserChatSessions,
  createChatSession,
  detectLanguage,
  checkMessageQuota,
} from '@/lib/aiChat';

interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  message_text: string;
  language: string;
  created_at?: string;
}

interface MultilingualChatProps {
  supabase: SupabaseClient<any, 'public', any>;
  userId: string;
  userRole: string;
  initialSessionId?: string;
}

export const MultilingualChat: React.FC<MultilingualChatProps> = ({
  supabase,
  userId,
  userRole,
  initialSessionId,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId || null);
  const [detectedLanguage, setDetectedLanguage] = useState<string>('en');
  const [quota, setQuota] = useState({ canMessage: true, messagesUsed: 0, limit: 100 });
  const scrollRef = useRef<HTMLDivElement>(null);

  // Language display names
  const languageNames: Record<string, string> = {
    en: '🇬🇧 English',
    ru: '🇷🇺 Русский',
    tg: '🇹🇯 Тоҷикӣ',
    fa: '🇮🇷 فارسی',
    uz: '🇺🇿 Ўзбек',
  };

  // Initialize chat session
  useEffect(() => {
    const initializeSession = async () => {
      if (sessionId) {
        // Load existing session history
        const history = await getChatHistory(supabase, sessionId);
        setMessages(history as ChatMessage[]);
      } else {
        // Create new session
        const newSession = await createChatSession(
          supabase,
          userId,
          userRole,
          `Chat - ${new Date().toLocaleString()}`,
          'en',
          {}
        );
        if (newSession) {
          setSessionId(newSession.id);
        }
      }

      // Check quota
      const quotaStatus = await checkMessageQuota(supabase, userId, userRole);
      setQuota(quotaStatus);
    };

    initializeSession();
  }, [userId, userRole, initialSessionId]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Update detected language when user types
  useEffect(() => {
    if (inputValue.trim()) {
      const detected = detectLanguage(inputValue);
      setDetectedLanguage(detected);
    }
  }, [inputValue]);

  // Handle sending message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!inputValue.trim() || !sessionId || isLoading) {
      return;
    }

    // Check quota
    if (!quota.canMessage) {
      alert('Шумо ҳадди рӯзанаи пиёмҳоро фарогир кардед');
      return;
    }

    setIsLoading(true);
    const userMessage = inputValue.trim();
    setInputValue('');

    // Add user message to UI
    const newUserMessage: ChatMessage = {
      role: 'user',
      message_text: userMessage,
      language: detectLanguage(userMessage),
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, newUserMessage]);

    // Send to AI and get response
    const response = await sendChatMessage(
      supabase,
      sessionId,
      userId,
      userMessage,
      userRole
    );

    if (response) {
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        message_text: response.message_text,
        language: response.language,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);

      // Update quota
      const updatedQuota = await checkMessageQuota(supabase, userId, userRole);
      setQuota(updatedQuota);
    } else {
      // Add error message
      const errorMessage: ChatMessage = {
        role: 'assistant',
        message_text: 'Маъфу! Хатои системаи AI рӯй дода. Лутфан баҳале кӯшиш кунед.',
        language: 'tg',
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    }

    setIsLoading(false);
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-blue-50 to-white">
      {/* Header */}
      <div className="border-b bg-white p-4 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-800">AI Chat Бисёзбона</h1>
        <p className="text-sm text-gray-600">
          Нақш: <span className="font-semibold">{userRole.toUpperCase()}</span> | Пиёмҳои амір рӯз:{' '}
          <span className={quota.messagesUsed >= quota.limit ? 'text-red-600 font-bold' : 'text-green-600'}>
            {quota.messagesUsed}/{quota.limit}
          </span>
        </p>
      </div>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-96 text-gray-400">
              <div className="text-center">
                <p className="text-lg font-medium">Салом! 👋</p>
                <p className="text-sm">Ҳарсуоли худро бирич ва мен дар хидмататон.</p>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <Card
                  className={`max-w-xs lg:max-w-md px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-lg'
                      : 'bg-gray-200 text-gray-900 rounded-lg'
                  }`}
                >
                  <p className="text-sm">{msg.message_text}</p>
                  <p className={`text-xs mt-1 ${msg.role === 'user' ? 'text-blue-100' : 'text-gray-500'}`}>
                    {languageNames[msg.language] || msg.language}
                  </p>
                </Card>
              </div>
            ))
          )}
          {isLoading && (
            <div className="flex justify-start">
              <Card className="bg-gray-200 px-4 py-3">
                <div className="flex space-x-2">
                  <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce delay-100" />
                  <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce delay-200" />
                </div>
              </Card>
            </div>
          )}
        </div>
        <div ref={scrollRef} />
      </ScrollArea>

      {/* Input Area */}
      <div className="border-t bg-white p-4">
        {!quota.canMessage && (
          <div className="mb-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            ⚠️ Шумо ҳадди рӯзанаи пиёмҳоро фарогир кардед. Бақайд кунед то авваллин асаад.
          </div>
        )}
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Саволи худро нишон диҳед..."
            disabled={isLoading || !quota.canMessage}
            className="flex-1"
          />
          <div className="text-xs text-gray-500 pt-2">
            {detectedLanguage && languageNames[detectedLanguage]}
          </div>
          <Button
            type="submit"
            disabled={isLoading || !quota.canMessage || !inputValue.trim()}
            className="px-6"
          >
            {isLoading ? '⏳ Интизор...' : '📨 Фиристан'}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default MultilingualChat;
