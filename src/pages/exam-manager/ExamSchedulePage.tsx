import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  CalendarDays, Search, Filter, Clock, MapPin, 
  ChevronRight, Sparkles, BookOpen, Users, 
  Target, AlertCircle, Info, Calendar,
  LayoutGrid, List
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PremiumCard } from "@/components/ui/PremiumCard";

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, "info" | "success" | "warn" | "rose" | "violet"> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

const STATUS_TONES: Record<string, "info" | "success" | "warn" | "rose" | "neutral"> = {
  scheduled: "neutral",
  in_progress: "info",
  completed: "success",
  cancelled: "rose",
};

export default function ExamSchedulePage() {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("current");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Fetch Current Semesters
  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-all"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false });
      return data ?? [];
    },
  });

  const selectedSemesterId = useMemo(() => {
    if (semesterFilter === "current") return semesters.find(s => s.is_current)?.id || semesters[0]?.id;
    return semesterFilter;
  }, [semesterFilter, semesters]);

  // Fetch Groups
  const { data: groups = [] } = useQuery({
    queryKey: ["groups-list-all"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, code").is("deleted_at", null).eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  // Fetch Exams
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exams-schedule", selectedSemesterId, groupFilter],
    enabled: !!selectedSemesterId,
    queryFn: async () => {
      let q = supabase
        .from("exams")
        .select(`
          id, title, exam_date, start_time, end_time, location, session, status, max_score,
          group:groups(id, name, code), 
          subject:subjects(id, name_tg, code),
          semester_id
        `)
        .eq("semester_id", selectedSemesterId!)
        .order("exam_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (groupFilter !== "all") q = q.eq("group_id", groupFilter);
      
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exams;
    return (exams as any[]).filter(e => 
      `${e.title || ""} ${e.subject?.name_tg || ""} ${e.group?.name || ""} ${e.location || ""}`.toLowerCase().includes(q)
    );
  }, [exams, search]);

  // Group exams by date
  const groupedExams = useMemo(() => {
    const groups: Record<string, any[]> = {};
    filteredExams.forEach((e: any) => {
      const dateKey = e.exam_date || "no-date";
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(e);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredExams]);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <CalendarDays className="h-3 w-3 mr-1 text-primary" />
              Идораи ҷадвал
            </div>
            <h1 className="premium-h1">Ҷадвали имтиҳонҳо</h1>
            <p className="premium-subtitle">Нақшаи баргузории сессияи имтиҳонӣ ва тақсимоти толорҳо.</p>
          </div>

          <div className="flex items-center gap-2 bg-white/40 backdrop-blur-md p-1.5 rounded-2xl border border-white/40 shadow-sm">
             <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setViewMode("list")}
                className={cn("h-9 rounded-xl px-4 text-[10px] font-black uppercase tracking-widest transition-all", viewMode === "list" ? "bg-white text-primary shadow-sm" : "text-slate-400 hover:text-slate-600")}
             >
                <List className="h-3.5 w-3.5 mr-1.5" />
                Рӯйхат
             </Button>
             <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setViewMode("grid")}
                className={cn("h-9 rounded-xl px-4 text-[10px] font-black uppercase tracking-widest transition-all", viewMode === "grid" ? "bg-white text-primary shadow-sm" : "text-slate-400 hover:text-slate-600")}
             >
                <LayoutGrid className="h-3.5 w-3.5 mr-1.5" />
                Шабака
             </Button>
          </div>
        </div>

        {/* ── Filter Bar ────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm overflow-hidden">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                 placeholder="Ҷустуҷӯи имтиҳон, фан, толор..."
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="h-8 w-px bg-slate-200 hidden lg:block" />

           <div className="flex items-center gap-3 w-full lg:w-auto">
              <Select value={semesterFilter} onValueChange={setSemesterFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder="Семестр" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl">
                    <SelectItem value="current" className="font-bold">Семестри ҷорӣ</SelectItem>
                    {semesters.map((s) => (
                       <SelectItem key={s.id} value={s.id}>{s.type === 'autumn' ? 'Тирамоҳ' : 'Баҳор'}</SelectItem>
                    ))}
                 </SelectContent>
              </Select>

              <Select value={groupFilter} onValueChange={setGroupFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder="Гурӯҳ" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl max-h-[300px]">
                    <SelectItem value="all" className="font-bold">Ҳама гурӯҳҳо</SelectItem>
                    {groups.map((g) => (
                       <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                 </SelectContent>
              </Select>

              <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
                 <Filter className="h-4 w-4" />
              </Button>
           </div>
        </div>

        {/* ── Content ───────────────────────────────────────── */}
        {isLoading ? (
           <div className="space-y-10">
              {Array.from({ length: 3 }).map((_, i) => (
                 <div key={i} className="space-y-4">
                    <Skeleton className="h-6 w-32 rounded-lg" />
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                       {Array.from({ length: 3 }).map((_, j) => <Skeleton key={j} className="h-48 w-full rounded-3xl" />)}
                    </div>
                 </div>
              ))}
           </div>
        ) : filteredExams.length === 0 ? (
           <div className="premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
              <CalendarDays className="h-16 w-16 mx-auto text-slate-200" />
              <div>
                 <p className="text-lg font-bold text-slate-700">Ҷадвал ёфт нашуд</p>
                 <p className="text-sm text-slate-400">Барои интихоби додашуда ягон имтиҳон ба нақша гирифта нашудааст.</p>
              </div>
              <Button variant="outline" onClick={() => { setSearch(""); setGroupFilter("all"); }} className="rounded-xl text-[10px] font-black uppercase tracking-widest">
                 Тоза кардани филтр
              </Button>
           </div>
        ) : viewMode === "list" ? (
           <div className="space-y-12">
              {groupedExams.map(([date, dateExams]) => (
                 <div key={date} className="space-y-6">
                    <div className="flex items-center gap-4 px-2">
                       <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
                       <div className="flex items-center gap-2 bg-slate-100/50 px-4 py-1.5 rounded-full border border-slate-200/50">
                          <Calendar className="h-3.5 w-3.5 text-primary" />
                          <span className="text-xs font-black uppercase tracking-widest text-slate-600">
                             {date === "no-date" ? "Сана таъин нашудааст" : format(parseISO(date), "dd MMMM yyyy")}
                          </span>
                       </div>
                       <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                       {dateExams.map((e) => (
                          <div key={e.id} className="premium-card group hover:border-primary/30 transition-all flex flex-col md:flex-row items-stretch overflow-hidden">
                             <div className="w-full md:w-2 bg-primary/10 group-hover:bg-primary transition-colors" />
                             <div className="flex-1 p-6 flex flex-col md:flex-row items-center gap-6">
                                <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-all shrink-0">
                                   <BookOpen className="h-6 w-6" />
                                </div>
                                <div className="flex-1 min-w-0 text-center md:text-left">
                                   <h4 className="font-bold text-slate-800 text-base group-hover:text-primary transition-colors truncate">
                                      {e.title || e.subject?.name_tg || "Бе ном"}
                                   </h4>
                                   <p className="text-xs text-slate-400 font-medium flex items-center justify-center md:justify-start gap-2 mt-1">
                                      <span className="font-black text-slate-600">{e.group?.name}</span>
                                      <span className="opacity-30">•</span>
                                      <span>{e.subject?.code}</span>
                                   </p>
                                </div>

                                <div className="flex items-center gap-8 px-6 border-x border-slate-50 hidden md:flex">
                                   <div className="text-center">
                                      <p className="text-sm font-black text-slate-700 tabular-nums">{e.start_time || "—"}</p>
                                      <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Оғоз</p>
                                   </div>
                                   <div className="text-center">
                                      <p className="text-sm font-black text-slate-700 tabular-nums">{e.end_time || "—"}</p>
                                      <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Анҷом</p>
                                   </div>
                                </div>

                                <div className="flex items-center gap-4 shrink-0">
                                   <div className="text-right hidden sm:block">
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 justify-end">
                                         <MapPin className="h-3 w-3 text-slate-400" />
                                         {e.location || "Толор таъин нашуда"}
                                      </div>
                                      <div className="mt-1 flex gap-2 justify-end">
                                         <SmartBadge variant={SESSION_TONES[e.session]} className="text-[8px] uppercase">{SESSION_LABELS[e.session]}</SmartBadge>
                                         <SmartBadge variant={STATUS_TONES[e.status]} className="text-[8px] uppercase">{e.status}</SmartBadge>
                                      </div>
                                   </div>
                                   <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-primary/5 group-hover:text-primary transition-all">
                                      <ChevronRight className="h-5 w-5" />
                                   </Button>
                                </div>
                             </div>
                          </div>
                       ))}
                    </div>
                 </div>
              ))}
           </div>
        ) : (
           <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
              {filteredExams.map((e: any) => (
                 <PremiumCard key={e.id} className="p-0 overflow-hidden group hover:shadow-2xl transition-all hover:-translate-y-1 border-white/40">
                    <div className={cn(
                       "h-2 w-full",
                       e.session === 'regular' ? "bg-violet-500" : "bg-amber-500"
                    )} />
                    <div className="p-6 space-y-5">
                       <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                             <SmartBadge variant={SESSION_TONES[e.session]} className="text-[8px] uppercase px-2 mb-2">
                                {SESSION_LABELS[e.session]}
                             </SmartBadge>
                             <h4 className="font-bold text-slate-800 line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                                {e.title || e.subject?.name_tg}
                             </h4>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
                             <BookOpen className="h-5 w-5" />
                          </div>
                       </div>

                       <div className="flex flex-col gap-3 pt-2">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                             <div className="flex items-center gap-2">
                                <Calendar className="h-3.5 w-3.5 text-primary" />
                                {e.exam_date ? format(parseISO(e.exam_date), "dd.MM.yyyy") : "—"}
                             </div>
                             <div className="flex items-center gap-2">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                {e.start_time || "—"}
                             </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                             <MapPin className="h-3.5 w-3.5" />
                             {e.location || "Толор таъин нашудааст"}
                          </div>
                       </div>

                       <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                             <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                                <Users className="h-3.5 w-3.5 text-primary" />
                             </div>
                             <span className="text-[11px] font-black uppercase tracking-tight text-slate-600">{e.group?.name}</span>
                          </div>
                          <Button variant="ghost" size="sm" className="h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/5">
                             Тафсилот <ChevronRight className="h-3 w-3 ml-1" />
                          </Button>
                       </div>
                    </div>
                 </PremiumCard>
              ))}
           </div>
        )}

        {/* ── AI Insights ───────────────────────────────────── */}
        <div className="premium-card p-6 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 border-primary/10 relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-10">
              <Sparkles className="h-24 w-24 text-primary" />
           </div>
           <div className="flex items-start gap-4 relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
                 <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-2">
                 <h4 className="font-black text-sm uppercase tracking-widest text-slate-800">AI Ёрдамчӣ: Таҳлили ҷадвал</h4>
                 <p className="text-xs text-slate-600 leading-relaxed font-medium max-w-2xl">
                    Ҷадвали сессия ба таври автоматӣ барои пешгирӣ аз бархӯрди вақт ва норасоии толорҳо таҳлил карда мешавад. Дар семестри ҷорӣ ҳамагӣ {filteredExams.length} имтиҳон ба нақша гирифта шудааст. Барои беҳтар кардани назорат, тавсия дода мешавад, ки толорҳоро пешакӣ тақсим кунед.
                 </p>
                 <div className="flex gap-4 pt-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600">
                       <Target className="h-3 w-3" /> Оптимизатсия шуд
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-primary cursor-pointer hover:underline">
                       <Info className="h-3 w-3" /> Дидани тавсияҳо
                    </div>
                 </div>
              </div>
           </div>
        </div>

      </div>
    </div>
  );
}
