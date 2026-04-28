import { useState, useMemo } from "react";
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
  FileText, Book, Users, Info, ListOrdered,
  Layers, Database, Terminal, Settings,
  ShieldCheck, Percent, Calculator,
  Plus, Send, ArrowLeft,
  ChevronRight, Save, Sparkles, BookOpen, Trash2,
  Clock, AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

const STATUS_STYLE: Record<string, string> = {
  draft:     "bg-blue-50 text-blue-600 border-blue-100",
  submitted: "bg-amber-50 text-amber-700 border-amber-200",
  approved:  "bg-green-50 text-green-700 border-green-200",
  rejected:  "bg-red-50 text-red-700 border-red-200",
};
const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа", submitted: "Дар интизор", approved: "Тасдиқшуда", rejected: "Рад шуда",
};

const LESSON_TYPES = [
  { value: "lecture",  label: "Маъруза" },
  { value: "practice", label: "Амалӣ" },
  { value: "lab",      label: "Лаборатория" },
  { value: "srs",      label: "СРС" },
];

const SECTIONS = [
  { id: "general",     label: "I. Маълумоти умумӣ",       icon: Info },
  { id: "contacts",    label: "II. Маълумоти тамос",       icon: Users },
  { id: "description", label: "III. Тавсифи курс",         icon: FileText },
  { id: "calendar",    label: "IV. Нақшаи тақвимӣ",        icon: ListOrdered },
  { id: "content",     label: "V. Мазмуни фан",            icon: Book },
  { id: "practice",    label: "VI. Машғулиятҳои амалӣ",    icon: Layers },
  { id: "lab",         label: "VII-VIII. Курсӣ ва Лаб",    icon: Terminal },
  { id: "literature",  label: "IX. Адабиёт",               icon: BookOpen },
  { id: "technical",   label: "X. Таъминот",               icon: Settings },
  { id: "methods",     label: "XI. Методика",              icon: Sparkles },
  { id: "srs",         label: "XII. СРСП ва СРС",          icon: Database },
  { id: "policy",      label: "XIII. Сиёсати курс",        icon: ShieldCheck },
  { id: "grading",     label: "XIV. Баҳогузорӣ",           icon: Percent },
  { id: "formula",     label: "XV-XVI. Формула",           icon: Calculator },
];

const READONLY_SECTIONS = new Set(["policy", "grading", "formula"]);

