import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollText, Plus, CheckCircle, XCircle, Send, BookOpen, Clock, AlertCircle, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary", submitted: "outline", approved: "default", rejected: "destructive",
};

export default function SyllabusPage() {
  const { t } = useTranslation();
  const { user, roles, hasAnyRole } = useAuth();
  const qc = useQueryClient();

  const isTeacher = hasAnyRole(["teacher", "super_admin"]);
  const isHead = hasAnyRole(["head_of_department", "dean", "vice_dean", "super_admin"]);
  const isScopedApprover = hasAnyRole(["head_of_department", "dean", "vice_dean"]);
  const isGlobalViewer = hasAnyRole(["super_admin", "rector", "academic_council"]);

  const [activeTab, setActiveTab] = useState<string>("mine");
  const [createDialog, setCreateDialog] = useState(false);
  const [selectedSyllabus, setSelectedSyllabus] = useState<string | null>(null);
  
  // Single comprehensive form for generating syllabus and topics at once
  const [form, setForm] = useState({ 
    teacher_load_id: "", 
    title: "", 
    description: "", 
    objectives: "" 
  });
  
  // Dynamic list of topics
  const [topicsList, setTopicsList] = useState<any[]>([]);

  const { data: scopedTeacherIds = [] } = useQuery({
    queryKey: ["syllabus-scope-teachers", user?.id],
    queryFn: async () => {
      const roleWithScope = roles.find((r) => ["head_of_department", "dean", "vice_dean"].includes(r.role));
      if (!roleWithScope) return [];

      if (roleWithScope.role === "head_of_department" && roleWithScope.department_id) {
        const { data } = await supabase.from("teacher_profiles").select("user_id").eq("department_id", roleWithScope.department_id);
        return (data ?? []).map((item: any) => item.user_id);
      }

      if (["dean", "vice_dean"].includes(roleWithScope.role) && roleWithScope.faculty_id) {
        const { data } = await supabase.from("teacher_profiles").select("user_id").eq("faculty_id", roleWithScope.faculty_id);
        return (data ?? []).map((item: any) => item.user_id);
      }

      return [];
    },
    enabled: !!user && isScopedApprover && !isGlobalViewer,
  });

  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["syllabus-loads", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, lecture_hours, seminar_hours, subject:subjects(id, name_tg), semester:semesters(id, type, academic_year:academic_years(name)), group:groups(id, name)")
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!user && isTeacher,
  });

  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi", user?.id, isTeacher, scopedTeacherIds],
    queryFn: async () => {
      let q = supabase.from("syllabi").select("*, subject:subjects(name_tg), semester:semesters(type, academic_year:academic_years(name)), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)").order("created_at", { ascending: false });
      
      if (!isGlobalViewer) {
        if (isTeacher && !isHead) {
          q = q.eq("teacher_id", user!.id);
        } else if (isScopedApprover) {
          if (!scopedTeacherIds.length) return [];
          q = q.in("teacher_id", scopedTeacherIds);
        }
      }
      
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!user && (!isScopedApprover || scopedTeacherIds !== undefined),
  });

  const { data: detailTopics = [] } = useQuery({
    queryKey: ["syllabus-topics", selectedSyllabus],
    queryFn: async () => {
      const { data } = await supabase.from("syllabus_topics").select("*").eq("syllabus_id", selectedSyllabus!).order("week_number");
      return data ?? [];
    },
    enabled: !!selectedSyllabus,
  });

  // Handle Teacher Load Selection (Auto-generates rows)
  const handleLoadSelect = (loadId: string) => {
    const load = teacherLoads.find((l: any) => l.id === loadId);
    if (!load) return;

    setForm(p => ({ ...p, teacher_load_id: loadId, title: "Силлабус: " + load.subject?.name_tg }));

    // Rule: "агар лексия 30 соат бошад, вай автоматӣ 30 сатр (барои 30 мавзӯъ) мекушояд."
    // Exactly 1 row per hour as specified by the user.
    const rowCount = load.lecture_hours > 0 ? load.lecture_hours : 15;
    
    // Distribute seminar hours proportionally if exist (can still be adjusted by teacher)
    const seminarPerWeek = load.seminar_hours > 0 ? Math.ceil(load.seminar_hours / rowCount) : 0;

    const initialTopics = Array.from({ length: rowCount }).map((_, idx) => ({
      week_number: idx + 1,
      topic: "", // Will type manually
      lecture_hours: load.lecture_hours > 0 ? 1 : 0,
      seminar_hours: seminarPerWeek,
      lab_hours: 0,
      srs_hours: 0
    }));

    setTopicsList(initialTopics);
  };

  const createComprehensiveSyllabus = useMutation({
    mutationFn: async () => {
      const load = teacherLoads.find((l: any) => l.id === form.teacher_load_id);
      if (!load) throw new Error("Юклама интихоб нашудааст");

      // 1. Insert Syllabus
      const { data: newSyllabus, error: syllError } = await (supabase.from("syllabi") as any).insert({
        teacher_id: user!.id,
        teacher_load_id: load.id,
        subject_id: load.subject.id,
        semester_id: load.semester.id,
        group_id: load.group.id,
        title: form.title,
        description: form.description,
        objectives: form.objectives,
        total_hours: load.lecture_hours + load.seminar_hours, // From academic council DB
        status: "draft",
      }).select().single();

      if (syllError) throw syllError;

      // 2. Insert all topics sequentially or in bulk
      const validTopics = topicsList.filter(t => t.topic.trim() !== "");
      if (validTopics.length > 0) {
        const topicsPayload = validTopics.map(t => ({
          syllabus_id: newSyllabus.id,
          week_number: t.week_number,
          topic_tg: t.topic,
          hours: Number(t.lecture_hours) + Number(t.seminar_hours) + Number(t.lab_hours) + Number(t.srs_hours),
          lesson_kind: Number(t.lecture_hours) > 0 ? 'lecture' : 'seminar'
        }));
        
        const { error: topicsError } = await (supabase.from("syllabus_topics") as any).insert(topicsPayload);
        if (topicsError) {
          // If topics fail, we still have syllabus, they can add later. But ideally rollback.
          console.error(topicsError);
          toast.error("Баъзе мавзӯъҳо сабт нашуданд");
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabi"] });
      setCreateDialog(false);
      setForm({ teacher_load_id: "", title: "", description: "", objectives: "" });
      setTopicsList([]);
      toast.success("Силлабус ва нақшаи таълимӣ бо муваффақият сабт шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = { status };
      if (notes) update.review_notes = notes;
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["syllabi"] }); toast.success(t("common.success")); },
    onError: () => toast.error(t("common.error")),
  });

  const selected = syllabi.find((s: any) => s.id === selectedSyllabus);
  const filteredSyllabi = useMemo(() => {
    return syllabi.filter((s: any) => {
      if (activeTab === "mine") return s.teacher_id === user?.id;
      if (activeTab === "pending") return s.status === "submitted";
      if (activeTab === "approved") return s.status === "approved";
      if (activeTab === "rejected") return s.status === "rejected";
      return true; // "all"
    });
  }, [syllabi, activeTab, user?.id]);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
            <ScrollText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Силлабусҳо</h1>
            <p className="text-sm text-muted-foreground">Идоракунии нақшаҳои таълимӣ ва мавзӯъҳо</p>
          </div>
        </div>
        {isTeacher && (
          <Button onClick={() => setCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" /> Силлабуси нав
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-muted/50 p-1 rounded-xl w-full sm:w-auto overflow-x-auto justify-start">
          {isTeacher && <TabsTrigger value="mine" className="rounded-lg rounded-r-none px-6">Ман</TabsTrigger>}
          {(isHead || isGlobalViewer) && (
            <>
              <TabsTrigger value="pending" className="rounded-lg px-6 flex gap-2">
                Интизор
                {syllabi.filter((s:any) => s.status === "submitted").length > 0 && (
                  <Badge variant="destructive" className="h-5 w-5 p-0 flex items-center justify-center rounded-full text-[10px]">
                    {syllabi.filter((s:any) => s.status === "submitted").length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="approved" className="rounded-lg px-6">Тасдиқшуда</TabsTrigger>
              <TabsTrigger value="rejected" className="rounded-lg px-6">Манъшуда</TabsTrigger>
              {isGlobalViewer && <TabsTrigger value="all" className="rounded-lg rounded-l-none px-6">Ҳама</TabsTrigger>}
            </>
          )}
        </TabsList>
      </Tabs>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar List */}
        <div className="lg:col-span-4 space-y-3">
          {isLoading ? (
            <div className="p-8 text-center bg-white rounded-xl border border-dashed text-muted-foreground">Боркунӣ...</div>
          ) : filteredSyllabi.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-dashed">
              <BookOpen className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">Дар ин бахш силлабус ёфт нашуд.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[800px] overflow-y-auto pr-1 pb-1">
              {filteredSyllabi.map((s: any) => (
                <button 
                  key={s.id} 
                  onClick={() => setSelectedSyllabus(s.id === selectedSyllabus ? null : s.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    s.id === selectedSyllabus 
                      ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20" 
                      : "bg-white hover:border-gray-300 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-bold text-sm text-gray-900 leading-tight">{s.title}</p>
                    <Badge variant={STATUS_VARIANTS[s.status] ?? "secondary"} className="text-[10px] uppercase shrink-0 pt-0.5 ml-2">
                      {t(`syllabusStatus.${s.status}`)}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" />
                      {s.subject?.name_tg}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {s.semester?.academic_year?.name} ({s.semester?.type})
                    </p>
                    {(isHead || isGlobalViewer || activeTab !== "mine") && s.teacher && (
                      <p className="text-xs font-medium text-gray-700 mt-2 bg-gray-50 p-1.5 rounded-md inline-block">
                        Омӯзгор: {s.teacher?.last_name} {s.teacher?.first_name}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Detail Main Pane */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="flex flex-col items-center justify-center p-20 text-center bg-gray-50 border border-dashed rounded-2xl h-full">
              <div className="h-16 w-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-4">
                <ScrollText className="h-8 w-8 text-primary/40" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-1">Силлабусро интихоб кунед</h3>
              <p className="text-sm text-muted-foreground max-w-sm">Барои дидани ҷузъиёт, мавзӯъҳо ва нақшаи таълимӣ силлабусро аз рӯйхати чап интихоб намоед.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <Card className="border-none shadow-premium overflow-hidden">
                <div className="h-2 bg-primary w-full" />
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between flex-wrap gap-4">
                    <div>
                      <Badge variant="outline" className="mb-2.5 bg-gray-50">{selected.subject?.name_tg}</Badge>
                      <CardTitle className="text-xl leading-tight">{selected.title}</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1.5">{selected.semester?.academic_year?.name} • {selected.semester?.type}</p>
                    </div>
                    
                    <div className="flex gap-2">
                      {isTeacher && selected.status === "draft" && (
                        <Button onClick={() => updateStatus.mutate({ id: selected.id, status: "submitted" as any })} className="shadow-sm">
                          <Send className="h-4 w-4 mr-2" /> Ба тасдиқ фиристодан
                        </Button>
                      )}
                      {(isHead) && selected.status === "submitted" && (
                        <>
                          <Button className="bg-emerald-600 hover:bg-emerald-700 shadow-sm" onClick={() => updateStatus.mutate({ id: selected.id, status: "approved" as any })}>
                            <CheckCircle className="h-4 w-4 mr-2" /> Тасдиқ кардан
                          </Button>
                          <Button variant="destructive" className="shadow-sm" onClick={() => updateStatus.mutate({ id: selected.id, status: "rejected" as any })}>
                            <XCircle className="h-4 w-4 mr-2" /> Рад кардан
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    {selected.objectives && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <Label className="text-xs text-muted-foreground mb-1 block uppercase tracking-wider">Мақсадҳои таълимӣ</Label>
                        <p className="text-sm text-gray-800 leading-relaxed">{selected.objectives}</p>
                      </div>
                    )}
                    {selected.description && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <Label className="text-xs text-muted-foreground mb-1 block uppercase tracking-wider">Тавсифи мухтасар</Label>
                        <p className="text-sm text-gray-800 leading-relaxed">{selected.description}</p>
                      </div>
                    )}
                  </div>

                  {selected.total_hours !== undefined && (
                    <div className="flex items-center gap-2 text-sm font-medium bg-primary/5 text-primary w-max px-3 py-1.5 rounded-lg">
                      <Clock className="h-4 w-4" /> Ҷамъи соатҳои фан аз база: {selected.total_hours}с
                    </div>
                  )}

                  {selected.review_notes && (
                    <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-900 mt-2 flex gap-3">
                      <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
                      <div>
                        <p className="text-sm font-semibold text-red-800 mb-0.5">Сабаби рад кардан</p>
                        <p className="text-sm">{selected.review_notes}</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Topics Section */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Нақшаи тақвимии мавзӯъҳо</h3>
                  <p className="text-sm text-muted-foreground">Ҷамъ: {detailTopics.length} мавзӯъ</p>
                </div>
              </div>

              <div className="space-y-3">
                {detailTopics.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-2xl border border-dashed text-muted-foreground">
                    <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" />
                    <p>Ҳоло ягон мавзӯъ илова нашудааст.</p>
                  </div>
                ) : (
                  detailTopics.map((t: any) => (
                    <Card key={t.id} className="border border-gray-100 shadow-sm bg-white overflow-hidden group">
                      <div className="flex flex-col sm:flex-row">
                        <div className="bg-muted/30 p-4 sm:w-28 flex flex-col items-center justify-center border-b sm:border-b-0 sm:border-r border-gray-100 shrink-0">
                          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Ҳафтаи</span>
                          <span className="text-3xl font-black text-primary/80">{t.week_number}</span>
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <h4 className="font-bold text-gray-900 text-base leading-tight">{t.topic_tg ?? t.topic}</h4>
                          <div className="flex flex-wrap gap-2 mt-1">
                            <Badge variant="secondary" className="bg-gray-100 text-gray-700 font-medium border-none">Ҷамъ: {t.hours}с</Badge>
                            {t.lesson_kind === 'lecture' && <Badge variant="outline" className="text-blue-600 bg-blue-50 border-blue-100">Лексия</Badge>}
                            {t.lesson_kind === 'seminar' && <Badge variant="outline" className="text-emerald-600 bg-emerald-50 border-emerald-100">Семинар</Badge>}
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Comprehensive Syllabus & Topics Generator Dialog */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">
          <div className="p-6 border-b border-gray-100 bg-white">
            <DialogHeader>
              <DialogTitle className="text-2xl font-extrabold flex items-center gap-2">
                <ScrollText className="h-6 w-6 text-primary" />
                Силлабуси худкор аз база 
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1 text-left">
                Фанне, ки барои шумо ҷудо шудааст, интихоб намоед. Барнома худкор аз рӯи соатҳо сатр мекушояд.
              </p>
            </DialogHeader>
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-8 bg-gray-50">
            {/* Step 1: Select Load */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
              <h3 className="font-bold text-gray-900">Қадами 1: Интихоби сарборӣ (Teacher Load)</h3>
              <Select value={form.teacher_load_id} onValueChange={handleLoadSelect}>
                <SelectTrigger className="w-full h-12 bg-gray-50 border-transparent shadow-none"><SelectValue placeholder="Сарбориро интихоб кунед (аз база)..." /></SelectTrigger>
                <SelectContent>
                  {teacherLoads.map((l: any) => (
                    <SelectItem key={l.id} value={l.id}>
                      <div className="flex flex-col text-left py-1">
                        <span className="font-bold">{l.subject?.name_tg} • <span className="text-primary font-medium">{l.group?.name}</span></span>
                        <span className="text-xs text-muted-foreground mt-0.5">Лекс: {l.lecture_hours}с, Сем: {l.seminar_hours}с • {l.semester?.academic_year?.name} ({l.semester?.type})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Step 2: Auto-Generated Topics */}
            {form.teacher_load_id && (
              <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4 relative">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900">Қадами 2: Пур кардани мавзӯъҳо</h3>
                  <Badge variant="outline" className="text-primary bg-primary/5">
                    {topicsList.length} сатр ба микдори соатҳои дарсӣ кушода шуд
                  </Badge>
                </div>
                
                <div className="space-y-3">
                  <div className="grid grid-cols-12 gap-3 px-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    <div className="col-span-1 text-center">Ҳафта</div>
                    <div className="col-span-8">Номи Мавзӯъ</div>
                    <div className="col-span-3 text-center">Соатҳо (Лекс/Сем)</div>
                  </div>
                  
                  {topicsList.map((t, index) => (
                    <div key={index} className="grid grid-cols-12 gap-3 items-center bg-gray-50 p-2 rounded-xl group hover:bg-gray-100 transition-colors">
                      <div className="col-span-1 text-center font-bold text-lg text-gray-500">
                        {t.week_number}
                      </div>
                      <div className="col-span-8">
                        <Input 
                          placeholder="Мавзӯъи дарсро ворид кунед..." 
                          value={t.topic} 
                          onChange={(e) => {
                            const newTopics = [...topicsList];
                            newTopics[index].topic = e.target.value;
                            setTopicsList(newTopics);
                          }} 
                          className="bg-white border-transparent shadow-sm focus-visible:ring-1"
                        />
                      </div>
                      <div className="col-span-3 flex gap-2">
                        <Input 
                          type="number" min="0" placeholder="Лексия" 
                          value={t.lecture_hours} 
                          onChange={(e) => {
                            const newTopics = [...topicsList];
                            newTopics[index].lecture_hours = Number(e.target.value);
                            setTopicsList(newTopics);
                          }} 
                          className="bg-white h-9"
                        />
                        <Input 
                          type="number" min="0" placeholder="Семинар" 
                          value={t.seminar_hours} 
                          onChange={(e) => {
                            const newTopics = [...topicsList];
                            newTopics[index].seminar_hours = Number(e.target.value);
                            setTopicsList(newTopics);
                          }} 
                          className="bg-white h-9"
                        />
                      </div>
                    </div>
                  ))}
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full mt-4 border-dashed text-muted-foreground"
                    onClick={() => setTopicsList([...topicsList, { week_number: topicsList.length + 1, topic: "", lecture_hours: 0, seminar_hours: 0, lab_hours:0, srs_hours:0 }])}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Сатри иловагӣ кушодан
                  </Button>
                </div>
              </div>
            )}
          </div>
          
          <div className="p-6 bg-white border-t border-gray-100 flex justify-between items-center rounded-b-xl">
            <Button variant="ghost" onClick={() => setCreateDialog(false)}>Бекор кардан</Button>
            <Button 
              className="px-8 shadow-md h-12 rounded-xl"
              onClick={() => createComprehensiveSyllabus.mutate()} 
              disabled={createComprehensiveSyllabus.isPending || !form.teacher_load_id || topicsList.filter(t => t.topic.trim()).length === 0}
            >
              Силлабус ва Мавзӯъҳоро Сабт Кардан
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
