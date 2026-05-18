import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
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
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import {
  FileText, Book, Users, Info, ListOrdered,
  Layers, Database, Terminal, Settings,
  ShieldCheck, Percent, Calculator,
  Plus, Send, ArrowLeft,
  ChevronRight, Save, Sparkles, BookOpen, Trash2,
  Clock, AlertCircle, TrendingUp, Target,
  ChevronLeft, CheckCircle2, ShieldAlert, Zap,
  Loader2, Award, Microscope, Search, LayoutGrid, List,
  ArrowUpRight, Filter, X
} from "lucide-react";
import { toast } from "sonner";
import { SmartBadge, useConfirm } from "@/components/smart";
import { cn } from "@/lib/utils";
import SyllabusAIWizard from "@/components/syllabus/SyllabusAIWizard";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_STYLE: Record<string, string> = {
  draft:     "bg-amber-50 text-amber-600 border-amber-100",
  submitted: "bg-indigo-50 text-indigo-700 border-indigo-200",
  approved:  "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected:  "bg-rose-50 text-rose-700 border-rose-200",
};

const READONLY_SECTIONS = new Set(["policy", "grading", "formula"]);

export default function SyllabusPage() {
  const { t } = useTranslation();
  const { user, primaryRole } = useAuth();
  const queryClient = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const STATUS_LABEL: Record<string, string> = {
    draft:     t('syllabusPage.statusDraft'),
    submitted: t('syllabusPage.statusSubmitted'),
    approved:  t('syllabusPage.statusApproved'),
    rejected:  t('syllabusPage.statusRejected'),
  };

  const SECTIONS = [
    { id: "general",     label: t('syllabusPage.secI'),       icon: Info },
    { id: "contacts",    label: t('syllabusPage.secII'),      icon: Users },
    { id: "description", label: t('syllabusPage.secIII'),     icon: FileText, col: "section_iii_description" },
    { id: "calendar",    label: t('syllabusPage.secIV'),      icon: ListOrdered },
    { id: "content",     label: t('syllabusPage.secV'),       icon: Book, col: "section_v_content" },
    { id: "practice",    label: t('syllabusPage.secVI'),      icon: Layers, col: "section_vi_practice" },
    { id: "lab_course",  label: t('syllabusPage.secVIIVIII'), icon: Terminal },
    { id: "literature",  label: t('syllabusPage.secIX'),      icon: BookOpen, col: "section_ix_literature" },
    { id: "technical",   label: t('syllabusPage.secX'),       icon: Settings, col: "section_x_technical" },
    { id: "methodology", label: t('syllabusPage.secXI'),      icon: Sparkles, col: "section_xi_methodology" },
    { id: "independent", label: t('syllabusPage.secXII'),     icon: Database, col: "section_xii_independent" },
    { id: "policy",      label: t('syllabusPage.secXIII'),    icon: ShieldCheck },
    { id: "grading",     label: t('syllabusPage.secXIV'),     icon: Percent },
    { id: "formula",     label: t('syllabusPage.secXVXVI'),   icon: Calculator },
  ];

  const [activeTab, setActiveTab] = useState<"list" | "editor">("list");
  const [selectedSyllabus, setSelectedSyllabus] = useState<any>(null);
  const [activeSection, setActiveSection] = useState("general");
  const [aiWizardSyllabus, setAiWizardSyllabus] = useState<any>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [topicDialog, setTopicDialog] = useState(false);
  const [topicForm, setTopicForm] = useState({ week_number: "", topic_tg: "", topic_ru: "", lesson_kind: "lecture", hours: "2" });
  const [newLoadId, setNewLoadId] = useState("");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Filters State
  const [filters, setFilters] = useState({ faculty_id: "all", department_id: "all", course: "all", status: "all" });

  const [formData, setFormData] = useState<Record<string, any>>({});

  const isTeacher = primaryRole === "teacher";
  const isHead = ["head_of_department", "dean", "vice_dean", "super_admin", "academic_council"].includes(primaryRole || "");

  // Strict Edit Logic: Only owner can edit in draft/rejected state
  const isOwner = user?.id === selectedSyllabus?.teacher_id;
  const canEdit = isOwner &&
                  !READONLY_SECTIONS.has(activeSection) &&
                  (selectedSyllabus?.status === "draft" || selectedSyllabus?.status === "rejected");

  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi", user?.id],
    queryFn: async () => {
      let q = supabase.from("syllabi").select(`
        *,
        subject:subjects(name_tg, code, department_id, department:departments(id, name_tg, faculty_id, faculty:faculties(id, name_tg))),
        group:groups(name, course),
        teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)
      `).is("deleted_at", null);
      if (isTeacher) q = q.eq("teacher_id", user?.id!);
      const { data } = await q.order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-for-filters"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    }
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-for-filters", filters.faculty_id],
    queryFn: async () => {
      let q = supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null).order("name_tg");
      if (filters.faculty_id !== "all") q = q.eq("faculty_id", filters.faculty_id);
      const { data } = await q;
      return data ?? [];
    }
  });

  const { data: activeSemester } = useQuery({
    queryKey: ["active-semester-for-syllabus"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle();
      return data;
    },
    enabled: isTeacher,
  });

  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["teacher-loads-for-syllabus", user?.id, activeSemester?.id],
    enabled: isTeacher && !!user?.id && !!activeSemester?.id,
    queryFn: async () => {
      const { data } = await supabase.from("teacher_loads").select("id, subject:subjects(id, name_tg, code), group:groups(id, name)").eq("teacher_id", user!.id).eq("semester_id", activeSemester!.id).is("deleted_at", null);
      return data ?? [];
    },
  });

  const createSyllabus = useMutation({
    mutationFn: async () => {
      if (!newLoadId) throw new Error(t('syllabusPage.errSelectLoad'));
      const load = (teacherLoads as any[]).find((l: any) => l.id === newLoadId);
      if (!load) throw new Error(t('syllabusPage.errLoadNotFound'));
      const { data, error } = await supabase.from("syllabi").insert({ teacher_id: user!.id, teacher_load_id: newLoadId, subject_id: load.subject?.id, group_id: load.group?.id, semester_id: activeSemester!.id, status: "draft" }).select(`*, subject:subjects(name_tg, code), group:groups(name), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)`).single();
      if (error) throw error;
      return data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      setCreateOpen(false); setNewLoadId(""); toast.success(t('syllabusPage.created')); handleEdit(created);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const { data: topics = [], refetch: refetchTopics } = useQuery({
    queryKey: ["syllabus-topics", selectedSyllabus?.id],
    enabled: !!selectedSyllabus?.id,
    queryFn: async () => {
      const { data } = await supabase.from("syllabus_topics").select("*").eq("syllabus_id", selectedSyllabus.id).order("week_number", { ascending: true });
      return data ?? [];
    },
  });

  const handleEdit = (syl: any) => {
    setSelectedSyllabus(syl); setFormData(syl); setActiveTab("editor"); setActiveSection("general");
  };

  const addTopic = useMutation({
    mutationFn: async () => {
      if (!topicForm.topic_tg || !topicForm.week_number) throw new Error(t('syllabusPage.errTopicRequired'));
      const { error } = await supabase.from("syllabus_topics").insert({ syllabus_id: selectedSyllabus.id, week_number: Number(topicForm.week_number), topic_tg: topicForm.topic_tg, topic_ru: topicForm.topic_ru || topicForm.topic_tg, lesson_kind: topicForm.lesson_kind, hours: Number(topicForm.hours) || 2 });
      if (error) throw error;
    },
    onSuccess: () => { refetchTopics(); setTopicDialog(false); setTopicForm({ week_number: "", topic_tg: "", topic_ru: "", lesson_kind: "lecture", hours: "2" }); toast.success(t('syllabusPage.topicAdded')); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTopic = async (topicId: string) => {
    const ok = await confirm({ title: t('syllabusPage.confirmDeleteTitle'), description: t('syllabusPage.confirmDeleteTopic') });
    if (!ok) return;
    const { error } = await supabase.from("syllabus_topics").delete().eq("id", topicId);
    if (!error) { toast.success(t('syllabusPage.deleted')); refetchTopics(); }
  };

  const saveSyllabus = useMutation({
    mutationFn: async () => {
      const payload: any = {};
      SECTIONS.forEach(s => { if (s.col) payload[s.col] = formData[s.col]; });
      payload.description = formData.description; payload.objectives = formData.objectives; payload.content = formData.content;
      const { error } = await supabase.from("syllabi").update(payload).eq("id", selectedSyllabus.id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["syllabi"] }); setSelectedSyllabus((prev: any) => ({ ...prev, ...formData })); toast.success(t('syllabusPage.saved')); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async (status: string) => {
      const { error } = await supabase.from("syllabi").update({ status: status as any }).eq("id", selectedSyllabus.id);
      if (error) throw error;
    },
    onSuccess: (_, status) => { setSelectedSyllabus({ ...selectedSyllabus, status }); queryClient.invalidateQueries({ queryKey: ["syllabi"] }); toast.success(t('syllabusPage.statusChanged')); if (status === "approved" || status === "submitted") setActiveTab("list"); },
  });

  const updateField = (col: string, key: string | null, value: any) => {
    if (key === null) setFormData(prev => ({ ...prev, [col]: value }));
    else { const existing = formData[col] || {}; setFormData(prev => ({ ...prev, [col]: { ...existing, [key]: value } })); }
  };

  const getFieldValue = (col: string, key: string | null, fallback = "") => {
    if (key === null) return formData[col] ?? fallback;
    return (formData[col] ?? {})[key] ?? fallback;
  };

  const filteredSyllabi = useMemo(() => {
    return syllabi.filter(s => {
      const matchesSearch = s.subject?.name_tg.toLowerCase().includes(search.toLowerCase()) || s.subject?.code.toLowerCase().includes(search.toLowerCase());
      const matchesFaculty = filters.faculty_id === "all" || s.subject?.department?.faculty_id === filters.faculty_id;
      const matchesDept = filters.department_id === "all" || s.subject?.department_id === filters.department_id;
      const matchesCourse = filters.course === "all" || s.group?.course === Number(filters.course);
      const matchesStatus = filters.status === "all" || s.status === filters.status;
      return matchesSearch && matchesFaculty && matchesDept && matchesCourse && matchesStatus;
    });
  }, [syllabi, search, filters]);

  // ================= EDITOR VIEW =================
  if (activeTab === "editor" && selectedSyllabus) {
    return (
      <div className="premium-page animate-in fade-in slide-in-from-left-4 duration-500 min-h-screen">
        {dialog}
        <div className="max-w-[1600px] mx-auto px-6 flex flex-col lg:flex-row gap-8 pb-20">

          <div className="w-full lg:w-80 space-y-6">
             <Button variant="ghost" onClick={() => setActiveTab("list")} className="h-12 w-full rounded-2xl bg-white shadow-sm text-slate-400 hover:text-indigo-600 border border-slate-100 gap-2 font-black text-[10px] uppercase tracking-widest"><ChevronLeft className="h-4 w-4" /> {t('syllabusPage.backToList')}</Button>

             <div className="bg-white/40 backdrop-blur-xl p-4 rounded-[2.5rem] border border-white shadow-sm space-y-1">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 pl-4 mb-4 mt-2">{t('syllabusPage.tableOfContents')}</p>
                {SECTIONS.map(s => (
                  <button key={s.id} onClick={() => setActiveSection(s.id)} className={cn("w-full flex items-center gap-4 px-5 py-3.5 rounded-2xl text-xs font-black transition-all duration-300", activeSection === s.id ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/20" : "text-slate-500 hover:bg-white hover:text-indigo-600")}>
                    <s.icon className={cn("h-4 w-4", activeSection === s.id ? "text-white" : "text-slate-300")} />
                    <span className="truncate">{s.label}</span>
                  </button>
                ))}
             </div>

             <div className="space-y-3">
                {canEdit && <Button onClick={() => saveSyllabus.mutate()} disabled={saveSyllabus.isPending} className="w-full h-14 rounded-2xl premium-shadow bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest gap-2">{saveSyllabus.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} {t('syllabusPage.savingBtn')}</Button>}
                {isOwner && (selectedSyllabus.status === "draft" || selectedSyllabus.status === "rejected") && <Button onClick={() => updateStatus.mutate("submitted")} className="w-full h-14 rounded-2xl premium-shadow bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-widest gap-2"><Send className="h-5 w-5" /> {t('syllabusPage.submitBtn')}</Button>}
                {isHead && selectedSyllabus.status === "submitted" && (
                   <div className="grid grid-cols-2 gap-3">
                      <Button onClick={() => updateStatus.mutate("approved")} className="h-14 rounded-2xl bg-emerald-600 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-emerald-500/20">{t('syllabusPage.approveBtn')}</Button>
                      <Button onClick={() => updateStatus.mutate("rejected")} className="h-14 rounded-2xl bg-rose-600 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-rose-500/20">{t('syllabusPage.rejectBtn')}</Button>
                   </div>
                )}
             </div>

             {!canEdit && (
               <div className="p-6 rounded-[2rem] bg-indigo-50 border border-indigo-100 flex gap-4">
                  <ShieldAlert className="h-5 w-5 text-indigo-600 shrink-0" />
                  <p className="text-[10px] font-bold text-indigo-700 leading-relaxed uppercase tracking-widest">{t('syllabusPage.readOnly')}</p>
               </div>
             )}
          </div>

          <div className="flex-1 bg-white/40 backdrop-blur-xl rounded-[3.5rem] border border-white shadow-sm p-12 overflow-y-auto max-h-[calc(100vh-140px)] no-scrollbar">
             <div className="max-w-4xl mx-auto space-y-12">
                <div className="flex items-start justify-between border-b border-slate-100 pb-10">
                   <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100 uppercase tracking-widest">{selectedSyllabus.subject?.code}</span>
                        <SmartBadge variant={selectedSyllabus.status === 'approved' ? 'success' : 'warn'} className="text-[9px] font-black uppercase tracking-widest px-3 py-1">{STATUS_LABEL[selectedSyllabus.status]}</SmartBadge>
                      </div>
                      <h2 className="text-4xl font-black text-slate-900 tracking-tight leading-tight">{selectedSyllabus.subject?.name_tg}</h2>
                      <div className="flex items-center gap-6 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                         <div className="flex items-center gap-2"><Users className="h-4 w-4 text-indigo-500" /> {selectedSyllabus.group?.name}</div>
                         <div className="flex items-center gap-2"><Award className="h-4 w-4 text-amber-500" /> {selectedSyllabus.teacher?.first_name} {selectedSyllabus.teacher?.last_name}</div>
                      </div>
                   </div>
                   <div className="w-20 h-20 rounded-[2.5rem] bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shadow-sm"><Zap className="h-10 w-10 animate-pulse" /></div>
                </div>

                <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
                   {activeSection === "general" && (
                     <div className="space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                           <div className="p-8 rounded-[2.5rem] bg-white border border-slate-100 shadow-sm space-y-2">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('syllabusPage.generalUni')}</p>
                              <p className="text-sm font-black text-slate-800 leading-relaxed">{t('syllabusPage.generalUniName')}</p>
                           </div>
                           <div className="p-8 rounded-[2.5rem] bg-white border border-slate-100 shadow-sm space-y-4">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('syllabusPage.generalResponsible')}</p>
                              <Input value={getFieldValue("section_general", "position")} onChange={e => updateField("section_general", "position", e.target.value)} placeholder={t('syllabusPage.generalPositionPlaceholder')} disabled={!canEdit} className="h-12 rounded-xl bg-slate-50 border-none font-bold text-xs" />
                           </div>
                        </div>
                        <div className="grid grid-cols-3 gap-6">
                           <FieldGroup label={t('syllabusPage.generalCredits')} value={getFieldValue("section_general", "credits", "5")} onChange={v => updateField("section_general", "credits", v)} disabled={!canEdit} />
                           <FieldGroup label={t('syllabusPage.generalExam')} value={getFieldValue("section_general", "exam_form", "Тестӣ")} onChange={v => updateField("section_general", "exam_form", v)} disabled={!canEdit} />
                           <FieldGroup label={t('syllabusPage.generalSemester')} value={getFieldValue("section_general", "semester", "1")} onChange={v => updateField("section_general", "semester", v)} disabled={!canEdit} />
                        </div>
                     </div>
                   )}

                   {activeSection === "calendar" && (
                     <div className="space-y-8">
                        <div className="flex items-center justify-between">
                           <h3 className="text-xl font-black text-slate-900 tracking-tight">{t('syllabusPage.calendarTitle')}</h3>
                           <Badge className="bg-slate-900 text-white font-mono tracking-tighter px-4 py-1.5 rounded-full">{t('syllabusPage.topicsCount', { count: topics.length })}</Badge>
                        </div>
                        <div className="grid grid-cols-1 gap-4">
                           {topics.map((topicRow: any) => (
                             <div key={topicRow.id} className="flex items-center gap-6 p-6 rounded-[2.5rem] bg-white border border-slate-50 shadow-sm hover:border-indigo-100 transition-all group">
                               <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 font-black flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-all text-lg shadow-sm">{topicRow.week_number}</div>
                               <div className="flex-1">
                                 <p className="text-sm font-black text-slate-800 line-clamp-1">{topicRow.topic_tg}</p>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1.5">{topicRow.lesson_kind} · {topicRow.hours} {t('syllabusPage.hours')}</p>
                               </div>
                               {canEdit && <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50" onClick={() => deleteTopic(topicRow.id)}><Trash2 className="h-5 w-5" /></Button>}
                             </div>
                           ))}
                           {canEdit && <Button variant="outline" className="w-full h-16 rounded-[2rem] border-dashed border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-200 font-black text-xs uppercase tracking-widest gap-2" onClick={() => setTopicDialog(true)}><Plus className="h-5 w-5" /> {t('syllabusPage.addTopicBtn')}</Button>}
                        </div>
                     </div>
                   )}

                   {activeSection === "description" && <div className="space-y-10"><FieldArea label={t('syllabusPage.fieldGoal')} value={getFieldValue("section_iii_description", "goal")} onChange={v => updateField("section_iii_description", "goal", v)} disabled={!canEdit} textarea /><FieldArea label={t('syllabusPage.fieldPrereqs')} value={getFieldValue("section_iii_description", "prerequisites")} onChange={v => updateField("section_iii_description", "prerequisites", v)} disabled={!canEdit} textarea /><FieldArea label={t('syllabusPage.fieldOutcomes')} value={getFieldValue("section_iii_description", "outcomes")} onChange={v => updateField("section_iii_description", "outcomes", v)} disabled={!canEdit} textarea /></div>}
                   {activeSection === "content" && <div className="space-y-10"><FieldArea label={t('syllabusPage.fieldContent')} value={getFieldValue("section_v_content", "overview")} onChange={v => updateField("section_v_content", "overview", v)} disabled={!canEdit} textarea /><FieldArea label={t('syllabusPage.fieldModules')} value={getFieldValue("section_v_content", "modules")} onChange={v => updateField("section_v_content", "modules", v)} disabled={!canEdit} textarea /></div>}
                   {activeSection === "practice" && <FieldArea label={t('syllabusPage.fieldPractice')} value={getFieldValue("section_vi_practice", null)} onChange={v => updateField("section_vi_practice", null, v)} disabled={!canEdit} textarea />}
                   {activeSection === "lab_course" && <div className="space-y-10"><FieldArea label={t('syllabusPage.fieldLab')} value={getFieldValue("section_viii_lab", null)} onChange={v => updateField("section_viii_lab", null, v)} disabled={!canEdit} textarea /><FieldArea label={t('syllabusPage.fieldCoursework')} value={getFieldValue("section_vii_coursework", null)} onChange={v => updateField("section_vii_coursework", null, v)} disabled={!canEdit} textarea /></div>}
                   {activeSection === "literature" && <div className="space-y-10"><FieldArea label={t('syllabusPage.fieldLitMain')} value={getFieldValue("section_ix_literature", "main")} onChange={v => updateField("section_ix_literature", "main", v)} disabled={!canEdit} textarea /><FieldArea label={t('syllabusPage.fieldLitAdditional')} value={getFieldValue("section_ix_literature", "additional")} onChange={v => updateField("section_ix_literature", "additional", v)} disabled={!canEdit} textarea /></div>}
                   {activeSection === "technical" && <FieldArea label={t('syllabusPage.fieldTechnical')} value={getFieldValue("section_x_technical", null)} onChange={v => updateField("section_x_technical", null, v)} disabled={!canEdit} textarea />}
                   {activeSection === "methodology" && <FieldArea label={t('syllabusPage.fieldMethodology')} value={getFieldValue("section_xi_methodology", null)} onChange={v => updateField("section_xi_methodology", null, v)} disabled={!canEdit} textarea />}
                   {activeSection === "independent" && <div className="space-y-10"><FieldArea label={t('syllabusPage.fieldSrsp')} value={getFieldValue("section_xii_independent", "srsp")} onChange={v => updateField("section_xii_independent", "srsp", v)} disabled={!canEdit} textarea /><FieldArea label={t('syllabusPage.fieldSrs')} value={getFieldValue("section_xii_independent", "srs")} onChange={v => updateField("section_xii_independent", "srs", v)} disabled={!canEdit} textarea /></div>}
                   {activeSection === "policy" && <PolicyView />}
                   {activeSection === "grading" && <GradingView />}
                   {activeSection === "formula" && <FormulaView />}
                </div>
             </div>
          </div>
        </div>

        <Dialog open={topicDialog} onOpenChange={setTopicDialog}>
          <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl bg-white outline-none">
             <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4"><div className="w-16 h-16 rounded-[24px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div><DialogTitle className="text-lg font-black text-slate-900">{t('syllabusPage.topicDialogTitle')}</DialogTitle></div>
             <div className="p-8 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('syllabusPage.labelWeek')}</Label><Input type="number" min={1} max={32} value={topicForm.week_number} onChange={e => setTopicForm(p => ({ ...p, week_number: e.target.value }))} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                   <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('syllabusPage.labelHours')}</Label><Input type="number" min={1} max={8} value={topicForm.hours} onChange={e => setTopicForm(p => ({ ...p, hours: e.target.value }))} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                </div>
                <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('syllabusPage.labelTopicTg')}</Label><Input value={topicForm.topic_tg} onChange={e => setTopicForm(p => ({ ...p, topic_tg: e.target.value }))} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4" /></div>
                <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">{t('syllabusPage.labelLessonKind')}</Label>
                   <Select value={topicForm.lesson_kind} onValueChange={v => setTopicForm(p => ({ ...p, lesson_kind: v }))}><SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl border-none shadow-2xl p-1"><SelectItem value="lecture" className="rounded-lg font-bold py-3">{t('syllabusPage.lessonLecture')}</SelectItem><SelectItem value="seminar" className="rounded-lg font-bold py-3">{t('syllabusPage.lessonSeminar')}</SelectItem><SelectItem value="lab" className="rounded-lg font-bold py-3">{t('syllabusPage.lessonLab')}</SelectItem><SelectItem value="practice" className="rounded-lg font-bold py-3">{t('syllabusPage.lessonPractice')}</SelectItem></SelectContent></Select>
                </div>
             </div>
             <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3"><Button variant="ghost" onClick={() => setTopicDialog(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">{t('syllabusPage.cancelBtn')}</Button><Button onClick={() => addTopic.mutate()} disabled={addTopic.isPending} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1">{addTopic.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('syllabusPage.addTopicSave')}</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ================= LIST VIEW =================
  return (
    <div className="premium-page animate-in fade-in duration-500 pb-20">
      {dialog}
      <div className="max-w-[1600px] mx-auto px-6 space-y-8">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
           <div className="flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10"><Microscope className="h-8 w-8" /></div>
              <div>
                 <h1 className="text-3xl font-black tracking-tight text-slate-900 leading-none">{t('syllabusPage.title')}</h1>
                 <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2"><Target className="h-4 w-4 text-indigo-500" /> Academic Syllabus Management</p>
              </div>
           </div>

           <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-3xl border border-white shadow-sm overflow-x-auto no-scrollbar">
              <div className="relative group shrink-0">
                 <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                 <Input placeholder={t('syllabusPage.searchPlaceholder')} className="h-10 pl-11 w-[200px] rounded-xl bg-white border-none shadow-none font-bold text-xs" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="h-10 p-1 bg-slate-100/50 rounded-xl flex items-center gap-1">
                 <Button variant="ghost" size="icon" onClick={() => setViewMode("grid")} className={cn("h-8 w-8 rounded-lg", viewMode === 'grid' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}><LayoutGrid className="h-4 w-4" /></Button>
                 <Button variant="ghost" size="icon" onClick={() => setViewMode("table")} className={cn("h-8 w-8 rounded-lg", viewMode === 'table' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}><List className="h-4 w-4" /></Button>
              </div>
              {isTeacher && <Button onClick={() => setCreateOpen(true)} className="h-10 px-8 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-indigo-600 hover:bg-indigo-700 text-white border-none transition-all shrink-0"><Plus className="h-4 w-4" /> {t('syllabusPage.newBtn')}</Button>}
           </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white/40 backdrop-blur-xl p-6 rounded-[2.5rem] border border-white shadow-sm grid grid-cols-1 md:grid-cols-4 gap-6 items-end animate-in slide-in-from-top-4 duration-500">
           <div className="space-y-2.5">
              <Label className="text-[10px] font-black uppercase text-slate-400 ml-2">{t('syllabusPage.filterFaculty')}</Label>
              <Select value={filters.faculty_id} onValueChange={v => setFilters({ ...filters, faculty_id: v, department_id: "all" })}>
                 <SelectTrigger className="h-11 rounded-xl bg-white border-none shadow-none text-xs font-bold"><SelectValue /></SelectTrigger>
                 <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                    <SelectItem value="all" className="rounded-lg font-bold">{t('syllabusPage.allFaculties')}</SelectItem>
                    {faculties.map(f => <SelectItem key={f.id} value={f.id} className="rounded-lg font-bold">{f.name_tg}</SelectItem>)}
                 </SelectContent>
              </Select>
           </div>
           <div className="space-y-2.5">
              <Label className="text-[10px] font-black uppercase text-slate-400 ml-2">{t('syllabusPage.filterDept')}</Label>
              <Select value={filters.department_id} onValueChange={v => setFilters({ ...filters, department_id: v })}>
                 <SelectTrigger className="h-11 rounded-xl bg-white border-none shadow-none text-xs font-bold"><SelectValue /></SelectTrigger>
                 <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                    <SelectItem value="all" className="rounded-lg font-bold">{t('syllabusPage.allDepts')}</SelectItem>
                    {departments.map(d => <SelectItem key={d.id} value={d.id} className="rounded-lg font-bold">{d.name_tg}</SelectItem>)}
                 </SelectContent>
              </Select>
           </div>
           <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2.5">
                 <Label className="text-[10px] font-black uppercase text-slate-400 ml-2">{t('syllabusPage.filterCourse')}</Label>
                 <Select value={filters.course} onValueChange={v => setFilters({ ...filters, course: v })}>
                    <SelectTrigger className="h-11 rounded-xl bg-white border-none shadow-none text-xs font-bold"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                       <SelectItem value="all" className="rounded-lg font-bold">{t('syllabusPage.allFilter')}</SelectItem>
                       {[1,2,3,4,5].map(c => <SelectItem key={c} value={c.toString()} className="rounded-lg font-bold">{t('syllabusPage.courseLabel', { n: c })}</SelectItem>)}
                    </SelectContent>
                 </Select>
              </div>
              <div className="space-y-2.5">
                 <Label className="text-[10px] font-black uppercase text-slate-400 ml-2">{t('syllabusPage.filterStatus')}</Label>
                 <Select value={filters.status} onValueChange={v => setFilters({ ...filters, status: v })}>
                    <SelectTrigger className="h-11 rounded-xl bg-white border-none shadow-none text-xs font-bold"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                       <SelectItem value="all" className="rounded-lg font-bold">{t('syllabusPage.allFilter')}</SelectItem>
                       {Object.entries(STATUS_LABEL).map(([k,v]) => <SelectItem key={k} value={k} className="rounded-lg font-bold">{v}</SelectItem>)}
                    </SelectContent>
                 </Select>
              </div>
           </div>
           <Button variant="ghost" onClick={() => { setFilters({faculty_id:"all", department_id:"all", course:"all", status:"all"}); setSearch(""); }} className="h-11 rounded-xl gap-2 font-black text-[10px] uppercase tracking-widest text-slate-400 hover:text-indigo-600"><X className="h-4 w-4" /> {t('syllabusPage.clearFilters')}</Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">{Array.from({length:8}).map((_,i)=><Skeleton key={i} className="h-56 rounded-[3rem]" />)}</div>
        ) : filteredSyllabi.length === 0 ? (
          <div className="py-24 text-center space-y-6 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
             <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><BookOpen className="h-10 w-10" /></div>
             <p className="text-slate-400 font-bold italic text-sm">{t('syllabusPage.noResults')}</p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
             {filteredSyllabi.map(s => (
               <div key={s.id} onClick={() => handleEdit(s)} className="group relative h-64 rounded-[3rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-indigo-500/20 transition-all duration-500 cursor-pointer overflow-hidden hover:-translate-y-1">
                  <div className={cn("absolute left-0 top-0 bottom-0 w-2 transition-colors", STATUS_STYLE[s.status]?.split(' ')[0])} />
                  <div className="p-10 flex flex-col h-full pl-12">
                     <div className="flex items-start justify-between mb-6">
                        <div className="w-14 h-14 rounded-2xl bg-slate-50 text-indigo-600 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm"><FileText className="h-7 w-7" /></div>
                        <SmartBadge variant={s.status === 'approved' ? 'success' : 'warn'} className="text-[8px] font-black uppercase tracking-widest px-3 py-1">{STATUS_LABEL[s.status]}</SmartBadge>
                     </div>
                     <div className="flex-1">
                        <h3 className="text-lg font-black text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors line-clamp-2">{s.subject?.name_tg}</h3>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">{s.subject?.code} · {s.group?.name}</p>
                     </div>
                     <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                        <div className="flex items-center gap-3">
                           <div className="w-6 h-6 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600"><Users className="h-3 w-3" /></div>
                           <span className="text-[9px] font-black text-slate-500 truncate max-w-[100px]">{s.teacher?.first_name} {s.teacher?.last_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                           {user?.id === s.teacher_id && (s.status === "draft" || s.status === "rejected") && (
                             <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setAiWizardSyllabus(s); }} className="h-8 w-8 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white transition-all"><Sparkles className="h-4 w-4" /></Button>
                           )}
                           <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 transition-all" />
                        </div>
                     </div>
                  </div>
               </div>
             ))}
          </div>
        ) : (
          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/20 overflow-hidden">
             <Table><TableHeader className="bg-slate-50/50"><TableRow className="hover:bg-transparent border-none"><TableHead className="text-[10px] font-black uppercase text-slate-400 px-8 py-5">{t('syllabusPage.colSubject')}</TableHead><TableHead className="text-[10px] font-black uppercase text-slate-400">{t('syllabusPage.colGroup')}</TableHead><TableHead className="text-[10px] font-black uppercase text-slate-400">{t('syllabusPage.colTeacher')}</TableHead><TableHead className="text-[10px] font-black uppercase text-slate-400">{t('syllabusPage.colStatus')}</TableHead><TableHead className="text-right px-8">{t('syllabusPage.colActions')}</TableHead></TableRow></TableHeader><TableBody>{filteredSyllabi.map(s => (<TableRow key={s.id} onClick={() => handleEdit(s)} className="group cursor-pointer hover:bg-slate-50/50 transition-all border-slate-50"><TableCell className="px-8 py-5"><div className="flex flex-col"><span className="text-xs font-black text-slate-900 group-hover:text-indigo-600">{s.subject?.name_tg}</span><span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{s.subject?.department?.name_tg}</span></div></TableCell><TableCell className="text-xs font-bold text-slate-500">{s.group?.name} ({t('syllabusPage.courseLabel', { n: s.group?.course })})</TableCell><TableCell className="text-xs font-bold">{s.teacher?.first_name} {s.teacher?.last_name}</TableCell><TableCell><SmartBadge variant={s.status === 'approved' ? 'success' : 'warn'} className="text-[8px] font-black uppercase tracking-widest">{STATUS_LABEL[s.status]}</SmartBadge></TableCell><TableCell className="text-right px-8"><ChevronRight className="h-4 w-4 text-slate-300 group-hover:translate-x-1 transition-all ml-auto" /></TableCell></TableRow>))}</TableBody></Table>
          </div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
         <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl bg-white outline-none">
            <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4"><div className="w-16 h-16 rounded-[24px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div><DialogTitle className="text-lg font-black text-slate-900">{t('syllabusPage.newDialogTitle')}</DialogTitle></div>
            <div className="p-8 space-y-6">
               <Select value={newLoadId} onValueChange={setNewLoadId}>
                  <SelectTrigger className="h-14 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue placeholder={t('syllabusPage.selectLoad')} /></SelectTrigger>
                  <SelectContent className="rounded-xl border-none shadow-2xl p-1">{(teacherLoads as any[]).map(l => <SelectItem key={l.id} value={l.id} className="rounded-lg font-bold py-3">{l.subject?.name_tg} — {l.group?.name}</SelectItem>)}</SelectContent>
               </Select>
            </div>
            <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3"><Button variant="ghost" onClick={() => setCreateOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">{t('syllabusPage.cancelBtn')}</Button><Button onClick={() => createSyllabus.mutate()} disabled={!newLoadId || createSyllabus.isPending} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1">{createSyllabus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('syllabusPage.createOpenBtn')}</Button></DialogFooter>
         </DialogContent>
      </Dialog>

      {aiWizardSyllabus && <SyllabusAIWizard open={!!aiWizardSyllabus} onOpenChange={(o) => { if (!o) setAiWizardSyllabus(null); }} syllabus={aiWizardSyllabus} onCompleted={() => queryClient.invalidateQueries({ queryKey: ["syllabi"] })} />}
    </div>
  );
}

function FieldGroup({ label, value, onChange, disabled }: any) {
  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm space-y-3">
      <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block ml-1">{label}</label>
      <Input value={value} onChange={e => onChange?.(e.target.value)} disabled={disabled} className="h-10 rounded-xl bg-slate-50 border-none font-bold text-xs" />
    </div>
  );
}

function FieldArea({ label, value, onChange, disabled, textarea }: any) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 ml-2"><div className="w-1.5 h-6 bg-indigo-600 rounded-full" /><label className="text-xs font-black uppercase tracking-widest text-slate-800">{label}</label></div>
      {textarea ? <Textarea value={value} onChange={e => onChange?.(e.target.value)} disabled={disabled} className="min-h-[220px] rounded-[2rem] bg-white border border-slate-100 p-8 font-medium leading-relaxed focus:border-indigo-500 transition-all text-sm shadow-sm" /> : <Input value={value} onChange={e => onChange?.(e.target.value)} disabled={disabled} className="h-14 rounded-2xl bg-white border border-slate-100 font-bold text-sm px-6 shadow-sm" />}
    </div>
  );
}

function PolicyView() {
  const { t } = useTranslation();
  return (
    <div className="space-y-8 animate-in fade-in duration-700">
       <h3 className="text-xl font-black text-slate-900 tracking-tight">{t('syllabusPage.policyTitle')}</h3>
       <div className="grid grid-cols-1 gap-4">
         {[
           t('syllabusPage.policy1'),
           t('syllabusPage.policy2'),
           t('syllabusPage.policy3'),
         ].map((p, i) => (
           <div key={i} className="flex gap-4 p-6 rounded-[2rem] bg-indigo-50/50 border border-indigo-100/50">
             <span className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[10px] font-black text-indigo-600 shadow-sm shrink-0 mt-0.5">{i+1}</span>
             <span className="text-sm font-bold text-slate-700 leading-relaxed">{p}</span>
           </div>
         ))}
       </div>
    </div>
  );
}

function GradingView() {
  const { t } = useTranslation();
  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <h3 className="text-xl font-black text-slate-900 tracking-tight">{t('syllabusPage.gradingTitle')}</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { l: t('syllabusPage.gradingR1'), v: "30%", c: "text-indigo-600", bg: "bg-indigo-50/50" },
          { l: t('syllabusPage.gradingR2'), v: "30%", c: "text-violet-600", bg: "bg-violet-50/50" },
          { l: t('syllabusPage.gradingExam'), v: "40%", c: "text-emerald-600", bg: "bg-emerald-50/50" }
        ].map(g => (
          <div key={g.l} className={cn("p-10 rounded-[3rem] text-center border border-white shadow-sm", g.bg)}>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">{g.l}</p>
            <p className={cn("text-5xl font-black tracking-tighter", g.c)}>{g.v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FormulaView() {
  const { t } = useTranslation();
  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <h3 className="text-xl font-black text-slate-900 tracking-tight">{t('syllabusPage.formulaTitle')}</h3>
      <div className="p-16 bg-slate-900 rounded-[4rem] text-white text-center shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-32 -mt-32" />
        <div className="relative z-10 space-y-6">
          <p className="text-indigo-400 font-black text-[10px] uppercase tracking-[0.4em]">Final Grade Calculation</p>
          <div className="text-4xl md:text-6xl font-black tracking-tighter flex flex-wrap items-center justify-center gap-4">
             <span className="text-slate-100">Grade</span>
             <span className="text-indigo-500">=</span>
             <span className="text-slate-100">(R1+R2)/2 * 0.6</span>
             <span className="text-indigo-500">+</span>
             <span className="text-emerald-500">Exam * 0.4</span>
          </div>
          <p className="text-slate-400 font-bold text-xs max-w-md mx-auto leading-relaxed">{t('syllabusPage.formulaDesc')}</p>
        </div>
      </div>
    </div>
  );
}