export default function SyllabusPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<"list" | "editor">("list");
  const [selectedSyllabus, setSelectedSyllabus] = useState<any>(null);
  const [activeSection, setActiveSection] = useState("general");
  const [sectionContent, setSectionContent] = useState<Record<string, any>>({});

  const isTeacher = hasAnyRole(["teacher", "super_admin"]);
  const isHead = hasAnyRole(["head_of_department", "dean", "vice_dean", "super_admin", "academic_council"]);
  const canEdit = isTeacher && !READONLY_SECTIONS.has(activeSection) &&
    (selectedSyllabus?.status === "draft" || selectedSyllabus?.status === "rejected");

  // ── Syllabi list ──────────────────────────────────────────────────────────
  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi"],
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabi")
        .select(`*, subject:subjects(name_tg, code, total_hours), semester:semesters(type, academic_year:academic_years(name)), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), group:groups(name, code)`)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  // ── Topics for selected syllabus ──────────────────────────────────────────
  const { data: topics = [], refetch: refetchTopics } = useQuery({
    queryKey: ["syllabus-topics", selectedSyllabus?.id],
    enabled: !!selectedSyllabus?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabus_topics")
        .select("*")
        .eq("syllabus_id", selectedSyllabus.id)
        .order("order_index", { ascending: true });
      return data ?? [];
    },
  });

  const totalHoursLimit: number = selectedSyllabus?.subject?.total_hours ?? 90;
  const usedHours = useMemo(() => (topics as any[]).reduce((s: number, t: any) => s + (t.hours ?? 0), 0), [topics]);
  const remainingHours = totalHoursLimit - usedHours;

  // ── Topic mutations ───────────────────────────────────────────────────────
  const addTopic = useMutation({
    mutationFn: async (topic: any) => {
      const { error } = await supabase.from("syllabus_topics").insert({
        syllabus_id: selectedSyllabus.id,
        week: topic.week,
        title: topic.title,
        description: topic.description ?? "",
        hours: topic.hours,
        lesson_type: topic.lesson_type,
        order_index: (topics as any[]).length,
      });
      if (error) throw error;
    },
    onSuccess: () => { refetchTopics(); toast.success("Мавзӯъ илова шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTopic = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("syllabus_topics").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { refetchTopics(); toast.success("Мавзӯъ ҳазф шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateTopic = useMutation({
    mutationFn: async ({ id, ...patch }: any) => {
      const { error } = await supabase.from("syllabus_topics").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => refetchTopics(),
    onError: (e: any) => toast.error(e.message),
  });

  // ── New topic form state ──────────────────────────────────────────────────
  const [newTopic, setNewTopic] = useState({ week: 1, title: "", description: "", hours: 2, lesson_type: "lecture" });
  const [showAddTopic, setShowAddTopic] = useState(false);

  // ── Syllabus mutations ────────────────────────────────────────────────────
  const saveSyllabus = useMutation({
    mutationFn: async () => {
      const existing = selectedSyllabus?.content ?? {};
      const merged = { ...existing, ...sectionContent };
      const { error } = await supabase.from("syllabi").update({ content: merged }).eq("id", selectedSyllabus.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["syllabi"] }); toast.success("Силлабус сабт шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("syllabi").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["syllabi"] });
      toast.success("Ҳолат навсозӣ шуд");
      setActiveTab("list");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleEdit = (syl: any) => {
    setSelectedSyllabus(syl);
    setSectionContent(syl.content ?? {});
    setActiveTab("editor");
    setActiveSection("general");
  };

  const setField = (section: string, key: string, value: any) => {
    setSectionContent((prev) => ({
      ...prev,
      [section]: { ...(prev[section] ?? {}), [key]: value },
    }));
  };

  const getField = (section: string, key: string, fallback = "") =>
    (sectionContent[section] ?? {})[key] ?? fallback;

  // ── Topic row component ───────────────────────────────────────────────────
  const TopicRow = ({ topic }: { topic: any }) => {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState({ title: topic.title, description: topic.description, hours: topic.hours, lesson_type: topic.lesson_type, week: topic.week });

    if (editing) {
      return (
        <div className="p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/50 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-gray-500">Ҳафта</Label>
              <Input type="number" min={1} max={18} value={draft.week} onChange={(e) => setDraft((d) => ({ ...d, week: +e.target.value }))} className="h-8" />
            </div>
            <div>
              <Label className="text-xs text-gray-500">Соатҳо (1-4)</Label>
              <Input type="number" min={1} max={4} value={draft.hours} onChange={(e) => setDraft((d) => ({ ...d, hours: +e.target.value }))} className="h-8" />
            </div>
            <div>
              <Label className="text-xs text-gray-500">Намуд</Label>
              <Select value={draft.lesson_type} onValueChange={(v) => setDraft((d) => ({ ...d, lesson_type: v }))}>
                <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                <SelectContent>{LESSON_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <Input placeholder="Унвони мавзӯъ..." value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
          <Textarea placeholder="Мухтасари мавзӯъ (ихтиёрӣ)..." value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} className="min-h-[60px]" />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => { updateTopic.mutate({ id: topic.id, ...draft }); setEditing(false); }}>Сабт</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Бекор</Button>
          </div>
        </div>
      );
    }

    return (
      <div className="group flex items-start gap-4 p-4 rounded-2xl hover:bg-gray-50 border border-transparent hover:border-gray-100 transition-all">
        <div className="flex-none w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-700 font-bold text-sm">{topic.week}</div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 text-sm">{topic.title}</p>
          {topic.description && <p className="text-xs text-gray-500 mt-1 line-clamp-2">{topic.description}</p>}
          <div className="flex items-center gap-3 mt-2">
            <Badge variant="outline" className="text-[10px] py-0">{LESSON_TYPES.find(t => t.value === topic.lesson_type)?.label}</Badge>
            <span className="text-[10px] text-gray-400 flex items-center gap-1"><Clock className="h-3 w-3" />{topic.hours} соат</span>
          </div>
        </div>
        {canEdit && (
          <div className="flex-none flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(true)}>
              <Settings className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-red-400 hover:text-red-600" onClick={() => deleteTopic.mutate(topic.id)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    );
  };

  // ── Editor view ───────────────────────────────────────────────────────────
  if (activeTab === "editor" && selectedSyllabus) {
    return (
      <div className="flex h-[calc(100vh-120px)] bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-xl">
        {/* Sidebar */}
        <div className="w-72 bg-gray-50 border-r border-gray-100 p-6 space-y-1 overflow-y-auto shrink-0">
          <Button variant="ghost" className="w-full justify-start mb-6 text-gray-500 hover:text-gray-900" onClick={() => setActiveTab("list")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Ба қафо
          </Button>
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-3 mb-4">Бахшҳои Силлабус</h2>
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button key={s.id} onClick={() => setActiveSection(s.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeSection === s.id ? "bg-[#1e3a8a] text-white shadow-lg shadow-blue-900/20" : "text-gray-500 hover:bg-gray-200/50 hover:text-gray-900"}`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${activeSection === s.id ? "text-white" : "text-gray-400"}`} />
                <span className="truncate">{s.label}</span>
                {READONLY_SECTIONS.has(s.id) && <span className="ml-auto text-[9px] opacity-50 font-mono">RO</span>}
              </button>
            );
          })}

          <div className="pt-6 space-y-2">
            {canEdit && (
              <Button className="w-full bg-[#1e3a8a] hover:bg-[#1e40af]" onClick={() => saveSyllabus.mutate()} disabled={saveSyllabus.isPending}>
                <Save className="h-4 w-4 mr-2" />{saveSyllabus.isPending ? "Сабт..." : "Сабт кардан"}
              </Button>
            )}
            {isTeacher && selectedSyllabus.status === "draft" && (
              <Button variant="outline" className="w-full border-blue-200 text-blue-700 hover:bg-blue-50"
                onClick={() => updateStatus.mutate({ id: selectedSyllabus.id, status: "submitted" })}>
                <Send className="h-4 w-4 mr-2" /> Ба тасдиқ фиристодан
              </Button>
            )}
            {isTeacher && selectedSyllabus.status === "rejected" && (
              <Button variant="outline" className="w-full border-amber-200 text-amber-700 hover:bg-amber-50"
                onClick={() => updateStatus.mutate({ id: selectedSyllabus.id, status: "submitted" })}>
                <Send className="h-4 w-4 mr-2" /> Дубора фиристодан
              </Button>
            )}
            {isHead && selectedSyllabus.status === "submitted" && (
              <div className="grid grid-cols-2 gap-2">
                <Button className="bg-green-600 hover:bg-green-700" onClick={() => updateStatus.mutate({ id: selectedSyllabus.id, status: "approved" })}>Тасдиқ</Button>
                <Button variant="destructive" onClick={() => updateStatus.mutate({ id: selectedSyllabus.id, status: "rejected" })}>Рад</Button>
              </div>
            )}
          </div>
        </div>

        {/* Content area */}
        <div className="flex-1 overflow-y-auto bg-white">
          <div className="max-w-4xl mx-auto px-10 py-8 space-y-8">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-gray-100 pb-6">
              <div>
                <h1 className="text-3xl font-black text-gray-900 mb-2">{selectedSyllabus.subject?.name_tg}</h1>
                <p className="text-gray-500 flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono">{selectedSyllabus.subject?.code}</Badge>
                  <span>•</span><span>{selectedSyllabus.group?.name}</span>
                  <span>•</span><span>{selectedSyllabus.teacher?.first_name} {selectedSyllabus.teacher?.last_name}</span>
                </p>
              </div>
              <Badge className={`${STATUS_STYLE[selectedSyllabus.status]} text-xs py-1 px-3 border shrink-0`}>
                {STATUS_LABEL[selectedSyllabus.status] ?? selectedSyllabus.status}
              </Badge>
            </div>

            {/* ── I. General ── */}
            {activeSection === "general" && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="grid grid-cols-2 gap-6">
                  <Card className="p-6 bg-gray-50/50 border-gray-100 shadow-none">
                    <h3 className="text-sm font-bold text-gray-400 mb-3 flex items-center gap-2"><Info className="h-4 w-4" /> Муассиса</h3>
                    <p className="font-semibold text-gray-900 text-sm">Вазорати маориф ва илми ҶТ</p>
                    <p className="text-gray-500 text-sm mt-1">Донишгоҳи технологии Тоҷикистон</p>
                  </Card>
                  <Card className="p-6 bg-gray-50/50 border-gray-100 shadow-none">
                    <h3 className="text-sm font-bold text-gray-400 mb-3 flex items-center gap-2"><Users className="h-4 w-4" /> Омӯзгор</h3>
                    <p className="font-semibold text-gray-900 text-sm">{selectedSyllabus.teacher?.first_name} {selectedSyllabus.teacher?.last_name}</p>
                    <p className="text-gray-500 text-sm mt-1">
                      {getField("general", "position") || (canEdit ? <span className="text-gray-300">Вазифа нанависта</span> : "—")}
                    </p>
                  </Card>
                </div>
                <div className="grid grid-cols-4 gap-4">
                  {[
                    { label: "Кредитҳо", value: getField("general", "credits", "5") },
                    { label: "Ҳамаги соат", value: totalHoursLimit.toString() },
                    { label: "Шакли имтиҳон", value: getField("general", "exam_form", "Экзамен") },
                    { label: "Семестр", value: selectedSyllabus.semester?.type ?? "—" },
                  ].map((f) => (
                    <div key={f.label} className="space-y-1">
                      <Label className="text-xs text-gray-400">{f.label}</Label>
                      <Input value={f.value} readOnly className="bg-gray-50 text-sm" />
                    </div>
                  ))}
                </div>
                {canEdit && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Вазифаи омӯзгор</Label>
                      <Input value={getField("general", "position")} onChange={(e) => setField("general", "position", e.target.value)} placeholder="Дотсент, устод..." />
                    </div>
                    <div className="space-y-2">
                      <Label>Кредитҳо</Label>
                      <Input value={getField("general", "credits", "5")} onChange={(e) => setField("general", "credits", e.target.value)} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── II. Contacts ── */}
            {activeSection === "contacts" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Маълумоти тамос</h2>
                {[
                  { label: "Телефон", key: "phone", placeholder: "+992 000 00 00 00" },
                  { label: "E-mail", key: "email", placeholder: "teacher@university.tj" },
                  { label: "Маҳалли кор (Кабинет)", key: "office", placeholder: "Кабинет №201" },
                  { label: "Машварат (Consultation hours)", key: "consultation", placeholder: "Душанбе 14:00-16:00" },
                ].map((f) => (
                  <div key={f.key} className="space-y-2">
                    <Label>{f.label}</Label>
                    <Input value={getField("contacts", f.key)} onChange={(e) => canEdit && setField("contacts", f.key, e.target.value)} placeholder={f.placeholder} readOnly={!canEdit} className={!canEdit ? "bg-gray-50" : ""} />
                  </div>
                ))}
              </div>
            )}

            {/* ── III. Description ── */}
            {activeSection === "description" && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Тавсифи курс</h2>
                <div className="space-y-4">
                  <Label className="text-base font-semibold">Ҳадаф ва мақсади курс</Label>
                  <Textarea value={getField("description", "goal")} onChange={(e) => canEdit && setField("description", "goal", e.target.value)} placeholder="Ҳадафи асосии омӯзиши фанро нависед..." className="min-h-[150px] rounded-2xl" readOnly={!canEdit} />
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Пешниёзҳо</Label>
                    <Textarea value={getField("description", "prereqs")} onChange={(e) => canEdit && setField("description", "prereqs", e.target.value)} placeholder="Донишҳои пешакӣ..." className="min-h-[100px]" readOnly={!canEdit} />
                  </div>
                  <div className="space-y-2">
                    <Label>Натиҷаҳои омӯзиш (Learning Outcomes)</Label>
                    <Textarea value={getField("description", "outcomes")} onChange={(e) => canEdit && setField("description", "outcomes", e.target.value)} placeholder="Донишҷӯ баъд аз омӯзиши фан бояд бидонад, тавонад..." className="min-h-[100px]" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── IV. Calendar / Topics ── */}
            {activeSection === "calendar" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold">Нақшаи тақвимӣ (Мавзӯъҳо)</h2>
                  {canEdit && (
                    <Button onClick={() => setShowAddTopic(true)} className="bg-[#1e3a8a] hover:bg-[#1e40af]">
                      <Plus className="h-4 w-4 mr-2" /> Мавзӯъ илова
                    </Button>
                  )}
                </div>

                {/* Hours progress */}
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-gray-700 flex items-center gap-2"><Clock className="h-4 w-4" /> Соатҳои истифода</span>
                    <span className={`text-sm font-bold ${remainingHours < 0 ? "text-red-600" : "text-gray-700"}`}>{usedHours} / {totalHoursLimit} соат</span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${remainingHours < 0 ? "bg-red-500" : usedHours / totalHoursLimit > 0.85 ? "bg-amber-500" : "bg-blue-600"}`}
                      style={{ width: `${Math.min(100, (usedHours / totalHoursLimit) * 100)}%` }} />
                  </div>
                  {remainingHours < 0 && (
                    <p className="text-xs text-red-600 mt-2 flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Соатҳо аз ҳад зиёд! {Math.abs(remainingHours)} соат кам кунед.</p>
                  )}
                  <p className="text-xs text-gray-400 mt-1">Боқимонда: {Math.max(0, remainingHours)} соат</p>
                </div>

                {/* Add topic form */}
                {showAddTopic && canEdit && (
                  <div className="p-5 rounded-2xl border-2 border-blue-300 bg-blue-50/40 space-y-4">
                    <h3 className="font-bold text-sm text-blue-900">Мавзӯъи нав</h3>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label className="text-xs">Ҳафта</Label>
                        <Input type="number" min={1} max={18} value={newTopic.week} onChange={(e) => setNewTopic((p) => ({ ...p, week: +e.target.value }))} className="h-9" />
                      </div>
                      <div>
                        <Label className="text-xs">Соатҳо (1-4)</Label>
                        <Input type="number" min={1} max={Math.min(4, remainingHours)} value={newTopic.hours} onChange={(e) => setNewTopic((p) => ({ ...p, hours: +e.target.value }))} className="h-9" />
                      </div>
                      <div>
                        <Label className="text-xs">Намуди машғулият</Label>
                        <Select value={newTopic.lesson_type} onValueChange={(v) => setNewTopic((p) => ({ ...p, lesson_type: v }))}>
                          <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                          <SelectContent>{LESSON_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Унвони мавзӯъ *</Label>
                      <Input value={newTopic.title} onChange={(e) => setNewTopic((p) => ({ ...p, title: e.target.value }))} placeholder="Масалан: Алгебраи хаттӣ ва татбиқоти он..." className="h-9" />
                    </div>
                    <div>
                      <Label className="text-xs">Мухтасари мавзӯъ (ихтиёрӣ)</Label>
                      <Textarea value={newTopic.description} onChange={(e) => setNewTopic((p) => ({ ...p, description: e.target.value }))} placeholder="Нуктаҳои асосии ин мавзӯъ..." className="min-h-[70px]" />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => {
                        if (!newTopic.title.trim()) { toast.error("Унвони мавзӯъро нависед"); return; }
                        if (remainingHours < newTopic.hours) { toast.error(`Ҳадди соатҳо (${totalHoursLimit}) ба охир расид`); return; }
                        addTopic.mutate(newTopic);
                        setNewTopic({ week: newTopic.week + 1, title: "", description: "", hours: 2, lesson_type: "lecture" });
                        setShowAddTopic(false);
                      }} disabled={addTopic.isPending}>Илова кардан</Button>
                      <Button variant="ghost" onClick={() => setShowAddTopic(false)}>Бекор</Button>
                    </div>
                  </div>
                )}

                {/* Topics list */}
                <div className="divide-y divide-gray-50">
                  {(topics as any[]).length === 0 ? (
                    <div className="py-12 text-center text-gray-300">
                      <ListOrdered className="h-10 w-10 mx-auto mb-3 opacity-30" />
                      <p className="text-sm">Мавзӯъе нест. Тугмаи «Мавзӯъ илова»-ро пахш кунед.</p>
                    </div>
                  ) : (topics as any[]).map((t: any) => <TopicRow key={t.id} topic={t} />)}
                </div>
              </div>
            )}

            {/* ── V. Content ── */}
            {activeSection === "content" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Мазмуни фан</h2>
                <div className="space-y-4">
                  <Label>Тавсифи мухтасари мавзӯъҳои асосӣ</Label>
                  <Textarea value={getField("content", "overview")} onChange={(e) => canEdit && setField("content", "overview", e.target.value)} placeholder="Мавзӯъҳои асосии фанро тавсиф диҳед..." className="min-h-[200px] rounded-2xl" readOnly={!canEdit} />
                </div>
                <div className="space-y-4">
                  <Label>Қисматҳои (модулҳои) асосӣ</Label>
                  <Textarea value={getField("content", "modules")} onChange={(e) => canEdit && setField("content", "modules", e.target.value)} placeholder="Модул 1: ...\nМодул 2: ..." className="min-h-[150px] rounded-2xl" readOnly={!canEdit} />
                </div>
              </div>
            )}

            {/* ── VI. Practice ── */}
            {activeSection === "practice" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Машғулиятҳои амалӣ</h2>
                <Textarea value={getField("practice", "description")} onChange={(e) => canEdit && setField("practice", "description", e.target.value)} placeholder="Машғулиятҳои амалиро тавсиф диҳед..." className="min-h-[200px] rounded-2xl" readOnly={!canEdit} />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Вазифаҳои амалӣ</Label>
                    <Textarea value={getField("practice", "tasks")} onChange={(e) => canEdit && setField("practice", "tasks", e.target.value)} placeholder="Вазифаҳо..." className="min-h-[120px]" readOnly={!canEdit} />
                  </div>
                  <div>
                    <Label>Баҳогузории амалиёт</Label>
                    <Textarea value={getField("practice", "grading")} onChange={(e) => canEdit && setField("practice", "grading", e.target.value)} placeholder="Баҳоҳо..." className="min-h-[120px]" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── VII-VIII. Lab / Course ── */}
            {activeSection === "lab" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Кори курсӣ ва Машғулиятҳои лабораторӣ</h2>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h3 className="font-semibold">Кори курсӣ</h3>
                    <Textarea value={getField("lab", "course_work")} onChange={(e) => canEdit && setField("lab", "course_work", e.target.value)} placeholder="Унвон ва тавсифи кори курсӣ..." className="min-h-[150px]" readOnly={!canEdit} />
                  </div>
                  <div className="space-y-3">
                    <h3 className="font-semibold">Машғулиятҳои лабораторӣ</h3>
                    <Textarea value={getField("lab", "lab_works")} onChange={(e) => canEdit && setField("lab", "lab_works", e.target.value)} placeholder="Мавзӯъҳои лабораторӣ..." className="min-h-[150px]" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── IX. Literature ── */}
            {activeSection === "literature" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Адабиёт ва манбаъҳо</h2>
                <div className="space-y-4">
                  <div>
                    <Label className="text-base font-semibold">Адабиёти асосӣ</Label>
                    <Textarea value={getField("literature", "main")} onChange={(e) => canEdit && setField("literature", "main", e.target.value)} placeholder="1. Муаллиф. Унвони китоб. Шаҳр, Нашриёт, Сол.&#10;2. ..." className="min-h-[150px] mt-2 font-mono text-sm" readOnly={!canEdit} />
                  </div>
                  <div>
                    <Label className="text-base font-semibold">Адабиёти иловагӣ</Label>
                    <Textarea value={getField("literature", "additional")} onChange={(e) => canEdit && setField("literature", "additional", e.target.value)} placeholder="1. ...&#10;2. ..." className="min-h-[120px] mt-2 font-mono text-sm" readOnly={!canEdit} />
                  </div>
                  <div>
                    <Label className="text-base font-semibold">Манбаъҳои интернетӣ</Label>
                    <Textarea value={getField("literature", "web")} onChange={(e) => canEdit && setField("literature", "web", e.target.value)} placeholder="https://..." className="min-h-[80px] mt-2 font-mono text-sm" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── X. Technical ── */}
            {activeSection === "technical" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Таъминоти техникӣ ва нармафзор</h2>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <Label>Таъминоти техникӣ</Label>
                    <Textarea value={getField("technical", "hardware")} onChange={(e) => canEdit && setField("technical", "hardware", e.target.value)} placeholder="Компютер, проектор, лаборатория..." className="min-h-[120px] mt-2" readOnly={!canEdit} />
                  </div>
                  <div>
                    <Label>Нармафзор ва платформаҳо</Label>
                    <Textarea value={getField("technical", "software")} onChange={(e) => canEdit && setField("technical", "software", e.target.value)} placeholder="MS Office, Python, MATLAB..." className="min-h-[120px] mt-2" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── XI. Methods ── */}
            {activeSection === "methods" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">Методикаи таълим</h2>
                <Textarea value={getField("methods", "description")} onChange={(e) => canEdit && setField("methods", "description", e.target.value)} placeholder="Усулҳои таълими истифодашаванда: маъруза, мубоҳиса, методи масъала, ИКТ..." className="min-h-[200px] rounded-2xl" readOnly={!canEdit} />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Усулҳои интерактивӣ</Label>
                    <Textarea value={getField("methods", "interactive")} onChange={(e) => canEdit && setField("methods", "interactive", e.target.value)} placeholder="Гурӯҳӣ, проект, ролӣ..." className="min-h-[100px] mt-2" readOnly={!canEdit} />
                  </div>
                  <div>
                    <Label>Назорати дониш</Label>
                    <Textarea value={getField("methods", "assessment")} onChange={(e) => canEdit && setField("methods", "assessment", e.target.value)} placeholder="Тест, савол-ҷавоб, мини-тадқиқот..." className="min-h-[100px] mt-2" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── XII. SRS ── */}
            {activeSection === "srs" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <h2 className="text-xl font-bold">СРСП ва Кори мустақили донишҷӯ (СРС)</h2>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <Label className="text-base font-semibold">СРСП</Label>
                    <p className="text-xs text-gray-400 mb-2">Самостоятельная работа под руководством преподавателя</p>
                    <Textarea value={getField("srs", "srsp")} onChange={(e) => canEdit && setField("srs", "srsp", e.target.value)} placeholder="Вазифаҳо ва мавзӯъҳои СРСП..." className="min-h-[150px]" readOnly={!canEdit} />
                  </div>
                  <div>
                    <Label className="text-base font-semibold">СРС</Label>
                    <p className="text-xs text-gray-400 mb-2">Кори мустақили донишҷӯ</p>
                    <Textarea value={getField("srs", "srs")} onChange={(e) => canEdit && setField("srs", "srs", e.target.value)} placeholder="Вазифаҳои мустақил..." className="min-h-[150px]" readOnly={!canEdit} />
                  </div>
                </div>
              </div>
            )}

            {/* ── XIII. Policy (read-only) ── */}
            {activeSection === "policy" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold">Сиёсати курс</h2>
                  <Badge variant="outline" className="text-[10px] text-gray-400">Фиксирована · Шӯрои академӣ</Badge>
                </div>
                <div className="p-8 bg-blue-50/40 rounded-3xl border border-blue-100 text-blue-900 leading-relaxed text-sm space-y-4">
                  <p className="font-bold text-base">Қоидаҳои асосии иштирок ва рафтор:</p>
                  <ul className="list-decimal pl-5 space-y-2">
                    <li>Иштирок дар ҳамаи дарсҳо ҳатмист. Ҳадди иҷозатдодаи НБ — 20% (6 дарс аз 30).</li>
                    <li>Дер омадан аз 15 дақиқа зиёд ҳамчун НБ ҳисоб мешавад.</li>
                    <li>Истифодаи телефони мобилӣ дар вақти дарс (бидуни иҷозати омӯзгор) манъ аст.</li>
                    <li>Вазифаҳои хонагӣ бояд мустақилона иҷро шаванд. Плагиат сабаби баҳои нол мегардад.</li>
                    <li>Корҳои мустақил бояд дар мӯҳлати муқарраршуда супорида шаванд. Таъхир — минус 10% баҳо.</li>
                    <li>Барои иштирок кардан дар имтиҳони охирсеместрӣ донишҷӯ бояд ҳадди аққал 50 балл дошта бошад (R1+R2).</li>
                  </ul>
                </div>
              </div>
            )}

            {/* ── XIV. Grading (read-only) ── */}
            {activeSection === "grading" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold">Баҳогузорӣ</h2>
                  <Badge variant="outline" className="text-[10px] text-gray-400">Фиксирована · Шӯрои академӣ</Badge>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: "Рейтинг 1 (R1)", value: "30%", color: "bg-blue-50 border-blue-100 text-blue-900" },
                    { label: "Рейтинг 2 (R2)", value: "30%", color: "bg-purple-50 border-purple-100 text-purple-900" },
                    { label: "Имтиҳон (E)", value: "40%", color: "bg-green-50 border-green-100 text-green-900" },
                  ].map((g) => (
                    <div key={g.label} className={`p-6 rounded-2xl border ${g.color} text-center`}>
                      <p className="text-xs font-bold uppercase tracking-widest opacity-60 mb-2">{g.label}</p>
                      <p className="text-4xl font-black">{g.value}</p>
                    </div>
                  ))}
                </div>
                <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100">
                  <p className="text-sm font-bold text-gray-700 mb-4">Шкалаи баҳоҳо:</p>
                  <div className="grid grid-cols-5 gap-3">
                    {[
                      { range: "90–100", grade: "A", cls: "bg-green-100 text-green-800" },
                      { range: "76–89",  grade: "B", cls: "bg-blue-100 text-blue-800" },
                      { range: "70–76",  grade: "C", cls: "bg-yellow-100 text-yellow-800" },
                      { range: "50–69",  grade: "D", cls: "bg-orange-100 text-orange-800" },
                      { range: "0–49",   grade: "F", cls: "bg-red-100 text-red-800" },
                    ].map((g) => (
                      <div key={g.grade} className={`${g.cls} rounded-xl p-3 text-center`}>
                        <p className="text-2xl font-black">{g.grade}</p>
                        <p className="text-xs font-semibold mt-1">{g.range}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── XV-XVI. Formula (read-only) ── */}
            {activeSection === "formula" && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold">Формулаи ҳисоби баҳои ниҳоӣ</h2>
                  <Badge variant="outline" className="text-[10px] text-gray-400">Фиксирована · Шӯрои академӣ</Badge>
                </div>
                <div className="p-10 rounded-3xl bg-gradient-to-br from-[#1e3a8a]/5 to-[#3b82f6]/10 border border-blue-100 text-center">
                  <p className="text-sm text-gray-500 mb-4 font-medium">Баҳои ниҳоӣ (Final Grade):</p>
                  <p className="text-3xl font-black text-[#1e3a8a] tracking-tight">
                    FG = ((R1 + R2) / 4 − 1) + (E / 2 + 1)
                  </p>
                  <div className="mt-6 grid grid-cols-3 gap-4 text-sm text-gray-600">
                    <div className="p-4 bg-white rounded-2xl border border-gray-100">
                      <p className="font-bold text-blue-700">R1</p><p>Рейтинги 1 (0-30)</p>
                    </div>
                    <div className="p-4 bg-white rounded-2xl border border-gray-100">
                      <p className="font-bold text-purple-700">R2</p><p>Рейтинги 2 (0-30)</p>
                    </div>
                    <div className="p-4 bg-white rounded-2xl border border-gray-100">
                      <p className="font-bold text-green-700">E</p><p>Имтиҳон (0-40)</p>
                    </div>
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-amber-50 border border-amber-100 text-sm text-amber-800">
                  <p className="font-bold mb-2">Шарт барои иштирок дар имтиҳон:</p>
                  <p>Донишҷӯ бояд ҳадди аққал <strong>50 балл</strong> (R1 + R2 ≥ 50) дошта бошад. Дар акси ҳол, дар имтиҳон иштирок карда наметавонад.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── List view ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8 max-w-7xl mx-auto py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">Силлабусҳо</h1>
          <p className="text-gray-500">Системаи идоракунии барномаҳои таълимӣ</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => <Card key={i} className="h-64 animate-pulse bg-gray-50/50 rounded-[40px]" />)
          : (syllabi as any[]).length === 0
          ? (
            <div className="col-span-3 py-16 text-center text-gray-300">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Силлабус ёфт нашуд.</p>
            </div>
          )
          : (syllabi as any[]).map((s: any) => (
            <Card key={s.id} className="group relative overflow-hidden border-gray-100 hover:border-blue-200/50 hover:shadow-2xl hover:shadow-blue-900/10 transition-all cursor-pointer rounded-[32px] p-8 bg-white"
              onClick={() => handleEdit(s)}>
              <div className={`absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 rounded-full opacity-5 ${s.status === "approved" ? "bg-green-500" : "bg-blue-500"}`} />
              <div className="flex justify-between items-start mb-6">
                <div className="p-3 bg-gray-50 rounded-2xl group-hover:bg-blue-50 transition-colors">
                  <FileText className="h-6 w-6 text-gray-400 group-hover:text-blue-600" />
                </div>
                <Badge className={`${STATUS_STYLE[s.status]} rounded-full border px-3 py-1`}>
                  {STATUS_LABEL[s.status] ?? s.status}
                </Badge>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2 truncate group-hover:text-blue-600 transition-colors">{s.subject?.name_tg}</h3>
              <p className="text-sm text-gray-500 mb-1 font-medium">{s.group?.name}</p>
              <p className="text-xs text-gray-400">{s.teacher?.first_name} {s.teacher?.last_name}</p>
              <div className="flex items-center justify-between pt-4 mt-4 border-t border-gray-50">
                <span className="text-xs font-bold text-gray-400 tracking-widest uppercase">{s.semester?.academic_year?.name} · {s.semester?.type}</span>
                <div className="flex items-center text-blue-600 font-bold text-sm">
                  Таҳрир <ChevronRight className="h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Card>
          ))
        }
      </div>
    </div>
  );
}
