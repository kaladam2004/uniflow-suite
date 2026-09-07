// Library AI Chat — NEXUS (dark student design system).
// NotebookLM-style: select books → ask questions → answers with citations.
import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Loader2, Send, BookOpen, Sparkles, FileText, Quote, X, Search,
} from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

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

export default function LibraryAIChatPage() {
  const [selectedBooks, setSelectedBooks] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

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

  return (
    <div className="space-y-5 max-w-6xl">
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
            Аз китобҳои интихобшуда пурсед — AI бо нишон додани манбаъ ва саҳифа ҷавоб медиҳад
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
              <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--nx-t4))" }}>
                {selectedBooks.size === 0 ? "Ҳама" : `${selectedBooks.size} интихоб`}
              </span>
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
          {selectedBooks.size > 0 && (
            <div className="p-3 border-t" style={{ borderColor: "hsl(var(--nx-line))" }}>
              <button
                onClick={() => setSelectedBooks(new Set())}
                className="nx-btn-ghost w-full justify-center"
              >
                <X className="h-3.5 w-3.5" /> Тоза кардан ({selectedBooks.size})
              </button>
            </div>
          )}
        </div>

        {/* Chat */}
        <div className="nx-card overflow-hidden flex flex-col">
          <ScrollArea className="flex-1">
            <div className="p-6 space-y-5 max-w-3xl mx-auto">
              {messages.length === 0 && (
                <div className="py-8">
                  <div className="flex flex-col items-center text-center mb-8">
                    <div className="w-16 h-16 rounded-2xl nx-accent-amber flex items-center justify-center mb-4">
                      <Sparkles className="h-7 w-7" />
                    </div>
                    <h2 className="text-xl font-bold tracking-tight mb-2" style={{ color: "hsl(var(--nx-t1))" }}>
                      Аз китобҳо пурсед
                    </h2>
                    <p className="text-sm max-w-md" style={{ color: "hsl(var(--nx-t3))" }}>
                      AI танҳо аз китобҳои интихобшуда ҷавоб медиҳад ва саҳифаҳои аслиро нишон медиҳад
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex}
                        onClick={() => send(ex)}
                        className="text-left text-sm p-3 rounded-xl transition-all"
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
              )}

              {messages.map((m, i) => (
                <ChatBubble key={i} msg={m} />
              ))}

              {loading && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--nx-grad-indigo)" }}>
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  <div
                    className="rounded-2xl px-5 py-3 flex items-center gap-2"
                    style={{ background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))" }}
                  >
                    <Loader2 className="h-4 w-4 animate-spin" style={{ color: "hsl(var(--nx-indigo))" }} />
                    <span className="text-sm" style={{ color: "hsl(var(--nx-t3))" }}>Дар китобҳо ҷустуҷӯ...</span>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </ScrollArea>
          <div className="p-4 border-t" style={{ borderColor: "hsl(var(--nx-line))" }}>
            <div
              className="max-w-3xl mx-auto flex items-end gap-2 rounded-2xl p-2 transition-all"
              style={{ background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))" }}
            >
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  selectedBooks.size > 0
                    ? `Аз ${selectedBooks.size} китоб пурсед...`
                    : "Аз ҳамаи китобхона пурсед..."
                }
                className="resize-none border-0 shadow-none focus-visible:ring-0 bg-transparent min-h-[40px] max-h-32 text-sm"
                style={{ color: "hsl(var(--nx-t1))" }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button
                onClick={() => send()}
                disabled={loading || !input.trim()}
                className="nx-btn-primary h-9 px-4 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChatBubble({ msg }: { msg: Msg }) {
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
            : { background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))" }
        }
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed">{msg.content}</p>
        ) : (
          <div
            className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-inherit prose-strong:text-inherit"
            style={{ color: "hsl(var(--nx-t2))" }}
          >
            <ReactMarkdown>{msg.content}</ReactMarkdown>
          </div>
        )}

        {msg.citations && msg.citations.length > 0 && (
          <div className="mt-4 pt-4 border-t" style={{ borderColor: "hsl(var(--nx-line))" }}>
            <div
              className="text-[10px] uppercase font-bold tracking-widest flex items-center gap-1.5 mb-2"
              style={{ color: "hsl(var(--nx-t4))" }}
            >
              <Quote className="h-3 w-3" /> Манбаъҳо ({msg.citations.length})
            </div>
            <div className="space-y-1.5">
              {msg.citations.map((c, j) => (
                <div
                  key={j}
                  className="text-xs rounded-xl px-3 py-2"
                  style={{ background: "hsl(var(--nx-indigo) / 0.08)", border: "1px solid hsl(var(--nx-indigo) / 0.20)" }}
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
