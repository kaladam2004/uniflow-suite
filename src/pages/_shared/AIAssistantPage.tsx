// AI Assistant — RBAC-scoped chat that can call analytics tools and export CSV
import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Send, Sparkles, Wrench, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { downloadCsv } from "@/lib/exportCsv";
import { downloadPdf } from "@/lib/exportPdf";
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

const SUGGESTIONS_TG = [
  "Рӯйхати донишҷӯёни қарздорро нишон деҳ",
  "Кадом донишҷӯён дар хатари баланд ҳастанд?",
  "Кадом донишҷӯён имтиҳонро супорида натавонистанд?",
  "Натиҷаи факултетҳоро муқоиса кун",
  "Шумораи донишҷӯёнро аз рӯи статус нишон деҳ",
];

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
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
      setMessages([...next, { role: "assistant", content: `❌ Хато: ${e.message ?? "Server error"}` }]);
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = (call: ToolCall) => {
    if (!call.result?.rows?.length) {
      toast.info("Маълумот барои содирот нест");
      return;
    }
    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    downloadCsv(`${call.name}_${ts}.csv`, call.result.rows);
    toast.success(`CSV содирот шуд: ${call.result.rows.length} сатр`);
  };

  const exportPdf = (call: ToolCall) => {
    if (!call.result?.rows?.length) {
      toast.info("Маълумот барои содирот нест");
      return;
    }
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

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] bg-white/40 rounded-3xl border border-white shadow-xl overflow-hidden">
      {/* Header */}
      <div className="px-8 py-5 border-b border-slate-100 flex items-center gap-3 bg-gradient-to-r from-indigo-50/60 to-white">
        <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/30">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-black tracking-tight">AI Assistant</h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Ҳисобот ва таҳлил аз рӯи нақши шумо</p>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 px-6 py-6" ref={scrollRef as any}>
        <div className="space-y-6 max-w-4xl mx-auto">
          {messages.length === 0 && (
            <Card className="p-6 bg-indigo-50/30 border-indigo-100">
              <p className="font-bold text-slate-700 mb-3">Намунаҳои савол:</p>
              <div className="grid gap-2">
                {SUGGESTIONS_TG.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-left px-4 py-2.5 rounded-xl bg-white border border-slate-100 hover:border-indigo-300 hover:bg-indigo-50/50 text-sm font-medium transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </Card>
          )}

          {messages.map((m, i) => (
            <div key={i} className={cn("flex gap-3", m.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cn(
                "max-w-[85%] rounded-2xl px-5 py-3",
                m.role === "user" ? "bg-indigo-600 text-white" : "bg-white border border-slate-100 shadow-sm"
              )}>
                {m.role === "assistant" ? (
                  <div className="prose prose-sm max-w-none prose-slate prose-table:text-xs prose-th:bg-slate-50 prose-th:px-2 prose-th:py-1 prose-td:px-2 prose-td:py-1">
                    <ReactMarkdown>{m.content || "_..._"}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm font-medium">{m.content}</p>
                )}

                {/* Tool calls + export */}
                {m.tool_calls && m.tool_calls.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                    {m.tool_calls.map((tc, j) => (
                      <div key={j} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Wrench className="h-3 w-3" />
                          <span className="font-mono">{tc.name}</span>
                          {tc.result?.count !== undefined && (
                            <Badge variant="secondary" className="h-5 text-[10px]">
                              {tc.result.count} сатр
                            </Badge>
                          )}
                          {tc.result?.error && (
                            <Badge variant="destructive" className="h-5 text-[10px]">{tc.result.error}</Badge>
                          )}
                        </div>
                        {tc.result?.rows && tc.result.rows.length > 0 && (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-emerald-700 hover:bg-emerald-50"
                              onClick={() => exportCsv(tc)}
                              title="Содирот ба CSV (Excel)"
                            >
                              <FileSpreadsheet className="h-3 w-3 mr-1" />
                              CSV
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-rose-700 hover:bg-rose-50"
                              onClick={() => exportPdf(tc)}
                              title="Содирот ба PDF"
                            >
                              <FileText className="h-3 w-3 mr-1" />
                              PDF
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="bg-white border border-slate-100 rounded-2xl px-5 py-3 shadow-sm flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span className="text-sm text-slate-500">AI таҳлил мекунад...</span>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="border-t border-slate-100 px-6 py-4 bg-white/60 backdrop-blur">
        <div className="max-w-4xl mx-auto flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
            }}
            placeholder="Саволатонро нависед... (тоҷикӣ / русӣ / english)"
            rows={2}
            className="resize-none rounded-2xl"
            disabled={loading}
          />
          <Button onClick={() => send()} disabled={loading || !input.trim()} className="h-auto px-5 bg-indigo-600 hover:bg-indigo-700 rounded-2xl">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
        <p className="text-[10px] text-slate-400 mt-2 max-w-4xl mx-auto">
          AI танҳо ба маълумоти ба нақши шумо иҷозатдодашуда дастрасӣ дорад. Ҳамаи дархостҳо тавассути RLS амнгардонида мешаванд.
        </p>
      </div>
    </div>
  );
}
