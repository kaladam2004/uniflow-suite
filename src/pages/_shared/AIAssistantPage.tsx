// AI Assistant — RBAC-scoped chat with analytics tools, CSV/PDF export.
// Premium/Apple-style redesign — Loop 2.
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Loader2,
  Send,
  Sparkles,
  Wrench,
  FileSpreadsheet,
  FileText,
  Trash2,
  ArrowDown,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { downloadCsv } from "@/lib/exportCsv";
import { downloadPdf } from "@/lib/exportPdf";
import { PremiumPage, PremiumCard } from "@/components/premium";
import { cn } from "@/lib/utils";

const TOOL_LABELS: Record<string, string> = {
  list_student_debtors: "Рӯйхати қарздорон",
  list_at_risk_students: "Донишҷӯёни хатарнок",
  list_failing_students: "Имтиҳон супоридан натавонистагон",
  faculty_performance_summary: "Натиҷаи факултетҳо",
  count_students_by_status: "Шумора аз рӯи статус",
};

interface ToolCall {
  name: string;
  args: any;
  result: { count?: number; rows?: any[]; error?: string };
}
interface Msg {
  role: "user" | "assistant";
  content: string;
  tool_calls?: ToolCall[];
}

const SUGGESTIONS = [
  { icon: "💰", label: "Қарздорон", text: "Рӯйхати донишҷӯёни қарздорро нишон деҳ" },
  { icon: "⚠️", label: "Хатарҳо", text: "Кадом донишҷӯён дар хатари баланд ҳастанд?" },
  { icon: "📉", label: "Нокомҳо", text: "Кадом донишҷӯён имтиҳонро супорида натавонистанд?" },
  { icon: "📊", label: "Муқоиса", text: "Натиҷаи факултетҳоро муқоиса кун" },
  { icon: "👥", label: "Статус", text: "Шумораи донишҷӯёнро аз рӯи статус нишон деҳ" },
];

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const send = async (override?: string) => {
    const q = (override ?? input).trim();
    if (!q || loading) return;
    const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { question: q, history },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setMessages([
        ...next,
        {
          role: "assistant",
          content: (data as any).answer ?? "",
          tool_calls: (data as any).tool_calls ?? [],
        },
      ]);
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
      setMessages([
        ...next,
        { role: "assistant", content: `❌ Хато: ${e.message ?? "Server error"}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = (call: ToolCall) => {
    if (!call.result?.rows?.length) return toast.info("Маълумот барои содирот нест");
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadCsv(`${call.name}_${ts}.csv`, call.result.rows);
    toast.success(`CSV содирот шуд: ${call.result.rows.length} сатр`);
  };

  const exportPdf = (call: ToolCall) => {
    if (!call.result?.rows?.length) return toast.info("Маълумот барои содирот нест");
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const title = TOOL_LABELS[call.name] ?? call.name;
    downloadPdf({
      filename: `${call.name}_${ts}.pdf`,
      title: `SMART UMS — ${title}`,
      subtitle: `Ҳисоботи AI Assistant  •  ${call.result.rows.length} сатр`,
      rows: call.result.rows as Record<string, unknown>[],
    });
    toast.success(`PDF тайёр шуд: ${call.result.rows.length} сатр`);
  };

  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  const clear = () => {
    if (messages.length === 0) return;
    setClearDialogOpen(true);
  };

  return (
    <>
    <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Сӯҳбатро тоза кунем?</AlertDialogTitle>
          <AlertDialogDescription>
            Ҳамаи паёмҳо нест мешаванд. Ин амал баргардонида намешавад.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Бекор кардан</AlertDialogCancel>
          <AlertDialogAction
            className="bg-rose-600 hover:bg-rose-700"
            onClick={() => { setMessages([]); setClearDialogOpen(false); }}
          >
            Тоза кардан
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <PremiumPage
      eyebrow="AI Ёрдамчӣ"
      title="Таҳлили зеҳнӣ ва ҳисоботҳо"
      subtitle="Аз AI пурсед — ҷавоб ҳамчун ҷадвал ва бо имкони зеркашӣ ба CSV ё PDF мегиред. Ҳамаи маълумот аз нақши шумо ва қоидаҳои амниятӣ муҳофизат шудааст."
      actions={
        messages.length > 0 && (
          <button onClick={clear} className="premium-btn-ghost text-rose-600 hover:bg-rose-50">
            <Trash2 className="h-3.5 w-3.5" /> Тоза кардан
          </button>
        )
      }
    >
      <PremiumCard padding="none" className="overflow-hidden flex flex-col h-[calc(100vh-260px)] min-h-[500px]">
        {/* Messages */}
        <div className="flex-1 relative min-h-0">
          <ScrollArea
            className="h-full px-6 py-6"
            ref={scrollRef as any}
            onScrollCapture={(e: any) => {
              const el = e.target;
              if (!el) return;
              const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
              setShowScrollBtn(!atBottom);
            }}
          >
            <div className="space-y-5 max-w-3xl mx-auto">
              {messages.length === 0 && (
                <div className="py-8">
                  <div className="flex flex-col items-center text-center mb-8">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center mb-4">
                      <Sparkles className="h-7 w-7 text-primary" />
                    </div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 mb-2">
                      Чӣ медонед мехоҳед?
                    </h2>
                    <p className="text-sm text-slate-500 max-w-md">
                      Дар бораи донишҷӯён, факултетҳо, қарздорон, имтиҳонҳо ва натиҷаҳои таҳсил пурсед
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s.text}
                        onClick={() => send(s.text)}
                        className="group flex items-start gap-3 p-4 text-left rounded-2xl border border-slate-100 bg-white hover:border-primary/30 hover:bg-primary/[0.02] transition-all"
                      >
                        <span className="text-xl shrink-0 mt-0.5">{s.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                            {s.label}
                          </div>
                          <div className="text-sm text-slate-700 group-hover:text-slate-900 line-clamp-2">
                            {s.text}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <MessageBubble key={i} msg={m} onCsv={exportCsv} onPdf={exportPdf} />
              ))}

              {loading && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl px-5 py-3 flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-slate-500">AI таҳлил мекунад...</span>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </ScrollArea>

          {showScrollBtn && (
            <button
              onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="absolute bottom-4 right-6 w-9 h-9 rounded-full bg-white border border-slate-200 shadow-lg flex items-center justify-center text-slate-600 hover:bg-slate-50"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-slate-100 px-6 py-4 bg-gradient-to-b from-white to-slate-50/50">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2 bg-white rounded-2xl border border-slate-200 focus-within:border-primary/40 focus-within:ring-4 focus-within:ring-primary/5 transition-all p-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Саволатонро нависед... (тоҷикӣ / русӣ / english)"
                rows={1}
                className="resize-none border-0 shadow-none focus-visible:ring-0 min-h-[40px] max-h-32 px-3 py-2 text-sm"
                disabled={loading}
              />
              <button
                onClick={() => send()}
                disabled={loading || !input.trim()}
                className="premium-btn-primary h-9 px-4 shrink-0"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-2 text-center">
              AI метавонад хато кунад. Ҳамаи дархостҳо тавассути RLS амнгардонида мешаванд.
            </p>
          </div>
        </div>
      </PremiumCard>
    </PremiumPage>
    </>
  );
}

/** Convert "📄 filename.pdf" or "filename.csv" patterns in AI text into
 *  special markdown links so ReactMarkdown can render them as download buttons. */
function injectFileLinks(content: string): string {
  return content.replace(
    /(?:📄\s*)?([\w\-А-Яа-яёЁҒғҶҷҚқӢӣӮӯҲҳ]+\.(pdf|csv))/gi,
    (_match, filename, ext) =>
      `[📄 ${filename}](download://${ext}/${encodeURIComponent(filename)})`,
  );
}

function MessageBubble({
  msg,
  onCsv,
  onPdf,
}: {
  msg: Msg;
  onCsv: (c: ToolCall) => void;
  onPdf: (c: ToolCall) => void;
}) {
  const isUser = msg.role === "user";

  // Pre-process content so file mentions become clickable links
  const processedContent = useMemo(
    () => (isUser ? msg.content : injectFileLinks(msg.content || "_..._")),
    [isUser, msg.content],
  );

  // Click handler for download:// links embedded in markdown
  const handleDownloadLink = useCallback(
    (href: string) => {
      const m = href.match(/^download:\/\/(\w+)\//);
      if (!m) return;
      const ext = m[1]; // "pdf" or "csv"
      // Use the first tool_call with rows, or the first one available
      const call = msg.tool_calls?.find((tc) => tc.result?.rows?.length);
      if (!call) {
        toast.info("Маълумот барои зеркашӣ мавҷуд нест");
        return;
      }
      if (ext === "pdf") onPdf(call);
      else onCsv(call);
    },
    [msg.tool_calls, onCsv, onPdf],
  );

  // Custom ReactMarkdown components — intercept download:// links
  const markdownComponents = useMemo(
    () => ({
      a: ({ href, children }: { href?: string; children?: React.ReactNode }) => {
        if (href?.startsWith("download://")) {
          return (
            <button
              type="button"
              onClick={() => handleDownloadLink(href)}
              className="inline-flex items-center gap-1 text-primary font-semibold underline decoration-primary/40 hover:decoration-primary transition-colors cursor-pointer"
              title="Зеркашӣ кардан"
            >
              {children}
              <Download className="h-3 w-3 shrink-0" />
            </button>
          );
        }
        return (
          <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline">
            {children}
          </a>
        );
      },
    }),
    [handleDownloadLink],
  );

  return (
    <div className={cn("flex gap-3", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shrink-0 shadow-sm shadow-primary/20">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
      )}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-5 py-3",
          isUser
            ? "bg-gradient-to-br from-primary to-primary/90 text-white shadow-md shadow-primary/20"
            : "bg-white border border-slate-100 shadow-sm",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed">{msg.content}</p>
        ) : (
          <div className="prose prose-sm max-w-none prose-slate prose-table:text-xs prose-th:bg-slate-50 prose-th:px-2 prose-th:py-1.5 prose-th:text-left prose-th:font-semibold prose-td:px-2 prose-td:py-1.5 prose-td:border-slate-100 prose-table:rounded-lg prose-table:overflow-hidden">
            <ReactMarkdown components={markdownComponents as any}>{processedContent}</ReactMarkdown>
          </div>
        )}

        {msg.tool_calls && msg.tool_calls.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
            {msg.tool_calls.map((tc, j) => (
              <div
                key={j}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/80 px-3 py-2 border border-slate-100"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Wrench className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-700 truncate">
                    {TOOL_LABELS[tc.name] ?? tc.name}
                  </span>
                  {tc.result?.count !== undefined && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                      {tc.result.count} сатр
                    </span>
                  )}
                  {tc.result?.error && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 shrink-0">
                      {tc.result.error}
                    </span>
                  )}
                </div>
                {tc.result?.rows && tc.result.rows.length > 0 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onCsv(tc)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 transition-colors"
                      title="Содирот ба CSV (Excel)"
                    >
                      <FileSpreadsheet className="h-3 w-3" />
                      CSV
                    </button>
                    <button
                      onClick={() => onPdf(tc)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 transition-colors"
                      title="Содирот ба PDF"
                    >
                      <FileText className="h-3 w-3" />
                      PDF
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
