import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageCircle, X, Send, Bot } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

type Msg = { role: "bot" | "user"; text: string };

const ROLE_GREETINGS: Record<string, string> = {
  student:           "Салом! Ман ёрдамчии SMART UMS ҳастам. Ҷадвал, баҳоҳо, имтиҳон, вазифаҳо ва шартнома — ҳама чизро пурсед.",
  teacher:           "Салом! Дар бораи журнал, рейтинг, вазифаҳо, силлабус ва ҷадвал ёрдам карда метавонам.",
  parent:            "Салом! Маълумоти фарзандтонро — баҳоҳо, иштирок, имтиҳонҳо ва НБ пурсед.",
  curator:           "Салом! Маълумоти гурӯҳ, иштирок, шартномаҳо ва хавфҳои академиро пурсед.",
  dean:              "Салом! Оморҳои факулта, гурӯҳҳо, шартномаҳо ва иштирокро пурсед.",
  vice_dean:         "Салом! Ҷадвал, имтиҳонҳо, рейтингҳо ва шартномаҳоро идора кунед.",
  head_of_department:"Салом! Юкламаҳои муаллимон, силлабусҳо ва ҷадвали кафедраро пурсед.",
  registrar:         "Салом! Буйруқҳо, шартномаҳо ва сабти донишҷӯёнро пурсед.",
  librarian:         "Салом! Китобхона, китобҳо ва PDF-файлҳоро пурсед.",
  dormitory_manager: "Салом! Дархостҳо, хонаҳо ва рӯйхати интизорро пурсед.",
  exam_manager:      "Салом! Имтиҳонҳо, натиҷаҳо ва иҷозати имтиҳонро пурсед.",
  test_center_admin: "Салом! Тестҳои фаъол ва натиҷаҳоро пурсед.",
  rector:            "Салом! КПИ-ҳои донишгоҳ, таҳлилҳо ва иҷрои банақша пурсед.",
  academic_council:  "Салом! Нақшаҳои таҳсилотӣ, фанҳо ва кредитҳоро пурсед.",
  super_admin:       "Салом! Ҳама бахши система дастраси шумо аст. Чӣ пурсед?",
};

const ROLE_KNOWLEDGE: Record<string, string[]> = {
  student: [
    "Ҷадвали дарсиро дар табби «Ҷадвал» дар профили донишҷӯ мебинед.",
    "Баҳоҳои семестрии шумо дар табби «Рейтинг» нишон дода мешаванд.",
    "Натиҷаҳои ниҳоии имтиҳон дар табби «Натиҷаҳо» мавҷуданд.",
    "Вазифаҳои хонагӣ дар табби «Вазифа» мавҷуданд.",
    "Ҳолати шартномаи таҳсилотиро дар табби «Шартнома» мебинед.",
    "Иштироки шумо дар табби «Иштирок» нишон дода мешавад.",
    "Агар ғайбатҳои шумо аз меъёр зиёд бошанд, НБ эълон мешавад.",
    "Барои дархости хобгоҳ ба саҳифаи «Хобгоҳ» муроҷиат кунед.",
    "Силлабусҳои фанҳоятон дар табби «Силлабус» дастрасанд.",
  ],
  teacher: [
    "Журналро аз саҳифаи «Электронный журнал» боз кунед.",
    "Рейтинг (R1, R2) танҳо дар давраи фаъоли рейтинг ворид карда мешавад.",
    "Вазифаҳои хонагиро дар саҳифаи «Вазифаҳо» нашр кунед.",
    "Силлабусро дар саҳифаи «Силлабусҳо» эҷод карда, ба тасдиқ бифиристед.",
    "Ҷадвали дарсии шумо дар саҳифаи «Ҷадвал» мавҷуд аст.",
    "Натиҷаҳои имтиҳонҳоро дар саҳифаи «Имтиҳонҳо» мебинед.",
    "Барои илова кардани тест ба маркази тест муроҷиат кунед.",
  ],
  parent: [
    "Баҳоҳои фарзандтон дар портали волидайн мавҷуданд.",
    "Иштироки фарзандтон дар дарсҳо нишон дода мешавад.",
    "Дар сурати эълони НБ ба шумо огоҳинома мефиристад.",
    "Натиҷаҳои ниҳоии имтиҳон ва рейтингҳоро мебинед.",
    "Ҳолати иҷозати имтиҳон ба шартнома вобаста аст.",
  ],
  curator: [
    "Дар «Панели куратор» ҳолати гурӯҳатонро мебинед.",
    "Иштирок, НБ ва рейтингҳои донишҷӯёни гурӯҳатон дастраси шумост.",
    "Барои фиристодани огоҳинома ба волидайн — тугмаи «Хабардор кардан»-ро истифода баред.",
    "Ҳолати шартномаи ҳар донишҷӯ дар панели куратор нишон дода мешавад.",
    "Донишҷӯёни хавфнок тавассути системаи AI ошкор карда мешаванд.",
  ],
  default: [
    "Ба саҳифаи марбут аз менюи тарафи чап гузаред.",
    "Барои ёрдам ба маъмур муроҷиат кунед.",
    "SMART UMS системаи идоракунии донишгоҳ барои 15 нақш мебошад.",
  ],
};

