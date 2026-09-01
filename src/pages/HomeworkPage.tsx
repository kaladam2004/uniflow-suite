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
import { Skeleton } from "@/components/ui/skeleton";
import {
  BookOpen, Plus, Clock, CheckCircle, Send, FileUp, FileText,
  ChevronRight, Loader2, Youtube, X, Download, Search,
  GraduationCap, ClipboardList, Info, Check
} from "lucide-react";
import { toast } from "sonner";
import { startOfDay, startOfWeek, startOfMonth, formatISO, subDays } from "date-fns";
import { useTranslation } from "react-i18next";

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  pending: { bg: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" },
  not_submitted: { bg: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" },
  submitted: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  graded: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  late: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" },
  rejected: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" },
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Ирсол нашуд",
  not_submitted: "Ирсол нашуд",
  submitted: "Ирсол шуд",
  graded: "Баҳогузорӣ шуд",
  late: "Дер",
  rejected: "Рад шуд",
};

const ACCEPT = ".doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.pdf";

function isYoutubeUrl(u: string) {
  return /(?:youtube\.com|youtu\.be)/i.test(u);
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.pending;
  return (
    <span
      className="inline-flex text-[10.5px] font-bold px-2 py-0.5 rounded-lg uppercase tracking-wide"
      style={{ background: s.bg, color: s.color }}
    >
      {STATUS_LABEL[status] || status}
    </span>
  );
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

  const homeworkIds = useMemo(() => (homeworks as any[]).map((h) => h.id), [homeworks]);
  const { data: allSubmissions = [] } = useQuery({
    queryKey: ["hw-all-submissions", homeworkIds],
    queryFn: async () => {
      if (!homeworkIds.length) return [];
      const { data } = await supabase
        .from("homework_submissions")
        .select("homework_id, status")
        .in("homework_id", homeworkIds);
      return data ?? [];
    },
    enabled: isTeacher && homeworkIds.length > 0,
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

    const stats = [
      { icon: ClipboardList, label: "Ҳамаи вазифаҳо", value: homeworks.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
      { icon: Send, label: "Ирсолот", value: allSubmissions.length, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
      { icon: CheckCircle, label: "Баҳогузорӣ шуд", value: (allSubmissions as any[]).filter((s) => s.status === "graded").length, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
      { icon: Clock, label: "Мӯҳлат гузашт", value: homeworks.filter(h => h.due_date && new Date(h.due_date) < new Date()).length, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.12)" },
    ];

    return (
      <div className="space-y-5 w-full">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Идоракунии вазифаҳо</h1>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Супоришҳоро нашр кунед ва ирсолоти донишҷӯёнро баҳогузорӣ кунед
            </p>
          </div>
          <Button onClick={() => setCreateDialog(true)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <Plus className="h-3.5 w-3.5" /> Вазифаи нав
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                type="text"
                placeholder="Ҷустуҷӯ аз рӯи сарлавҳа ё фан..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
            </div>
          </div>

          <Tabs value={period} onValueChange={(v: any) => setPeriod(v)}>
            <TabsList className="h-9 p-1 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
              <TabsTrigger value="day" className="rounded-lg px-3 text-[12px] font-semibold">Имрӯз</TabsTrigger>
              <TabsTrigger value="week" className="rounded-lg px-3 text-[12px] font-semibold">Ҳафта</TabsTrigger>
              <TabsTrigger value="month" className="rounded-lg px-3 text-[12px] font-semibold">Моҳ</TabsTrigger>
              <TabsTrigger value="all" className="rounded-lg px-3 text-[12px] font-semibold">Ҳама</TabsTrigger>
            </TabsList>
          </Tabs>

          <Select value={subjectFilter} onValueChange={setSubjectFilter}>
            <SelectTrigger className="h-9 w-[200px] rounded-xl text-[12.5px]">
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

        <div className="grid lg:grid-cols-[360px_1fr] gap-4 items-start">
          {/* Left: Homework List */}
          <div className="rounded-2xl overflow-hidden flex flex-col max-h-[750px]"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <span className="text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                <ClipboardList className="h-3.5 w-3.5" /> Рӯйхати вазифаҳо
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                {filteredHw.length}
              </span>
            </div>
            <div className="overflow-y-auto flex-1">
              {isLoading ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
                </div>
              ) : filteredHw.length === 0 ? (
                <div className="p-10 text-center flex flex-col items-center justify-center">
                  <div className="h-14 w-14 rounded-full flex items-center justify-center mb-3" style={{ background: "hsl(var(--muted)/0.6)" }}>
                    <BookOpen className="h-6 w-6" style={{ color: "hsl(var(--muted-foreground)/0.5)" }} />
                  </div>
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Вазифа ёфт нашуд</p>
                </div>
              ) : (
                <div>
                  {filteredHw.map((hw: any) => {
                    const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
                    const isActive = hw.id === selectedHw;
                    const isYT = hw.file_url && isYoutubeUrl(hw.file_url);

                    return (
                      <button
                        key={hw.id}
                        onClick={() => setSelectedHw(hw.id === selectedHw ? null : hw.id)}
                        className="w-full text-left px-4 py-3 flex items-start gap-3 transition-colors relative"
                        style={{
                          background: isActive ? "hsl(var(--primary)/0.06)" : "transparent",
                          borderBottom: "1px solid hsl(var(--border))",
                        }}
                        onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                        onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
                      >
                        {isActive && <div className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ background: "hsl(var(--primary))" }} />}

                        <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{
                            background: isActive ? "hsl(var(--primary))" : "hsl(var(--muted)/0.7)",
                            color: isActive ? "hsl(var(--primary-foreground))" : "hsl(var(--muted-foreground))",
                          }}>
                          {isYT ? <Youtube className="h-4 w-4" /> : hw.file_url ? <FileText className="h-4 w-4" /> : <ClipboardList className="h-4 w-4" />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[13px] font-bold truncate" style={{ color: isActive ? "hsl(var(--primary))" : "hsl(var(--foreground))" }}>
                              {hw.title}
                            </p>
                            <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: isActive ? "hsl(var(--primary))" : "hsl(var(--muted-foreground)/0.3)" }} />
                          </div>
                          <p className="text-[11px] mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {i18n.language === 'ru' ? hw.subject?.name_ru : hw.subject?.name_tg}
                            <span className="opacity-50"> • </span>
                            {hw.group?.name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-2">
                            <span className="text-[10px] font-bold flex items-center gap-1 px-2 py-0.5 rounded-lg"
                              style={isExpired
                                ? { background: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" }
                                : { background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                              <Clock className="h-2.5 w-2.5" />
                              {new Date(hw.due_date).toLocaleDateString("ru-RU")}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted)/0.4)", color: "hsl(var(--muted-foreground))" }}>
                              Бал: {hw.max_score}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Submissions */}
          <div className="rounded-2xl overflow-hidden min-h-[500px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            {!selectedHw ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[500px]">
                <div className="h-16 w-16 rounded-full flex items-center justify-center" style={{ background: "hsl(var(--primary)/0.08)" }}>
                  <BookOpen className="h-8 w-8" style={{ color: "hsl(var(--primary)/0.4)" }} />
                </div>
                <h3 className="text-[16px] font-bold mt-5" style={{ color: "hsl(var(--foreground))" }}>Вазифаро интихоб кунед</h3>
                <p className="text-[13px] mt-2 max-w-xs text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Барои дидани ирсолоти донишҷӯён ва гузоштани баҳо, яке аз вазифаҳоро аз рӯйхати чап интихоб кунед.
                </p>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                <div className="px-5 py-4 flex items-center justify-between flex-wrap gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--primary)/0.1)" }}>
                      <GraduationCap className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
                    </div>
                    <div>
                      <h3 className="text-[14.5px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{selectedHwData?.title}</h3>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--primary)/0.08)", color: "hsl(var(--primary))" }}>
                          {selectedHwData?.group?.name}
                        </span>
                        <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {hwSubmissions.length} ирсолот
                        </span>
                      </div>
                    </div>
                  </div>

                  {selectedHwData?.file_url && (
                    <Button variant="outline" size="sm" asChild className="h-8 rounded-lg text-[12px]">
                      <a href={selectedHwData.file_url} target="_blank" rel="noreferrer">
                        {isYoutubeUrl(selectedHwData.file_url) ? <Youtube className="h-3.5 w-3.5 mr-1.5" style={{ color: "hsl(0 72% 51%)" }} /> : <Download className="h-3.5 w-3.5 mr-1.5" />}
                        Мавод
                      </a>
                    </Button>
                  )}
                </div>

                <div className="flex-1 overflow-x-auto">
                  {loadingSubmissions ? (
                    <div className="p-6 space-y-3">
                      {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}
                    </div>
                  ) : hwSubmissions.length === 0 ? (
                    <div className="py-16 text-center">
                      <Info className="h-8 w-8 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.4)" }} />
                      <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз ягон донишҷӯ ирсол накардааст</p>
                    </div>
                  ) : (
                    <table className="w-full text-[13px]">
                      <thead>
                        <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                          <th className="text-left px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                          <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                          <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Вақти ирсол</th>
                          <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Баҳо</th>
                          <th className="text-right px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Амал</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hwSubmissions.map((sub: any) => (
                          <tr key={sub.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                            <td className="px-5 py-3">
                              <p className="font-bold" style={{ color: "hsl(var(--foreground))" }}>
                                {sub.student?.profile?.last_name} {sub.student?.profile?.first_name}
                              </p>
                              <p className="text-[10.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{sub.student?.student_id_number}</p>
                            </td>
                            <td className="px-3 py-3"><StatusBadge status={sub.status} /></td>
                            <td className="px-3 py-3" style={{ color: "hsl(var(--muted-foreground))" }}>
                              {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString("ru-RU", { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : "—"}
                            </td>
                            <td className="px-3 py-3">
                              {sub.score !== null ? (
                                <span className="font-bold" style={{ color: "hsl(var(--primary))" }}>{sub.score}</span>
                              ) : (
                                <span style={{ color: "hsl(var(--muted-foreground)/0.4)" }}>—</span>
                              )}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => { setGradeDialog(sub); setGradeForm({ score: sub.score?.toString() || "", feedback: sub.feedback || "" }); }}
                                className="h-7 rounded-lg text-[12px] font-semibold"
                                style={{ color: "hsl(var(--primary))" }}
                              >
                                {sub.status === "graded" ? "Таҳрир" : "Баҳогузорӣ"}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Create Dialog */}
        <Dialog open={createDialog} onOpenChange={setCreateDialog}>
          <DialogContent className="sm:max-w-[550px] p-0 overflow-hidden rounded-2xl">
            <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(var(--primary)/0.1)" }}>
                  <Plus className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
                </div>
                <div>
                  <DialogTitle className="text-[15px] font-bold">Вазифаи нав</DialogTitle>
                  <DialogDescription className="text-[12.5px]">Маълумоти вазифаро барои донишҷӯён ворид кунед</DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Сарлавҳа <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input
                  value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  className="h-10 rounded-xl text-[13px]"
                  placeholder="Масалан: Кори мустақилона #1"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
                <Textarea
                  value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  rows={3}
                  className="rounded-xl text-[13px] resize-none"
                  placeholder="Шарҳи вазифа..."
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Фан <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                  </Label>
                  <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]">
                      <SelectValue placeholder="Интихоб…" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{i18n.language === 'ru' ? s.name_ru : s.name_tg}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                  </Label>
                  <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]">
                      <SelectValue placeholder="Интихоб…" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Мӯҳлат</Label>
                  <Input
                    type="datetime-local"
                    value={form.due_date}
                    onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))}
                    className="h-10 rounded-xl text-[13px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Бал (макс)</Label>
                  <Input
                    type="number"
                    value={form.max_score}
                    onChange={e => setForm(p => ({ ...p, max_score: e.target.value }))}
                    className="h-10 rounded-xl text-[13px]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <FileUp className="h-3.5 w-3.5" /> Файли замима (Word/Excel/PDF/Img)
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="file"
                    accept={ACCEPT}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="h-10 rounded-xl text-[12.5px] file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-[10.5px] file:font-semibold file:bg-primary file:text-primary-foreground"
                  />
                  {file && (
                    <Button size="icon" variant="ghost" onClick={() => setFile(null)} className="h-10 w-10 rounded-xl flex-shrink-0" style={{ color: "hsl(0 72% 51%)" }}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <Youtube className="h-3.5 w-3.5" style={{ color: "hsl(0 72% 51%)" }} /> Линки YouTube (ба ҷои файл)
                </Label>
                <Input
                  type="url"
                  placeholder="https://youtube.com/watch?v=..."
                  value={form.youtube_url}
                  onChange={e => setForm(p => ({ ...p, youtube_url: e.target.value }))}
                  className="h-10 rounded-xl text-[13px]"
                />
              </div>
            </div>
            <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
              <Button variant="ghost" onClick={() => setCreateDialog(false)} className="rounded-xl text-[13px]">Бекор кардан</Button>
              <Button
                onClick={() => { if (!form.title || !form.subject_id || !form.group_id) return; createHw.mutate(); }}
                disabled={createHw.isPending || uploading}
                className="flex-1 rounded-xl text-[13px] gap-1.5"
              >
                {createHw.isPending || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Нашр кардан
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Grade Dialog */}
        <Dialog open={!!gradeDialog} onOpenChange={() => setGradeDialog(null)}>
          <DialogContent className="sm:max-w-[450px] p-0 overflow-hidden rounded-2xl">
            <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(160 70% 36% / 0.12)" }}>
                  <CheckCircle className="h-5 w-5" style={{ color: "hsl(160 68% 30%)" }} />
                </div>
                <div>
                  <DialogTitle className="text-[15px] font-bold">Баҳогузорӣ</DialogTitle>
                  <DialogDescription className="text-[12.5px]">
                    Донишҷӯ: <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{gradeDialog?.student?.profile?.last_name} {gradeDialog?.student?.profile?.first_name}</span>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="p-4 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                <p className="text-[10.5px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷавоби донишҷӯ</p>
                {gradeDialog?.text_answer ? (
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--foreground))" }}>{gradeDialog.text_answer}</p>
                ) : (
                  <p className="text-[12px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷавоби матнӣ мавҷуд нест</p>
                )}

                {gradeDialog?.file_url && (
                  <Button variant="outline" size="sm" asChild className="mt-3 w-full h-9 rounded-lg text-[12.5px]">
                    <a href={gradeDialog.file_url} target="_blank" rel="noreferrer">
                      <Download className="h-3.5 w-3.5 mr-2" style={{ color: "hsl(var(--primary))" }} /> Дидани файл
                    </a>
                  </Button>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Баҳо (0 - {selectedHwData?.max_score || 100}) <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input
                  type="number"
                  value={gradeForm.score}
                  onChange={e => setGradeForm(p => ({ ...p, score: e.target.value }))}
                  className="h-11 rounded-xl text-[16px] font-bold"
                  style={{ color: "hsl(var(--primary))" }}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсия / Эзоҳ</Label>
                <Textarea
                  value={gradeForm.feedback}
                  onChange={e => setGradeForm(p => ({ ...p, feedback: e.target.value }))}
                  rows={3}
                  className="rounded-xl text-[13px] resize-none"
                  placeholder="Фикри худро нависед..."
                />
              </div>
            </div>

            <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
              <Button variant="ghost" onClick={() => setGradeDialog(null)} className="rounded-xl text-[13px]">Бекор</Button>
              <Button
                onClick={() => { if (!gradeForm.score) return; gradeSubmission.mutate({ id: gradeDialog.id }); }}
                disabled={gradeSubmission.isPending}
                className="flex-1 rounded-xl text-[13px] gap-1.5"
              >
                {gradeSubmission.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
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
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Вазифаҳои хонагӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Гурӯҳ: {myStudent?.group?.name || "…"}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
            <ClipboardList style={{ width: 16, height: 16, color: "hsl(217 80% 48%)" }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{activeHomeworks.length}</p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Вазифаҳои ҷорӣ</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(160 70% 36% / 0.12)" }}>
            <CheckCircle style={{ width: 16, height: 16, color: "hsl(160 68% 30%)" }} strokeWidth={2} />
          </div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{submissions.length}</p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Иҷрошуда</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="active" className="w-full">
        <TabsList className="w-full justify-start rounded-none h-auto p-0 bg-transparent gap-6" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <TabsTrigger value="active"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-[13px] font-semibold text-muted-foreground data-[state=active]:text-foreground">
            Вазифаҳои ҷорӣ
          </TabsTrigger>
          <TabsTrigger value="history"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-[13px] font-semibold text-muted-foreground data-[state=active]:text-foreground">
            Таърихи ирсолот
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-6 pt-2">
          {isLoading ? (
            <div className="grid md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-56 rounded-2xl" />)}
            </div>
          ) : isStudent && !myStudent && !isLoading ? (
            <div className="py-16 text-center rounded-2xl" style={{ background: "hsl(0 78% 52% / 0.05)", border: "1px solid hsl(0 78% 52% / 0.15)" }}>
              <div className="h-16 w-16 mx-auto rounded-full flex items-center justify-center mb-4" style={{ background: "hsl(0 78% 52% / 0.12)" }}>
                <Info className="h-8 w-8" style={{ color: "hsl(0 72% 44%)" }} />
              </div>
              <h3 className="text-[16px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Профили донишҷӯ ёфт нашуд</h3>
              <p className="text-[13px] mt-2 max-w-sm mx-auto leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                Шумо дар рӯйхати фаъоли донишҷӯён ба қайд гирифта нашудаед. Лутфан ба шуъбаи таълим муроҷиат намоед.
              </p>
            </div>
          ) : activeHomeworks.length === 0 ? (
            <div className="py-16 text-center rounded-2xl" style={{ background: "hsl(160 70% 36% / 0.05)", border: "1px solid hsl(160 70% 36% / 0.15)" }}>
              <div className="h-16 w-16 mx-auto rounded-full flex items-center justify-center mb-4" style={{ background: "hsl(160 70% 36% / 0.12)" }}>
                <CheckCircle className="h-8 w-8" style={{ color: "hsl(160 68% 30%)" }} />
              </div>
              <h3 className="text-[16px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҳамаи вазифаҳо иҷро шуданд</h3>
              <p className="text-[13px] mt-2 max-w-sm mx-auto leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                Аъло! Барои шумо айни замон ягон вазифаи фаъол нест. Шумо метавонед таърихи ирсолотро тафтиш кунед.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {activeHomeworks.map((hw: any) => {
                const isExpired = hw.due_date && new Date(hw.due_date) < new Date();
                const isYT = hw.file_url && isYoutubeUrl(hw.file_url);

                return (
                  <div key={hw.id} className="rounded-2xl overflow-hidden flex flex-col transition-shadow hover:shadow-sm"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                    <div className="p-5 flex-1">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <span className="text-[10.5px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg"
                          style={{ background: "hsl(var(--primary)/0.08)", color: "hsl(var(--primary))" }}>
                          {i18n.language === 'ru' ? hw.subject?.name_ru : hw.subject?.name_tg}
                        </span>
                        {isExpired && (
                          <span className="text-[10.5px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg"
                            style={{ background: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" }}>
                            Гузашт
                          </span>
                        )}
                      </div>

                      <h3 className="text-[16px] font-bold leading-tight mb-2" style={{ color: "hsl(var(--foreground))" }}>{hw.title}</h3>
                      {hw.description && (
                        <p className="text-[12.5px] leading-relaxed line-clamp-3 mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {hw.description}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 mt-4">
                        <div className="p-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                          <p className="text-[9.5px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                            <Clock className="h-3 w-3" style={{ color: "hsl(var(--primary))" }} /> Мӯҳлат
                          </p>
                          <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                            {new Date(hw.due_date).toLocaleDateString("ru-RU", { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl" style={{ background: "hsl(var(--primary)/0.06)", border: "1px solid hsl(var(--primary)/0.1)" }}>
                          <p className="text-[9.5px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1" style={{ color: "hsl(var(--primary))" }}>
                            <CheckCircle className="h-3 w-3" /> Холи ниҳоӣ
                          </p>
                          <p className="text-[12px] font-bold" style={{ color: "hsl(var(--primary))" }}>{hw.max_score} балл</p>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-4 flex items-center justify-between gap-3" style={{ borderTop: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.2)" }}>
                      {hw.file_url ? (
                        <Button variant="outline" size="sm" asChild className="h-9 rounded-lg text-[12px]">
                          <a href={hw.file_url} target="_blank" rel="noreferrer">
                            {isYT ? <Youtube className="h-3.5 w-3.5 mr-1.5" style={{ color: "hsl(0 72% 51%)" }} /> : <Download className="h-3.5 w-3.5 mr-1.5" style={{ color: "hsl(var(--primary))" }} />}
                            {isYT ? "Тамошои видео" : "Гирифтани мавод"}
                          </a>
                        </Button>
                      ) : <div />}

                      <Button
                        onClick={() => { setSubmitSheet(hw); setSubmitForm({ file_url: "", text_answer: "" }); setSubmitFile(null); }}
                        size="sm"
                        className="h-9 px-4 rounded-lg text-[12px] gap-1.5"
                      >
                        <Send className="h-3.5 w-3.5" /> Супоридан
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-6 pt-2">
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="p-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи супоришҳо</h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                {submissions.length}
              </span>
            </div>

            {submissions.length === 0 ? (
              <div className="py-16 text-center">
                <Clock className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
                <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Шумо ҳанӯз ягон вазифаро ирсол накардаед</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                      <th className="text-left px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Вазифа</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Вақти ирсол</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Баҳо</th>
                      <th className="text-left px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсияи муаллим</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((sub: any) => (
                      <tr key={sub.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                        <td className="px-5 py-3 max-w-[220px]">
                          <p className="font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{sub.homework_assignments?.title}</p>
                          <p className="text-[10.5px] mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {i18n.language === 'ru' ? sub.homework_assignments?.subject?.name_ru : sub.homework_assignments?.subject?.name_tg}
                          </p>
                        </td>
                        <td className="px-3 py-3"><StatusBadge status={sub.status} /></td>
                        <td className="px-3 py-3" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString("ru-RU", { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : "—"}
                        </td>
                        <td className="px-3 py-3">
                          {sub.score !== null ? (
                            <span>
                              <span className="font-bold" style={{ color: "hsl(var(--primary))" }}>{sub.score}</span>
                              <span className="text-[10.5px] ml-1" style={{ color: "hsl(var(--muted-foreground))" }}>/{sub.homework_assignments?.max_score}</span>
                            </span>
                          ) : (
                            <span style={{ color: "hsl(var(--muted-foreground)/0.4)" }}>—</span>
                          )}
                        </td>
                        <td className="px-5 py-3 max-w-[220px]">
                          <p className="italic truncate" style={{ color: "hsl(var(--foreground))" }}>{sub.feedback || "Эзоҳ нест"}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Submit Sheet - Student File Upload */}
      <Sheet open={!!submitSheet} onOpenChange={() => setSubmitSheet(null)}>
        <SheetContent className="sm:max-w-xl w-full p-0 overflow-hidden">
          <SheetHeader className="p-6" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-11 w-11 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(var(--primary)/0.1)" }}>
                <Send className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
              </div>
              <div>
                <SheetTitle className="text-[16px] font-bold">Супоридани вазифа</SheetTitle>
                <SheetDescription className="text-[12px]">
                  {submitSheet?.subject?.name_tg || submitSheet?.subject?.name_ru}
                </SheetDescription>
              </div>
            </div>
            <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[13px] font-semibold leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>{submitSheet?.title}</p>
              <div className="flex items-center gap-3 mt-2.5">
                <span className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <Clock className="h-3 w-3" style={{ color: "hsl(var(--primary))" }} /> {submitSheet?.due_date ? new Date(submitSheet.due_date).toLocaleDateString() : ""}
                </span>
                <span className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--primary))" }}>
                  <CheckCircle className="h-3 w-3" /> Макс: {submitSheet?.max_score} б
                </span>
              </div>
            </div>
          </SheetHeader>

          <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-320px)]">
            {/* File Upload */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <FileUp className="h-3.5 w-3.5" style={{ color: "hsl(var(--primary))" }} /> Боргузории файл
              </Label>
              <div className="relative rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3 transition-colors"
                style={submitFile
                  ? { border: "2px dashed hsl(160 68% 30% / 0.4)", background: "hsl(160 70% 36% / 0.06)" }
                  : { border: "2px dashed hsl(var(--border))", background: "hsl(var(--muted)/0.2)" }}>
                <input
                  type="file"
                  accept={ACCEPT}
                  onChange={(e) => setSubmitFile(e.target.files?.[0] ?? null)}
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />
                <div className="h-12 w-12 rounded-full flex items-center justify-center"
                  style={submitFile ? { background: "hsl(160 70% 36% / 0.15)", color: "hsl(160 68% 30%)" } : { background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
                  {submitFile ? <CheckCircle className="h-6 w-6" /> : <FileUp className="h-6 w-6" />}
                </div>
                {submitFile ? (
                  <div className="z-20">
                    <p className="text-[13px] font-bold line-clamp-1" style={{ color: "hsl(var(--foreground))" }}>{submitFile.name}</p>
                    <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{(submitFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    <Button variant="ghost" size="sm" onClick={() => setSubmitFile(null)} className="mt-2 h-7 text-[11px] font-semibold" style={{ color: "hsl(0 72% 51%)" }}>
                      Тоза кардан
                    </Button>
                  </div>
                ) : (
                  <div>
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Файлро кашола кунед ё интихоб намоед</p>
                    <p className="text-[11.5px] mt-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>Word, PDF, Excel ё Тасвирҳо (макс. 10MB)</p>
                  </div>
                )}
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full" style={{ borderTop: "1px solid hsl(var(--border))" }} />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold">
                <span className="px-3" style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground)/0.6)" }}>Ё истинод</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Send className="h-3.5 w-3.5" style={{ color: "hsl(var(--primary))" }} /> Линки мавод (Google Drive/Dropbox/...)
              </Label>
              <Input
                value={submitForm.file_url}
                onChange={e => setSubmitForm(p => ({ ...p, file_url: e.target.value }))}
                placeholder="https://…"
                className="h-11 rounded-xl text-[13px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                <FileText className="h-3.5 w-3.5" style={{ color: "hsl(var(--primary))" }} /> Ҷавоби хаттӣ / Шарҳ
              </Label>
              <Textarea
                value={submitForm.text_answer}
                onChange={e => setSubmitForm(p => ({ ...p, text_answer: e.target.value }))}
                rows={6}
                placeholder="Ҷавоби худро дар ин ҷо нависед..."
                className="rounded-xl text-[13px] resize-none leading-relaxed"
              />
            </div>
          </div>

          <SheetFooter className="p-6 gap-3 flex-row" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <Button variant="outline" className="flex-1 h-11 rounded-xl text-[13px]" onClick={() => setSubmitSheet(null)}>
              Бекор кардан
            </Button>
            <Button
              className="flex-[1.5] h-11 rounded-xl text-[13px] gap-1.5"
              onClick={() => submitHw.mutate(submitSheet.id)}
              disabled={submitHw.isPending || uploading}
            >
              {submitHw.isPending || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Ирсол кардан
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
