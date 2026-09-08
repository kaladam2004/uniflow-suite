import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Send, Trash2, Sparkles, GraduationCap, CalendarDays, ClipboardList, TrendingUp, BookOpen, Users, FileText, BarChart3, Mic, Square, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { sendAIMessage, type ChatHistoryItem } from "@/lib/aiChat";
import ReactMarkdown from "react-markdown";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "bot"; text: string };

// ── Role-aware greetings ──────────────────────────────────────────
const ROLE_GREETINGS: Record<string, string> = {
  student:            "Салом! Ман **AI Ёрдамчии** системаи SMART UMS ҳастам.\n\nДар бораи **ҷадвали дарсӣ**, **баҳоҳо**, **имтиҳонҳо**, **вазифаҳо** ва **шартнома** пурсед — ман аз пойгоҳи додаҳои донишгоҳ ҷавоб медиҳам.",
  teacher:            "Салом! Ман **AI Ёрдамчии** омӯзгор ҳастам.\n\nДар бораи **журнали электронӣ**, **рейтингҳо**, **силлабусҳо**, **вазифаҳо** ва **ҷадвал** пурсед.",
  parent:             "Салом! Ман **AI Ёрдамчии** волидайн ҳастам.\n\nДар бораи **натиҷаҳои фарзанд**, **иштирок**, **имтиҳонҳо** ва **шартнома** пурсед.",
  curator:            "Салом! Ман **AI Ёрдамчии** куратор ҳастам.\n\nДар бораи **гурӯҳ**, **иштирок**, **хатарҳои академӣ** ва **шартномаҳо** пурсед.",
  dean:               "Салом! Ман **AI Ёрдамчии** деканат ҳастам.\n\nДар бораи **оморҳои факулта**, **гурӯҳҳо**, **шартномаҳо** ва **иштирок** пурсед.",
  vice_dean:          "Салом! Ман **AI Ёрдамчии** муовини декан ҳастам.\n\nДар бораи **ҷадвал**, **имтиҳонҳо**, **рейтингҳо** ва **шартномаҳо** пурсед.",
  head_of_department: "Салом! Ман **AI Ёрдамчии** кафедра ҳастам.\n\nДар бораи **сарбори муаллимон**, **силлабусҳо**, **ҷадвал** ва **кадрҳо** пурсед.",
  registrar:          "Салом! Ман **AI Ёрдамчии** дафтари сабт ҳастам.\n\nДар бораи **буйруқҳо**, **шартномаҳо** ва **сабти донишҷӯён** пурсед.",
  librarian:          "Салом! Ман **AI Ёрдамчии** китобхона ҳастам.\n\nДар бораи **китобҳо**, **қарзҳо** ва **PDF-файлҳо** пурсед.",
  dormitory_manager:  "Салом! Ман **AI Ёрдамчии** хобгоҳ ҳастам.\n\nДар бораи **дархостҳо**, **хонаҳо** ва **рӯйхати интизор** пурсед.",
  exam_manager:       "Салом! Ман **AI Ёрдамчии** имтиҳонот ҳастам.\n\nДар бораи **сессияҳо**, **натиҷаҳо** ва **иҷозати имтиҳон** пурсед.",
  test_center_admin:  "Салом! Ман **AI Ёрдамчии** маркази тестҳо ҳастам.\n\nДар бораи **тестҳои фаъол** ва **натиҷаҳо** пурсед.",
  rector:             "Салом! Ман **AI Ёрдамчии** ректорат ҳастам.\n\nДар бораи **КПИ-ҳои донишгоҳ**, **таҳлилҳо** ва **иҷрои банақша** пурсед.",
  academic_council:   "Салом! Ман **AI Ёрдамчии** шӯрои илмӣ ҳастам.\n\nДар бораи **нақшаҳои таҳсилотӣ**, **фанҳо** ва **кредитҳо** пурсед.",
  super_admin:        "Салом! Ман **AI Ёрдамчии** администратор ҳастам.\n\nҲама бахши система дастраси шумо аст. Чӣ пурсед?",
};