function getAnswer(role: string, question: string): string {
  const q = question.toLowerCase();
  const kb = ROLE_KNOWLEDGE[role] ?? ROLE_KNOWLEDGE.default;

  const keywords: [string[], number][] = [
    [["ҷадвал", "jadval", "расписание", "дарс"], 0],
    [["баҳо", "рейтинг", "rating", "балл", "r1", "r2"], 1],
    [["имтиҳон", "exam", "натиҷа", "result"], 2],
    [["вазифа", "homework", "топшириқ"], 3],
    [["шартнома", "контракт", "contract"], 4],
    [["иштирок", "ғайбат", "attendance"], 5],
    [["нб", "nb", "блок"], 6],
    [["хобгоҳ", "dorm", "общежитие"], 7],
    [["силлабус", "syllabus"], 8],
  ];

  for (const [words, idx] of keywords) {
    if (words.some(w => q.includes(w)) && kb[idx]) {
      return kb[idx];
    }
  }

  return kb[kb.length - 1] ?? "Маълумот ёфт нашуд. Лутфан дақиқтар пурсед.";
}

export function KnowledgeAI() {
  const { primaryRole } = useAuth();
  const role = primaryRole ?? "default";

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { role: "bot", text: ROLE_GREETINGS[role] ?? ROLE_GREETINGS.super_admin },
  ]);
  const [input, setInput] = useState("");

  const handleSend = () => {
    if (!input.trim()) return;
    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setInput("");
    setTimeout(() => {
      setMessages(prev => [...prev, { role: "bot", text: getAnswer(role, userMsg) }]);
    }, 600);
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
                  <CardTitle className="text-sm font-bold">Knowledge AI</CardTitle>
                  <p className="text-[10px] opacity-80 uppercase tracking-widest">SMART UMS</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-primary-foreground hover:bg-white/10"
                onClick={() => setIsOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[350px] p-4">
                <div className="space-y-4">
                  {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                        m.role === "user"
                          ? "bg-primary text-primary-foreground rounded-tr-none"
                          : "bg-muted text-foreground rounded-tl-none"
                      }`}>
                        {m.text}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
            <CardFooter className="p-3 border-t bg-muted/30">
              <div className="flex w-full items-center gap-2">
                <Input
                  placeholder="Савол диҳед..."
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSend()}
                  className="bg-background border-primary/10 focus-visible:ring-primary"
                />
                <Button size="icon" onClick={handleSend} className="shrink-0 bg-primary hover:bg-primary/90">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardFooter>
          </Card>
        </div>
      )}

      <Button
        size="lg"
        className={`h-14 w-14 rounded-full shadow-lg transition-all duration-300 ${
          isOpen ? "bg-destructive hover:bg-destructive/90 rotate-90" : "bg-primary hover:bg-primary/90 hover:scale-110"
        }`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {!isOpen && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-accent" />
          </span>
        )}
      </Button>
    </div>
  );
}
