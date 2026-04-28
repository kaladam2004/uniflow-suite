import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageCircle, X, Send, Bot, Loader2, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { sendAIMessage, type ChatHistoryItem } from "@/lib/aiChat";

type Msg = { role: "user" | "bot"; text: string };

const ROLE_GREETINGS: Record<string, string> = {
  student:            "Салом! Ман ёрдамчии SMART UMS ҳастам. Ҷадвал, баҳоҳо, имтиҳон, вазифаҳо ва шартнома — ҳама чизро пурсед.",
  teacher:            "Салом! Дар бораи журнал, рейтинг, вазифаҳо, силлабус ва ҷадвал ёрдам карда метавонам.",
  parent:             "Салом! Маълумоти фарзандтонро — баҳоҳо, иштирок, имтиҳонҳо ва НБ пурсед.",
  curator:            "Салом! Маълумоти гурӯҳ, иштирок, шартномаҳо ва хавфҳои академиро пурсед.",
  dean:               "Салом! Оморҳои факулта, гурӯҳҳо, шартномаҳо ва иштирокро пурсед.",
  vice_dean:          "Салом! Ҷадвал, имтиҳонҳо, рейтингҳо ва шартномаҳоро идора кунед.",
  head_of_department: "Салом! Юкламаҳои муаллимон, силлабусҳо ва ҷадвали кафедраро пурсед.",
  registrar:          "Салом! Буйруқҳо, шартномаҳо ва сабти донишҷӯёнро пурсед.",
  librarian:          "Салом! Китобхона, китобҳо ва PDF-файлҳоро пурсед.",
  dormitory_manager:  "Салом! Дархостҳо, хонаҳо ва рӯйхати интизорро пурсед.",
  exam_manager:       "Салом! Имтиҳонҳо, натиҷаҳо ва иҷозати имтиҳонро пурсед.",
  test_center_admin:  "Салом! Тестҳои фаъол ва натиҷаҳоро пурсед.",
  rector:             "Салом! КПИ-ҳои донишгоҳ, таҳлилҳо ва иҷрои банақша пурсед.",
  academic_council:   "Салом! Нақшаҳои таҳсилотӣ, фанҳо ва кредитҳоро пурсед.",
  super_admin:        "Салом! Ҳама бахши система дастраси шумо аст. Чӣ пурсед?",
};

function greeting(role: string): string {
  return ROLE_GREETINGS[role] ?? ROLE_GREETINGS.super_admin;
}

export function KnowledgeAI() {
  const { t } = useTranslation();
  const { primaryRole } = useAuth();
  const role = primaryRole ?? "default";

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { role: "bot", text: greeting(role) },
  ]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  const historyForAPI = (): ChatHistoryItem[] =>
    messages
      .filter((m) => m.role !== "bot" || m !== messages[0])
      .map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }))
      .slice(-10);

  const handleSend = async () => {
    const userMsg = input.trim();
    if (!userMsg || isThinking) return;

    const newMessages: Msg[] = [...messages, { role: "user", text: userMsg }];
    setMessages(newMessages);
    setInput("");
    setIsThinking(true);

    try {
      const history: ChatHistoryItem[] = newMessages
        .slice(0, -1)
        .filter((m) => m !== messages[0])
        .map((m) => ({
          role: m.role === "user" ? "user" : "assistant",
          content: m.text,
        }))
        .slice(-10);

      const reply = await sendAIMessage(supabase, userMsg, role, history);
      setMessages((prev) => [...prev, { role: "bot", text: reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: err.message ?? t("ai.error", "Хатогӣ рӯй дод. Дубора кӯшиш кунед.") },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleReset = () => {
    setMessages([{ role: "bot", text: greeting(role) }]);
    setInput("");
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen && (
        <div className="mb-4 w-80 sm:w-96 transition-all duration-200">
          <Card className="shadow-2xl border-primary/20 overflow-hidden">
            <CardHeader className="bg-primary text-primary-foreground p-4 flex flex-row items-center justify-between space-y-0">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold">
                    {t("ai.title", "AI Ёрдамчӣ")}
                  </CardTitle>
                  <p className="text-[10px] opacity-80 uppercase tracking-widest">
                    SMART UMS
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-primary-foreground hover:bg-white/10"
                  onClick={handleReset}
                  title="Тоза кардан"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-primary-foreground hover:bg-white/10"
                  onClick={() => setIsOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <ScrollArea className="h-[350px] p-4" ref={scrollRef as any}>
                <div className="space-y-4">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                          m.role === "user"
                            ? "bg-primary text-primary-foreground rounded-tr-none"
                            : "bg-muted text-foreground rounded-tl-none"
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  ))}
                  {isThinking && (
                    <div className="flex justify-start">
                      <div className="bg-muted text-foreground rounded-2xl rounded-tl-none px-4 py-2.5 text-sm flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        <span className="text-muted-foreground text-xs">
                          {t("ai.thinking", "Фикр мекунам...")}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>

            <CardFooter className="p-3 border-t bg-muted/30">
              <div className="flex w-full items-center gap-2">
                <Input
                  placeholder={t("ai.placeholder", "Паёмтонро нависед...")}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  disabled={isThinking}
                  className="bg-background border-primary/10 focus-visible:ring-primary"
                />
                <Button
                  size="icon"
                  onClick={handleSend}
                  disabled={isThinking || !input.trim()}
                  className="shrink-0 bg-primary hover:bg-primary/90"
                >
                  {isThinking ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </div>
      )}

      <Button
        size="lg"
        className={`h-14 w-14 rounded-full shadow-lg transition-all duration-300 ${
          isOpen
            ? "bg-destructive hover:bg-destructive/90"
            : "bg-primary hover:bg-primary/90 hover:scale-110"
        }`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <MessageCircle className="h-6 w-6" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex rounded-full h-4 w-4 bg-accent" />
            </span>
          </>
        )}
      </Button>
    </div>
  );
}