// ── Role-aware suggestions ────────────────────────────────────────
type Suggestion = { icon: typeof Sparkles; text: string };
const ROLE_SUGGESTIONS: Record<string, Suggestion[]> = {
  student: [
    { icon: CalendarDays,  text: "Ҷадвали имрӯзаи ман" },
    { icon: GraduationCap, text: "Баҳоҳои охирам" },
    { icon: ClipboardList, text: "Вазифаҳои кунунӣ" },
    { icon: FileText,      text: "Ҳолати шартнома" },
  ],
  teacher: [
    { icon: BookOpen,      text: "Журнали гурӯҳам" },
    { icon: CalendarDays,  text: "Ҷадвали ҳафтаам" },
    { icon: TrendingUp,    text: "Рейтингҳои R1/R2" },
    { icon: ClipboardList, text: "Вазифаҳои фаъол" },
  ],
  parent: [
    { icon: GraduationCap, text: "Натиҷаҳои фарзандам" },
    { icon: TrendingUp,    text: "Иштироки фарзандам" },
    { icon: CalendarDays,  text: "Ҷадвали дарс" },
    { icon: FileText,      text: "Ҳолати шартнома" },
  ],
  dean: [
    { icon: BarChart3,     text: "Омори факулта" },
    { icon: Users,         text: "Гурӯҳҳои фаъол" },
    { icon: TrendingUp,    text: "Иштироки умумӣ" },
    { icon: FileText,      text: "Шартномаҳои боқимонда" },
  ],
  rector: [
    { icon: BarChart3,     text: "КПИ-ҳои донишгоҳ" },
    { icon: GraduationCap, text: "GPA-и умумӣ" },
    { icon: Users,         text: "Шумораи кадрҳо" },
    { icon: TrendingUp,    text: "Сифати таълим" },
  ],
};

const DEFAULT_SUGGESTIONS: Suggestion[] = [
  { icon: Sparkles,      text: "Имкониятҳои система" },
  { icon: CalendarDays,  text: "Ҷадвали ман" },
  { icon: GraduationCap, text: "Натиҷаҳои охирин" },
  { icon: BarChart3,     text: "Оморҳо" },
];

function greeting(role: string) {
  return ROLE_GREETINGS[role] ?? ROLE_GREETINGS.super_admin;
}

function getSuggestions(role: string): Suggestion[] {
  return ROLE_SUGGESTIONS[role] ?? DEFAULT_SUGGESTIONS;
}

// ── Animated typing dots ─────────────────────────────────────────
function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-2 w-2 rounded-full bg-amber-400"
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

interface KnowledgeAIProps {
  embedded?: boolean;
}

const STORAGE_PREFIX = "smart-ums-ai:";

