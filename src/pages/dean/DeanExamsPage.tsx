import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { 
  GraduationCap, Calendar, Clock, CheckCircle2, 
  Search, Filter, Plus, Edit, Trash2, 
  AlertCircle, ShieldCheck, MapPin, User,
  CheckCircle, XCircle, Loader2, Sparkles,
  Info, ArrowRight, BookOpen, Users
} from "lucide-react";
import { format, addMinutes, isWithinInterval } from "date-fns";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartBadge } from "@/components/smart";
import { cn } from "@/lib/utils";

interface ExamRow {
  id: string;
  exam_date: string;
  duration_minutes: number;
  session: string;
  status: string;
  is_published: boolean;
  subject_id: string;
  group_id: string;
  examiner_id: string;
  classroom_id: string | null;
  subject: { name_tg: string; code: string };
  group: { name: string; faculty_id: string };
  examiner: { first_name: string; last_name: string };
  classroom: { building: string; number: string } | null;
}

export default function DeanExamsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;

  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [conflicts, setConflicts] = useState<{room: boolean, teacher: boolean}>({ room: false, teacher: false });

  const [form, setForm] = useState({
    subject_id: "",
    group_id: "",
    examiner_id: "",
    classroom_id: "",
    exam_date: "",
    duration_minutes: 90,
    session: "regular",
    notes: ""
  });

  // Fetch Exams
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["dean-exams", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select(`
          id, exam_date, duration_minutes, session, status, is_published,
          subject_id, group_id, examiner_id, classroom_id,
          subject:subjects(name_tg, code), 
          group:groups!inner(name, faculty_id), 
          examiner:profiles!exams_examiner_id_fkey(first_name, last_name),
          classroom:classrooms(building, number)
        `)
        .eq("group.faculty_id", facultyId!)
        .order("exam_date", { ascending: false });
      
      if (error) throw error;
      return data as any[];
    },
  });

  // Fetch Subjects for the faculty
  const { data: subjects = [] } = useQuery({
    queryKey: ["faculty-subjects", facultyId],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").order("name_tg");
      return data ?? [];
    }
  });

  // Fetch Groups
  const { data: groups = [] } = useQuery({
    queryKey: ["faculty-groups", facultyId],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").eq("faculty_id", facultyId!).order("name");
      return data ?? [];
    }
  });

  // Fetch Teachers
  const { data: teachers = [] } = useQuery({
    queryKey: ["faculty-teachers", facultyId],
    queryFn: async () => {
      const { data: userRoles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher").eq("faculty_id", facultyId!);
      const ids = (userRoles ?? []).map(r => r.user_id);
      if (!ids.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
      return profs ?? [];
    }
  });

  // Fetch Classrooms
  const { data: classrooms = [] } = useQuery({
    queryKey: ["all-classrooms"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").order("number");
      return (data ?? []).map((c: any) => ({ id: c.id, name: `${c.building}-${c.number}` }));
    }
  });

  const filteredExams = useMemo(() => {
    return (exams as ExamRow[]).filter(e => 
      e.subject.name_tg.toLowerCase().includes(search.toLowerCase()) ||
      e.group.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [exams, search]);

  const stats = {
    total: exams.length,
    pending: exams.filter(e => !e.is_published).length,
    approved: exams.filter(e => e.is_published).length,
    completed: exams.filter(e => e.status === "completed").length,
  };

  const validateConflicts = async (newDate: string, duration: number, roomId: string, teacherId: string, excludeId?: string) => {
    if (!newDate || !roomId || !teacherId) return;
    setCheckingConflicts(true);
    try {
      const startTime = new Date(newDate);
      const endTime = addMinutes(startTime, duration);

      // Check Room Conflict
      const { data: roomExams } = await supabase
        .from("exams")
        .select("id, exam_date, duration_minutes")
        .eq("classroom_id", roomId)
        .neq("id", excludeId || "none");

      const roomConflict = (roomExams ?? []).some(e => {
        const s = new Date(e.exam_date);
        const en = addMinutes(s, e.duration_minutes);
        return isWithinInterval(startTime, { start: s, end: en }) || isWithinInterval(endTime, { start: s, end: en });
      });

      // Check Teacher Conflict
      const { data: teacherExams } = await supabase
        .from("exams")
        .select("id, exam_date, duration_minutes")
        .eq("examiner_id", teacherId)
        .neq("id", excludeId || "none");

      const teacherConflict = (teacherExams ?? []).some(e => {
        const s = new Date(e.exam_date);
        const en = addMinutes(s, e.duration_minutes);
        return isWithinInterval(startTime, { start: s, end: en }) || isWithinInterval(endTime, { start: s, end: en });
      });

      setConflicts({ room: roomConflict, teacher: teacherConflict });
    } catch (e) {
      console.error(e);
    } finally {
      setCheckingConflicts(false);
    }
  };

  const handleSave = async () => {
    if (!form.subject_id || !form.group_id || !form.exam_date || !form.classroom_id || !form.examiner_id) {
      toast.error("Лутфан ҳамаи майдонҳоро пур кунед");
      return;
    }
    
    if (conflicts.room || conflicts.teacher) {
      toast.error("Ихтилоф дар ҷадвал ёфт шуд. Лутфан вақт ё ҷойро иваз кунед.");
      return;
    }

    try {
      const payload = {
        ...form,
        duration_minutes: Number(form.duration_minutes),
        semester_id: "77777777-7777-7777-7777-777777777777", // Placeholder or fetch current
        status: "draft",
        is_published: false
      };

      if (editingExam) {
        await supabase.from("exams").update(payload as any).eq("id", editingExam.id);
        toast.success("Имтиҳон навсозӣ шуд");
      } else {
        await supabase.from("exams").insert([payload as any]);
        toast.success("Имтиҳон илова шуд ва ба баррасии Шӯро фиристода шуд");
      }
      setIsDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["dean-exams"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldCheck className="h-3 w-3 mr-1 text-primary" />
              Идораи имтиҳонот
            </div>
            <h1 className="premium-h1">Ҷадвали сессия</h1>
            <p className="premium-subtitle">Тарҳрезии рӯзҳои имтиҳон ва ҳамоҳангсозии захираҳо.</p>
          </div>

          <div className="flex items-center gap-3">
             <Button onClick={() => { setEditingExam(null); setIsDialogOpen(true); }} className="h-11 px-8 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest gap-2">
                <Plus className="h-4 w-4" />
                Имтиҳони нав
             </Button>
          </div>
        </div>

        {/* ── Stats ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
           <div className="premium-card p-6 flex flex-col gap-3 group hover:border-blue-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
                 <Calendar className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black text-slate-800 tabular-nums">{stats.total}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ҷамъи имтиҳонҳо</p>
              </div>
           </div>
           <div className="premium-card p-6 flex flex-col gap-3 group hover:border-amber-200 transition-all border-l-4 border-l-amber-500">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20">
                 <Clock className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black text-slate-800 tabular-nums">{stats.pending}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Лоиҳа (Дар баррасӣ)</p>
              </div>
           </div>
           <div className="premium-card p-6 flex flex-col gap-3 group hover:border-emerald-200 transition-all border-l-4 border-l-emerald-500">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
                 <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black text-slate-800 tabular-nums">{stats.approved}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Тасдиқшуда (Расми)</p>
              </div>
           </div>
           <div className="premium-card p-6 flex flex-col gap-3 group hover:border-violet-200 transition-all">
              <div className="w-10 h-10 rounded-xl bg-violet-500 text-white flex items-center justify-center shadow-lg shadow-violet-500/20">
                 <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                 <p className="text-2xl font-black text-slate-800 tabular-nums">{stats.completed}</p>
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Анҷомёфта</p>
              </div>
           </div>
        </div>

        {/* ── Filters ───────────────────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
           <div className="relative flex-1 w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                 placeholder="Ҷустуҷӯи имтиҳон ё гурӯҳ..."
                 className="h-12 pl-11 bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-medium"
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
              />
           </div>
           <Button variant="ghost" size="icon" className="h-12 w-12 rounded-xl bg-white/60 hover:bg-white text-slate-500 shrink-0">
              <Filter className="h-4 w-4" />
           </Button>
        </div>

        {/* ── Content Grid ───────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-20">
           {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-[32px]" />)
           ) : filteredExams.length === 0 ? (
              <div className="col-span-full premium-card py-32 text-center space-y-4 bg-white/30 border-dashed border-2">
                 <Calendar className="h-16 w-16 mx-auto text-slate-200" />
                 <p className="text-lg font-bold text-slate-700">Имтиҳонҳо ёфт нашуданд</p>
              </div>
           ) : (
              filteredExams.map((exam) => (
                 <PremiumCard key={exam.id} className="p-0 overflow-hidden group hover:shadow-2xl transition-all border-white/40 relative">
                    {!exam.is_published && (
                       <div className="absolute top-0 right-0 p-3 z-10">
                          <SmartBadge variant="warn" className="text-[8px] uppercase px-2 shadow-sm">Лоиҳа</SmartBadge>
                       </div>
                    )}
                    
                    <div className="p-6 space-y-6">
                       <div className="flex items-start gap-4">
                          <div className={cn(
                             "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg transition-transform group-hover:scale-110",
                             exam.is_published ? "bg-emerald-50 text-emerald-600 shadow-emerald-500/10" : "bg-amber-50 text-amber-600 shadow-amber-500/10"
                          )}>
                             <BookOpen className="h-6 w-6" />
                          </div>
                          <div className="min-w-0 flex-1">
                             <h4 className="font-black text-slate-800 text-sm truncate uppercase tracking-tight group-hover:text-primary transition-colors">
                                {exam.subject.name_tg}
                             </h4>
                             <div className="flex items-center gap-2 mt-1">
                                <Users className="h-3 w-3 text-slate-400" />
                                <span className="text-xs font-bold text-primary">{exam.group.name}</span>
                             </div>
                          </div>
                       </div>

                       <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-3">
                             <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {format(new Date(exam.exam_date), "dd.MM.yyyy")}
                             </div>
                             <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                                <Clock className="h-3.5 w-3.5 text-slate-400" />
                                {format(new Date(exam.exam_date), "HH:mm")} ({exam.duration_minutes} дақиқа)
                             </div>
                          </div>
                          <div className="space-y-3">
                             <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                {exam.classroom ? `${exam.classroom.building}-${exam.classroom.number}` : "Таъин нашудааст"}
                             </div>
                             <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                                <User className="h-3.5 w-3.5 text-slate-400" />
                                {exam.examiner.last_name} {exam.examiner.first_name}
                             </div>
                          </div>
                       </div>

                       <div className="flex items-center justify-between pt-2">
                          <div className="flex gap-2">
                             <Button variant="ghost" size="icon" onClick={() => { setEditingExam(exam); setForm({ ...exam, classroom_id: exam.classroom_id || "", notes: (exam as any).notes || "" } as any); setIsDialogOpen(true); }} className="h-9 w-9 rounded-xl hover:bg-slate-100">
                                <Edit className="h-4 w-4 text-slate-600" />
                             </Button>
                             <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl hover:bg-rose-50 hover:text-rose-600">
                                <Trash2 className="h-4 w-4" />
                             </Button>
                          </div>
                          <div className="flex items-center gap-2">
                             {exam.is_published ? (
                                <div className="flex items-center gap-1.5 text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                                   <ShieldCheck className="h-4 w-4" />
                                   Тасдиқшуда
                                </div>
                             ) : (
                                <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                   <Clock className="h-4 w-4" />
                                   Дар баррасӣ
                                </div>
                             )}
                          </div>
                       </div>
                    </div>
                 </PremiumCard>
              ))
           )}
        </div>

      </div>

      {/* ── Create/Edit Dialog ────────────────────────────────── */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
         <DialogContent className="max-w-2xl premium-glass border-white/40 p-0 overflow-hidden">
            <div className="p-8 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
               <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                     {editingExam ? <Edit className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
                  </div>
                  <div>
                     <DialogTitle className="text-2xl font-black tracking-tight">{editingExam ? "Таҳрири имтиҳон" : "Имтиҳони нав"}</DialogTitle>
                     <p className="text-xs font-medium text-slate-500">Тарҳрезии рӯз ва соати имтиҳон.</p>
                  </div>
               </div>
            </div>

            <div className="p-8 space-y-6">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                     <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Фанни таълимӣ</Label>
                     <Select value={form.subject_id} onValueChange={(v) => setForm({...form, subject_id: v})}>
                        <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                           <SelectValue placeholder="Интихоби фан" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl shadow-2xl">
                           {subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
                        </SelectContent>
                     </Select>
                  </div>
                  <div className="space-y-2">
                     <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Гурӯҳи академикӣ</Label>
                     <Select value={form.group_id} onValueChange={(v) => setForm({...form, group_id: v})}>
                        <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                           <SelectValue placeholder="Интихоби гурӯҳ" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl shadow-2xl">
                           {groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                        </SelectContent>
                     </Select>
                  </div>
                  <div className="space-y-2">
                     <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Имтиҳонгиранда</Label>
                     <Select value={form.examiner_id} onValueChange={(v) => { setForm({...form, examiner_id: v}); validateConflicts(form.exam_date, form.duration_minutes, form.classroom_id, v, editingExam?.id); }}>
                        <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                           <SelectValue placeholder="Интихоби муаллим" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl shadow-2xl">
                           {teachers.map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.last_name} {t.first_name}</SelectItem>)}
                        </SelectContent>
                     </Select>
                  </div>
                  <div className="space-y-2">
                     <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Синфхона</Label>
                     <Select value={form.classroom_id} onValueChange={(v) => { setForm({...form, classroom_id: v}); validateConflicts(form.exam_date, form.duration_minutes, v, form.examiner_id, editingExam?.id); }}>
                        <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200">
                           <SelectValue placeholder="Интихоби хона" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl shadow-2xl">
                           {classrooms.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                     </Select>
                  </div>
                  <div className="space-y-2">
                     <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Сана ва вақт</Label>
                     <Input 
                        type="datetime-local" 
                        className="h-12 rounded-xl bg-white/80 border-slate-200"
                        value={form.exam_date}
                        onChange={(e) => { setForm({...form, exam_date: e.target.value}); validateConflicts(e.target.value, form.duration_minutes, form.classroom_id, form.examiner_id, editingExam?.id); }}
                     />
                  </div>
                  <div className="space-y-2">
                     <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Муддат (дақиқа)</Label>
                     <Input 
                        type="number" 
                        className="h-12 rounded-xl bg-white/80 border-slate-200"
                        value={form.duration_minutes}
                        onChange={(e) => { setForm({...form, duration_minutes: Number(e.target.value)}); validateConflicts(form.exam_date, Number(e.target.value), form.classroom_id, form.examiner_id, editingExam?.id); }}
                     />
                  </div>
               </div>

               {/* AI Conflict Checker Display */}
               <div className={cn(
                  "p-4 rounded-2xl border flex items-start gap-4 transition-all duration-500",
                  checkingConflicts ? "bg-slate-50 border-slate-200 animate-pulse" :
                  (conflicts.room || conflicts.teacher) ? "bg-rose-50 border-rose-200 shadow-lg shadow-rose-500/5" :
                  (form.exam_date && form.classroom_id && form.examiner_id) ? "bg-emerald-50 border-emerald-200 shadow-lg shadow-emerald-500/5" :
                  "bg-slate-50 border-slate-100"
               )}>
                  <div className={cn(
                     "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                     checkingConflicts ? "bg-slate-200 text-slate-500" :
                     (conflicts.room || conflicts.teacher) ? "bg-rose-100 text-rose-600" :
                     (form.exam_date && form.classroom_id && form.examiner_id) ? "bg-emerald-100 text-emerald-600" :
                     "bg-slate-200 text-slate-400"
                  )}>
                     {checkingConflicts ? <Loader2 className="h-5 w-5 animate-spin" /> : 
                      (conflicts.room || conflicts.teacher) ? <XCircle className="h-5 w-5" /> :
                      (form.exam_date && form.classroom_id && form.examiner_id) ? <CheckCircle className="h-5 w-5" /> :
                      <Sparkles className="h-5 w-5" />}
                  </div>
                  <div>
                     <h5 className="text-[11px] font-black uppercase tracking-widest text-slate-800">Системаи санҷиши ихтилофҳо</h5>
                     <div className="flex flex-col gap-1 mt-1">
                        {checkingConflicts ? (
                           <p className="text-xs text-slate-500 font-medium">Система вақт ва ҷои интихобшударо месанҷад...</p>
                        ) : (conflicts.room || conflicts.teacher) ? (
                           <div className="space-y-1">
                              {conflicts.room && <p className="text-xs text-rose-600 font-bold flex items-center gap-1.5"><AlertCircle className="h-3 w-3" /> Синфхона дар ин вақт банд аст!</p>}
                              {conflicts.teacher && <p className="text-xs text-rose-600 font-bold flex items-center gap-1.5"><AlertCircle className="h-3 w-3" /> Муаллим дар ин вақт банд аст!</p>}
                           </div>
                        ) : (form.exam_date && form.classroom_id && form.examiner_id) ? (
                           <p className="text-xs text-emerald-600 font-bold flex items-center gap-1.5"><CheckCircle className="h-3 w-3" /> Вақт ва ҷои интихобшуда дастрас аст. Ихтилоф нест.</p>
                        ) : (
                           <p className="text-xs text-slate-400 font-medium">Лутфан сана, хона ва муаллимро интихоб кунед.</p>
                        )}
                     </div>
                  </div>
               </div>

               <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex gap-3">
                  <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-blue-700 font-medium leading-relaxed">
                     Пас аз сабт, ҷадвал дар ҳолати "Лоиҳа" мемонад. Он танҳо баъд аз тасдиқи **Шӯрои олимон** расман эълон мегардад.
                  </p>
               </div>
            </div>

            <DialogFooter className="p-8 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
               <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-xl font-bold text-slate-400">Бекор</Button>
               <Button 
                  onClick={handleSave} 
                  disabled={checkingConflicts || conflicts.room || conflicts.teacher}
                  className="rounded-xl h-12 px-10 premium-shadow font-black text-xs uppercase tracking-widest gap-2"
               >
                  Сабт ва фиристодан <ArrowRight className="h-4 w-4" />
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
    </div>
  );
}
