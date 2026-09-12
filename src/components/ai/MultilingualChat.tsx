import React, { useState, useRef, useEffect } from 'react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Send, Trash2, BrainCircuit, Sparkles, Zap, BookOpen, Calendar, GraduationCap, Mic, Square, Loader2 } from 'lucide-react';
import { sendAIMessage, type ChatHistoryItem } from '@/lib/aiChat';
import { toast } from "sonner";
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';

interface Msg {
  role: 'user' | 'bot';
  text: string;
  lang?: string;
}

interface MultilingualChatProps {
  supabase: SupabaseClient<any, 'public', any>;
  userId: string;
  userRole: string;
  userInitials?: string;
  /** Increments when the chat was opened by voice — starts recording automatically. */
  autoRecordSignal?: number;
  /** Clears the one-time voice-open signal after this mounted chat consumes it. */
  onAutoRecordConsumed?: () => void;
}


function detectLang(text: string): string {
  if (/[؀-ۿ]/.test(text)) return 'fa';
  if (/[ғҷқӣӯҳ]/i.test(text)) return 'tg';
  if (/[а-яёА-ЯЁ]/.test(text)) return 'ru';
  return 'en';
}

const LANG_LABELS: Record<string, string> = {
  tg: '🇹🇯 Тоҷикӣ',
  ru: '🇷🇺 Русский',
  en: '🇬🇧 English',
  fa: '🇮🇷 فارسی',
};

const GREETING =
  'Салом! Ман **Smart UMS AI** — ёрдамчии зеҳнии шумо ҳастам.\n\nДар бораи ҳама гуна мавзӯъ — илм, барномасозӣ, тарҷума, математика, маслиҳат — пурсед.\n\n> Барои маълумоти системавӣ (ҷадвал, баҳо, гурӯҳ) ба **AI Ёрдамчӣ** гузаред.';

const SUGGESTIONS = [
  { icon: Zap, text: 'Чӣ тавр хондан самараноктар аст?' },
  { icon: BookOpen, text: 'Математикаро фаҳмонед' },
  { icon: Calendar, text: 'Барномаи ҳафта чист?' },
  { icon: GraduationCap, text: 'Тавсия барои имтиҳон' },
];

const STORAGE_PREFIX = 'smart-ums-chat:';

// Animated typing dots component
function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-2 w-2 rounded-full bg-indigo-400"
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

