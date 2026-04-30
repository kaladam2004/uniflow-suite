import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Send, BookOpen, Sparkles, FileText, Quote } from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";

interface Citation {
  book_id: string;
  book_title: string;
  book_author: string | null;
  page_number: number | null;
  chunk_index: number;
  excerpt: string;
}

interface Msg {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}

export default function LibraryAIChatPage() {
  const [selectedBooks, setSelectedBooks] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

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

  const send = async () => {
    const q = input.trim();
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
          history: messages.slice(-6).map(m => ({ role: m.role, content: m.content })),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setMessages([...next, { role: "assistant", content: data.answer, citations: data.citations }]);
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
      setMessages([...next, { role: "assistant", content: `Хато: ${e.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleBook = (id: string) => {
    setSelectedBooks(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 p-4 h-[calc(100vh-100px)]">
      {/* Sidebar: book selector */}
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4" /> Китобҳои дастрас
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {selectedBooks.size === 0 ? "Ҳама китобҳо" : `${selectedBooks.size} китоб интихоб шуд`}
          </p>
        </CardHeader>
        <ScrollArea className="flex-1">
          <CardContent className="space-y-1.5">
            {booksLoading ? (
              [1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)
            ) : !books?.length ? (
              <p className="text-xs text-muted-foreground text-center py-8">Китоб мавҷуд нест</p>
            ) : (
              books.map((b: any) => (
                <label key={b.id} className="flex items-start gap-2 rounded-md p-2 hover:bg-muted cursor-pointer">
                  <Checkbox checked={selectedBooks.has(b.id)} onCheckedChange={() => toggleBook(b.id)} className="mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium leading-tight truncate">{b.title}</div>
                    {b.author && <div className="text-xs text-muted-foreground truncate">{b.author}</div>}
                    <div className="text-[10px] text-muted-foreground uppercase mt-0.5">{b.language} • {b.chunks_count}</div>
                  </div>
                </label>
              ))
            )}
          </CardContent>
        </ScrollArea>
        {selectedBooks.size > 0 && (
          <div className="p-2 border-t">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setSelectedBooks(new Set())}>Тоза кардан</Button>
          </div>
        )}
      </Card>

      {/* Chat */}
      <Card className="flex flex-col overflow-hidden">
        <CardHeader className="border-b py-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> AI Чат бо китобхона
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Ҷавобҳо танҳо аз китобхона мегиранд бо нишон додани манбаъ
          </p>
        </CardHeader>
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Саволи худро дар бораи китобҳо бипурсед</p>
                <div className="mt-4 space-y-1.5 max-w-md mx-auto text-left">
                  {[
                    "Усулҳои ададӣ чист?",
                    "Интерполятсияи Лагранж чӣ гуна кор мекунад?",
                    "Тарзи ҳалли СЛАУ бо Гаусс",
                  ].map(ex => (
                    <button key={ex} onClick={() => setInput(ex)} className="block w-full text-left text-xs px-3 py-2 rounded-md bg-muted hover:bg-muted/70">
                      💡 {ex}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border/50 space-y-1.5">
                      <div className="text-[10px] uppercase font-semibold opacity-70 flex items-center gap-1">
                        <Quote className="h-3 w-3" /> Манбаъҳо ({m.citations.length})
                      </div>
                      {m.citations.map((c, j) => (
                        <div key={j} className="text-xs bg-background/50 rounded px-2 py-1.5">
                          <div className="font-medium flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px] px-1 py-0">[{j + 1}]</Badge>
                            <FileText className="h-3 w-3" />
                            {c.book_title}
                            {c.page_number && <span className="text-muted-foreground">саҳ. {c.page_number}</span>}
                          </div>
                          <p className="text-muted-foreground line-clamp-2 mt-0.5">{c.excerpt}...</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-2xl px-4 py-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Дар китобҳо ҷустуҷӯ...
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        <div className="border-t p-3 flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Саволи худро бипурсед..."
            className="min-h-[44px] resize-none"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <Button onClick={send} disabled={loading || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
