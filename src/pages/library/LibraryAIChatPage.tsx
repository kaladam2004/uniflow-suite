// Library AI Chat — NEXUS (dark student design system).
// NotebookLM-style: select books → ask questions → answers with citations.
import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Loader2, Send, BookOpen, Sparkles, FileText, Quote, X, Search, Mic, Square
} from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";

interface Citation {
  book_id: string;
  book_title: string;
  book_author: string | null;
  chapter_title?: string | null;
  page_number: number | null;
  chunk_index: number;
  source_name?: string | null;
  source_url?: string | null;
  file_url?: string | null;
  excerpt: string;
}

interface Msg {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

const EXAMPLES = [
  "Усулҳои ададӣ чист?",
  "Интерполятсияи Лагранж чӣ гуна кор мекунад?",
  "Тарзи ҳалли СЛАУ бо Гаусс",
  "Хатогии муқобилати тахминӣ чист?",
];

const LOADING_STAGES = [
  "Дар китобҳо ҷустуҷӯ мекунам...",
  "Матни мувофиқро меёбам...",
  "Ҷавобро омода мекунам...",
];

export default function LibraryAIChatPage() {
  const [selectedBooks, setSelectedBooks] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [search, setSearch] = useState("");
  const [loadingStage, setLoadingStage] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { isRecording, recordingTime, startRecording, stopRecording, error: audioError } = useAudioRecorder();

  useEffect(() => {
    if (audioError) toast.error("Микрофон дастрас нест. Иҷозати микрофонро санҷед.");
  }, [audioError]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!loading) { setLoadingStage(0); return; }
    const id = setInterval(() => setLoadingStage((s) => (s + 1) % LOADING_STAGES.length), 1400);
    return () => clearInterval(id);
  }, [loading]);

  const { data: books, isLoading: booksLoading } = useQuery({
    queryKey: ["library-published-books"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("books")
        .select("id, title, author, language, chunks_count, ingestion_status")
        .eq("is_published", true)
        .eq("ingestion_status", "completed")
        .is("deleted_at", null)
        .order("title");
      if (error) throw error;
      return data;
    },
  });

  const filterIds = useMemo(() => Array.from(selectedBooks), [selectedBooks]);
  const filteredBooks = useMemo(() => {
    if (!books) return [];
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b: any) =>
      [b.title, b.author].filter(Boolean).join(" ").toLowerCase().includes(q),
    );
  }, [books, search]);

  const send = async (override?: string) => {
    const q = (override ?? input).trim();
    if (!q || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("library-chat", {
        body: {
          question: q,
          book_ids: filterIds.length > 0 ? filterIds : undefined,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setMessages([
        ...next,
        { role: "assistant", content: (data as any).answer, citations: (data as any).citations },
      ]);
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
      setMessages([...next, { role: "assistant", content: `❌ Хато: ${e.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleBook = (id: string) => {
    setSelectedBooks((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => setSelectedBooks(new Set(filteredBooks.map((b: any) => b.id)));
  const selectedBookList = useMemo(
    () => (books ?? []).filter((b: any) => selectedBooks.has(b.id)),
    [books, selectedBooks],
  );

  const handleMicClick = async () => {
    if (isRecording) {
      const result = await stopRecording();
      if (result) {
        setIsTranscribing(true);
        try {
          const res = await supabase.functions.invoke("voice-to-text", {
            body: { audioBase64: result.base64, mimeType: result.mimeType }
          });
          if (res.error) throw res.error;
          const data = res.data;
          if (data && data.text) {
            setInput((prev) => (prev ? prev + " " + data.text : data.text));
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

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-amber flex items-center justify-center">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Сӯҳбат бо китобҳо
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Савол диҳед — AI бо нишон додани манбаъ ва саҳифа ҷавоб медиҳад
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 h-[calc(100vh-260px)] min-h-[560px] nx-fade-up">
        {/* Sidebar: book selector */}
        <div className="nx-card overflow-hidden flex flex-col">
          <div className="px-4 py-4 border-b" style={{ borderColor: "hsl(var(--nx-line))" }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "hsl(var(--nx-t1))" }}>
                <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--nx-indigo))" }} /> Манбаъҳо
              </h3>
              <button
                onClick={selectedBooks.size > 0 ? () => setSelectedBooks(new Set()) : selectAllVisible}
                disabled={!filteredBooks.length}
                className="text-[11px] font-semibold hover:underline disabled:opacity-40 disabled:no-underline"
                style={{ color: selectedBooks.size > 0 ? "hsl(var(--nx-indigo))" : "hsl(var(--nx-t4))" }}
              >
                {selectedBooks.size === 0 ? "Ҳамаро интихоб" : `${selectedBooks.size} интихоб · тоза кардан`}
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t4))" }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ҷустуҷӯ..."
                className="w-full h-9 pl-9 pr-3 text-sm rounded-lg outline-none transition-all"
                style={{
                  background: "hsl(var(--nx-overlay))",
                  border: "1px solid hsl(var(--nx-line))",
                  color: "hsl(var(--nx-t1))",
                }}
              />
            </div>
          </div>
          <div className="px-4 pt-3">
            <p
              className="text-[10.5px] leading-relaxed rounded-lg px-2.5 py-2"
              style={{ background: "hsl(var(--nx-indigo) / 0.06)", color: "hsl(var(--nx-t3))" }}
            >
              {selectedBooks.size === 0
                ? "Ҳеҷ китобе интихоб нашудааст — AI тамоми китобхонаи нашршударо ҷустуҷӯ мекунад."
                : `AI танҳо аз ${selectedBooks.size} китоби интихобшуда ҷавоб медиҳад.`}
            </p>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-2 space-y-1">
              {booksLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-14 w-full rounded-xl animate-pulse" style={{ background: "hsl(var(--nx-overlay))" }} />
                ))
              ) : !filteredBooks?.length ? (
                <div className="flex flex-col items-center justify-center gap-3 py-10">
                  <BookOpen className="h-7 w-7 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
                  <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Китоб нест</p>
                  <p className="text-xs text-center px-4" style={{ color: "hsl(var(--nx-t4))" }}>
                    Дар китобхона ҳоло китоби нашршуда мавҷуд нест
                  </p>
                </div>
              ) : (
                filteredBooks.map((b: any) => {
                  const active = selectedBooks.has(b.id);
                  return (
                    <label
                      key={b.id}
                      className="flex items-start gap-2.5 rounded-xl p-2.5 cursor-pointer transition-all"
                      style={{
                        background: active ? "hsl(var(--nx-indigo) / 0.10)" : "transparent",
                        border: active ? "1px solid hsl(var(--nx-indigo) / 0.25)" : "1px solid transparent",
                      }}
                      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "hsl(var(--nx-overlay))"; }}
                      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
                    >
                      <Checkbox
                        checked={active}
                        onCheckedChange={() => toggleBook(b.id)}
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold leading-snug line-clamp-2" style={{ color: "hsl(var(--nx-t1))" }}>
                          {b.title}
                        </div>
                        {b.author && (
                          <div className="text-xs truncate mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>{b.author}</div>
                        )}
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                            style={{ background: "hsl(var(--nx-overlay))", color: "hsl(var(--nx-t3))" }}
                          >
                            {b.language}
                          </span>
                          <span className="text-[10px] font-medium" style={{ color: "hsl(var(--nx-t4))" }}>
                            {b.chunks_count} қисм
                          </span>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Chat */}
        <div className="nx-card overflow-hidden flex flex-col">
          <ScrollArea className="flex-1">
            <div className="p-6 h-full min-h-[calc(100vh-360px)] flex flex-col">
              {messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center max-w-2xl mx-auto w-full py-10">
                  <div className="relative mb-6">
                    <div className="absolute inset-0 rounded-full blur-2xl opacity-40" style={{ background: "hsl(var(--nx-amber))" }} />
                    <div className="relative w-20 h-20 rounded-3xl nx-accent-amber flex items-center justify-center">
                      <Sparkles className="h-9 w-9" />
                    </div>
                  </div>
                  <h2 className="text-2xl font-black tracking-tight mb-3" style={{ color: "hsl(var(--nx-t1))" }}>
                    Аз китобҳо пурсед
                  </h2>
                  <p className="text-sm max-w-md mb-8" style={{ color: "hsl(var(--nx-t3))" }}>
                    Агар китобе интихоб накунед, AI тамоми китобхонаи нашршударо ҷустуҷӯ мекунад; вагарна танҳо аз китобҳои интихобшуда ҷавоб медиҳад ва саҳифаҳои аслиро нишон медиҳад
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex}
                        onClick={() => send(ex)}
                        className="text-left text-sm p-3.5 rounded-2xl transition-all"
                        style={{
                          border: "1px solid hsl(var(--nx-line))",
                          background: "hsl(var(--nx-overlay) / 0.5)",
                          color: "hsl(var(--nx-t2))",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "hsl(var(--nx-indigo) / 0.35)";
                          e.currentTarget.style.background = "hsl(var(--nx-indigo) / 0.06)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "hsl(var(--nx-line))";
                          e.currentTarget.style.background = "hsl(var(--nx-overlay) / 0.5)";
                        }}
                      >
                        💡 {ex}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-5 max-w-3xl mx-auto w-full">
                  {messages.map((m, i) => (
                    <ChatBubble key={i} msg={m} index={i} />
                  ))}

                  {loading && (
                    <div className="flex gap-3 justify-start">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--nx-grad-indigo)" }}>
                        <Sparkles className="h-4 w-4 text-white animate-pulse" />
                      </div>
                      <div
                        className="rounded-2xl px-5 py-3.5 min-w-[240px]"
                        style={{ background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))" }}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "hsl(var(--nx-indigo))", animationDelay: "0ms" }} />
                            <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "hsl(var(--nx-indigo))", animationDelay: "150ms" }} />
                            <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: "hsl(var(--nx-indigo))", animationDelay: "300ms" }} />
                          </div>
                          <span className="text-sm font-medium" style={{ color: "hsl(var(--nx-t3))" }}>{LOADING_STAGES[loadingStage]}</span>
                        </div>
                        <p className="text-[10.5px] mt-1.5" style={{ color: "hsl(var(--nx-t4))" }}>
                          {selectedBooks.size > 0 ? `дар ${selectedBooks.size} китоби интихобшуда` : "дар тамоми китобхона"}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </ScrollArea>
          <div className="relative p-4 border-t" style={{ borderColor: "hsl(var(--nx-line))", background: "hsl(var(--nx-base))" }}>
            <div className="max-w-3xl mx-auto relative">
              {selectedBookList.length > 0 && (
                selectedBookList.length > 6 ? (
                  <div className="flex items-center gap-1.5 mb-2.5">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold pl-2.5 pr-2 py-1 rounded-full"
                      style={{ background: "hsl(var(--nx-indigo) / 0.10)", color: "hsl(var(--nx-indigo))", border: "1px solid hsl(var(--nx-indigo) / 0.25)" }}
                    >
                      <BookOpen className="h-3 w-3" /> {selectedBookList.length} китоб интихобшуда
                      <button onClick={() => setSelectedBooks(new Set())} className="rounded-full hover:bg-black/5 p-0.5">
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5 mb-2.5 max-h-16 overflow-y-auto">
                    {selectedBookList.map((b: any) => (
                      <span
                        key={b.id}
                        className="inline-flex items-center gap-1 text-[11px] font-medium pl-2.5 pr-1.5 py-1 rounded-full"
                        style={{ background: "hsl(var(--nx-indigo) / 0.10)", color: "hsl(var(--nx-indigo))", border: "1px solid hsl(var(--nx-indigo) / 0.25)" }}
                      >
                        <span className="truncate max-w-[140px]">{b.title}</span>
                        <button onClick={() => toggleBook(b.id)} className="rounded-full hover:bg-black/5 p-0.5">
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )
              )}
              {isRecording && (
                <div className="absolute -top-7 right-6 text-[11px] font-bold text-rose-500 animate-pulse bg-rose-50 px-2 py-0.5 rounded-full shadow-sm border border-rose-100">
                  Сабт: {recordingTime}с
                </div>
              )}
              <div
                className="group flex items-end gap-2.5 rounded-[32px] p-2 pl-6 pr-2.5 transition-all duration-300"
                style={{ 
                  background: "hsl(var(--nx-bg))", 
                  border: "1px solid hsl(var(--nx-line))",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "#FBBF24";
                  e.currentTarget.style.boxShadow = "0 4px 16px rgba(251,191,36,0.1)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "hsl(var(--nx-line))";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Савол диҳед..."
                  className="resize-none border-0 shadow-none focus-visible:ring-0 bg-transparent min-h-[32px] max-h-32 text-[15px] flex-1 pt-2 outline-none mt-0.5 placeholder:text-[#94A3B8]"
                  style={{ color: "hsl(var(--nx-t1))" }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  disabled={loading || isTranscribing}
                />
                <div className="flex gap-1.5 shrink-0 mb-0.5">
                  <button
                    onClick={handleMicClick}
                    disabled={loading || isTranscribing}
                    className={cn(
                      "h-10 w-10 flex items-center justify-center rounded-full transition-all duration-300",
                      isRecording
                        ? "bg-rose-50 text-rose-500 animate-pulse"
                        : "bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700"
                    )}
                    title={isRecording ? "Қатъи сабт" : "Сабти овоз"}
                  >
                    {isTranscribing ? <Loader2 className="h-5 w-5 animate-spin" /> : isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                  <button
                    onClick={() => send()}
                    disabled={loading || isTranscribing || !input.trim()}
                    className={cn(
                      "h-10 w-10 flex items-center justify-center rounded-full transition-all duration-300",
                      input.trim() && !loading && !isTranscribing
                        ? "bg-indigo-50 text-indigo-500 hover:bg-indigo-100"
                        : "bg-slate-50 text-slate-300 cursor-not-allowed"
                    )}
                  >
                    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className={cn("h-5 w-5", input.trim() && !loading ? "ml-0.5" : "")} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Turns plain "[1]" / "[2]" markers the model writes into real markdown
// links to a per-citation anchor id, so ReactMarkdown's `a` renderer can
// turn them into clickable in-text badges (NotebookLM's signature
// click-a-citation-to-jump-to-its-source interaction) instead of static text.
function linkifyCitations(text: string, msgIndex: number): string {
  return text.replace(/\[(\d+)\]/g, (_match, n) => `[${n}](#cite-${msgIndex}-${n})`);
}

function scrollToCitation(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const prevBg = el.style.background;
  const prevBorder = el.style.borderColor;
  el.style.background = "hsl(var(--nx-indigo) / 0.22)";
  el.style.borderColor = "hsl(var(--nx-indigo) / 0.55)";
  window.setTimeout(() => {
    el.style.background = prevBg;
    el.style.borderColor = prevBorder;
  }, 1200);
}

function ChatBubble({ msg, index }: { msg: Msg; index: number }) {
  const isUser = msg.role === "user";
  return (
    <div className={cn("flex gap-3", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--nx-grad-indigo)" }}>
          <Sparkles className="h-4 w-4 text-white" />
        </div>
      )}
      <div
        className="max-w-[85%] rounded-2xl px-5 py-3"
        style={
          isUser
            ? { background: "var(--nx-grad-indigo)", color: "white", boxShadow: "0 2px 10px hsl(239 84% 55% / 0.25)" }
            : { background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))", boxShadow: "0 1px 4px hsl(220 20% 20% / 0.05)" }
        }
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed">{msg.content}</p>
        ) : (
          <div
            className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-inherit prose-strong:text-inherit"
            style={{ color: "hsl(var(--nx-t2))" }}
          >
            <ReactMarkdown
              remarkPlugins={[remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={{
                a: ({ href, children }) => {
                  if (href?.startsWith("#cite-")) {
                    return (
                      <button
                        type="button"
                        onClick={() => scrollToCitation(href.slice(1))}
                        className="inline-flex items-center justify-center align-super mx-0.5 h-4 min-w-4 px-1 rounded text-[10px] font-bold leading-none no-underline hover:brightness-110 transition-all"
                        style={{ background: "hsl(var(--nx-indigo))", color: "white" }}
                      >
                        {children}
                      </button>
                    );
                  }
                  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
                },
              }}
            >
              {msg.citations?.length ? linkifyCitations(msg.content, index) : msg.content}
            </ReactMarkdown>
          </div>
        )}

        {msg.citations && msg.citations.length > 0 && (
          <div className="mt-4 pt-4 border-t" style={{ borderColor: "hsl(var(--nx-line))" }}>
            <div className="flex items-center gap-1.5 mb-2.5">
              <span className="nx-badge nx-badge-indigo gap-1">
                <Quote className="h-2.5 w-2.5" /> {msg.citations.length} манбаъ
              </span>
            </div>
            <div className="space-y-1.5">
              {msg.citations.map((c, j) => (
                <div
                  key={j}
                  id={`cite-${index}-${j + 1}`}
                  className="text-xs rounded-xl px-3 py-2.5 transition-all cursor-default"
                  style={{ background: "hsl(var(--nx-indigo) / 0.08)", border: "1px solid hsl(var(--nx-indigo) / 0.20)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "hsl(var(--nx-indigo) / 0.12)";
                    e.currentTarget.style.borderColor = "hsl(var(--nx-indigo) / 0.35)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "hsl(var(--nx-indigo) / 0.08)";
                    e.currentTarget.style.borderColor = "hsl(var(--nx-indigo) / 0.20)";
                  }}
                >
                  <div className="flex items-center gap-1.5 font-semibold mb-1" style={{ color: "hsl(var(--nx-t1))" }}>
                    <span
                      className="inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-bold text-white"
                      style={{ background: "hsl(var(--nx-indigo))" }}
                    >
                      {j + 1}
                    </span>
                    <FileText className="h-3 w-3" style={{ color: "hsl(var(--nx-indigo))" }} />
                    <span className="truncate">{c.book_title}</span>
                    {c.page_number && (
                      <span className="font-medium ml-auto shrink-0" style={{ color: "hsl(var(--nx-indigo))" }}>
                        саҳ. {c.page_number}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 mb-1 text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>
                    <span className="truncate max-w-[150px]">{c.book_title}</span>
                    {c.chapter_title && <><span>→</span><span className="truncate max-w-[150px]">{c.chapter_title}</span></>}
                    {c.page_number && <><span>→</span><span>саҳ. {c.page_number}</span></>}
                    {c.source_name && (
                      <>
                        <span>→</span>
                        {c.source_url ? (
                          <a href={c.source_url} target="_blank" rel="noopener noreferrer" className="underline truncate max-w-[160px]">{c.source_name}</a>
                        ) : (
                          <span className="truncate max-w-[160px]">{c.source_name}</span>
                        )}
                      </>
                    )}
                    {c.file_url && (
                      <a
                        href={`${c.file_url}#page=${c.page_number ?? 1}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto underline font-semibold"
                        style={{ color: "hsl(var(--nx-indigo))" }}
                      >
                        Кушодани саҳифа
                      </a>
                    )}
                  </div>
                  <p className="leading-relaxed line-clamp-2" style={{ color: "hsl(var(--nx-t3))" }}>{c.excerpt}...</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