export const MultilingualChat: React.FC<MultilingualChatProps> = ({
  supabase,
  userId,
  userRole,
  userInitials = 'U',
  autoRecordSignal = 0,
  onAutoRecordConsumed,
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
    return [{ role: 'bot', text: GREETING }];
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { isRecording, recordingTime, startRecording, stopRecording, cancelRecording, error: audioError } = useAudioRecorder();

  // Opened by voice ("Привет UMS") → start recording immediately.
  useEffect(() => {
    if (autoRecordSignal > 0) {
      void startRecording();
      onAutoRecordConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRecordSignal]);


  // Persist
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(messages.slice(-50))); } catch {}
  }, [messages, storageKey]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, [input]);

  const buildHistory = (msgs: Msg[]): ChatHistoryItem[] =>
    msgs.slice(1).map((m): ChatHistoryItem => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.text,
    })).slice(-12);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    const lang = detectLang(msg);
    const updated: Msg[] = [...messages, { role: 'user', text: msg, lang }];
    setMessages(updated);
    setInput('');
    setLoading(true);
    try {
      const reply = await sendAIMessage(supabase, msg, userRole, buildHistory(updated), 'general');
      setMessages((prev) => [...prev, { role: 'bot', text: reply, lang: detectLang(reply) }]);
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'bot', text: '❌ ' + (err.message ?? 'Хатогӣ рӯй дод. Дубора кӯшиш кунед.') }]);
    } finally {
      setLoading(false);
    }
  };

  const handleMicClick = async () => {
    if (isRecording) {
      const result = await stopRecording();
      if (result) {
        setIsTranscribing(true);
        try {
          const res = await supabase.functions.invoke('voice-to-text', {
            body: { audioBase64: result.base64, mimeType: result.mimeType }
          });
          if (res.error) throw res.error;
          const data = res.data;
          if (data && data.text) {
            setInput((prev) => (prev ? prev + ' ' + data.text : data.text));
          } else {
            toast.info("Овоз шунида нашуд ё нофаҳмо буд");
          }
        } catch (e: any) {
          console.error("Transcribe error:", e);
          const errMsg = e?.message || e?.error || "Хатогӣ ҳангоми коркарди овоз";
          toast.error(`Хатогӣ: ${errMsg}`);
        } finally {
          setIsTranscribing(false);
        }
      }
    } else {
      await startRecording();
    }
  };

  const reset = () => {
    setMessages([{ role: 'bot', text: GREETING }]);
    setInput('');
    try { localStorage.removeItem(storageKey); } catch {}
  };

  const isEmpty = messages.length === 1;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[hsl(220_25%_98%)]">

      {/* ── Toolbar ── */}
      <div className="flex flex-shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 py-2 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">
            AI Чат · Умумӣ
          </span>
        </div>
        <button
          onClick={reset}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-slate-100 hover:text-slate-600"
          title="Тоза кардан"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* ── Messages ── */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-5"
        style={{ scrollbarWidth: 'thin', scrollbarColor: 'hsl(220 15% 88%) transparent' }}
      >
        <AnimatePresence initial={false}>
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className={cn('flex gap-3', m.role === 'user' ? 'flex-row-reverse' : 'flex-row')}
            >
              {/* Avatar */}
              {m.role === "bot" ? (
                <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-white shadow-md overflow-hidden">
                  <img src="/logoUMS.jpg" alt="AI" className="h-full w-full object-cover" />
                </div>
              ) : (
                <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-[11px] font-black text-white shadow-md">
                  {userInitials}
                </div>
              )}

              {/* Bubble */}
              <div className={cn('flex max-w-[78%] flex-col gap-1', m.role === 'user' && 'items-end')}>
                <div
                  className={cn(
                    'rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed break-words',
                    m.role === 'user'
                      ? 'rounded-tr-sm text-white shadow-lg'
                      : 'rounded-tl-sm bg-white text-slate-800 shadow-sm border border-slate-200/60',
                  )}
                  style={
                    m.role === 'user'
                      ? { background: 'linear-gradient(135deg, hsl(240 60% 20%), hsl(262 70% 28%))' }
                      : {}
                  }
                >
                  {m.role === 'user' ? (
                    <span className="whitespace-pre-wrap">{m.text}</span>
                  ) : (
                    <div className="prose prose-sm max-w-none prose-p:my-1 prose-p:leading-relaxed prose-ul:my-1.5 prose-li:my-0.5 prose-headings:font-bold prose-headings:text-slate-900 prose-a:text-indigo-600 prose-code:bg-slate-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-[12px] prose-code:font-mono prose-strong:text-slate-900 prose-blockquote:border-l-indigo-300 prose-blockquote:text-slate-500">
                      <ReactMarkdown>{m.text}</ReactMarkdown>
                    </div>
                  )}
                </div>

                {/* Language badge */}
                {m.lang && (
                  <span className="text-[10px] font-medium text-slate-400 px-1">
                    {LANG_LABELS[m.lang]}
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Typing indicator */}
        <AnimatePresence>
          {loading && (
            <motion.div
              key="typing"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="flex items-start gap-3"
            >
              <div
                className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl shadow-md"
                style={{ background: 'linear-gradient(135deg, hsl(262 83% 58%), hsl(240 80% 55%))' }}
              >
                <BrainCircuit className="h-4 w-4 text-white" />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-200/60 px-4 py-3 shadow-sm">
                <TypingDots />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Suggestions (empty state) ── */}
      <AnimatePresence>
        {isEmpty && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="flex-shrink-0 grid grid-cols-2 gap-2 px-4 pb-3"
          >
            {SUGGESTIONS.map((s) => (
              <button
                key={s.text}
                onClick={() => send(s.text)}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[12px] font-semibold text-slate-600 shadow-sm transition-all hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 hover:shadow-md"
              >
                <s.icon className="h-3.5 w-3.5 flex-shrink-0 text-indigo-500" />
                <span className="truncate leading-tight">{s.text}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Input ── */}
      <div className="relative flex-shrink-0 bg-white px-4 py-4">
        <div
          className="group flex items-end gap-2.5 rounded-[32px] border border-slate-200 bg-white py-2.5 pl-6 pr-2.5 transition-all duration-300 focus-within:border-[#FBBF24] focus-within:shadow-[0_4px_16px_rgba(251,191,36,0.1)]"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
            }}
            placeholder="Савол диҳед..."
            disabled={loading}
            className="flex-1 resize-none bg-transparent text-[15px] text-slate-700 placeholder:text-[#94A3B8] outline-none leading-relaxed disabled:opacity-50 mt-1"
            style={{ minHeight: '24px', maxHeight: '120px' }}
          />
          <button
            onClick={handleMicClick}
            disabled={loading || isTranscribing}
            className={cn(
              'mb-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-all duration-300',
              isRecording 
                ? 'bg-rose-50 text-rose-500 animate-pulse' 
                : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
            )}
            title={isRecording ? "Қатъи сабт" : "Сабти овоз"}
          >
            {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            onClick={() => send()}
            disabled={loading || !input.trim()}
            className={cn(
              'mb-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-all duration-300',
              input.trim() && !loading
                ? 'bg-indigo-50 text-indigo-500 hover:bg-indigo-100'
                : 'bg-slate-50 text-slate-300 cursor-not-allowed',
            )}
          >
            <Send className={cn("h-4 w-4", input.trim() && !loading ? "ml-0.5" : "")} />
          </button>
        </div>
        {isRecording && (
          <p className="mt-2 text-center text-xs font-semibold text-rose-500 animate-pulse">
            Сабт: {recordingTime}с
          </p>
        )}
      </div>
    </div>
  );
};

export default MultilingualChat;
