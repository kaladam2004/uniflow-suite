import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { 
  BookOpen, Plus, Clock, CheckCircle, Send, FileUp, FileText, 
  ChevronRight, Loader2, Youtube, X, Download, Filter, Search,
  GraduationCap, ClipboardList, Info
} from "lucide-react";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { SmartTable } from "@/components/smart/SmartTable";
import { PremiumSkeleton } from "@/components/smart/PremiumSkeleton";
import { startOfDay, startOfWeek, startOfMonth, formatISO, subDays } from "date-fns";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-muted/50 text-muted-foreground border-border/50",
  submitted: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  graded: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  late: "bg-rose-500/10 text-rose-600 border-rose-500/20",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Ирсол нашуд",
  submitted: "Ирсол шуд",
  graded: "Баҳогузорӣ шуд",
  late: "Дер",
};

const ACCEPT = ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.pdf";

function isYoutubeUrl(u: string) {
  return /(?:youtube\.com|youtu\.be)/i.test(u);
}

export default function HomeworkPage() {
  const { user, hasAnyRole } = useAuth();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const isTeacher = hasAnyRole(["teacher", "head_of_department", "dean", "vice_dean", "super_admin"]);
  const isStudent = hasAnyRole(["student"]);
  
  const [createDialog, setCreateDialog] = useState(false);
  const [gradeDialog, setGradeDialog] = useState<any>(null);
  const [submitSheet, setSubmitSheet] = useState<any>(null);
  
  // Filters
  const [period, setPeriod] = useState<"day" | "week" | "month" | "all">("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [form, setForm] = useState({ subject_id: "", group_id: "", title: "", description: "", due_date: "", max_score: "100", youtube_url: "" });
  const [gradeForm, setGradeForm] = useState({ score: "", feedback: "" });
  const [submitForm, setSubmitForm] = useState({ file_url: "", text_answer: "" });
  
  const [file, setFile] = useState<File | null>(null);
  const [submitFile, setSubmitFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const since = useMemo(() => {
    const now = new Date();
    if (period === "day") return formatISO(startOfDay(now));
    if (period === "week") return formatISO(startOfWeek(now, { weekStartsOn: 1 }));
    if (period === "month") return formatISO(startOfMonth(now));
    return null;
  }, [period]);

  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["hw-teacher-loads", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, semester_id, subject:subjects(id, name_tg, name_ru), group:groups(id, name)")
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!user && isTeacher,
  });

  const uniqueSubjects = [...new Map(teacherLoads.map((l: any) => [l.subject?.id, l.subject])).values()].filter(Boolean);
  const uniqueGroups = [...new Map(teacherLoads.map((l: any) => [l.group?.id, l.group])).values()].filter(Boolean);

  const { data: myStudent } = useQuery({
    queryKey: ["hw-my-student", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, group_id, group:groups(name)")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user && isStudent,
  });

  const { data: homeworks = [], isLoading } = useQuery({
    queryKey: ["homeworks", user?.id, isTeacher, isStudent, since, subjectFilter, myStudent?.group_id],
    queryFn: async () => {
      let q = supabase
        .from("homework_assignments")
        .select("*, subject:subjects(name_tg, name_ru), group:groups(name)")
        .order("due_date", { ascending: false });
      
      if (isTeacher) {
        q = q.eq("teacher_id", user!.id);
      } else if (isStudent) {
        if (!myStudent?.group_id) {
          console.warn("Student group_id not found", myStudent);
          return [];
        }
        q = q.eq("group_id", myStudent.group_id);
      }
      
      if (since) q = q.gte("created_at", since);
      if (subjectFilter !== "all") q = q.eq("subject_id", subjectFilter);
      
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["my-submissions", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_submissions")
        .select("*, homework_assignments(title, due_date, max_score, subject:subjects(name_tg, name_ru))")
        .eq("student_id", myStudent!.id);
      return data ?? [];
    },
    enabled: !!myStudent?.id,
  });

  const [selectedHw, setSelectedHw] = useState<string | null>(null);
  const { data: hwSubmissions = [], isLoading: loadingSubmissions } = useQuery({
    queryKey: ["hw-submissions", selectedHw],
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_submissions")
        .select("*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))")
        .eq("homework_id", selectedHw!);
      return data ?? [];
    },
    enabled: !!selectedHw,
  });

  const createHw = useMutation({
    mutationFn: async () => {
      const matchingLoad = (teacherLoads as any[]).find(
        (l) => l.subject?.id === form.subject_id && l.group?.id === form.group_id
      );
      if (!matchingLoad) {
        throw new Error("Сарборӣ барои ин фан ва гурӯҳ ёфт нашуд");
      }

      let fileUrl = form.youtube_url || null;
      if (file) {
        setUploading(true);
        const path = `${form.group_id}/${Date.now()}-${file.name}`;
        const { error: upErr } = await supabase.storage.from("homework-files").upload(path, file);
        if (upErr) throw upErr;
        
        const { data: signed } = await supabase.storage.from("homework-files").createSignedUrl(path, 60 * 60 * 24 * 365);
        fileUrl = signed?.signedUrl ?? path;
      }

      const { error } = await supabase.from("homework_assignments").insert({
        teacher_id: user!.id,
        subject_id: form.subject_id,
        group_id: form.group_id,
        title: form.title,
        description: form.description,
        due_date: form.due_date || new Date().toISOString().slice(0, 10),
        max_score: Number(form.max_score) || 100,
        semester_id: matchingLoad.semester_id,
        file_url: fileUrl,
        status: "published" as any,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["homeworks"] });
      setCreateDialog(false);
      setForm({ subject_id: "", group_id: "", title: "", description: "", due_date: "", max_score: "100", youtube_url: "" });
      setFile(null);
      setUploading(false);
      toast.success("Вазифа нашр шуд");
    },
    onError: (e: any) => {
      setUploading(false);
      toast.error(e.message);
    },
  });

  const gradeSubmission = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { error } = await supabase.from("homework_submissions").update({
        score: Number(gradeForm.score),
        feedback: gradeForm.feedback,
        status: "graded" as any,
        graded_at: new Date().toISOString(),
        graded_by: user!.id,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hw-submissions"] });
      setGradeDialog(null);
      toast.success("Баҳо гузошта шуд");
    },
    onError: () => toast.error("Хато"),
  });

  const submitHw = useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!submitFile && !submitForm.file_url && !submitForm.text_answer) {
        throw new Error("Файл бор кунед ё ҷавоби хаттӣ нависед");
      }

      setUploading(true);
      let finalFileUrl = submitForm.file_url;

      if (submitFile) {
        const path = `submissions/${myStudent!.id}/${assignmentId}/${Date.now()}-${submitFile.name}`;
        const { error: upErr } = await supabase.storage.from("homework-files").upload(path, submitFile);
        if (upErr) throw upErr;
        
        const { data: signed } = await supabase.storage.from("homework-files").createSignedUrl(path, 60 * 60 * 24 * 365);
        finalFileUrl = signed?.signedUrl ?? path;
      }

      const isLate = submitSheet?.due_date && new Date().toISOString() > new Date(submitSheet.due_date).toISOString();
      const { error } = await supabase.from("homework_submissions").upsert({
        homework_id: assignmentId,
        student_id: myStudent!.id,
        file_url: finalFileUrl || null,
        text_answer: submitForm.text_answer || null,
        status: (isLate ? "late" : "submitted") as any,
        submitted_at: new Date().toISOString(),
      } as any, { onConflict: "homework_id,student_id" });
      
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-submissions"] });
      setSubmitSheet(null);
      setSubmitForm({ file_url: "", text_answer: "" });
      setSubmitFile(null);
      setUploading(false);
      toast.success("Вазифа ирсол шуд");
    },
    onError: (e: any) => {
      setUploading(false);
      toast.error(e.message);
    },
  });

  // ── Teacher view ──────────────────────────────────────────────────────────
  if (isTeacher) {
    const selectedHwData = homeworks.find((h: any) => h.id === selectedHw);
    
    const filteredHw = homeworks.filter(h => 
      h.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (i18n.language === 'ru' ? h.subject?.name_ru : h.subject?.name_tg)?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="smart-page-h1 flex items-center gap-2">
              <ClipboardList className="h-6 w-6 text-primary" />
              Идоракунии вазифаҳо
            </h1>
            <p className="smart-page-subtitle">Супоришҳоро нашр кунед ва ирсолоти донишҷӯёнро баҳо диҳед</p>
          </div>
          <Button onClick={() => setCreateDialog(true)} className="premium-btn-primary h-11">
            <Plus className="h-4 w-4 mr-2" /> Вазифаи нав
          </Button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <PremiumCard className="p-4 bg-primary/5 border-primary/10">
            <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-1">Ҳамаи вазифаҳо</p>
            <p className="text-2xl font-black text-primary">{homeworks.length}</p>
          </PremiumCard>
          <PremiumCard className="p-4 bg-blue-500/5 border-blue-500/10">
            <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1">Интизорӣ</p>
            <p className="text-2xl font-black text-blue-600">
              {homeworks.reduce((acc, h: any) => acc + (h.submissions_count || 0), 0)}
            </p>
          </PremiumCard>
          <PremiumCard className="p-4 bg-emerald-500/5 border-emerald-500/10">
            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">Баҳогузорӣ шуд</p>
            <p className="text-2xl font-black text-emerald-600">
               {homeworks.reduce((acc, h: any) => acc + (h.graded_count || 0), 0)}
            </p>
          </PremiumCard>
          <PremiumCard className="p-4 bg-rose-500/5 border-rose-500/10">
            <p className="text-[10px] font-bold text-rose-600 uppercase tracking-widest mb-1">Мӯҳлат гузашт</p>
            <p className="text-2xl font-black text-rose-600">
              {homeworks.filter(h => h.due_date && new Date(h.due_date) < new Date()).length}
            </p>
          </PremiumCard>
        </div>

        {/* Filters Row */}
        <div className="flex flex-col lg:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Ҷустуҷӯ аз рӯи сарлавҳа ё фан..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10 h-10 bg-background/50 border-primary/10 rounded-xl"
            />
          </div>
          <div className="flex gap-2 w-full lg:w-auto">
            <Tabs value={period} onValueChange={(v: any) => setPeriod(v)} className="w-full sm:w-auto">
              <TabsList className="bg-muted/50 p-1 h-10 rounded-xl border border-primary/5">
                <TabsTrigger value="day" className="rounded-lg px-4 text-xs font-bold">Имрӯз</TabsTrigger>
                <TabsTrigger value="week" className="rounded-lg px-4 text-xs font-bold">Ҳафта</TabsTrigger>
                <TabsTrigger value="month" className="rounded-lg px-4 text-xs font-bold">Моҳ</TabsTrigger>
                <TabsTrigger value="all" className="rounded-lg px-4 text-xs font-bold">Ҳама</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select value={subjectFilter} onValueChange={setSubjectFilter}>
              <SelectTrigger className="w-[200px] h-10 bg-background/50 border-primary/10 rounded-xl font-bold text-xs">
                <SelectValue placeholder="Ҳамаи фанҳо" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳамаи фанҳо</SelectItem>
                {uniqueSubjects.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{i18n.language === 'ru' ? s.name_ru : s.name_tg}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
          {/* Left: Homework List */}
          <PremiumCard className="p-0 overflow-hidden flex flex-col max-h-[750px] border-primary/5">
            <div className="px-5 py-4 border-b border-primary/10 bg-muted/30 flex items-center justify-between">
              <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <ClipboardList className="h-3.5 w-3.5" /> Рӯйхати вазифаҳо
              </span>
              <Badge variant="outline" className="bg-background/50 font-bold border-primary/10">{filteredHw.length}</Badge>
            </div>
            <div className="overflow-y-auto flex-1 p-2 space-y-2">
              {isLoading ? (
                <div className="p-12 space-y-4">
                  {[1, 2, 3, 4].map(i => <PremiumSkeleton key={i} className="h-20 rounded-xl" />)}
                </div>
              ) : filteredHw.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center justify-center">
                  <div className="h-16 w-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
                    <BookOpen className="h-8 w-8 text-muted-foreground/30" />
                  </div>
                  <p className="text-sm font-bold text-muted-foreground">Вазифа ёфт нашуд</p>
                </div>
              ) : (
                filteredHw.map((hw: any) => {
                  const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
                  const isActive = hw.id === selectedHw;
                  const isYT = hw.file_url && isYoutubeUrl(hw.file_url);
                  
                  return (
                    <button
                      key={hw.id}
                      onClick={() => setSelectedHw(hw.id === selectedHw ? null : hw.id)}
                      className={`w-full text-left p-4 rounded-2xl transition-all flex items-start gap-4 border group relative overflow-hidden ${
                        isActive 
                          ? "bg-primary/5 border-primary/20 shadow-lg shadow-primary/5 translate-x-1" 
                          : "border-transparent hover:bg-muted/50 hover:border-primary/10"
                      }`}
                    >
                      {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />}
                      
                      <div className={`h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                        isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
                      }`}>
                         {isYT ? <Youtube className="h-5 w-5" /> : hw.file_url ? <FileText className="h-5 w-5" /> : <ClipboardList className="h-5 w-5" />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`font-black text-sm truncate ${isActive ? "text-primary" : "text-foreground"}`}>
                            {hw.title}
                          </p>
                          <ChevronRight className={`h-4 w-4 flex-shrink-0 transition-all ${
                            isActive ? "text-primary translate-x-1" : "text-muted-foreground/20 opacity-0 group-hover:opacity-100"
                          }`} />
                        </div>
                        <p className="text-[11px] font-bold text-muted-foreground mt-1 flex items-center gap-1.5">
                           <span className="truncate">{i18n.language === 'ru' ? hw.subject?.name_ru : hw.subject?.name_tg}</span>
                           <span className="opacity-30">•</span>
                           <span className="text-primary/70">{hw.group?.name}</span>
                        </p>
                        <div className="flex items-center gap-3 mt-3">
                           <div className={`text-[10px] font-black flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                             isExpired ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-background text-muted-foreground border-border/50"
                           }`}>
                             <Clock className="h-3 w-3" />
                             {new Date(hw.due_date).toLocaleDateString("ru-RU")}
                           </div>
                           <div className="text-[10px] font-black text-muted-foreground/60 bg-muted/30 px-2 py-0.5 rounded-md">
                             Бал: {hw.max_score}
                           </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </PremiumCard>

          {/* Right: Submissions Table */}
          <PremiumCard className="p-0 overflow-hidden min-h-[500px] border-primary/5">
            {!selectedHw ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[500px] bg-muted/5">
                <div className="relative">
                  <div className="absolute -inset-4 bg-primary/10 rounded-full blur-2xl animate-pulse" />
                  <BookOpen className="h-16 w-16 text-primary/20 relative" />
                </div>
                <h3 className="text-lg font-black text-foreground mt-6">Вазифаро интихоб кунед</h3>
                <p className="text-sm text-muted-foreground mt-2 max-w-xs text-center">
                  Барои дидани ирсолоти донишҷӯён ва гузоштани баҳо, яке аз вазифаҳоро аз рӯйхати чап интихоб кунед.
                </p>
              </div>
            ) : (
              <div className="flex flex-col h-full animate-in slide-in-from-right-4 duration-300">
                <div className="px-6 py-5 border-b border-primary/10 bg-muted/30 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                      <GraduationCap className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-foreground leading-none">{selectedHwData?.title}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="bg-background/80 text-[10px] font-bold border-primary/10 text-primary">
                          {selectedHwData?.group?.name}
                        </Badge>
                        <span className="text-[10px] font-bold text-muted-foreground">
                          {hwSubmissions.length} ирсолот
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {selectedHwData?.file_url && (
                      <Button variant="outline" size="sm" asChild className="h-9 rounded-xl border-primary/10 font-bold text-xs">
                        <a href={selectedHwData.file_url} target="_blank" rel="noreferrer">
                          {isYoutubeUrl(selectedHwData.file_url) ? <Youtube className="h-4 w-4 mr-2 text-rose-600" /> : <Download className="h-4 w-4 mr-2" />}
                          Мавод
                        </a>
                      </Button>
                    )}
                  </div>
                </div>

                <div className="p-0">
                  {loadingSubmissions ? (
                    <div className="p-8 space-y-4">
                      {[1, 2, 3].map(i => <PremiumSkeleton key={i} className="h-16 rounded-xl" />)}
                    </div>
                  ) : (
                    <SmartTable 
                      data={hwSubmissions}
                      columns={[
                        {
                          header: "№",
                          accessorKey: "id",
                          cell: (info: any) => <span className="text-xs font-mono text-muted-foreground">{info.row.index + 1}</span>,
                          size: 50
                        },
                        {
                          header: "Донишҷӯ",
                          accessorKey: "student",
                          cell: (info: any) => {
                            const sub = info.row.original;
                            return (
                              <div className="flex flex-col">
                                <span className="text-sm font-black text-foreground">
                                  {sub.student?.profile?.last_name} {sub.student?.profile?.first_name}
                                </span>
                                <span className="text-[10px] font-bold text-muted-foreground mt-0.5">{sub.student?.student_id_number}</span>
                              </div>
                            );
                          }
                        },
                        {
                          header: "Ҳолат",
                          accessorKey: "status",
                          cell: (info: any) => {
                            const sub = info.row.original;
                            return (
                              <Badge className={`rounded-lg px-2 py-0.5 text-[10px] font-black border uppercase tracking-wider ${STATUS_STYLE[sub.status]}`}>
                                {STATUS_LABEL[sub.status] || sub.status}
                              </Badge>
                            );
                          }
                        },
                        {
                          header: "Вақти ирсол",
                          accessorKey: "submitted_at",
                          cell: (info: any) => (
                            <span className="text-xs font-bold text-muted-foreground">
                              {new Date(info.getValue()).toLocaleString("ru-RU", { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )
                        },
                        {
                          header: "Баҳо",
                          accessorKey: "score",
                          cell: (info: any) => {
                            const score = info.getValue();
                            return score !== null ? (
                              <span className="font-black text-sm text-primary">{score}</span>
                            ) : (
                              <span className="text-xs font-bold text-muted-foreground/30">—</span>
                            );
                          }
                        },
                        {
                          header: "Амал",
                          id: "actions",
                          cell: (info: any) => {
                            const sub = info.row.original;
                            return (
                              <div className="flex items-center gap-2 justify-end">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => { setGradeDialog(sub); setGradeForm({ score: sub.score?.toString() || "", feedback: sub.feedback || "" }); }}
                                  className="h-8 rounded-lg font-bold text-xs text-primary hover:bg-primary/10"
                                >
                                  {sub.status === "graded" ? "Таҳрир" : "Баҳогузорӣ"}
                                </Button>
                              </div>
                            );
                          }
                        }
                      ]}
                      searchPlaceholder="Донишҷӯро ҷустуҷӯ кунед..."
                      showExport={true}
                    />
                  )}
                </div>
              </div>
            )}
          </PremiumCard>
        </div>

        {/* Create Dialog */}
        <Dialog open={createDialog} onOpenChange={setCreateDialog}>
          <DialogContent className="sm:max-w-[550px] p-0 overflow-hidden rounded-2xl border-primary/10">
            <DialogHeader className="px-6 pt-6 pb-4 bg-muted/30 border-b border-primary/5">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
                <Plus className="h-6 w-6 text-primary" />
              </div>
              <DialogTitle className="text-xl font-black text-foreground">Вазифаи нав</DialogTitle>
              <DialogDescription className="text-sm font-medium text-muted-foreground">
                Маълумоти вазифаро барои донишҷӯён ворид кунед.
              </DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Сарлавҳа <span className="text-rose-500">*</span></Label>
                <Input 
                  value={form.title} 
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))} 
                  className="bg-background/50 border-primary/10 h-11 rounded-xl font-bold" 
                  placeholder="Масалан: Кори мустақилона #1" 
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Тавсиф</Label>
                <Textarea 
                  value={form.description} 
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))} 
                  rows={3} 
                  className="bg-background/50 border-primary/10 rounded-xl resize-none" 
                  placeholder="Шарҳи вазифа..." 
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Фан <span className="text-rose-500">*</span></Label>
                  <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                    <SelectTrigger className="bg-background/50 border-primary/10 h-11 rounded-xl font-bold">
                      <SelectValue placeholder="Интихоб…" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{i18n.language === 'ru' ? s.name_ru : s.name_tg}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Гурӯҳ <span className="text-rose-500">*</span></Label>
                  <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                    <SelectTrigger className="bg-background/50 border-primary/10 h-11 rounded-xl font-bold">
                      <SelectValue placeholder="Интихоб…" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Мӯҳлат</Label>
                  <Input 
                    type="datetime-local" 
                    value={form.due_date} 
                    onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} 
                    className="bg-background/50 border-primary/10 h-11 rounded-xl font-bold" 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Бал (макс)</Label>
                  <Input 
                    type="number" 
                    value={form.max_score} 
                    onChange={e => setForm(p => ({ ...p, max_score: e.target.value }))} 
                    className="bg-background/50 border-primary/10 h-11 rounded-xl font-bold" 
                  />
                </div>
              </div>

              <div className="pt-2 space-y-4">
                <div className="space-y-1.5">
                   <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                     <FileUp className="h-3 w-3" /> Файли замима (Word/Excel/PDF/Img)
                   </Label>
                   <div className="flex items-center gap-2">
                     <Input 
                        type="file" 
                        accept={ACCEPT} 
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)} 
                        className="bg-background/50 border-primary/10 h-11 rounded-xl file:mr-4 file:py-1 file:px-4 file:rounded-lg file:border-0 file:text-[10px] file:font-black file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                      />
                     {file && <Button size="icon" variant="ghost" onClick={() => setFile(null)} className="h-11 w-11 rounded-xl text-rose-500"><X className="h-4 w-4" /></Button>}
                   </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                    <Youtube className="h-3 w-3 text-rose-500" /> Линки YouTube (ба ҷои файл)
                  </Label>
                  <Input 
                    type="url" 
                    placeholder="https://youtube.com/watch?v=..." 
                    value={form.youtube_url}
                    onChange={e => setForm(p => ({ ...p, youtube_url: e.target.value }))}
                    className="bg-background/50 border-primary/10 h-11 rounded-xl font-bold" 
                  />
                </div>
              </div>
            </div>
            <DialogFooter className="p-6 bg-muted/30 border-t border-primary/5">
              <Button variant="outline" onClick={() => setCreateDialog(false)} className="h-11 rounded-xl font-bold">Бекор кардан</Button>
              <Button
                onClick={() => { if (!form.title || !form.subject_id || !form.group_id) return; createHw.mutate(); }}
                disabled={createHw.isPending || uploading}
                className="premium-btn-primary h-11 px-8"
              >
                {createHw.isPending || uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                Нашр кардан
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Grade Dialog */}
        <Dialog open={!!gradeDialog} onOpenChange={() => setGradeDialog(null)}>
          <DialogContent className="sm:max-w-[450px] p-0 overflow-hidden rounded-2xl border-primary/10">
             <DialogHeader className="px-6 pt-6 pb-4 bg-muted/30 border-b border-primary/5">
                <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-2">
                  <CheckCircle className="h-6 w-6 text-emerald-600" />
                </div>
                <DialogTitle className="text-xl font-black text-foreground">Баҳогузорӣ</DialogTitle>
                <DialogDescription className="text-sm font-bold text-muted-foreground mt-1">
                  Донишҷӯ: <span className="text-foreground">{gradeDialog?.student?.profile?.last_name} {gradeDialog?.student?.profile?.first_name}</span>
                </DialogDescription>
             </DialogHeader>
             
             <div className="p-6 space-y-6">
                {/* Submission Content */}
                <div className="space-y-4">
                   <div className="p-4 bg-muted/30 rounded-2xl border border-primary/5">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-2">Ҷавоби донишҷӯ</p>
                      {gradeDialog?.text_answer ? (
                        <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{gradeDialog.text_answer}</p>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">Ҷавоби матнӣ мавҷуд нест</p>
                      )}
                      
                      {gradeDialog?.file_url && (
                        <Button variant="outline" size="sm" asChild className="mt-4 w-full h-10 rounded-xl border-primary/10 font-bold">
                          <a href={gradeDialog.file_url} target="_blank" rel="noreferrer">
                            <Download className="h-4 w-4 mr-2 text-primary" /> Дидани файл
                          </a>
                        </Button>
                      )}
                   </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Баҳо (0 - {selectedHwData?.max_score || 100}) <span className="text-rose-500">*</span></Label>
                    <Input 
                      type="number" 
                      value={gradeForm.score} 
                      onChange={e => setGradeForm(p => ({ ...p, score: e.target.value }))} 
                      className="bg-background/50 border-primary/10 h-11 rounded-xl font-black text-lg text-primary" 
                      placeholder="0" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Тавсия / Эзоҳ</Label>
                    <Textarea 
                      value={gradeForm.feedback} 
                      onChange={e => setGradeForm(p => ({ ...p, feedback: e.target.value }))} 
                      rows={3} 
                      className="bg-background/50 border-primary/10 rounded-xl resize-none" 
                      placeholder="Фикри худро нависед..." 
                    />
                  </div>
                </div>
             </div>

            <DialogFooter className="p-6 bg-muted/30 border-t border-primary/5">
              <Button variant="outline" onClick={() => setGradeDialog(null)} className="h-11 rounded-xl font-bold">Бекор</Button>
              <Button
                onClick={() => { if (!gradeForm.score) return; gradeSubmission.mutate({ id: gradeDialog.id }); }}
                disabled={gradeSubmission.isPending}
                className="premium-btn-primary h-11 px-8"
              >
                {gradeSubmission.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Захира кардан
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── Student view ──────────────────────────────────────────────────────────
  const activeHomeworks = homeworks.filter((hw: any) => {
    const sub = submissions.find((s: any) => s.homework_id === hw.id);
    return !sub || sub.status === "not_submitted";
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto pb-10">
      {/* Dynamic Header */}
      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-blue-500/20 rounded-[32px] blur-xl opacity-50 group-hover:opacity-70 transition duration-1000"></div>
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-background/60 backdrop-blur-xl p-8 rounded-[32px] border border-primary/10">
          <div className="flex items-center gap-6">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
              <GraduationCap className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-foreground">
                Вазифаҳои хонагӣ
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className="bg-primary/5 border-primary/10 text-primary font-bold">
                   Гурӯҳ: {myStudent?.group?.name || "..."}
                </Badge>
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 ml-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Системи академӣ
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex gap-4">
             <div className="bg-muted/30 p-4 rounded-2xl border border-primary/5 min-w-[140px]">
               <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Ҷорӣ</p>
               <div className="flex items-end gap-2">
                 <p className="text-3xl font-black text-foreground leading-none">{activeHomeworks.length}</p>
                 <p className="text-[11px] font-bold text-primary mb-1">вазифа</p>
               </div>
             </div>
             <div className="bg-emerald-500/5 p-4 rounded-2xl border border-emerald-500/10 min-w-[140px]">
               <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Иҷрошуда</p>
               <div className="flex items-end gap-2">
                 <p className="text-3xl font-black text-emerald-600 leading-none">{submissions.length}</p>
                 <p className="text-[11px] font-bold text-emerald-600 mb-1">сабт</p>
               </div>
             </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="active" className="space-y-6">
        <div className="flex items-center justify-between">
          <TabsList className="bg-muted/50 p-1 rounded-2xl border border-primary/5">
            <TabsTrigger value="active" className="rounded-xl px-6 py-2.5 text-sm font-bold data-[state=active]:bg-background data-[state=active]:shadow-lg data-[state=active]:text-primary transition-all">
              Вазифаҳои ҷорӣ
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-xl px-6 py-2.5 text-sm font-bold data-[state=active]:bg-background data-[state=active]:shadow-lg data-[state=active]:text-primary transition-all">
              Таърихи ирсолот
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="active" className="animate-in slide-in-from-bottom-4 duration-500 m-0">
          {isLoading ? (
            <div className="grid md:grid-cols-2 gap-6">
               {[1, 2, 3, 4].map(i => <PremiumSkeleton key={i} className="h-64 rounded-[32px]" />)}
            </div>
          ) : isStudent && !myStudent && !isLoading ? (
            <PremiumCard className="p-20 flex flex-col items-center justify-center text-center border-rose-500/10 bg-rose-500/5 rounded-[40px]">
              <div className="h-24 w-24 bg-rose-500/10 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-rose-500/10">
                <Info className="h-12 w-12 text-rose-600" />
              </div>
              <h3 className="text-2xl font-black text-foreground">Профили донишҷӯ ёфт нашуд</h3>
              <p className="text-muted-foreground mt-4 max-w-sm leading-relaxed font-medium">
                Шумо дар рӯйхати фаъоли донишҷӯён ба қайд гирифта нашудаед. Лутфан ба шуъбаи таълим муроҷиат намоед.
              </p>
            </PremiumCard>
          ) : activeHomeworks.length === 0 ? (
            <PremiumCard className="p-20 flex flex-col items-center justify-center text-center border-emerald-500/10 bg-emerald-500/5 rounded-[40px]">
              <div className="h-24 w-24 bg-emerald-500/10 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-500/10">
                <CheckCircle className="h-12 w-12 text-emerald-600" />
              </div>
              <h3 className="text-2xl font-black text-foreground">Ҳамаи вазифаҳо иҷро шуданд</h3>
              <p className="text-muted-foreground mt-4 max-w-sm leading-relaxed font-medium">
                Аъло! Барои шумо айни замон ягон вазифаи фаъол нест. Шумо метавонед таърихи ирсолотро тафтиш кунед.
              </p>
            </PremiumCard>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {activeHomeworks.map((hw: any) => {
                const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
                const isYT = hw.file_url && isYoutubeUrl(hw.file_url);
                
                return (
                  <PremiumCard key={hw.id} className="p-0 overflow-hidden group hover:shadow-2xl hover:shadow-primary/10 transition-all duration-500 border-primary/5 rounded-[32px] flex flex-col h-full">
                    <div className="p-8 flex-1">
                      <div className="flex items-center justify-between gap-4 mb-6">
                        <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-black uppercase tracking-widest text-[9px] py-1 px-3 rounded-lg">
                          {i18n.language === 'ru' ? hw.subject?.name_ru : hw.subject?.name_tg}
                        </Badge>
                        <div className="flex items-center gap-2">
                           {isExpired && <Badge variant="destructive" className="font-black uppercase tracking-widest text-[9px] py-1 px-3 rounded-lg animate-pulse">Гузашт</Badge>}
                           <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-white transition-colors">
                              <BookOpen className="h-4 w-4" />
                           </div>
                        </div>
                      </div>

                      <h3 className="text-xl font-black text-foreground group-hover:text-primary transition-colors leading-tight mb-4">{hw.title}</h3>
                      {hw.description && (
                        <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3 mb-6 font-medium">
                          {hw.description}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-3 mt-auto">
                        <div className="p-3 rounded-2xl bg-muted/30 border border-primary/5">
                          <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-primary" /> Мӯҳлати ниҳоӣ
                          </p>
                          <p className="text-xs font-black text-foreground">
                            {new Date(hw.due_date).toLocaleDateString("ru-RU", { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-primary/5 border border-primary/10">
                          <p className="text-[9px] font-black text-primary uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                            <CheckCircle className="h-3 w-3" /> Холи ниҳоӣ
                          </p>
                          <p className="text-xs font-black text-primary">{hw.max_score} балл</p>
                        </div>
                      </div>
                    </div>

                    <div className="px-8 py-6 bg-muted/20 border-t border-primary/5 flex items-center justify-between gap-4">
                      {hw.file_url ? (
                        <Button variant="outline" size="sm" asChild className="h-10 rounded-xl border-primary/10 font-bold text-xs bg-background/50 hover:bg-background shadow-sm">
                          <a href={hw.file_url} target="_blank" rel="noreferrer">
                            {isYT ? <Youtube className="h-4 w-4 mr-2 text-rose-600" /> : <Download className="h-4 w-4 mr-2 text-primary" />}
                            {isYT ? "Тамошои видео" : "Гирифтани мавод"}
                          </a>
                        </Button>
                      ) : <div />}
                      
                      <Button
                        onClick={() => { setSubmitSheet(hw); setSubmitForm({ file_url: "", text_answer: "" }); setSubmitFile(null); }}
                        className="premium-btn-primary h-11 px-6 rounded-xl shadow-lg shadow-primary/20 font-bold text-xs"
                      >
                        <Send className="h-4 w-4 mr-2" /> Супоридан
                      </Button>
                    </div>
                  </PremiumCard>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="animate-in slide-in-from-bottom-4 duration-500 m-0">
          <PremiumCard className="p-0 overflow-hidden rounded-[32px] border-primary/5 shadow-xl shadow-primary/5">
             <div className="px-8 py-6 border-b border-primary/10 bg-muted/30 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-foreground">Таърихи супоришҳо</h3>
                  <p className="text-xs font-medium text-muted-foreground mt-1">Рӯйхати вазифаҳои баҳогузоришуда ва ирсолшуда</p>
                </div>
                <Badge className="bg-primary/10 text-primary font-black border-none px-4 py-1.5 rounded-xl">
                  Ҳамагӣ: {submissions.length}
                </Badge>
             </div>
             
             <div className="p-0">
                {submissions.length === 0 ? (
                  <div className="p-20 text-center flex flex-col items-center justify-center">
                    <div className="h-20 w-20 bg-muted/50 rounded-full flex items-center justify-center mb-6">
                      <Clock className="h-10 w-10 text-muted-foreground/20" />
                    </div>
                    <p className="text-sm font-bold text-muted-foreground">Шумо ҳанӯз ягон вазифаро ирсол накардаед</p>
                  </div>
                ) : (
                  <SmartTable 
                    data={submissions}
                    columns={[
                      {
                        header: "Вазифа",
                        accessorKey: "homework_assignments",
                        cell: (info: any) => {
                          const sub = info.row.original;
                          return (
                            <div className="flex flex-col max-w-[250px]">
                              <span className="text-sm font-black text-foreground truncate">{sub.homework_assignments?.title}</span>
                              <span className="text-[10px] font-bold text-muted-foreground mt-1 truncate">
                                {i18n.language === 'ru' ? sub.homework_assignments?.subject?.name_ru : sub.homework_assignments?.subject?.name_tg}
                              </span>
                            </div>
                          );
                        }
                      },
                      {
                        header: "Ҳолат",
                        accessorKey: "status",
                        cell: (info: any) => (
                          <Badge className={`rounded-lg px-2.5 py-1 text-[9px] font-black border uppercase tracking-widest ${STATUS_STYLE[info.getValue()]}`}>
                            {STATUS_LABEL[info.getValue()] || info.getValue()}
                          </Badge>
                        )
                      },
                      {
                        header: "Вақти ирсол",
                        accessorKey: "submitted_at",
                        cell: (info: any) => (
                          <span className="text-xs font-bold text-muted-foreground">
                            {new Date(info.getValue()).toLocaleString("ru-RU", { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )
                      },
                      {
                        header: "Баҳо",
                        accessorKey: "score",
                        cell: (info: any) => {
                          const sub = info.row.original;
                          return sub.score !== null ? (
                            <div className="flex items-end gap-1">
                              <span className="text-lg font-black text-primary leading-none">{sub.score}</span>
                              <span className="text-[10px] font-bold text-muted-foreground opacity-50 mb-0.5">/{sub.homework_assignments?.max_score}</span>
                            </div>
                          ) : <span className="text-xs font-bold text-muted-foreground/30">—</span>;
                        }
                      },
                      {
                        header: "Тавсияи муаллим",
                        accessorKey: "feedback",
                        cell: (info: any) => (
                          <div className="max-w-[200px]">
                             <p className="text-xs font-medium text-foreground italic line-clamp-1">{info.getValue() || "Эзоҳ нест"}</p>
                          </div>
                        )
                      }
                    ]}
                    searchPlaceholder="Ҷустуҷӯ аз рӯи вазифа..."
                  />
                )}
             </div>
          </PremiumCard>
        </TabsContent>
      </Tabs>

      {/* Submit Sheet - Student File Upload */}
      <Sheet open={!!submitSheet} onOpenChange={() => setSubmitSheet(null)}>
        <SheetContent className="sm:max-w-xl w-full p-0 overflow-hidden border-primary/10 rounded-l-[32px]">
          <SheetHeader className="p-8 bg-muted/30 border-b border-primary/5">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-xl shadow-primary/5">
                 <Send className="h-7 w-7 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-2xl font-black text-foreground">Супоридани вазифа</SheetTitle>
                <div className="flex items-center gap-2 mt-1">
                   <Badge variant="outline" className="bg-primary/5 border-primary/10 text-primary font-bold text-[10px]">
                      {submitSheet?.subject?.name_tg || submitSheet?.subject?.name_ru}
                   </Badge>
                </div>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-background/50 border border-primary/5">
               <p className="text-sm font-bold text-foreground leading-relaxed">{submitSheet?.title}</p>
               <div className="flex items-center gap-4 mt-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                    <Clock className="h-3 w-3 text-primary" /> Мӯҳлат: {new Date(submitSheet?.due_date).toLocaleDateString()}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-black text-primary uppercase tracking-widest">
                    <CheckCircle className="h-3 w-3" /> Макс: {submitSheet?.max_score} б
                  </div>
               </div>
            </div>
          </SheetHeader>
          
          <div className="p-8 space-y-8 overflow-y-auto max-h-[calc(100vh-320px)]">
            {/* File Upload Section */}
            <div className="space-y-3">
              <Label className="flex items-center gap-2 text-[11px] font-black text-muted-foreground uppercase tracking-widest">
                <FileUp className="h-4 w-4 text-primary" /> Боргузории файл
              </Label>
              <div className={`relative group border-2 border-dashed rounded-3xl p-8 transition-all flex flex-col items-center justify-center text-center gap-4 ${
                submitFile ? "border-emerald-500/50 bg-emerald-500/5" : "border-primary/10 hover:border-primary/30 hover:bg-primary/5"
              }`}>
                <input 
                  type="file" 
                  accept={ACCEPT} 
                  onChange={(e) => setSubmitFile(e.target.files?.[0] ?? null)}
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />
                <div className={`h-16 w-16 rounded-full flex items-center justify-center mb-2 transition-transform group-hover:scale-110 duration-500 ${
                  submitFile ? "bg-emerald-500/20 text-emerald-600" : "bg-primary/10 text-primary"
                }`}>
                  {submitFile ? <CheckCircle className="h-8 w-8" /> : <FileUp className="h-8 w-8" />}
                </div>
                {submitFile ? (
                  <div className="z-20">
                    <p className="text-sm font-black text-foreground line-clamp-1">{submitFile.name}</p>
                    <p className="text-[10px] font-bold text-muted-foreground mt-1">{(submitFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    <Button variant="ghost" size="sm" onClick={() => setSubmitFile(null)} className="mt-4 text-rose-500 hover:text-rose-600 font-bold text-[10px] uppercase">
                       Тоза кардан
                    </Button>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-black text-foreground">Файлро кашола кунед ё интихоб намоед</p>
                    <p className="text-xs font-medium text-muted-foreground mt-2">Word, PDF, Excel ё Тасвирҳо (макс. 10MB)</p>
                  </div>
                )}
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-primary/5"></span>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-black">
                <span className="bg-background px-4 text-muted-foreground/30 tracking-widest">Ё ИСТИНОД</span>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2 text-[11px] font-black text-muted-foreground uppercase tracking-widest">
                <Send className="h-4 w-4 text-primary" /> Линки мавод (Google Drive/Dropbox/...)
              </Label>
              <Input
                value={submitForm.file_url}
                onChange={e => setSubmitForm(p => ({ ...p, file_url: e.target.value }))}
                placeholder="https://…"
                className="bg-background/50 border-primary/10 h-14 rounded-2xl font-bold px-6 focus:ring-primary/20"
              />
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2 text-[11px] font-black text-muted-foreground uppercase tracking-widest">
                <FileText className="h-4 w-4 text-primary" /> Ҷавоби хаттӣ / Шарҳ
              </Label>
              <Textarea
                value={submitForm.text_answer}
                onChange={e => setSubmitForm(p => ({ ...p, text_answer: e.target.value }))}
                rows={6}
                placeholder="Ҷавоби худро дар ин ҷо нависед..."
                className="bg-background/50 border-primary/10 rounded-3xl resize-none font-medium leading-relaxed p-6 focus:ring-primary/20"
              />
            </div>
          </div>

          <SheetFooter className="p-8 bg-muted/30 border-t border-primary/5 flex-row gap-4">
            <Button variant="outline" className="flex-1 h-14 rounded-2xl font-black text-sm uppercase tracking-widest transition-all hover:bg-background" onClick={() => setSubmitSheet(null)}>
               Бекор кардан
            </Button>
            <Button
              className="flex-[1.5] premium-btn-primary h-14 rounded-2xl shadow-xl shadow-primary/20 font-black text-sm uppercase tracking-widest"
              onClick={() => submitHw.mutate(submitSheet.id)}
              disabled={submitHw.isPending || uploading}
            >
              {submitHw.isPending || uploading ? <Loader2 className="h-5 w-5 animate-spin mr-3" /> : <CheckCircle className="h-5 w-5 mr-3" />}
              Ирсол кардан
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
