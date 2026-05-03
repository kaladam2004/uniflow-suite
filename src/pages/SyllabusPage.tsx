import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { confirmDialog } from "@/lib/confirmDialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  FileText, Book, Users, Info, ListOrdered,
  Layers, Database, Terminal, Settings,
  ShieldCheck, Percent, Calculator,
  Plus, Send, ArrowLeft,
  ChevronRight, Save, Sparkles, BookOpen, Trash2,
  Clock, AlertCircle,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";
import SyllabusAIWizard from "@/components/syllabus/SyllabusAIWizard";

const STATUS_STYLE: Record<string, string> = {
  draft:     "bg-blue-50 text-blue-600 border-blue-100",
  submitted: "bg-amber-50 text-amber-700 border-amber-200",
  approved:  "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected:  "bg-rose-50 text-rose-700 border-rose-200",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа", submitted: "Дар интизор", approved: "Тасдиқшуда", rejected: "Рад шуда",
};

const SECTIONS = [
  { id: "general",     label: "I. Маълумоти умумӣ",       icon: Info },
  { id: "contacts",    label: "II. Маълумоти тамос",       icon: Users },
  { id: "description", label: "III. Тавсифи курс",         icon: FileText, col: "section_iii_description" },
  { id: "calendar",    label: "IV. Нақшаи тақвимӣ",        icon: ListOrdered },
  { id: "content",     label: "V. Мазмуни фан",            icon: Book, col: "section_v_content" },
  { id: "practice",    label: "VI. Машғулиятҳои амалӣ",    icon: Layers, col: "section_vi_practice" },
  { id: "lab_course",  label: "VII-VIII. Курсӣ ва Лаб",    icon: Terminal },
  { id: "literature",  label: "IX. Адабиёт",               icon: BookOpen, col: "section_ix_literature" },
  { id: "technical",   label: "X. Таъминот",               icon: Settings, col: "section_x_technical" },
  { id: "methodology", label: "XI. Методика",              icon: Sparkles, col: "section_xi_methodology" },
  { id: "independent", label: "XII. СРСП ва СРС",          icon: Database, col: "section_xii_independent" },
  { id: "policy",      label: "XIII. Сиёсати курс",        icon: ShieldCheck },
  { id: "grading",     label: "XIV. Баҳогузорӣ",           icon: Percent },
  { id: "formula",     label: "XV-XVI. Формула",           icon: Calculator },
];

const READONLY_SECTIONS = new Set(["policy", "grading", "formula"]);

