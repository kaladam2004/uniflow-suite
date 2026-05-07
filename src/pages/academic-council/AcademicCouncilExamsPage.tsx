import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  ShieldCheck, Calendar, Clock, 
  CheckCircle2, Search, Filter,
  CheckCircle, XCircle, AlertCircle,
  MapPin, User, BookOpen, Users,
  ArrowUpRight, ExternalLink
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { cn } from "@/lib/utils";
import { useState, useMemo } from "react";

interface ExamRow {
  id: string;
  exam_date: string;
  duration_minutes: number;
  session: string;
  status: string;
  is_published: boolean;
  subject: { name_tg: string; code: string };
  group: { name: string; faculty: { name_tg: string } };
  examiner: { first_name: string; last_name: string };
  classroom: { name: string } | null;
}

export default function AcademicCouncilExamsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("pending");

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["council-exams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select(`
          id, exam_date, duration_minutes, session, status, is_published,
          subject:subjects(name_tg, code), 
          group:groups!inner(name, faculty:faculties(name_tg)), 
          examiner:profiles!exams_examiner_id_fkey(first_name, last_name),
          classroom:classrooms(name)
        `)
        .order("exam_date", { ascending: true });
      
      if (error) throw error;
      return data as any[];
    },
  });

  const filteredExams = useMemo(() => {
    return (exams as ExamRow[]).filter(e => {
      const matchesSearch = e.subject.name_tg.toLowerCase().includes(search.toLowerCase()) || e.group.name.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" || (filter === "pending" && !e.is_published) || (filter === "approved" && e.is_published);
      return matchesSearch && matchesFilter;
    });
  }, [exams, search, filter]);

  const handleApprove = async (id: string) => {
    try {
      const { error } = await supabase
        .from("exams")
        .update({ is_published: true, status: "scheduled" })
        .eq("id", id);

      if (error) throw error;
      toast.success("Имтиҳон тасдиқ шуд ва ба ҷадвал илова гардид");
      qc.invalidateQueries({ queryKey: ["council-exams"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleReject = async (id: string) => {
    try {
      const { error } = await supabase
        .from("exams")
        .update({ status: "draft", is_published: false })
        .eq("id", id);

      if (error) throw error;
      toast.info("Имтиҳон барои ислоҳ баргардонида шуд");
      qc.invalidateQueries({ queryKey: ["council-exams"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldCheck className="h-3 w-3 mr-1 text-primary" />
              Шӯрои Олимон
            </div>
            <h1 className="premium-h1">Тасдиқи ҷадвали имтиҳонҳо</h1>
            <p className="premium-subtitle">Баррасӣ ва тасдиқи нақшаи сессияҳои имтиҳонии факултетҳо.</p>
          </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                 placeholder="Ҷустуҷӯ бо фан ё гурӯҳ..."
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="flex bg-slate-100/50 p-1 rounded-xl gap-1">
              <Button 
                 variant={filter === "pending" ? "default" : "ghost"} 
                 onClick={() => setFilter("pending")}
                 className={cn("h-10 rounded-lg text-[10px] font-black uppercase tracking-widest px-6", filter === "pending" && "premium-shadow")}
              >
                 Дар интизор
              </Button>
              <Button 
                 variant={filter === "approved" ? "default" : "ghost"} 
                 onClick={() => setFilter("approved")}
                 className={cn("h-10 rounded-lg text-[10px] font-black uppercase tracking-widest px-6", filter === "approved" && "premium-shadow")}
              >
                 Тасдиқшуда
              </Button>
              <Button 
                 variant={filter === "all" ? "default" : "ghost"} 
                 onClick={() => setFilter("all")}
                 className={cn("h-10 rounded-lg text-[10px] font-black uppercase tracking-widest px-6", filter === "all" && "premium-shadow")}
              >
                 Ҳама
              </Button>
           </div>
        </div>

        {/* ── Content ────────────────────────────────────────── */}
        <div className="space-y-6">
           {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-[32px]" />)
           ) : filteredExams.length === 0 ? (
              <div className="premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
                 <ShieldCheck className="h-16 w-16 mx-auto text-slate-200" />
                 <p className="text-lg font-bold text-slate-700">Ягон дархост барои тасдиқ нест</p>
              </div>
           ) : (
              filteredExams.map((exam) => (
                 <PremiumCard key={exam.id} className="p-0 overflow-hidden group border-white/40 bg-white/60 backdrop-blur-xl">
                    <div className="flex flex-col lg:flex-row">
                       <div className="p-8 lg:w-2/3 space-y-6">
                          <div className="flex items-start gap-4">
                             <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <BookOpen className="h-6 w-6" />
                             </div>
                             <div>
                                <div className="flex items-center gap-2 mb-1">
                                   <SmartBadge variant="info" className="text-[8px] uppercase">{exam.group.faculty.name_tg}</SmartBadge>
                                   <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">· {exam.session}</span>
                                </div>
                                <h4 className="font-black text-slate-800 text-xl leading-tight">{exam.subject.name_tg}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                   <Users className="h-3.5 w-3.5 text-primary" />
                                   <span className="text-sm font-bold text-slate-600">{exam.group.name}</span>
                                </div>
                             </div>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-4 border-t border-slate-100">
                             <div className="space-y-1">
                                <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Сана</p>
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                   <Calendar className="h-3.5 w-3.5 text-primary" />
                                   {format(new Date(exam.exam_date), "dd.MM.yyyy")}
                                </div>
                             </div>
                             <div className="space-y-1">
                                <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Вақт</p>
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                   <Clock className="h-3.5 w-3.5 text-primary" />
                                   {format(new Date(exam.exam_date), "HH:mm")}
                                </div>
                             </div>
                             <div className="space-y-1">
                                <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Синфхона</p>
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                   <MapPin className="h-3.5 w-3.5 text-primary" />
                                   {exam.classroom?.name || "—"}
                                </div>
                             </div>
                             <div className="space-y-1">
                                <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Муаллим</p>
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                   <User className="h-3.5 w-3.5 text-primary" />
                                   {exam.examiner.last_name} {exam.examiner.first_name?.[0]}.
                                </div>
                             </div>
                          </div>
                       </div>

                       <div className="lg:w-1/3 bg-slate-50/50 p-8 border-t lg:border-t-0 lg:border-l border-slate-100 flex flex-col justify-between gap-6">
                          <div className="space-y-4">
                             <div className="flex items-center gap-2">
                                <ShieldCheck className={cn("h-4 w-4", exam.is_published ? "text-emerald-500" : "text-amber-500")} />
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                   Ҳолат: {exam.is_published ? "Тасдиқшуда" : "Дар интизор"}
                                </span>
                             </div>
                             <p className="text-xs text-slate-500 font-medium leading-relaxed">
                                {exam.is_published 
                                  ? "Ин имтиҳон расман тасдиқ шудааст ва дар ҷадвал нишон дода мешавад." 
                                  : "Ин дархост дар ҳолати баррасӣ қарор дорад. Лутфан маълумотро санҷида, қарор қабул кунед."}
                             </p>
                          </div>

                          <div className="flex gap-3">
                             {!exam.is_published ? (
                                <>
                                   <Button 
                                      variant="outline" 
                                      onClick={() => handleReject(exam.id)}
                                      className="flex-1 rounded-xl h-12 font-black text-[10px] uppercase tracking-widest hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                                   >
                                      Рад кардан
                                   </Button>
                                   <Button 
                                      onClick={() => handleApprove(exam.id)}
                                      className="flex-1 rounded-xl h-12 premium-shadow font-black text-[10px] uppercase tracking-widest gap-2"
                                   >
                                      Тасдиқ <CheckCircle className="h-4 w-4" />
                                   </Button>
                                </>
                             ) : (
                                <div className="w-full flex items-center justify-center gap-2 p-3 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
                                   <ShieldCheck className="h-5 w-5" />
                                   <span className="text-[10px] font-black uppercase tracking-widest">Тасдиқ шудааст</span>
                                </div>
                             )}
                          </div>
                       </div>
                    </div>
                 </PremiumCard>
              ))
           )}
        </div>

        {/* ── Council Insight ────────────────────────────────── */}
        <div className="premium-card p-8 bg-gradient-to-r from-slate-900 to-slate-800 text-white border-none relative overflow-hidden">
           <div className="absolute top-0 right-0 p-12 opacity-10">
              <ShieldCheck className="h-32 w-32" />
           </div>
           <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
              <div className="w-20 h-20 rounded-[30px] bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                 <AlertCircle className="h-10 w-10 text-primary-foreground" />
              </div>
              <div className="space-y-2 flex-1">
                 <h3 className="text-2xl font-black tracking-tight">Қарорҳои Шӯрои Олимон</h3>
                 <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-2xl">
                    Ҳамаи тағйирот дар ҷадвали имтиҳонҳо бояд аз ҷониби Шӯрои Олимон тасдиқ карда шаванд. Қарори шумо ниҳоӣ буда, ҷадвалро барои тамоми донишҷӯён ва муаллимон дастрас мегардонад.
                 </p>
              </div>
              <Button variant="outline" className="rounded-xl border-white/20 text-white hover:bg-white/10 font-black text-[10px] uppercase tracking-widest gap-2">
                 Протоколи охирин <ExternalLink className="h-4 w-4" />
              </Button>
           </div>
        </div>

      </div>
    </div>
  );
}
