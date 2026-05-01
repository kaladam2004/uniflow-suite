import React, { useState, useRef, useEffect } from 'react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Loader2, Trash2 } from 'lucide-react';
import { sendAIMessage, type ChatHistoryItem } from '@/lib/aiChat';
import ReactMarkdown from 'react-markdown';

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

const STORAGE_PREFIX = 'smart-ums-chat:';

export const MultilingualChat: React.FC<MultilingualChatProps> = ({
  supabase,
  userId,
  userRole,
}) => {
  const storageKey = `${STORAGE_PREFIX}${userId}:${userRole}`;

  const [messages, setMessages] = useState<Msg[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Msg[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ role: 'bot', text: getGreeting(userRole) }];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-50)));
    } catch {}
  }, [messages, storageKey]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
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
    const fresh = [{ role: 'bot' as const, text: getGreeting(userRole) }];
    setMessages(fresh);
    setInput('');
    try { localStorage.removeItem(storageKey); } catch {}
  };

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-card">
      {/* Toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-border bg-muted/30 px-4 py-2">
        <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Smart UMS AI · {userRole}
        </span>
        <Button variant="ghost" size="icon" onClick={reset} className="h-7 w-7 text-muted-foreground hover:text-foreground">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Messages — native scroll for reliability */}
      <div
        ref={scrollContainerRef}
        className="min-h-0 space-y-3 overflow-y-auto overscroll-contain bg-gradient-subtle px-4 py-3"
        style={{ scrollbarWidth: 'thin' }}
      >
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm break-words leading-relaxed ${
                m.role === 'user'
                  ? 'bg-secondary text-secondary-foreground rounded-tr-none shadow-md whitespace-pre-wrap'
                  : 'bg-card text-card-foreground rounded-tl-none border border-border shadow-sm'
              }`}
            >
              {m.role === 'user' ? (
                m.text
              ) : (
                <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0.5 prose-headings:font-semibold prose-headings:text-foreground prose-a:text-primary prose-code:bg-muted prose-code:px-1 prose-code:rounded prose-code:text-xs">
                  <ReactMarkdown>{m.text}</ReactMarkdown>
                </div>
              )}
              {m.lang && (
                <div className={`mt-1 text-[10px] ${m.role === 'user' ? 'text-secondary-foreground/70' : 'text-muted-foreground'}`}>
                  {LANG_LABELS[m.lang]}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-none border border-border bg-card px-4 py-3 shadow-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              <span className="text-xs text-muted-foreground">Фикр мекунам...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-border bg-card px-4 py-3">
        <div className="flex gap-2 items-center">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Паёмтонро нависед..."
            disabled={loading}
            className="flex-1 rounded-xl border-input bg-background focus-visible:ring-primary"
          />
          <Button
            onClick={send}
            disabled={loading || !input.trim()}
            size="icon"
            className="h-9 w-9 shrink-0 rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/90"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MultilingualChat;
