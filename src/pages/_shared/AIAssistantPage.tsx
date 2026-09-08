import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Send, Loader2, User, Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";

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
      const { data, error } = await supabase.functions.invoke("ai-assistant", { body: { messages: next } });
      if (error) {
        const ctx = (error as { context?: Response }).context;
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

      <div className="border-t pt-4 flex gap-2 relative">
        {isRecording && (
          <div className="absolute -top-6 right-2 text-xs font-semibold text-destructive animate-pulse">
            Сабт: {recordingTime}с
          </div>
        )}
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder="Саволи худро нависед…"
          className="min-h-[52px] max-h-40 resize-none rounded-2xl"
          disabled={loading || isTranscribing}
        />
        <Button
          onClick={handleMicClick}
          variant={isRecording ? "destructive" : "secondary"}
          disabled={loading || isTranscribing}
          className={cn("h-[52px] w-[52px] rounded-2xl p-0", isRecording && "animate-pulse")}
          title={isRecording ? "Қатъи сабт" : "Сабти овоз"}
        >
          {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <Button onClick={() => void send()} disabled={loading || isTranscribing || !input.trim()} className="h-[52px] px-5 rounded-2xl">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
