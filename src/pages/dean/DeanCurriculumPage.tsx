import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  BookOpen, Search, Filter, Layers, 
  CheckCircle2, Clock, AlertCircle, 
  ChevronRight, Sparkles, Plus, Download,
  Target, Info, BookMarked, GraduationCap,
  Calendar, Book, Layout, FileSpreadsheet,
  ArrowRight
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle,
  SheetDescription
} from "@/components/ui/sheet";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface CurriculumPlan {
  id: string;
  name: string;
  study_form: string | null;
  course: number | null;
  total_credits: number | null;
  status: string;
  faculty_id: string;
  created_at: string;
  subjects_count: number;
}

interface CurriculumSubject {
  id: string;
  subject_id: string;
  semester_number: number;
  credits: number;
  lecture_hours: number;
  seminar_hours: number;
  lab_hours: number;
  srs_hours: number;
  exam_type: string;
  is_elective: boolean;
  subject: {
    name_tg: string;
    code: string;
  };
}

export default function DeanCurriculumPage() {
  const { roles } = useAuth();
  const deanRole = roles.find((r) => r.role === "dean");
  const facultyId = deanRole?.faculty_id;

  const [plans, setPlans] = useState<CurriculumPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");

  // Detail Sheet State
  const [selectedPlan, setSelectedPlan] = useState<CurriculumPlan | null>(null);
  const [subjects, setSubjects] = useState<CurriculumSubject[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);

  useEffect(() => {
    if (!facultyId) return;
    void fetchPlans();
  }, [facultyId]);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const { data: plansData, error } = await supabase
        .from("curriculum_plans")
        .select("id, name, study_form, course, total_credits, status, faculty_id, created_at")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const enriched = await Promise.all(
        (plansData ?? []).map(async (p) => {
          const { count } = await supabase
            .from("curriculum_subjects" as any)
            .select("*", { count: "exact", head: true })
            .eq("curriculum_plan_id", p.id);
          return { ...p, subjects_count: count ?? 0 };
        })
      );

      setPlans(enriched);
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми боргузории нақшаҳо: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubjects = async (planId: string) => {
    try {
      setSubjectsLoading(true);
      const { data, error } = await supabase
        .from("curriculum_subjects")
        .select(`
          id, subject_id, semester_number, credits, 
          lecture_hours, seminar_hours, lab_hours, srs_hours, 
          exam_type, is_elective,
          subject:subjects(name_tg, code)
        `)
        .eq("curriculum_plan_id", planId)
        .order("semester_number");

      if (error) throw error;
      setSubjects(data as any[]);
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми боргузории фанҳо: " + e.message);
    } finally {
      setSubjectsLoading(false);
    }
  };

  const handleOpenDetail = (plan: CurriculumPlan) => {
    setSelectedPlan(plan);
    void fetchSubjects(plan.id);
  };

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesCourse = courseFilter === "all" || p.course?.toString() === courseFilter;
      return matchesSearch && matchesStatus && matchesCourse;
    });
  }, [plans, search, statusFilter, courseFilter]);

  const stats = useMemo(() => {
    return {
      total: plans.length,
      approved: plans.filter(p => p.status === "approved").length,
      pending: plans.filter(p => p.status === "pending").length,
      drafts: plans.filter(p => p.status === "draft").length
    };
  }, [plans]);

  const STATUS_TONES: Record<string, "success" | "warn" | "info" | "neutral" | "rose"> = {
    approved: "success",
    pending: "warn",
    draft: "neutral",
    review: "info"
  };

  const STATUS_LABELS: Record<string, string> = {
    approved: "Тасдиқшуда",
    pending: "Дар баррасӣ",
    draft: "Лоиҳа",
    review: "Санҷиш"
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Layers className="h-3 w-3 mr-1 text-primary" />
              Идораи таълим
            </div>
            <h1 className="premium-h1">Нақшаҳои таълимӣ</h1>
            <p className="premium-subtitle">Нақшаҳои таълимии факултет ва тақсимоти кредитҳо аз рӯи курсҳо.</p>
          </div>

          <div className="flex items-center gap-3">
             <Button variant="outline" className="h-11 px-6 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 font-black text-[10px] uppercase tracking-widest gap-2">
                <Download className="h-4 w-4" />
                Экспорт
             </Button>
             <Button className="h-11 px-8 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest gap-2">
                <Plus className="h-4 w-4" />
                Нақшаи нав
             </Button>
          </div>
        </div>

        {/* ── Stats Grid ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           <div className="premium-card p-6 flex items-center gap-5 group hover:border-primary/20 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20 group-hover:scale-110 transition-transform">
                 <BookMarked className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.total}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-primary mt-1">Ҷамъи нақшаҳо</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-emerald-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-110 transition-transform">
                 <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.approved}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mt-1">Тасдиқшуда</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-amber-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-110 transition-transform">
                 <Clock className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.pending}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 mt-1">Дар баррасӣ</p>
              </div>
           </div>

           <div className="premium-card p-6 flex items-center gap-5 group hover:border-rose-200 transition-all">
              <div className="w-14 h-14 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 group-hover:scale-110 transition-transform">
                 <AlertCircle className="h-7 w-7" />
              </div>
              <div>
                 <p className="text-3xl font-black tracking-tight text-slate-800 tabular-nums">{loading ? <Skeleton className="h-8 w-12" /> : stats.drafts}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 mt-1">Лоиҳаҳо</p>
              </div>
           </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                 placeholder="Ҷустуҷӯ бо номи нақша..."
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           
           <div className="h-8 w-px bg-slate-200 hidden lg:block" />

           <div className="flex items-center gap-3 w-full lg:w-auto">
              <Select value={courseFilter} onValueChange={setCourseFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-40 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder="Курс" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl">
                    <SelectItem value="all" className="font-bold">Ҳама курсҳо</SelectItem>
                    {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()}>{c}-ум курс</SelectItem>)}
                 </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                 <SelectTrigger className="h-12 w-full lg:w-48 bg-white/60 border-none rounded-xl font-bold text-xs">
                    <SelectValue placeholder="Ҳолат" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl">
                    <SelectItem value="all" className="font-bold">Ҳама ҳолатҳо</SelectItem>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                 </SelectContent>
              </Select>

              <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
                 <Filter className="h-4 w-4" />
              </Button>
           </div>
        </div>

        {/* ── Content Grid ───────────────────────────────────── */}
        {loading ? (
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 w-full rounded-[32px]" />)}
           </div>
        ) : filteredPlans.length === 0 ? (
           <div className="premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
              <BookOpen className="h-16 w-16 mx-auto text-slate-200" />
              <div>
                 <p className="text-lg font-bold text-slate-700">Нақша ёфт нашуд</p>
                 <p className="text-sm text-slate-400">Барои филтрҳои додашуда ягон нақшаи таълимӣ мавҷуд нест.</p>
              </div>
              <Button variant="outline" onClick={() => { setSearch(""); setStatusFilter("all"); setCourseFilter("all"); }} className="rounded-xl text-[10px] font-black uppercase tracking-widest">
                 Тоза кардани филтр
              </Button>
           </div>
        ) : (
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredPlans.map((plan) => (
                 <PremiumCard key={plan.id} className="p-0 overflow-hidden group hover:shadow-2xl transition-all hover:-translate-y-1 border-white/40">
                    <div className={cn(
                       "h-2 w-full",
                       plan.status === 'approved' ? "bg-emerald-500" : plan.status === 'pending' ? "bg-amber-500" : "bg-slate-300"
                    )} />
                    <div className="p-8 space-y-6">
                       <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                             <SmartBadge variant={STATUS_TONES[plan.status]} className="text-[8px] uppercase px-2 mb-2">
                                {STATUS_LABELS[plan.status]}
                             </SmartBadge>
                             <h4 className="font-black text-slate-800 text-lg line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                                {plan.name}
                             </h4>
                          </div>
                          <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 shrink-0 group-hover:bg-primary/10 group-hover:text-primary transition-all">
                             <BookOpen className="h-6 w-6" />
                          </div>
                       </div>

                       <div className="grid grid-cols-2 gap-4 py-2 border-y border-slate-50">
                          <div className="space-y-1">
                             <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Шакли таҳсил</p>
                             <div className="flex items-center gap-2">
                                <GraduationCap className="h-3.5 w-3.5 text-primary" />
                                <span className="text-xs font-bold text-slate-700">{plan.study_form ?? "Рӯзона"}</span>
                             </div>
                          </div>
                          <div className="space-y-1">
                             <p className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Курси ҷорӣ</p>
                             <div className="flex items-center gap-2">
                                <Calendar className="h-3.5 w-3.5 text-primary" />
                                <span className="text-xs font-bold text-slate-700">{plan.course}-ум курс</span>
                             </div>
                          </div>
                       </div>

                       <div className="flex items-center justify-between">
                          <div className="flex flex-col">
                             <span className="text-2xl font-black text-slate-800 tabular-nums">{plan.total_credits ?? 0}</span>
                             <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Кредитҳо</span>
                          </div>
                          <div className="text-right flex flex-col">
                             <span className="text-2xl font-black text-slate-800 tabular-nums">{plan.subjects_count}</span>
                             <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Фанҳо</span>
                          </div>
                       </div>

                       <Button 
                          variant="ghost" 
                          onClick={() => handleOpenDetail(plan)}
                          className="w-full h-11 rounded-xl bg-slate-50 hover:bg-primary/5 hover:text-primary transition-all font-black text-[10px] uppercase tracking-widest group-hover:gap-3"
                       >
                          Тафсилот <ChevronRight className="h-4 w-4 ml-1 transition-all" />
                       </Button>
                    </div>
                 </PremiumCard>
              ))}
           </div>
        )}

        {/* ── AI Insights ───────────────────────────────────── */}
        <div className="premium-card p-6 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 border-primary/10 relative overflow-hidden mt-10">
           <div className="absolute top-0 right-0 p-8 opacity-10">
              <Sparkles className="h-24 w-24 text-primary" />
           </div>
           <div className="flex items-start gap-4 relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
                 <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-2">
                 <h4 className="font-black text-sm uppercase tracking-widest text-slate-800">AI Таҳлили Нақшаҳо</h4>
                 <p className="text-xs text-slate-600 leading-relaxed font-medium max-w-2xl">
                    Дар факултети шумо ҳоло {stats.total} нақшаи таълимӣ мавҷуд аст. {stats.approved} адад тасдиқ шудаанд, ва {stats.pending} адад дар интизори баррасӣ мебошанд. 
                    Тавсия дода мешавад, ки нақшаҳои дар ҳолати "Лоиҳа" бударо то оғози семестри нав ба тасдиқ фиристед.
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

      {/* ── Detail Sheet ────────────────────────────────────── */}
      <Sheet open={!!selectedPlan} onOpenChange={(o) => !o && setSelectedPlan(null)}>
         <SheetContent className="w-full sm:max-w-4xl overflow-y-auto premium-glass border-l border-white/20 p-0">
            {selectedPlan && (
               <div className="animate-in fade-in slide-in-from-right-4 duration-500 pb-20">
                  <div className="p-8 bg-primary/5 border-b border-primary/10">
                     <SheetHeader>
                        <div className="flex items-center gap-2 mb-2">
                           <SmartBadge variant={STATUS_TONES[selectedPlan.status]} className="text-[9px] uppercase font-black">
                              {STATUS_LABELS[selectedPlan.status]}
                           </SmartBadge>
                           <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">· {selectedPlan.course}-ум курс</span>
                        </div>
                        <SheetTitle className="text-3xl font-black tracking-tight text-slate-800">{selectedPlan.name}</SheetTitle>
                        <SheetDescription className="text-xs font-medium text-slate-500 mt-2">
                           Рӯйхати пурраи фанҳо, кредитҳо ва соатҳои таълимӣ дар асоси нақша.
                        </SheetDescription>
                     </SheetHeader>
                  </div>

                  <div className="p-8">
                     {subjectsLoading ? (
                        <div className="space-y-4">
                           {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}
                        </div>
                     ) : subjects.length === 0 ? (
                        <div className="py-20 text-center space-y-4">
                           <Layout className="h-12 w-12 mx-auto text-slate-200" />
                           <p className="text-sm font-bold text-slate-400">Дар ин нақша ягон фан сабт нашудааст</p>
                        </div>
                     ) : (
                        <div className="space-y-8">
                           {/* Grouped by Semester */}
                           {Array.from(new Set(subjects.map(s => s.semester_number))).sort((a, b) => a - b).map(sem => (
                              <div key={sem} className="space-y-4">
                                 <div className="flex items-center gap-3">
                                    <h5 className="font-black text-xs uppercase tracking-widest text-primary flex items-center gap-2">
                                       <Calendar className="h-4 w-4" />
                                       Семестри {sem}
                                    </h5>
                                    <div className="flex-1 h-px bg-slate-100" />
                                    <span className="text-[10px] font-black text-slate-400 uppercase">
                                       {subjects.filter(s => s.semester_number === sem).length} фан
                                    </span>
                                 </div>

                                 <div className="grid grid-cols-1 gap-3">
                                    {subjects.filter(s => s.semester_number === sem).map(sub => (
                                       <div key={sub.id} className="premium-card p-5 flex items-center justify-between group hover:border-primary/20 transition-all bg-white/50 backdrop-blur-sm">
                                          <div className="flex items-center gap-4 min-w-0">
                                             <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                                                <Book className="h-5 w-5" />
                                             </div>
                                             <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                   <span className="font-bold text-sm text-slate-800 truncate">{sub.subject.name_tg}</span>
                                                   {sub.is_elective && <SmartBadge variant="info" className="text-[7px] uppercase px-1 h-3.5">Интихобӣ</SmartBadge>}
                                                </div>
                                                <p className="text-[10px] font-mono text-slate-400">{sub.subject.code}</p>
                                             </div>
                                          </div>

                                          <div className="flex items-center gap-8">
                                             <div className="hidden md:flex flex-col text-right">
                                                <span className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Соатҳо (L/S/P/SRS)</span>
                                                <span className="text-xs font-bold text-slate-600">
                                                   {sub.lecture_hours}/{sub.seminar_hours}/{sub.lab_hours}/{sub.srs_hours}
                                                </span>
                                             </div>
                                             <div className="text-right flex flex-col">
                                                <span className="text-[9px] font-black uppercase tracking-tighter text-slate-400">Намуди санҷиш</span>
                                                <span className="text-xs font-black text-slate-700 uppercase">{sub.exam_type}</span>
                                             </div>
                                             <div className="w-12 h-12 rounded-xl bg-primary/5 flex flex-col items-center justify-center border border-primary/10">
                                                <span className="text-lg font-black text-primary leading-none">{sub.credits}</span>
                                                <span className="text-[7px] font-black text-primary/60 uppercase">КРЕДИТ</span>
                                             </div>
                                          </div>
                                       </div>
                                    ))}
                                 </div>
                              </div>
                           ))}

                           {/* Export / Action */}
                           <div className="pt-6 flex justify-end">
                              <Button variant="outline" className="rounded-xl font-black text-[10px] uppercase tracking-widest gap-2">
                                 <FileSpreadsheet className="h-4 w-4" />
                                 Боргирии PDF Нақша
                              </Button>
                           </div>
                        </div>
                     )}
                  </div>
               </div>
            )}
         </SheetContent>
      </Sheet>
    </div>
  );
}