export default function SyllabusPage() {
  const { user, primaryRole } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"list" | "editor">("list");
  const [selectedSyllabus, setSelectedSyllabus] = useState<any>(null);
  const [activeSection, setActiveSection] = useState("general");
  const [aiWizardSyllabus, setAiWizardSyllabus] = useState<any>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [topicDialog, setTopicDialog] = useState(false);
  const [topicForm, setTopicForm] = useState({ week_number: "", topic_tg: "", topic_ru: "", lesson_kind: "lecture", hours: "2" });
  const [newLoadId, setNewLoadId] = useState("");

  // Local form state for the editor
  const [formData, setFormData] = useState<Record<string, any>>({});

  const isTeacher = primaryRole === "teacher";
  const isHead = ["head_of_department", "dean", "vice_dean", "super_admin", "academic_council"].includes(primaryRole || "");
  const canEdit = (isTeacher || primaryRole === "super_admin") && 
                  !READONLY_SECTIONS.has(activeSection) &&
                  (selectedSyllabus?.status === "draft" || selectedSyllabus?.status === "rejected");

  // Fetch syllabi list
  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi", user?.id],
    queryFn: async () => {
      let q = supabase.from("syllabi").select(`
        *,
        subject:subjects(name_tg, code),
        group:groups(name),
        teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)
      `).is("deleted_at", null);

      if (isTeacher) q = q.eq("teacher_id", user?.id!);

      const { data } = await q.order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  // Fetch active semester for syllabus creation
  const { data: activeSemester } = useQuery({
    queryKey: ["active-semester-for-syllabus"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
    enabled: isTeacher,
  });

  // Fetch teacher loads to populate create form (subject + group combos)
  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["teacher-loads-for-syllabus", user?.id, activeSemester?.id],
    enabled: isTeacher && !!user?.id && !!activeSemester?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, subject:subjects(id, name_tg, code), group:groups(id, name)")
        .eq("teacher_id", user!.id)
        .eq("semester_id", activeSemester!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  // Create new syllabus mutation — uses teacher_load_id (includes subject, group, semester)
  const createSyllabus = useMutation({
    mutationFn: async () => {
      if (!newLoadId) throw new Error("Юкламаро интихоб кунед");
      const load = (teacherLoads as any[]).find((l: any) => l.id === newLoadId);
      if (!load) throw new Error("Юклама ёфт нашуд");

      const subjectId = load.subject?.id;
      const groupId = load.group?.id;
      const semesterId = activeSemester!.id;

      // Check if already exists
      const { data: existing } = await supabase
        .from("syllabi")
        .select("id")
        .eq("teacher_id", user!.id)
        .eq("subject_id", subjectId)
        .eq("group_id", groupId)
        .is("deleted_at", null)
        .maybeSingle();
      if (existing) throw new Error("Барои ин фан ва гурӯҳ силлабус аллакай вуҷуд дорад");

      const { data, error } = await supabase
        .from("syllabi")
        .insert({
          teacher_id: user!.id,
          teacher_load_id: newLoadId,
          subject_id: subjectId,
          group_id: groupId,
          semester_id: semesterId,
          status: "draft",
        })
        .select(`*, subject:subjects(name_tg, code), group:groups(name), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)`)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      setCreateOpen(false);
      setNewLoadId("");
      toast.success("Силлабус эҷод шуд");
      // Auto-open editor immediately
      handleEdit(created);
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Fetch topics for the selected syllabus
  const { data: topics = [], refetch: refetchTopics } = useQuery({
    queryKey: ["syllabus-topics", selectedSyllabus?.id],
    enabled: !!selectedSyllabus?.id,
    queryFn: async () => {
      const { data } = await supabase.from("syllabus_topics").select("*").eq("syllabus_id", selectedSyllabus.id).order("week_number", { ascending: true });
      return data ?? [];
    },
  });

  const handleEdit = (syl: any) => {
    setSelectedSyllabus(syl);
    setFormData(syl); // Load all columns into local state
    setActiveTab("editor");
    setActiveSection("general");
  };

  const addTopic = useMutation({
    mutationFn: async () => {
      if (!topicForm.topic_tg || !topicForm.week_number) throw new Error("Ҳафта рақами ва мавзӯи тоҷикӣ зарур");
      const { error } = await supabase.from("syllabus_topics").insert({
        syllabus_id: selectedSyllabus.id,
        week_number: Number(topicForm.week_number),
        topic_tg: topicForm.topic_tg,
        topic_ru: topicForm.topic_ru || topicForm.topic_tg,
        lesson_kind: topicForm.lesson_kind,
        hours: Number(topicForm.hours) || 2,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      refetchTopics();
      setTopicDialog(false);
      setTopicForm({ week_number: "", topic_tg: "", topic_ru: "", lesson_kind: "lecture", hours: "2" });
      toast.success("Мавзӯъ илова шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTopic = async (topicId: string) => {
    if (!await confirmDialog("Мавзӯъни ҳазф кунем?")) return;
    const { error } = await supabase.from("syllabus_topics").delete().eq("id", topicId);
    if (error) return toast.error(error.message);
    toast.success("Ҳазф шуд");
    refetchTopics();
  };

  const saveSyllabus = useMutation({
    mutationFn: async () => {
      // Save all editable section fields
      const payload: Record<string, unknown> = {
        description: formData.description,
        objectives: formData.objectives,
        content: formData.content,
        section_iii_description: formData.section_iii_description,
        section_v_content: formData.section_v_content,
        section_vi_practice: formData.section_vi_practice,
        section_vii_coursework: formData.section_vii_coursework,
        section_viii_lab: formData.section_viii_lab,
        section_ix_literature: formData.section_ix_literature,
        section_x_technical: formData.section_x_technical,
        section_xi_methodology: formData.section_xi_methodology,
        section_xii_independent: formData.section_xii_independent,
      };
      const { error } = await supabase
        .from("syllabi")
        .update(payload as never)
        .eq("id", selectedSyllabus.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      setSelectedSyllabus((prev: any) => ({ ...prev, ...formData }));
      toast.success("Силлабус муваффақият захира шуд ✓");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async (status: string) => {
      const { error } = await supabase
        .from("syllabi")
        .update({ status: status as "approved" | "archived" | "draft" | "rejected" | "submitted" })
        .eq("id", selectedSyllabus.id);
      if (error) throw error;
    },
    onSuccess: (_, status) => {
      setSelectedSyllabus({ ...selectedSyllabus, status });
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      toast.success(`Ҳолати силлабус ба "${STATUS_LABEL[status]}" иваз шуд`);
      if (status === "approved" || status === "submitted") setActiveTab("list");
    },
  });

  const updateField = (col: string, key: string | null, value: any) => {
    if (key === null) {
      setFormData(prev => ({ ...prev, [col]: value }));
    } else {
      const existing = formData[col] || {};
      setFormData(prev => ({ ...prev, [col]: { ...existing, [key]: value } }));
    }
  };

  const getFieldValue = (col: string, key: string | null, fallback = "") => {
    if (key === null) return formData[col] ?? fallback;
    return (formData[col] ?? {})[key] ?? fallback;
  };

  // Selected load details for preview in dialog
  const selectedLoad = useMemo(
    () => (teacherLoads as any[]).find((l: any) => l.id === newLoadId) ?? null,
    [newLoadId, teacherLoads],
  );

  if (activeTab === "editor" && selectedSyllabus) {
    return (
      <div className="flex flex-col lg:flex-row h-[calc(100vh-100px)] overflow-hidden bg-white/50 backdrop-blur-xl rounded-[40px] border border-white shadow-2xl">
        {/* Sidebar Nav */}
        <div className="w-full lg:w-80 bg-slate-50/80 border-r border-slate-100 p-8 flex flex-col gap-6 overflow-y-auto">
          <Button variant="ghost" className="justify-start text-slate-500 font-bold hover:bg-white rounded-2xl" onClick={() => setActiveTab("list")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> БА РӮЙХАТ
          </Button>
          
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 pl-4 mb-4">МУНДАРИҶАИ СИЛЛАБУС</p>
            {SECTIONS.map(s => (
              <button
                key={s.id}
                onClick={() => setActiveSection(s.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all duration-300",
                  activeSection === s.id 
                    ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/30" 
                    : "text-slate-500 hover:bg-white hover:text-indigo-600"
                )}
              >
                <s.icon className={cn("h-4 w-4", activeSection === s.id ? "text-white" : "text-slate-400")} />
                <span className="truncate">{s.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-auto pt-6 border-t border-slate-200/50 space-y-3">
            {canEdit && (
              <Button className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 font-black uppercase tracking-tighter" onClick={() => saveSyllabus.mutate()} disabled={saveSyllabus.isPending}>
                <Save className="h-4 w-4 mr-2" /> ЗАХИРА КАРДАН
              </Button>
            )}
            {isTeacher && (selectedSyllabus.status === "draft" || selectedSyllabus.status === "rejected") && (
              <Button className="w-full h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 font-black uppercase tracking-tighter" onClick={() => updateStatus.mutate("submitted")}>
                <Send className="h-4 w-4 mr-2" /> ТАСДИҚ ПУРСИДАН
              </Button>
            )}
            {isHead && selectedSyllabus.status === "submitted" && (
              <div className="grid grid-cols-2 gap-2">
                <Button className="bg-emerald-600 hover:bg-emerald-700 rounded-2xl h-12 font-black" onClick={() => updateStatus.mutate("approved")}>ТАСДИҚ</Button>
                <Button variant="destructive" className="rounded-2xl h-12 font-black" onClick={() => updateStatus.mutate("rejected")}>РАД КАРДАН</Button>
              </div>
            )}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8 lg:p-16 bg-white/40">
          <div className="max-w-4xl mx-auto space-y-12">
            {/* Context Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-10">
              <div className="space-y-2">
                <h2 className="smart-page-h1 text-3xl">{selectedSyllabus.subject?.name_tg}</h2>
                <div className="flex flex-wrap items-center gap-3 text-slate-400 font-bold text-xs uppercase tracking-widest">
                  <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-500 font-black tracking-widest">{selectedSyllabus.subject?.code}</Badge>
                  <span>·</span>
                  <span className="text-foreground">{selectedSyllabus.group?.name}</span>
                  <span>·</span>
                  <span className="text-foreground">{selectedSyllabus.teacher?.first_name} {selectedSyllabus.teacher?.last_name}</span>
                </div>
              </div>
              <Badge className={cn("px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest animate-pulse", STATUS_STYLE[selectedSyllabus.status])}>
                {STATUS_LABEL[selectedSyllabus.status] || selectedSyllabus.status}
              </Badge>
            </div>

            {/* Dynamic Sections */}
            <div className="animate-in fade-in slide-in-from-bottom-8 duration-500">
              {activeSection === "general" && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <PremiumCard title="Донишгоҳ" icon={Info}>
                      <p className="font-bold text-slate-800">Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон</p>
                      <p className="text-slate-400 text-xs mt-1">Низомномаи академӣ v6.0</p>
                    </PremiumCard>
                    <PremiumCard title="Масъул" icon={Users}>
                      <p className="font-bold text-slate-800">{selectedSyllabus.teacher?.first_name} {selectedSyllabus.teacher?.last_name}</p>
                      <Input value={getFieldValue("section_general", "position")} onChange={e => updateField("section_general", "position", e.target.value)} placeholder="Вазифа..." disabled={!canEdit} className="mt-2 h-9 rounded-xl border-slate-100 bg-slate-50/50" />
                    </PremiumCard>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <FieldGroup label="Кредитҳо" value={getFieldValue("section_general", "credits", "5")} onChange={v => updateField("section_general", "credits", v)} disabled={!canEdit} />
                    <FieldGroup label="Шакли имтиҳон" value={getFieldValue("section_general", "exam_form", "Тестӣ")} onChange={v => updateField("section_general", "exam_form", v)} disabled={!canEdit} />
                    <FieldGroup label="Семестр" value={getFieldValue("section_general", "semester", "1")} onChange={v => updateField("section_general", "semester", v)} disabled={!canEdit} />
                  </div>
                </div>
              )}

              {activeSection === "contacts" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <FieldArea label="Телефон" value={getFieldValue("section_contacts", "phone")} onChange={v => updateField("section_contacts", "phone", v)} disabled={!canEdit} placeholder="+992..." />
                  <FieldArea label="Email" value={getFieldValue("section_contacts", "email")} onChange={v => updateField("section_contacts", "email", v)} disabled={!canEdit} placeholder="user@domain.com" />
                  <FieldArea label="Кабинет" value={getFieldValue("section_contacts", "office")} onChange={v => updateField("section_contacts", "office", v)} disabled={!canEdit} />
                  <FieldArea label="Соатҳои қабул" value={getFieldValue("section_contacts", "consultation")} onChange={v => updateField("section_contacts", "consultation", v)} disabled={!canEdit} />
                </div>
              )}

              {activeSection === "description" && (
                <div className="space-y-8">
                  <FieldArea label="Ҳадафи курс" value={getFieldValue("section_iii_description", "goal")} onChange={v => updateField("section_iii_description", "goal", v)} disabled={!canEdit} textarea />
                  <FieldArea label="Пешниёзҳо" value={getFieldValue("section_iii_description", "prerequisites")} onChange={v => updateField("section_iii_description", "prerequisites", v)} disabled={!canEdit} textarea />
                  <FieldArea label="Натиҷаҳои омӯзиш" value={getFieldValue("section_iii_description", "outcomes")} onChange={v => updateField("section_iii_description", "outcomes", v)} disabled={!canEdit} textarea />
                </div>
              )}

              {activeSection === "calendar" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black uppercase tracking-[0.2em] text-slate-500">Ҷадвали тақвимии мавзӯъҳо</h3>
                    <Badge className="bg-slate-900 text-white font-mono tracking-widest">{topics.length} МАВЗӮЪ</Badge>
                  </div>
                  <div className="space-y-2">
                    {topics.map((t: any) => (
                      <div key={t.id} className="flex items-center gap-6 p-4 rounded-3xl border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/30 transition-all group">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 font-black flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                          {t.week_number}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-700 truncate">{t.topic_tg}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{t.lesson_kind} · {t.hours} СОАТ</p>
                        </div>
                        {canEdit && <Button variant="ghost" size="icon" className="text-slate-300 hover:text-rose-500" onClick={() => deleteTopic(t.id)}><Trash2 className="h-4 w-4" /></Button>}
                      </div>
                    ))}
                    {canEdit && (
                      <Button variant="outline" className="w-full h-14 rounded-3xl border-dashed border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-200" onClick={() => setTopicDialog(true)}>
                        <Plus className="h-4 w-4 mr-2" /> ИЛОВАИ МАВЗӮЪИ НАВ
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {activeSection === "content" && (
                <div className="space-y-8">
                  <FieldArea label="Мазмуни мухтасари фан" value={getFieldValue("section_v_content", "overview")} onChange={v => updateField("section_v_content", "overview", v)} disabled={!canEdit} textarea />
                  <FieldArea label="Мундариҷаи модулӣ" value={getFieldValue("section_v_content", "modules")} onChange={v => updateField("section_v_content", "modules", v)} disabled={!canEdit} textarea />
                </div>
              )}

              {activeSection === "practice" && (
                <FieldArea label="Машғулиятҳои амалӣ" value={getFieldValue("section_vi_practice", null)} onChange={v => updateField("section_vi_practice", null, v)} disabled={!canEdit} textarea />
              )}

              {activeSection === "lab_course" && (
                <div className="space-y-8">
                  <FieldArea label="Машғулиятҳои лабораторӣ" value={getFieldValue("section_viii_lab", null)} onChange={v => updateField("section_viii_lab", null, v)} disabled={!canEdit} textarea />
                  <FieldArea label="Корҳои курсӣ" value={getFieldValue("section_vii_coursework", null)} onChange={v => updateField("section_vii_coursework", null, v)} disabled={!canEdit} textarea />
                </div>
              )}

              {activeSection === "literature" && (
                <div className="space-y-8">
                  <FieldArea label="Адабиёти асосӣ" value={getFieldValue("section_ix_literature", "main")} onChange={v => updateField("section_ix_literature", "main", v)} disabled={!canEdit} textarea />
                  <FieldArea label="Адабиёти иловагӣ" value={getFieldValue("section_ix_literature", "additional")} onChange={v => updateField("section_ix_literature", "additional", v)} disabled={!canEdit} textarea />
                </div>
              )}

              {activeSection === "technical" && (
                <FieldArea label="Таъминоти техникӣ ва нармафзор" value={getFieldValue("section_x_technical", null)} onChange={v => updateField("section_x_technical", null, v)} disabled={!canEdit} textarea />
              )}

              {activeSection === "methodology" && (
                <FieldArea label="Методикаи таълим" value={getFieldValue("section_xi_methodology", null)} onChange={v => updateField("section_xi_methodology", null, v)} disabled={!canEdit} textarea />
              )}

              {activeSection === "independent" && (
                <div className="space-y-8">
                  <FieldArea label="СРСП" value={getFieldValue("section_xii_independent", "srsp")} onChange={v => updateField("section_xii_independent", "srsp", v)} disabled={!canEdit} textarea />
                  <FieldArea label="СРС" value={getFieldValue("section_xii_independent", "srs")} onChange={v => updateField("section_xii_independent", "srs", v)} disabled={!canEdit} textarea />
                </div>
              )}

              {activeSection === "policy" && <PolicyView />}
              {activeSection === "grading" && <GradingView />}
              {activeSection === "formula" && <FormulaView />}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    {/* Create Syllabus Dialog */}
    {isTeacher && (
      <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) setNewLoadId(""); }}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-800">Силлабуси нав эҷод кардан</DialogTitle>
            <p className="text-sm text-slate-500 mt-1">
              Юкламаи ҷориро интихоб кунед — системаи силлабусро автоматӣ месозад.
            </p>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-slate-400">Фан · Гурӯҳ</Label>
              <Select value={newLoadId} onValueChange={setNewLoadId}>
                <SelectTrigger className="h-12 rounded-2xl border-slate-200 font-semibold">
                  <SelectValue placeholder="Юкламаро интихоб кунед..." />
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  {(teacherLoads as any[]).length === 0 ? (
                    <div className="p-4 text-sm text-slate-400 text-center">
                      Барои семестри ҷорӣ юклама ёфт нашуд
                    </div>
                  ) : (
                    (teacherLoads as any[]).map((l: any) => (
                      <SelectItem key={l.id} value={l.id}>
                        <span className="font-semibold">{l.subject?.name_tg}</span>
                        <span className="text-slate-400 ml-2">— {l.group?.name}</span>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {selectedLoad && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 font-black text-xs uppercase tracking-widest">
                  <FileText className="h-3.5 w-3.5" /> Хулоса
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <span className="text-slate-500">Фан:</span>
                  <span className="font-semibold text-slate-800">{selectedLoad.subject?.name_tg}</span>
                  <span className="text-slate-500">Рамзи фан:</span>
                  <span className="font-mono text-xs font-bold text-slate-600">{selectedLoad.subject?.code}</span>
                  <span className="text-slate-500">Гурӯҳ:</span>
                  <span className="font-semibold text-slate-800">{selectedLoad.group?.name}</span>
                </div>
                <p className="text-xs text-indigo-600 font-medium pt-1 border-t border-indigo-100 mt-2">
                  Ҳолат: <strong>Лоиҳа</strong> — пур кун, баъд барои тасдиқ фирист
                </p>
              </div>
            )}

            {(teacherLoads as any[]).length === 0 && activeSemester && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                Барои семестри ҷорӣ юклама мавҷуд нест. Бо мудири кафедра тамос гиред.
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-2xl" onClick={() => { setCreateOpen(false); setNewLoadId(""); }}>
              Бекор кардан
            </Button>
            <Button
              className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 font-bold px-6"
              disabled={!newLoadId || createSyllabus.isPending}
              onClick={() => createSyllabus.mutate()}
            >
              {createSyllabus.isPending ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Эҷод...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Plus className="h-4 w-4" /> Эҷод ва Кушодан
                </span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )}

    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="smart-page-h1">Силлабусҳо</h1>
          <p className="smart-page-subtitle">Academic curriculum management system</p>
        </div>
        <div className="flex items-center gap-3">
          {isTeacher && (
            <Button
              className="h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 font-bold shadow-lg shadow-indigo-500/20 px-5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Силлабуси нав
            </Button>
          )}
          <div className="bg-white/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-white shadow-sm flex items-center gap-4">
            <div className="text-right">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Ҷамъбаст</p>
              <p className="text-sm font-black text-slate-700">{syllabi.length} Силлабус</p>
            </div>
            <div className="h-8 w-[1px] bg-slate-200" />
            <div className="p-2 bg-indigo-50 rounded-xl">
              <Book className="h-5 w-5 text-indigo-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <Card key={i} className="h-72 animate-pulse bg-slate-100 rounded-[40px] border-none" />)
        ) : syllabi.length === 0 ? (
          <div className="col-span-full py-24 text-center space-y-5">
            <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center mx-auto">
              <FileText className="h-9 w-9 text-indigo-300" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-500">Силлабусҳо ёфт нашуданд</h3>
              <p className="text-slate-400 text-sm max-w-xs mx-auto mt-2">
                {isTeacher
                  ? "Барои фан ва гурӯҳи худ силлабус эҷод кунед"
                  : "Дар айни замон силлабуси фаъол вуҷуд надорад"}
              </p>
            </div>
            {isTeacher && (
              <Button
                className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 font-bold shadow-lg shadow-indigo-500/20"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="h-4 w-4 mr-2" /> Силлабуси нав эҷод кардан
              </Button>
            )}
          </div>
        ) : (
          syllabi.map((s: any) => (
            <PremiumCard 
              key={s.id} 
              className="group cursor-pointer"
              onClick={() => handleEdit(s)}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
              
              <div className="flex justify-between items-start mb-6">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-500">
                  <FileText className="h-6 w-6" />
                </div>
                <Badge variant="outline" className={cn("px-3 py-1 rounded-full font-black uppercase text-[9px] tracking-widest", STATUS_STYLE[s.status])}>
                  {STATUS_LABEL[s.status] || s.status}
                </Badge>
              </div>

              <div className="space-y-2">
                <h3 className="text-xl font-black text-slate-800 leading-snug group-hover:text-indigo-600 transition-colors">{s.subject?.name_tg}</h3>
                <p className="text-[10px] font-black text-slate-400 tracking-widest uppercase">{s.subject?.code} · {s.group?.name}</p>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-200 border-2 border-white overflow-hidden" />
                  <p className="text-[10px] font-bold text-slate-500">{s.teacher?.first_name} {s.teacher?.last_name}</p>
                </div>
                <div className="flex items-center gap-1">
                  {(isTeacher || primaryRole === "super_admin") && (s.status === "draft" || s.status === "rejected") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2 text-indigo-600 hover:bg-indigo-50 rounded-xl"
                      onClick={(e) => { e.stopPropagation(); setAiWizardSyllabus(s); }}
                    >
                      <Sparkles className="h-3.5 w-3.5 mr-1" />
                      <span className="text-[10px] font-black uppercase tracking-wider">AI</span>
                    </Button>
                  )}
                  <ChevronRight className="h-4 w-4 text-slate-300 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </PremiumCard>
          ))
        )}
      </div>
    </div>
    {aiWizardSyllabus && (
      <SyllabusAIWizard
        open={!!aiWizardSyllabus}
        onOpenChange={(o) => { if (!o) setAiWizardSyllabus(null); }}
        syllabus={aiWizardSyllabus}
        onCompleted={() => queryClient.invalidateQueries({ queryKey: ["syllabi"] })}
      />
    )}

    {/* Topic add dialog */}
    <Dialog open={topicDialog} onOpenChange={o => { if (!o) { setTopicDialog(false); setTopicForm({ week_number: "", topic_tg: "", topic_ru: "", lesson_kind: "lecture", hours: "2" }); } }}>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle>Мавзӯъи нав илова кардан</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Ҳафта *</Label><Input className="h-9 mt-1" type="number" min={1} max={32} value={topicForm.week_number} onChange={e => setTopicForm(p => ({ ...p, week_number: e.target.value }))} placeholder="1" /></div>
            <div><Label className="text-xs">Соатҳо</Label><Input className="h-9 mt-1" type="number" min={1} max={8} value={topicForm.hours} onChange={e => setTopicForm(p => ({ ...p, hours: e.target.value }))} /></div>
          </div>
          <div><Label className="text-xs">Мавзӯъ (тоҷикӣ) *</Label><Input className="h-9 mt-1" value={topicForm.topic_tg} onChange={e => setTopicForm(p => ({ ...p, topic_tg: e.target.value }))} /></div>
          <div><Label className="text-xs">Мавзӯъ (русӣ)</Label><Input className="h-9 mt-1" value={topicForm.topic_ru} onChange={e => setTopicForm(p => ({ ...p, topic_ru: e.target.value }))} /></div>
          <div><Label className="text-xs">Намуди дарс</Label>
            <Select value={topicForm.lesson_kind} onValueChange={v => setTopicForm(p => ({ ...p, lesson_kind: v }))}>
              <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="lecture">Маъруза</SelectItem>
                <SelectItem value="seminar">Семинар</SelectItem>
                <SelectItem value="lab">Лаборатория</SelectItem>
                <SelectItem value="practice">Амалия</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setTopicDialog(false)}>Бекор</Button>
          <Button disabled={addTopic.isPending} onClick={() => addTopic.mutate()}>
            {addTopic.isPending ? "Сабт..." : "Илова кардан"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

function FieldGroup({ label, value, onChange, disabled, placeholder }: any) {
  return (
    <div className="space-y-2">
      <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 pl-1">{label}</label>
      <Input 
        value={value} 
        onChange={e => onChange?.(e.target.value)} 
        disabled={disabled} 
        placeholder={placeholder}
        className="h-11 rounded-2xl border-slate-100 bg-slate-50/50 font-bold focus:ring-indigo-500" 
      />
    </div>
  );
}

function FieldArea({ label, value, onChange, disabled, textarea, placeholder }: any) {
  return (
    <div className="space-y-3">
      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 pl-1">{label}</label>
      {textarea ? (
        <Textarea 
          value={value} 
          onChange={e => onChange?.(e.target.value)} 
          disabled={disabled} 
          placeholder={placeholder}
          className="min-h-[200px] rounded-3xl border-slate-100 bg-slate-50/50 p-6 font-medium leading-relaxed focus:ring-indigo-500" 
        />
      ) : (
        <Input 
          value={value} 
          onChange={e => onChange?.(e.target.value)} 
          disabled={disabled} 
          placeholder={placeholder}
          className="h-12 rounded-2xl border-slate-100 bg-slate-50/50 font-bold focus:ring-indigo-500" 
        />
      )}
    </div>
  );
}

function PolicyView() {
  return (
    <div className="space-y-8">
       <h3 className="text-xl font-black text-slate-800">Сиёсати курс</h3>
       <div className="p-10 bg-indigo-50/50 rounded-[40px] border border-indigo-100 space-y-6">
          <ul className="space-y-4 text-slate-700 font-medium">
            <li className="flex gap-4">
              <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-[10px] font-black text-indigo-600 shadow-sm shrink-0 mt-0.5">1</span>
              <span>Иштирок дар ҳамаи дарсҳо ҳатмист. Ҳадди иҷозатдодаи НБ — 20%.</span>
            </li>
            <li className="flex gap-4">
              <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-[10px] font-black text-indigo-600 shadow-sm shrink-0 mt-0.5">2</span>
              <span>Истифодаи телефонҳои мобилӣ дар вақти дарс қатъиян манъ аст.</span>
            </li>
            <li className="flex gap-4">
              <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-[10px] font-black text-indigo-600 shadow-sm shrink-0 mt-0.5">3</span>
              <span>Академическая честность: ҳама гуна намуди фиреб ва плагиат боиси баҳои "0" мегардад.</span>
            </li>
          </ul>
       </div>
    </div>
  );
}

function GradingView() {
  return (
    <div className="space-y-8">
      <h3 className="text-xl font-black text-slate-800">Системаи баҳогузорӣ</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { l: "Рейтинг 1", v: "30%", c: "text-blue-600", bg: "bg-blue-50" },
          { l: "Рейтинг 2", v: "30%", c: "text-indigo-600", bg: "bg-indigo-50" },
          { l: "Имтиҳон", v: "40%", c: "text-emerald-600", bg: "bg-emerald-50" }
        ].map(g => (
          <div key={g.l} className={cn("p-10 rounded-[40px] text-center border-white shadow-sm", g.bg)}>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{g.l}</p>
            <p className={cn("text-5xl font-black", g.c)}>{g.v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FormulaView() {
  return (
    <div className="space-y-8">
      <h3 className="text-xl font-black text-slate-800">Формулаи баҳои ниҳоӣ</h3>
      <div className="p-16 bg-gradient-to-br from-indigo-900 to-slate-900 rounded-[50px] text-white text-center shadow-2xl relative overflow-hidden">
        <div className="relative z-10 space-y-4">
          <p className="text-indigo-400 font-bold text-xs uppercase tracking-[0.3em]">Final Grade Calculation</p>
          <p className="text-4xl md:text-5xl font-black tracking-tighter">FG = ((R1 + R2) / 2) * 0.6 + E * 0.4</p>
        </div>
        <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />
        <div className="absolute -right-20 -bottom-20 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl" />
      </div>
    </div>
  );
}
