import React, { useState, useRef, useEffect } from 'react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Loader2, Trash2 } from 'lucide-react';
import { sendAIMessage, type ChatHistoryItem } from '@/lib/aiChat';

interface Msg {
  role: 'user' | 'bot';
  text: string;
  lang?: string;
}

interface MultilingualChatProps {
  supabase: SupabaseClient<any, 'public', any>;
  userId: string;
  userRole: string;
  initialSessionId?: string;
}

function detectLang(text: string): string {
  if (/[؀-ۿ]/.test(text)) return 'fa';
  if (/[ғҷқӣӯҳ]/i.test(text)) return 'tg';
  if (/[а-яёА-ЯЁ]/.test(text)) return 'ru';
  return 'en';
}

const LANG_LABELS: Record<string, string> = {
  tg: '🇹🇯 Тоҷикӣ', ru: '🇷🇺 Русский', en: '🇬🇧 English', fa: '🇮🇷 فارسی',
};

const ROLE_GREETINGS: Record<string, string> = {
  student: 'Салом! Дар бораи ҷадвал, баҳоҳо, имтиҳон ва вазифаҳо пурсед.',
  teacher: 'Салом! Журнал, рейтинг, силлабус ва ҷадвал — ҳама чизро пурсед.',
  parent: 'Салом! Маълумоти фарзандтонро пурсед — баҳоҳо, иштирок ва имтиҳонҳо.',
  vice_dean: 'Салом! Ҷадвал, имтиҳонҳо ва рейтингҳоро пурсед.',
  dean: 'Салом! Оморҳои факулта ва гурӯҳҳоро пурсед.',
  head_of_department: 'Салом! Юкламаҳои муаллимон ва силлабусҳоро пурсед.',
  registrar: 'Салом! Буйруқҳо, шартномаҳо ва сабти донишҷӯёнро пурсед.',
  librarian: 'Салом! Китобхона, китобҳо ва PDF-файлҳоро пурсед.',
  dormitory_manager: 'Салом! Дархостҳо ва рӯйхати интизорро пурсед.',
  super_admin: 'Салом! Ҳама бахши система дастраси шумо аст.',
};

function getGreeting(role: string) {
  return ROLE_GREETINGS[role] ?? 'Салом! Саволи худро нависед.';
}

export const MultilingualChat: React.FC<MultilingualChatProps> = ({
  supabase,
  userId,
  userRole,
}) => {
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'bot', text: getGreeting(userRole) },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const buildHistory = (msgs: Msg[]): ChatHistoryItem[] =>
    msgs
      .slice(1)
      .map((m): ChatHistoryItem => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
      .slice(-12);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const lang = detectLang(text);
    const updated: Msg[] = [...messages, { role: 'user', text, lang }];
    setMessages(updated);
    setInput('');
    setLoading(true);
    try {
      const history = buildHistory(updated);
      const reply = await sendAIMessage(supabase, text, userRole, history);
      setMessages((prev) => [...prev, { role: 'bot', text: reply, lang: detectLang(reply) }]);
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'bot', text: err.message ?? 'Хатогӣ рӯй дод.' }]);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setMessages([{ role: 'bot', text: getGreeting(userRole) }]);
    setInput('');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b bg-white/60">
        <span className="text-xs text-gray-400 font-medium uppercase tracking-widest">
          Smart UMS AI · {userRole}
        </span>
        <Button variant="ghost" size="icon" onClick={reset} className="h-7 w-7 text-gray-400 hover:text-gray-700">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 px-4 py-3">
        <div className="space-y-3" ref={scrollRef}>
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] text-white rounded-tr-none'
                    : 'bg-gray-100 text-gray-800 rounded-tl-none'
                }`}
              >
                {m.text}
                {m.lang && (
                  <div className={`text-[10px] mt-1 ${m.role === 'user' ? 'text-blue-200' : 'text-gray-400'}`}>
                    {LANG_LABELS[m.lang]}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                <span className="text-xs text-gray-500">Фикр мекунам...</span>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="px-4 py-3 border-t bg-white/60">
        <div className="flex gap-2 items-center">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Паёмтонро нависед..."
            disabled={loading}
            className="flex-1 bg-white border-gray-200 focus-visible:ring-blue-500 rounded-xl"
          />
          <Button
            onClick={send}
            disabled={loading || !input.trim()}
            size="icon"
            className="shrink-0 bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] hover:opacity-90 rounded-xl h-9 w-9"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MultilingualChat;
