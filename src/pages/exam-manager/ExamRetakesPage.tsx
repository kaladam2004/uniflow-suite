import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  RotateCcw, Search, Filter, Calendar, Users, 
  BookOpen, ChevronRight, Sparkles, Layers, 
  ArrowUpRight, Info, AlertCircle, Clock
} from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";

const SESSION_LABELS: Record<string, string> = {
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_COLORS: Record<string, string> = {
  retake1: "bg-blue-500",
  retake2: "bg-amber-500",
  commission: "bg-rose-500",
};

export default function ExamRetakesPage() {
  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-retakes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, title, exam_date, session, group:groups(name), subject:subjects(name_tg)")
        .in("session", ["retake1", "retake2", "commission"])
        .order("exam_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const filteredExams = useMemo(() => {
    return (exams as any[]).filter(exam => {
      const matchesSearch = 
        `${exam.title} ${(exam.subject as any)?.name_tg} ${(exam.group as any)?.name}`
        .toLowerCase().includes(search.toLowerCase());
      
      const matchesSession = sessionFilter === "all" || exam.session === sessionFilter;

      return matchesSearch && matchesSession;
    });
  }, [exams, search, sessionFilter]);

  const counts = (exams as any[]).reduce(
    (acc: Record<string, number>, e) => {
      acc[e.session] = (acc[e.session] ?? 0) + 1;
      return acc;
    },
    {}
  );

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <RotateCcw className="h-3 w-3 mr-1" />
              Сессияҳои такрорӣ
            </div>
            <h1 className="premium-h1">Имтиҳонҳои қайта</h1>
            <p className="premium-subtitle">Идоракунии имтиҳонҳои такрорӣ ва комиссия барои донишҷӯёни қарздор.</p>
          </div>
          
          <div className="flex items-center gap-3 p-1.5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/40 shadow-sm shrink-0">
             <div className="flex items-center gap-2 px-4 py-2 bg-white/60 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500">
                <Clock className="h-3.5 w-3.5 text-rose-500" />
                Давраи ҷорӣ
             </div>
          </div>
        </div>

        {/* ── Stats ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
           {Object.entries(SESSION_LABELS).map(([key, label]) => (
              <div key={key} className="premium-card p-6 group hover:border-slate-200 transition-all relative overflow-hidden">
                 <div className={cn("absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 opacity-5 rounded-full", SESSION_COLORS[key])} />
                 <div className="relative z-10 flex flex-col">
                    <span className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">
                       {isLoading ? <Skeleton className="h-8 w-12" /> : counts[key] ?? 0}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">{label}</span>
                    <div className={cn("h-1 w-8 rounded-full mt-3", SESSION_COLORS[key])} />
                 </div>
              </div>
           ))}
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input 
                placeholder="Ҷустуҷӯи имтиҳон..."
                className="h-11 w-full pl-10 bg-white/60 border-none focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all rounded-xl text-sm font-medium"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           <div className="h-6 w-px bg-slate-200 hidden sm:block" />
           <Select value={sessionFilter} onValueChange={setSessionFilter}>
              <SelectTrigger className="h-11 w-full sm:w-52 bg-white/60 border-none rounded-xl font-bold text-xs">
                 <SelectValue placeholder="Ҳама навъҳо" />
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-2xl">
                 <SelectItem value="all" className="font-bold">Ҳама навъҳо</SelectItem>
                 {Object.entries(SESSION_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                 ))}
              </SelectContent>
           </Select>
        </div>

        {/* ── Data Table ────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-5 border-b bg-white/50 flex items-center justify-between">
              <h3 className="font-bold text-sm">Рӯйхати имтиҳонҳо ({filteredExams.length})</h3>
              <div className="flex items-center gap-2">
                 <span className="text-[10px] font-black uppercase tracking-tighter text-slate-400 italic">Навсозӣ шуд: имрӯз</span>
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Имтиҳон</th>
                       <th>Фан ва Гурӯҳ</th>
                       <th>Санаи гузаронидан</th>
                       <th>Навъи сессия</th>
                       <th className="text-right">Амал</th>
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 6 }).map((_, i) => (
                          <tr key={i}><td colSpan={5}><Skeleton className="h-14 w-full" /></td></tr>
                       ))
                    ) : filteredExams.length === 0 ? (
                       <tr><td colSpan={5} className="py-20 text-center text-muted-foreground italic">Имтиҳони такрорӣ ёфт нашуд</td></tr>
                    ) : (
                       filteredExams.map((exam) => (
                          <tr key={exam.id} className="group hover:bg-slate-50/50 transition-colors">
                             <td>
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 border border-slate-200 shrink-0">
                                      <BookOpen className="h-5 w-5" />
                                   </div>
                                   <div className="flex flex-col min-w-0">
                                      <span className="font-bold text-sm text-slate-800 truncate">
                                         {exam.title ?? "Бе ном"}
                                      </span>
                                      <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Имтиҳон</span>
                                   </div>
                                </div>
                             </td>
                             <td>
                                <div className="flex flex-col">
                                   <span className="text-xs font-bold text-slate-700">{(exam.subject as any)?.name_tg ?? "—"}</span>
                                   <div className="flex items-center gap-1.5 mt-0.5">
                                      <Users className="h-3 w-3 text-slate-300" />
                                      <span className="text-[10px] font-black text-primary uppercase tracking-tighter">{(exam.group as any)?.name ?? "—"}</span>
                                   </div>
                                </div>
                             </td>
                             <td>
                                <div className="flex items-center gap-2">
                                   <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                   <span className="text-xs font-medium text-slate-600 tabular-nums">
                                      {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy") : "—"}
                                   </span>
                                </div>
                             </td>
                             <td>
                                <SmartBadge 
                                  variant={exam.session === "commission" ? "rose" : exam.session === "retake2" ? "amber" : "indigo"} 
                                  className="text-[9px] uppercase px-2 font-black tracking-tight"
                                >
                                   {SESSION_LABELS[exam.session] ?? exam.session}
                                </SmartBadge>
                             </td>
                             <td className="text-right">
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                   <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-colors" />
                                </Button>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </div>

        {/* ── Help Note ─────────────────────────────────────── */}
        <div className="p-6 bg-rose-50 rounded-[32px] border border-rose-100/50 flex gap-4">
           <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-rose-500 shadow-sm shrink-0">
              <AlertCircle className="h-6 w-6" />
           </div>
           <div>
              <h4 className="font-black text-sm text-rose-900 uppercase tracking-widest mb-1">Диққати махсус</h4>
              <p className="text-xs text-rose-800/80 leading-relaxed font-medium">
                 Имтиҳонҳои қайта (такрорӣ ва комиссия) барои донишҷӯёне, ки дар сессияи асосӣ баҳои кофӣ нагирифтаанд, ташкил карда мешаванд. 
                 Лутфан санаҳо ва ҳайати комиссияро пеш аз оғоз санҷед.
              </p>
           </div>
        </div>

      </div>
    </div>
  );
}
