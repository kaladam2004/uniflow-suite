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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Send, CheckCircle, XCircle, FileText, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

const STATUS_STYLE: Record<string, string> = {
  draft:     "bg-gray-100 text-gray-600",
  submitted: "bg-amber-50 text-amber-700 border border-amber-200",
  approved:  "bg-green-50 text-green-700 border border-green-200",
  rejected:  "bg-red-50 text-red-700 border border-red-200",
};
const STATUS_LABEL: Record<string, string> = { draft: "Ишарра", submitted: "Ирсол шуд", approved: "Тасдиқ шуд", rejected: "Рад шуд" };

export default function SyllabusPage() {
  const { t } = useTranslation();
  const { user, roles, hasAnyRole } = useAuth();
  const qc = useQueryClient();

  const isTeacher      = hasAnyRole(["teacher", "super_admin"]);
  const isHead         = hasAnyRole(["head_of_department", "dean", "vice_dean", "super_admin"]);
  const isScopedApprover = hasAnyRole(["head_of_department", "dean", "vice_dean"]);
  const isGlobalViewer = hasAnyRole(["super_admin", "rector", "academic_council"]);

  const [activeTab,      setActiveTab]      = useState("mine");
  const [createDialog,   setCreateDialog]   = useState(false);
  const [selectedSyllabus, setSelectedSyllabus] = useState<string | null>(null);
  const [form,   setForm]   = useState({ teacher_load_id: "", title: "", description: "", objectives: "" });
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
      const { data } = await supabase.from("teacher_loads").select("id, lecture_hours, seminar_hours, subject:subjects(id, name_tg), semester:semesters(id, type, academic_year:academic_years(name)), group:groups(id, name)").eq("teacher_id", user!.id).is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!user && isTeacher,
  });

  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi", user?.id, isTeacher, scopedTeacherIds],
    queryFn: async () => {
      let q = supabase.from("syllabi").select("*, subject:subjects(name_tg), semester:semesters(type, academic_year:academic_years(name)), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)").order("created_at", { ascending: false });
      if (!isGlobalViewer) {
        if (isTeacher && !isHead) q = q.eq("teacher_id", user!.id);
        else if (isScopedApprover) { if (!scopedTeacherIds.length) return []; q = q.in("teacher_id", scopedTeacherIds); }
      }
      const { data } = await q; return data ?? [];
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

  const handleLoadSelect = (loadId: string) => {
    const load = teacherLoads.find((l: any) => l.id === loadId);
    if (!load) return;
    setForm(p => ({ ...p, teacher_load_id: loadId, title: "Силлабус: " + load.subject?.name_tg }));
    const rowCount = (load as any).lecture_hours > 0 ? (load as any).lecture_hours : 15;
    const seminarPerWeek = (load as any).seminar_hours > 0 ? Math.ceil((load as any).seminar_hours / rowCount) : 0;
    setTopicsList(Array.from({ length: rowCount }).map((_, idx) => ({ week_number: idx + 1, topic: "", lecture_hours: (load as any).lecture_hours > 0 ? 1 : 0, seminar_hours: seminarPerWeek, lab_hours: 0, srs_hours: 0 })));
  };

  const createSyllabus = useMutation({
    mutationFn: async () => {
      const load = teacherLoads.find((l: any) => l.id === form.teacher_load_id);
      if (!load) throw new Error("Юклама интихоб нашудааст");
      const { data: newSyllabus, error: syllError } = await (supabase.from("syllabi") as any).insert({ teacher_id: user!.id, teacher_load_id: (load as any).id, subject_id: (load as any).subject.id, semester_id: (load as any).semester.id, group_id: (load as any).group.id, title: form.title, description: form.description, objectives: form.objectives, total_hours: (load as any).lecture_hours + (load as any).seminar_hours, status: "draft" }).select().single();
      if (syllError) throw syllError;
      const validTopics = topicsList.filter(t => t.topic.trim() !== "");
      if (validTopics.length > 0) {
        const topicsPayload = validTopics.map(t => ({ syllabus_id: newSyllabus.id, week_number: t.week_number, topic_tg: t.topic, hours: Number(t.lecture_hours) + Number(t.seminar_hours) + Number(t.lab_hours) + Number(t.srs_hours), lesson_kind: Number(t.lecture_hours) > 0 ? "lecture" : "seminar" }));
        await (supabase.from("syllabus_topics") as any).insert(topicsPayload);
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["syllabi"] }); setCreateDialog(false); setForm({ teacher_load_id: "", title: "", description: "", objectives: "" }); setTopicsList([]); toast.success("Силлабус сабт шуд"); },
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

  const filteredSyllabi = useMemo(() => syllabi.filter((s: any) => {
    if (activeTab === "mine")     return s.teacher_id === user?.id;
    if (activeTab === "pending")  return s.status === "submitted";
    if (activeTab === "approved") return s.status === "approved";
    if (activeTab === "rejected") return s.status === "rejected";
    return true;
  }), [syllabi, activeTab, user?.id]);

  const selected = syllabi.find((s: any) => s.id === selectedSyllabus) as any;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        {selectedSyllabus && selected ? (
          <div className="flex items-center gap-3">
            <button onClick={() => setSelectedSyllabus(null)} className="text-gray-400 hover:text-gray-700 transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-2xl font-bold text-gray-800">{selected.title}</h1>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[selected.status] ?? "bg-gray-100 text-gray-600"}`}>
              {STATUS_LABEL[selected.status] ?? selected.status}
            </span>
          </div>
        ) : (
          <h1 className="text-2xl font-bold text-gray-800">Силлабус</h1>
        )}
        {isTeacher && !selectedSyllabus && (
          <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={() => setCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" /> Силлабуси нав
          </Button>
        )}
        {selectedSyllabus && selected && (
          <div className="flex gap-2">
            {isTeacher && selected.status === "draft" && (
              <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={() => updateStatus.mutate({ id: selected.id, status: "submitted" })}>
                <Send className="h-4 w-4 mr-2" /> Ба тасдиқ
              </Button>
            )}
            {isHead && selected.status === "submitted" && (
              <>
                <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => updateStatus.mutate({ id: selected.id, status: "approved" })}>
                  <CheckCircle className="h-4 w-4 mr-2" /> Тасдиқ
                </Button>
                <Button size="sm" variant="destructive" onClick={() => updateStatus.mutate({ id: selected.id, status: "rejected" })}>
                  <XCircle className="h-4 w-4 mr-2" /> Рад
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      {!selectedSyllabus && (
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl w-fit">
          {isTeacher && (
            <button onClick={() => setActiveTab("mine")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === "mine" ? "bg-white shadow-sm text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>
              Ман
            </button>
          )}
          {(isHead || isGlobalViewer) && (
            <>
              <button onClick={() => setActiveTab("pending")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${activeTab === "pending" ? "bg-white shadow-sm text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>
                Интизор
                {syllabi.filter((s: any) => s.status === "submitted").length > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {syllabi.filter((s: any) => s.status === "submitted").length}
                  </span>
                )}
              </button>
              <button onClick={() => setActiveTab("approved")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === "approved" ? "bg-white shadow-sm text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>Тасдиқшуда</button>
              <button onClick={() => setActiveTab("rejected")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === "rejected" ? "bg-white shadow-sm text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>Манъшуда</button>
              {isGlobalViewer && <button onClick={() => setActiveTab("all")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === "all" ? "bg-white shadow-sm text-gray-800" : "text-gray-500 hover:text-gray-700"}`}>Ҳама</button>}
            </>
          )}
        </div>
      )}

      {/* Syllabus list */}
      {!selectedSyllabus && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-gray-400">Боркунӣ...</div>
          ) : filteredSyllabi.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">Силлабус ёфт нашуд</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                  <th className="px-4 py-3 text-left font-medium">№</th>
                  <th className="px-4 py-3 text-left font-medium">Сарлавҳа</th>
                  <th className="px-4 py-3 text-left font-medium">Фани</th>
                  <th className="px-4 py-3 text-left font-medium">Семестр</th>
                  <th className="px-4 py-3 text-left font-medium">Ҳолат</th>
                  <th className="px-4 py-3 text-right font-medium">Амалиёт</th>
                </tr>
              </thead>
              <tbody>
                {filteredSyllabi.map((s: any, i: number) => (
                  <tr key={s.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 cursor-pointer" onClick={() => setSelectedSyllabus(s.id)}>
                    <td className="px-4 py-3 text-gray-400">{i + 1}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">{s.title}</td>
                    <td className="px-4 py-3 text-gray-600">{s.subject?.name_tg ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{s.semester?.academic_year?.name} ({s.semester?.type})</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[s.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {STATUS_LABEL[s.status] ?? s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={e => { e.stopPropagation(); setSelectedSyllabus(s.id); }} className="text-[#1e3a8a] hover:underline text-xs font-medium">
                        Кӯрастан →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Detail view */}
      {selectedSyllabus && selected && (
        <div className="space-y-4">
          {/* Info */}
          {(selected.objectives || selected.description) && (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="grid sm:grid-cols-2 gap-4">
                {selected.objectives && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Мақсадҳои таълимӣ</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{selected.objectives}</p>
                  </div>
                )}
                {selected.description && (
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Тавсиф</p>
                    <p className="text-sm text-gray-700 leading-relaxed">{selected.description}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Topics table */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Нақшаи тақвимии мавзӯъҳо</h3>
              <span className="text-xs text-gray-400">{detailTopics.length} мавзӯъ</span>
            </div>
            {(detailTopics as any[]).length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-400">Мавзӯъ илова нашудааст</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                    <th className="px-4 py-3 text-left font-medium">№</th>
                    <th className="px-4 py-3 text-left font-medium">Мавзӯъ</th>
                    <th className="px-4 py-3 text-center font-medium">Соат</th>
                    <th className="px-4 py-3 text-left font-medium">Навъ</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailTopics as any[]).map((t: any) => (
                    <tr key={t.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                      <td className="px-4 py-3 text-gray-400">{t.week_number}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{t.topic_tg ?? t.topic}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{t.hours}</td>
                      <td className="px-4 py-3">
                        {t.lesson_kind === "lecture"
                          ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200">Назария</span>
                          : <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-green-50 text-green-700 border border-green-200">Амалия</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* File section */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-700 text-sm mb-3">Файли силлабус</h3>
            <div className="flex items-center gap-3">
              <a href="#" className="flex items-center gap-1.5 text-blue-600 hover:underline text-xs font-medium">
                <FileText className="h-4 w-4" /> Силлабус.pdf
              </a>
              <a href="#" className="flex items-center gap-1.5 text-emerald-600 hover:underline text-xs font-medium">
                <FileText className="h-4 w-4" /> Барнома фани.docx
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader><DialogTitle>Силлабуси нав сохтан</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Сарлавҳа *</Label>
              <Input className="h-9 mt-1" placeholder="Силлабус аз фанни..." value={form.title} onChange={(e) => setForm(p => ({ ...p, title: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Фани таълимӣ *</Label>
                <Select value={form.teacher_load_id} onValueChange={handleLoadSelect}>
                  <SelectTrigger className="h-9 mt-1"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>
                    {(teacherLoads as any[]).map((l: any) => <SelectItem key={l.id} value={l.id}>{l.subject?.name_tg} ({l.group?.name})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Соатҳо</Label>
                <Input className="h-9 mt-1 bg-gray-50" readOnly value={form.teacher_load_id ? ((teacherLoads.find((l: any) => l.id === form.teacher_load_id) as any)?.lecture_hours ?? 0) + ((teacherLoads.find((l: any) => l.id === form.teacher_load_id) as any)?.seminar_hours ?? 0) : "0"} />
              </div>
            </div>
            <div>
              <Label className="text-xs">Мақсадҳо</Label>
              <Textarea className="mt-1" rows={3} placeholder="Мақсадҳои таълимӣ..." value={form.objectives} onChange={(e) => setForm(p => ({ ...p, objectives: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>Бекор</Button>
            <Button className="bg-[#1e3a8a] text-white" onClick={() => createSyllabus.mutate()} disabled={createSyllabus.isPending || !form.teacher_load_id || !form.title}>
              Сабт кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
