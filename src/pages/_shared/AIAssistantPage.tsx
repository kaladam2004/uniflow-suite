import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Send, Loader2, User, Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { ensureFreshSession, SESSION_EXPIRED_MESSAGE } from "@/lib/aiChat";

interface Msg { role: "user" | "assistant"; content: string }

/**
 * Full-page AI Assistant. Reuses the same `ai-assistant` edge function as
 * the floating widget, but gives Dean/Vice Dean (or any role that routes
 * here) a dedicated workspace with conversation history.
 */
export default function AIAssistantPage() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { isRecording, recordingTime, startRecording, stopRecording, error: audioError } = useAudioRecorder();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (audioError) toast.error("Микрофон дастрас нест. Иҷозати микрофонро санҷед.");
  }, [audioError]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      if (!(await ensureFreshSession(supabase))) throw new Error(SESSION_EXPIRED_MESSAGE);
      const { data, error } = await supabase.functions.invoke("ai-assistant", { body: { messages: next } });
      if (error) {
        const ctx = (error as { context?: Response }).context;
        if (ctx?.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
        let msg = error.message;
        try {
          const body = ctx && typeof ctx.json === "function" ? await ctx.clone().json() : null;
          if (body?.error) msg = String(body.error);
        } catch { /* ignore */ }
        throw new Error(msg);
      }
      const reply = (data as any)?.reply ?? (data as any)?.message ?? t("ai.emptyReply", "Ҷавоб холӣ");
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (e: any) {
      setMessages([...next, { role: "assistant", content: `⚠️ ${e?.message ?? "Хатогӣ"}` }]);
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
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-4xl mx-auto">
      <div className="flex items-center gap-3 pb-6 border-b">
        <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight">AI Ёрдамчӣ</h1>
          <p className="text-sm text-muted-foreground">Таҳлил ва посух дар доираи ваколати шумо</p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto py-6 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-sm text-muted-foreground py-16">
            Саволи худро нависед — масалан «Донишҷӯёни дар хатари факултет чандтоянд?»
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
              m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
            )}>
              {m.role === "user" ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            </div>
            <div className={cn(
              "rounded-2xl px-4 py-3 max-w-[75%] text-sm whitespace-pre-wrap leading-relaxed",
              m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
            )}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-xl bg-muted flex items-center justify-center">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
            <div className="rounded-2xl px-4 py-3 bg-muted text-sm text-muted-foreground">Фикр карда истодаам…</div>
          </div>
        )}
      </div>

      <div className="relative border-t border-slate-200/60 bg-white pt-4 pb-6 px-4 shrink-0">
        <div className="max-w-4xl mx-auto">
          {isRecording && (
            <div className="absolute -top-7 right-6 text-[11px] font-bold text-rose-500 animate-pulse bg-rose-50 px-2 py-0.5 rounded-full shadow-sm border border-rose-100">
              Сабт: {recordingTime}с
            </div>
          )}
          <div className="group flex items-end gap-2.5 rounded-[32px] border border-slate-200 bg-white py-2.5 pl-6 pr-2.5 transition-all duration-300 focus-within:border-[#FBBF24] focus-within:shadow-[0_4px_16px_rgba(251,191,36,0.1)]">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder="Савол диҳед..."
              className="flex-1 resize-none bg-transparent text-[15px] outline-none leading-relaxed disabled:opacity-50 min-h-[24px] max-h-40 placeholder:text-[#94A3B8] text-slate-700 mt-1.5"
              disabled={loading || isTranscribing}
              rows={1}
            />
            <div className="flex gap-1.5 shrink-0">
              <Button
                onClick={handleMicClick}
                disabled={loading || isTranscribing}
                className={cn(
                  "h-11 w-11 rounded-full p-0 flex items-center justify-center transition-all duration-300 shadow-none border-0",
                  isRecording 
                    ? "bg-rose-50 hover:bg-rose-100 text-rose-500 animate-pulse" 
                    : "bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700"
                )}
                title={isRecording ? "Қатъи сабт" : "Сабти овоз"}
              >
                {isTranscribing ? <Loader2 className="h-5 w-5 animate-spin" /> : isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              <Button
                onClick={() => send()}
                disabled={loading || !input.trim()}
                className={cn(
                  "h-11 w-11 rounded-full p-0 flex items-center justify-center transition-all duration-300 shadow-none border-0",
                  input.trim() && !loading
                    ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-500"
                    : "bg-slate-50 text-slate-300 cursor-not-allowed"
                )}
              >
                <Send className={cn("h-5 w-5", input.trim() && !loading ? "ml-1" : "")} />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