export function KnowledgeAI({ embedded = false }: KnowledgeAIProps) {
  const { t } = useTranslation();
  const { primaryRole, profile, user } = useAuth();
  const role = primaryRole ?? "super_admin";

  const userInitials =
    [profile?.first_name?.[0], profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase() || "U";

  const storageKey = `${STORAGE_PREFIX}${user?.id ?? "guest"}:${role}`;

  const [messages, setMessages] = useState<Msg[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Msg[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [{ role: "bot", text: greeting(role) }];
  });
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { isRecording, recordingTime, startRecording, stopRecording } = useAudioRecorder();
  const [isTranscribing, setIsTranscribing] = useState(false);

  const handleMicClick = async () => {
    if (isRecording) {
      const audioBlob = await stopRecording();
      if (audioBlob) {
        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          const base64Promise = new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const base64 = (reader.result as string).split(',')[1];
              resolve(base64);
            };
            reader.onerror = reject;
          });
          reader.readAsDataURL(audioBlob);
          const base64Audio = await base64Promise;

          const { data, error } = await supabase.functions.invoke('voice-to-text', {
            body: { audioData: base64Audio },
          });

          if (error) throw error;
          
          if (data?.text) {
            setInput(prev => (prev + " " + data.text).trim());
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

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(messages.slice(-50))); } catch {}
  }, [messages, storageKey]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, [input]);

  const buildHistory = (msgs: Msg[]): ChatHistoryItem[] =>
    msgs
      .slice(1)
      .map((m): ChatHistoryItem => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }))
      .slice(-10);

  const handleSend = async (text?: string) => {
    const userMsg = (text ?? input).trim();
    if (!userMsg || isThinking) return;

    const updated: Msg[] = [...messages, { role: "user", text: userMsg }];
    setMessages(updated);
    setInput("");
    setIsThinking(true);

    try {
      const reply = await sendAIMessage(supabase, userMsg, role, buildHistory(updated));
      setMessages((prev) => [...prev, { role: "bot", text: reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: "❌ " + (err.message ?? t("ai.error", "Хатогӣ рӯй дод. Дубора кӯшиш кунед.")) },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleReset = () => {
    const initial = [{ role: "bot" as const, text: greeting(role) }];
    setMessages(initial);
    setInput("");
    try { localStorage.removeItem(storageKey); } catch {}
  };

  const isEmpty = messages.length === 1;
  const suggestions = getSuggestions(role);

  const chatUI = (
    <div className="flex h-full flex-col overflow-hidden bg-[hsl(220_25%_98%)]">

      {/* ── Toolbar ── */}
      <div className="flex flex-shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 py-2 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">
            AI Ёрдамчӣ · {role}
          </span>
        </div>
        <button
          onClick={handleReset}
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
        style={{ scrollbarWidth: "thin", scrollbarColor: "hsl(220 15% 88%) transparent" }}
      >
        <AnimatePresence initial={false}>
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className={cn("flex gap-3", m.role === "user" ? "flex-row-reverse" : "flex-row")}
            >
              {/* Avatar */}
              {m.role === "bot" ? (
                <div
                  className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl shadow-md"
                  style={{ background: "linear-gradient(135deg, hsl(38 96% 50%), hsl(25 95% 55%))" }}
                >
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
              ) : (
                <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-[11px] font-black text-white shadow-md">
                  {userInitials}
                </div>
              )}

              {/* Bubble */}
              <div className={cn("flex max-w-[78%] flex-col gap-1", m.role === "user" && "items-end")}>
                <div
                  className={cn(
                    "rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed break-words",
                    m.role === "user"
                      ? "rounded-tr-sm text-white shadow-lg"
                      : "rounded-tl-sm bg-white text-slate-800 shadow-sm border border-slate-200/60",
                  )}
                  style={
                    m.role === "user"
                      ? { background: "linear-gradient(135deg, hsl(240 60% 20%), hsl(262 70% 28%))" }
                      : {}
                  }
                >
                  {m.role === "user" ? (
                    <span className="whitespace-pre-wrap">{m.text}</span>
                  ) : (
                    <div className="prose prose-sm max-w-none prose-p:my-1 prose-p:leading-relaxed prose-ul:my-1.5 prose-li:my-0.5 prose-headings:font-bold prose-headings:text-slate-900 prose-a:text-amber-600 prose-code:bg-slate-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-[12px] prose-code:font-mono prose-strong:text-slate-900 prose-blockquote:border-l-amber-300 prose-blockquote:text-slate-500">
                      <ReactMarkdown>{m.text}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Typing indicator */}
        <AnimatePresence>
          {isThinking && (
            <motion.div
              key="typing"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="flex items-start gap-3"
            >
              <div
                className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl shadow-md"
                style={{ background: "linear-gradient(135deg, hsl(38 96% 50%), hsl(25 95% 55%))" }}
              >
                <Sparkles className="h-4 w-4 text-white" />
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
        {isEmpty && !isThinking && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="flex-shrink-0 grid grid-cols-2 gap-2 px-4 pb-3"
          >
            {suggestions.map((s) => (
              <button
                key={s.text}
                onClick={() => handleSend(s.text)}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[12px] font-semibold text-slate-600 shadow-sm transition-all hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 hover:shadow-md"
              >
                <s.icon className="h-3.5 w-3.5 flex-shrink-0 text-amber-500" />
                <span className="truncate leading-tight">{s.text}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Input ── */}
      <div className="relative flex-shrink-0 bg-white px-4 py-4">
        <div className="group flex items-end gap-2.5 rounded-[32px] border border-slate-200 bg-white py-2.5 pl-6 pr-2.5 transition-all duration-300 focus-within:border-[#FBBF24] focus-within:shadow-[0_4px_16px_rgba(251,191,36,0.1)]">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
            }}
            placeholder="Савол диҳед..."
            disabled={isThinking || isTranscribing}
            className="flex-1 resize-none bg-transparent text-[15px] text-slate-700 placeholder:text-[#94A3B8] outline-none leading-relaxed disabled:opacity-50 mt-1"
            style={{ minHeight: "24px", maxHeight: "120px" }}
          />
          <button
            onClick={handleMicClick}
            disabled={isThinking || isTranscribing}
            className={cn(
              "mb-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-all duration-300",
              isRecording 
                ? "bg-rose-50 text-rose-500 animate-pulse" 
                : "bg-slate-50 text-slate-500 hover:bg-slate-100"
            )}
            title={isRecording ? "Қатъи сабт" : "Сабти овоз"}
          >
            {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            onClick={() => handleSend()}
            disabled={isThinking || isTranscribing || !input.trim()}
            className={cn(
              "mb-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-all duration-300",
              input.trim() && !isThinking && !isTranscribing
                ? "bg-amber-50 text-amber-500 hover:bg-amber-100"
                : "bg-slate-50 text-slate-300 cursor-not-allowed",
            )}
          >
            <Send className={cn("h-4 w-4", input.trim() && !isThinking && !isTranscribing ? "ml-0.5" : "")} />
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

  if (embedded) return chatUI;

  // ── Standalone floating mode (legacy fallback) ──
  return chatUI;
}
