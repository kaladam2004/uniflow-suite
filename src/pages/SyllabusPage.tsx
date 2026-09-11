import { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  FileText, Users, Search, Plus,
  Send, ChevronLeft, ChevronRight,
  Save, Sparkles, BookOpen, Trash2,
  Loader2, LayoutGrid, List, X, ShieldAlert,
  Upload, Download, ExternalLink, FileArchive,
  Bold as BoldIcon, Italic as ItalicIcon, Heading3,
  List as ListIcon, ListOrdered, Undo2, Redo2,
} from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import SyllabusAIWizard from "@/components/syllabus/SyllabusAIWizard";
import { logAudit } from "@/lib/auditLog";
import { syllabusCompleteness, SYLLABUS_COMPLETENESS_LABEL as COMPLETENESS_LABEL, SYLLABUS_COMPLETENESS_PAL as COMPLETENESS_PAL } from "@/lib/syllabusCompleteness";
import mammoth from "mammoth";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const DOC_MIME = "application/msword";

function fmtFileSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ─── Status ─── */
const STATUS_LABEL: Record<string, string> = {
  draft:     "Лоиҳа",
  submitted: "Ирсол шуд",
  approved:  "Тасдиқшуда",
  rejected:  "Рад шуд",
};
const STATUS_PAL: Record<string, { bg: string; color: string; border: string }> = {
  draft:     { bg: "hsl(45 93% 47% / 0.1)",  color: "hsl(38 92% 32%)",  border: "hsl(45 93% 47% / 0.2)"  },
  submitted: { bg: "hsl(221 83% 53% / 0.1)", color: "hsl(221 83% 44%)", border: "hsl(221 83% 53% / 0.2)" },
  approved:  { bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)", border: "hsl(142 71% 45% / 0.2)" },
  rejected:  { bg: "hsl(0 84% 60% / 0.1)",   color: "hsl(0 84% 42%)",   border: "hsl(0 84% 60% / 0.2)"   },
};
const sPal = (s: string) => STATUS_PAL[s] ?? STATUS_PAL.draft;

const LESSON_KINDS = [
  { value: "lecture",  label: "Лексия"      },
  { value: "seminar",  label: "Семинар"     },
  { value: "lab",      label: "Лаборатория" },
  { value: "practice", label: "Амалӣ"       },
];

const BLANK_TOPIC = { week_number: "", topic_tg: "", lesson_kind: "lecture", hours: "2" };

const YEAR = new Date().getFullYear();

/* ══════════════════════════════════════════════════════════ */
export default function SyllabusPage() {
  const { user, primaryRole, roles } = useAuth();
  const queryClient = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const isTeacher    = primaryRole === "teacher";
  const isSuperAdmin = primaryRole === "super_admin";
  const isHead       = ["head_of_department", "dean", "vice_dean", "super_admin", "rector", "academic_council"].includes(primaryRole ?? "");
  const canCreate    = isTeacher || isSuperAdmin;
  const userFacultyId = roles.find(r => r.role === primaryRole)?.faculty_id;
  const defaultFaculty = (!isSuperAdmin && userFacultyId) ? userFacultyId : "all";

  const [activeTab,  setActiveTab]  = useState<"list" | "editor">("list");
  const [selected,   setSelected]   = useState<any>(null);
  const [formData,   setFormData]   = useState<Record<string, any>>({});
  const [search,     setSearch]     = useState("");
  const [viewMode,   setViewMode]   = useState<"grid" | "table">("grid");
  const [filters,    setFilters]    = useState({ faculty_id: defaultFaculty, department_id: "all", status: "all" });
  const [createOpen, setCreateOpen] = useState(false);
  const [newLoadId,  setNewLoadId]  = useState("");
  const [topicDlg,   setTopicDlg]   = useState(false);
  const [topicForm,  setTopicForm]  = useState({ ...BLANK_TOPIC });
  const [aiWizard,   setAiWizard]   = useState<any>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [filePreviewOpen, setFilePreviewOpen] = useState(false);
  const [filePreviewLoading, setFilePreviewLoading] = useState(false);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [filePreviewHtml, setFilePreviewHtml] = useState<string | null>(null);
  const [filePreviewError, setFilePreviewError] = useState<string | null>(null);

  const isOwner = user?.id === selected?.teacher_id;
  const canEdit = (isOwner || isSuperAdmin) &&
                  (selected?.status === "draft" || selected?.status === "rejected");

  /* ─── Queries ─── */
  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["syllabi", user?.id, primaryRole],
    queryFn: async () => {
      let q = supabase.from("syllabi").select(`
        *,
        subject:subjects(name_tg, code, department_id, department:departments(id, name_tg, faculty_id, faculty:faculties(id, name_tg))),
        group:groups(name, course),
        teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)
      `).is("deleted_at", null);
      if (isTeacher) q = q.eq("teacher_id", user!.id);
      const { data } = await q.order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  // One extra query for weekly-topic counts (not a per-row N+1 — a single
  // fetch scoped to the syllabi already loaded above) so the list can show
  // an honest completeness badge without pretending an empty {} is content.
  const { data: topicCountById = {} } = useQuery({
    queryKey: ["syllabi-topic-counts", syllabi.map((s: any) => s.id).join(",")],
    enabled: syllabi.length > 0,
    queryFn: async () => {
      const ids = syllabi.map((s: any) => s.id);
      const { data } = await supabase.from("syllabus_topics").select("syllabus_id").in("syllabus_id", ids);
      const counts: Record<string, number> = {};
      (data ?? []).forEach((t: any) => { counts[t.syllabus_id] = (counts[t.syllabus_id] ?? 0) + 1; });
      return counts;
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-list"],
    queryFn: async () => { const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg"); return data ?? []; },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-filter", filters.faculty_id],
    queryFn: async () => {
      let q = supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null).order("name_tg");
      if (filters.faculty_id !== "all") q = q.eq("faculty_id", filters.faculty_id);
      const { data } = await q; return data ?? [];
    },
  });

  const { data: activeSemester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => { const { data } = await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle(); return data; },
    enabled: canCreate,
  });

  const { data: teacherLoads = [] } = useQuery({
    queryKey: ["loads-for-syllabus", isSuperAdmin ? "all" : user?.id, activeSemester?.id],
    enabled: canCreate && !!activeSemester?.id,
    queryFn: async () => {
      let q = supabase.from("teacher_loads")
        .select("id, teacher_id, subject:subjects(id, name_tg, code), group:groups(id, name)")
        .eq("semester_id", activeSemester!.id).is("deleted_at", null);
      if (isTeacher) q = q.eq("teacher_id", user!.id);
      const { data: allLoads } = await q;
      if (!allLoads?.length) return [];
      // teacher_load_id is UNIQUE on syllabi — a load that already has one
      // must not be offered again, or "Эҷод кун" hits a duplicate-key error.
      const { data: existing } = await supabase.from("syllabi")
        .select("teacher_load_id").in("teacher_load_id", allLoads.map((l: any) => l.id)).is("deleted_at", null);
      const usedLoadIds = new Set((existing ?? []).map((s: any) => s.teacher_load_id));
      const loads = allLoads.filter((l: any) => !usedLoadIds.has(l.id));
      if (!loads.length) return [];
      if (!isTeacher) {
        const tIds = [...new Set(loads.map((l: any) => l.teacher_id).filter(Boolean))];
        const { data: profiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", tIds);
        const pMap = Object.fromEntries((profiles ?? []).map((p: any) => [p.user_id, p]));
        return loads.map((l: any) => ({ ...l, teacherProfile: pMap[l.teacher_id] }));
      }
      return loads;
    },
  });

  const { data: topics = [], refetch: refetchTopics } = useQuery({
    queryKey: ["syllabus-topics", selected?.id],
    enabled: !!selected?.id,
    queryFn: async () => {
      const { data } = await supabase.from("syllabus_topics").select("*").eq("syllabus_id", selected.id).order("week_number");
      return data ?? [];
    },
  });

  /* ─── Мутатсияҳо ─── */
  const createSyllabus = useMutation({
    mutationFn: async () => {
      if (!newLoadId) throw new Error("Сарборро интихоб кунед");
      const load = (teacherLoads as any[]).find((l: any) => l.id === newLoadId);
      if (!load) throw new Error("Сарбор ёфт нашуд");
      const teacherId = isTeacher ? user!.id : load.teacher_id;
      const { data, error } = await supabase.from("syllabi").insert({
        teacher_id: teacherId, teacher_load_id: newLoadId,
        subject_id: load.subject?.id, group_id: load.group?.id,
        semester_id: activeSemester!.id, status: "draft",
      }).select(`*, subject:subjects(name_tg, code, department_id, department:departments(id, name_tg)),
        group:groups(name, course), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name)`).single();
      if (error) {
        if (error.code === "23505") throw new Error("Барои ин сарбор аллакай силлабус вуҷуд дорад");
        throw error;
      }
      return data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      queryClient.invalidateQueries({ queryKey: ["loads-for-syllabus"] });
      setCreateOpen(false); setNewLoadId(""); toast.success("Силлабус эҷод шуд");
      handleEdit(created);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const saveSyllabus = useMutation({
    mutationFn: async () => {
      const cols = ["section_general","section_contacts","section_iii_description","section_v_content",
        "section_vi_practice","section_vii_coursework","section_viii_lab","section_ix_literature",
        "section_x_technical","section_xi_methodology","section_xii_independent"];
      const payload: any = {};
      cols.forEach(c => { payload[c] = formData[c]; });
      const { error } = await supabase.from("syllabi").update(payload).eq("id", selected.id);
      if (error) throw error;
      await logAudit({ action: "update", resource_type: "syllabi", resource_id: selected.id, details: payload });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["syllabi"] }); setSelected((p: any) => ({ ...p, ...formData })); toast.success("Захира шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async (status: string) => {
      const patch: any = { status };
      if (status === "approved") patch.approved_at = new Date().toISOString();
      const { error } = await supabase.from("syllabi").update(patch).eq("id", selected.id);
      if (error) throw error;
      await logAudit({ action: "update", resource_type: "syllabi", resource_id: selected.id, details: patch });
    },
    onSuccess: (_, status) => {
      setSelected((p: any) => ({ ...p, status }));
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      toast.success("Статус иваз шуд");
      if (status === "approved" || status === "submitted") setActiveTab("list");
    },
  });

  const addTopic = useMutation({
    mutationFn: async () => {
      if (!topicForm.topic_tg || !topicForm.week_number) throw new Error("Мавзӯ ва ҳафтаро дохил кунед");
      const { error } = await supabase.from("syllabus_topics").insert({
        syllabus_id: selected.id, week_number: Number(topicForm.week_number),
        topic_tg: topicForm.topic_tg, topic_ru: topicForm.topic_tg,
        lesson_kind: topicForm.lesson_kind, hours: Number(topicForm.hours) || 2,
      });
      if (error) throw error;
    },
    onSuccess: () => { refetchTopics(); setTopicDlg(false); setTopicForm({ ...BLANK_TOPIC }); toast.success("Мавзӯ илова шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTopic = async (id: string) => {
    const ok = await confirm({ title: "Нест кардан", description: "Ин мавзӯро нест мекунед?" });
    if (!ok) return;
    await supabase.from("syllabus_topics").delete().eq("id", id);
    refetchTopics(); toast.success("Нест карда шуд");
  };

  const handleEdit = (syl: any) => { setSelected(syl); setFormData(syl); setActiveTab("editor"); };

  /* ─── Боркунии файли PDF/WORD-и силлабус ─── */
  const ALLOWED_FILE_EXT = ["pdf", "doc", "docx"];
  const handleUploadFile = async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_FILE_EXT.includes(ext)) { toast.error("Танҳо файли PDF ё WORD (.doc/.docx) қабул мешавад"); return; }
    if (file.size > 20 * 1024 * 1024) { toast.error("Ҳаҷми файл набояд аз 20 MB зиёд бошад"); return; }
    setUploadingFile(true);
    try {
      const oldPath = selected.file_path as string | null;
      const path = `${selected.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("syllabus-files").upload(path, file);
      if (upErr) throw upErr;
      const patch = {
        file_path: path, file_name: file.name, file_type: file.type,
        file_size: file.size, file_uploaded_at: new Date().toISOString(), file_uploaded_by: user!.id,
      };
      const { error: dbErr } = await supabase.from("syllabi").update(patch).eq("id", selected.id);
      if (dbErr) throw dbErr;
      if (oldPath) await supabase.storage.from("syllabus-files").remove([oldPath]);
      await logAudit({ action: "update", resource_type: "syllabi", resource_id: selected.id, details: { file_name: file.name } });
      setSelected((p: any) => ({ ...p, ...patch }));
      setFormData((p: any) => ({ ...p, ...patch }));
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      toast.success("Файл бор карда шуд");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои боркунӣ");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleRemoveFile = async () => {
    const ok = await confirm({ title: "Нест кардани файл", description: "Файли боркардашударо нест мекунед?" });
    if (!ok) return;
    try {
      await supabase.storage.from("syllabus-files").remove([selected.file_path]);
      const patch = { file_path: null, file_name: null, file_type: null, file_size: null, file_uploaded_at: null, file_uploaded_by: null };
      const { error } = await supabase.from("syllabi").update(patch).eq("id", selected.id);
      if (error) throw error;
      await logAudit({ action: "update", resource_type: "syllabi", resource_id: selected.id, details: { file_removed: true } });
      setSelected((p: any) => ({ ...p, ...patch }));
      setFormData((p: any) => ({ ...p, ...patch }));
      queryClient.invalidateQueries({ queryKey: ["syllabi"] });
      toast.success("Файл нест карда шуд");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хато");
    }
  };

  const handleDownloadFile = async () => {
    const { data, error } = await supabase.storage.from("syllabus-files").createSignedUrl(selected.file_path, 60);
    if (error || !data) { toast.error("Хато ҳангоми кушодани файл"); return; }
    window.open(data.signedUrl, "_blank");
  };

  const handlePreviewFile = async () => {
    setFilePreviewOpen(true);
    setFilePreviewLoading(true);
    setFilePreviewHtml(null);
    setFilePreviewError(null);
    const { data, error } = await supabase.storage.from("syllabus-files").createSignedUrl(selected.file_path, 300);
    if (error || !data) { setFilePreviewLoading(false); setFilePreviewError("Хато ҳангоми кушодани файл"); return; }
    setFilePreviewUrl(data.signedUrl);
    if (selected.file_type === DOCX_MIME) {
      try {
        const buf = await fetch(data.signedUrl).then(r => r.arrayBuffer());
        const result = await mammoth.convertToHtml({ arrayBuffer: buf });
        setFilePreviewHtml(result.value);
      } catch {
        setFilePreviewError("Дидани WORD имконнопазир аст — файлро гиред");
      }
    }
    setFilePreviewLoading(false);
  };

  const closeFilePreview = () => { setFilePreviewOpen(false); setFilePreviewUrl(null); setFilePreviewHtml(null); setFilePreviewError(null); };

  /* Кушодани силлабуси мушаххас аз Document Viewer (?open=<id>) */
  const openId = searchParams.get("open");
  useEffect(() => {
    if (!openId || activeTab === "editor") return;
    const found = syllabi.find((s: { id: string }) => s.id === openId);
    if (found) {
      handleEdit(found);
      setSearchParams(prev => { prev.delete("open"); return prev; }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, syllabi, activeTab]);

  const f = (col: string, key: string | null, fb = "") => {
    if (key === null) {
      const v = formData[col] ?? fb;
      return (v === null || v === undefined || typeof v === "object") ? fb : String(v);
    }
    const nested = (formData[col] ?? {})[key] ?? fb;
    return (nested === null || nested === undefined || typeof nested === "object") ? fb : String(nested);
  };
  const sf = (col: string, key: string | null, val: any) => {
    if (key === null) setFormData(p => ({ ...p, [col]: val }));
    else setFormData(p => ({ ...p, [col]: { ...(p[col] ?? {}), [key]: val } }));
  };

  const filtered = useMemo(() => syllabi.filter((s: any) => {
    const q = search.toLowerCase();
    return (s.subject?.name_tg?.toLowerCase().includes(q) || s.subject?.code?.toLowerCase().includes(q))
      && (filters.faculty_id    === "all" || s.subject?.department?.faculty_id === filters.faculty_id)
      && (filters.department_id === "all" || s.subject?.department_id === filters.department_id)
      && (filters.status        === "all" || s.status === filters.status);
  }), [syllabi, search, filters]);

  /* ══════════ ҲУҶҶАТИ СИЛЛАБУС ══════════ */
  if (activeTab === "editor" && selected) {
    const pal = sPal(selected.status);
    const teacherName = `${selected.teacher?.first_name ?? ""} ${selected.teacher?.last_name ?? ""}`.trim();
    const completeness = syllabusCompleteness(formData, topics.length);
    const cpal = COMPLETENESS_PAL[completeness.status];

    return (
      <div className="w-full space-y-4 pb-10">
        {dialog}

        {/* Сатри амалиётҳо */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button onClick={() => setActiveTab("list")}
            className="flex items-center gap-1.5 text-[13px] font-medium transition-opacity hover:opacity-70"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <ChevronLeft className="h-4 w-4" />Силлабусҳо
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg"
              style={{ background: pal.bg, color: pal.color, border: `1px solid ${pal.border}` }}>
              {STATUS_LABEL[selected.status]}
            </span>
            {(isOwner || isSuperAdmin) && (selected.status === "draft" || selected.status === "rejected") && (
              <Button size="sm" variant="outline" onClick={() => updateStatus.mutate("submitted")}
                className="h-8 rounded-xl gap-1.5 text-[12px]">
                <Send className="h-3.5 w-3.5" />Ирсол кун
              </Button>
            )}
            {isHead && selected.status === "submitted" && (
              <>
                <Button size="sm" onClick={() => updateStatus.mutate("approved")} className="h-8 rounded-xl text-[12px]"
                  style={{ background: "hsl(142 71% 42%)", color: "#fff" }}>Тасдиқ</Button>
                <Button size="sm" onClick={() => updateStatus.mutate("rejected")} className="h-8 rounded-xl text-[12px]"
                  style={{ background: "hsl(0 84% 50%)", color: "#fff" }}>Рад</Button>
              </>
            )}
            {canEdit && (
              <Button size="sm" onClick={() => saveSyllabus.mutate()} disabled={saveSyllabus.isPending}
                className="h-8 rounded-xl gap-1.5 text-[12px]">
                {saveSyllabus.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Захира кун
              </Button>
            )}
            {(isOwner || isSuperAdmin) && (selected.status === "draft" || selected.status === "rejected") && (
              <Button size="sm" variant="outline" onClick={() => setAiWizard(selected)}
                className="h-8 rounded-xl gap-1.5 text-[12px]">
                <Sparkles className="h-3.5 w-3.5" />AI
              </Button>
            )}
          </div>
        </div>

        {/* Ҳолати мазмун — то ки холии {} ҳеҷ гоҳ ҳамчун "мазмуни воқеӣ" қабул нашавад */}
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl flex-wrap" style={{ background: cpal.bg }}>
          <span className="text-[11.5px] font-bold" style={{ color: cpal.color }}>
            {COMPLETENESS_LABEL[completeness.status]} · {completeness.filled}/{completeness.total} фасл бо мазмуни воқеӣ
          </span>
          {completeness.status !== "complete" && (
            <span className="text-[11px]" style={{ color: cpal.color, opacity: 0.85 }}>
              Холист: {completeness.missingLabels.join(", ")}{topics.length === 0 ? (completeness.missingLabels.length ? ", " : "") + "Нақшаи ҳафтаина" : ""}
            </span>
          )}
        </div>

        {/* Ҳуҷҷати расмии силлабус — боркунии PDF/WORD дар баробари нависондани дастӣ */}
        <div className="rounded-xl p-4 flex items-center gap-3 flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted)/0.6)" }}>
            {selected.file_type?.includes("pdf") ? <FileArchive className="h-4.5 w-4.5" style={{ color: "hsl(var(--muted-foreground))" }} /> : <FileText className="h-4.5 w-4.5" style={{ color: "hsl(var(--muted-foreground))" }} />}
          </div>
          {selected.file_path ? (
            <>
              <button onClick={handlePreviewFile} className="flex-1 min-w-[160px] text-left">
                <p className="text-[13px] font-semibold truncate hover:underline" style={{ color: "hsl(var(--foreground))" }}>{selected.file_name}</p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Ҳуҷҷати расмӣ{selected.file_size ? ` · ${fmtFileSize(selected.file_size)}` : ""}
                  {selected.file_uploaded_at ? ` · ${new Date(selected.file_uploaded_at).toLocaleDateString("tg-TJ")}` : ""}
                </p>
              </button>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Button size="sm" variant="outline" onClick={handleDownloadFile} className="h-8 rounded-lg gap-1.5 text-[12px]">
                  <Download className="h-3.5 w-3.5" />Гирифтан
                </Button>
                {canEdit && (
                  <>
                    <Button size="sm" variant="outline" disabled={uploadingFile} onClick={() => fileInputRef.current?.click()} className="h-8 rounded-lg gap-1.5 text-[12px]">
                      {uploadingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}Иваз кардан
                    </Button>
                    <button onClick={handleRemoveFile} className="p-1.5 rounded-lg hover:bg-[hsl(0_84%_60%/0.1)] transition-colors" title="Нест кардан">
                      <Trash2 className="h-4 w-4" style={{ color: "hsl(0 84% 60%)" }} />
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex-1 min-w-[160px]">
                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҳуҷҷати расмии силлабус</p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>PDF ё WORD-ро бор кунед — ба ҷои ё илова ба матни дастӣ</p>
              </div>
              {canEdit && (
                <Button size="sm" variant="outline" disabled={uploadingFile} onClick={() => fileInputRef.current?.click()} className="h-8 rounded-lg gap-1.5 text-[12px] flex-shrink-0">
                  {uploadingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}Боркунии PDF/WORD
                </Button>
              )}
            </>
          )}
          <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleUploadFile(f); e.target.value = ""; }} />
        </div>

        <Dialog open={filePreviewOpen} onOpenChange={o => { if (!o) closeFilePreview(); }}>
          <DialogContent className="sm:max-w-3xl p-0 overflow-hidden">
            <DialogHeader className="px-5 pt-5 pb-3">
              <DialogTitle className="text-[14px] flex items-center gap-2 pr-8">
                <FileText className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                <span className="truncate">{selected.file_name}</span>
              </DialogTitle>
            </DialogHeader>
            <div className="px-5 pb-5">
              {filePreviewLoading ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
              ) : filePreviewError ? (
                <p className="text-[13px] py-8 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{filePreviewError}</p>
              ) : selected.file_type === "application/pdf" && filePreviewUrl ? (
                <iframe src={filePreviewUrl} title={selected.file_name} className="w-full h-[75vh] rounded-lg" style={{ border: "1px solid hsl(var(--border))" }} />
              ) : selected.file_type === DOCX_MIME && filePreviewHtml ? (
                <div className="w-full h-[75vh] overflow-y-auto rounded-lg p-6 text-[13.5px] leading-relaxed docx-preview"
                  style={{ border: "1px solid hsl(var(--border))", background: "#fff", color: "#111827" }}
                  dangerouslySetInnerHTML={{ __html: filePreviewHtml }} />
              ) : selected.file_type === DOC_MIME ? (
                <p className="text-[13px] py-8 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Дидани файлҳои .doc-и кӯҳна дар барнома дастрас нест — лутфан онро гиред.
                </p>
              ) : null}
              {filePreviewUrl && (
                <div className="pt-3 flex justify-end">
                  <a href={filePreviewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:underline" style={{ color: "hsl(var(--primary))" }}>
                    <ExternalLink className="h-3.5 w-3.5" />Кушодан дар варақаи нав
                  </a>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Варақаи ҳуҷҷат */}
        <div className="mx-auto max-w-4xl shadow-[0_4px_40px_rgba(0,0,0,0.14)] rounded-sm print:shadow-none"
          style={{ background: "#fff", color: "#111827" }}>
          <div className="px-16 py-14 space-y-10" style={{ fontFamily: "'Times New Roman', Georgia, serif" }}>

            {/* ── САРЛАВҲА ── */}
            <div className="text-center space-y-1.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.15em] text-gray-500">
                ВАЗОРАТИ МАОРИФ ВА ИЛМИ ҶУМҲУРИИ ТОҶИКИСТОН
              </p>
              <p className="text-[13px] font-bold uppercase text-gray-800">
                Донишгоҳи давлатии Тоҷикистон
              </p>
              <div className="py-3">
                <p className="text-[24px] font-black uppercase tracking-[0.25em] text-gray-900">
                  С И Л Л А Б У С
                </p>
              </div>
              <p className="text-[14px] italic text-gray-700">
                аз фанни «{selected.subject?.name_tg}»
              </p>
              <p className="text-[12px] text-gray-500">
                барои донишҷӯёни ихтисоси {selected.subject?.code}
                {selected.group?.name ? ` — гурӯҳи ${selected.group.name}` : ""}
              </p>
              <p className="text-[11px] text-gray-400 pt-1">Душанбе — {YEAR}</p>
            </div>

            <DocDivider />

            {/* ── ТАСДИҚ + ТАРТИБДИҲАНДА ── */}
            <div className="grid grid-cols-2 gap-10">
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-500">Тасдиқ мекунам</p>
                <p className="text-[12px] text-gray-700">Декани факултет:</p>
                <DocInput val={f("section_general", "dean_name")}
                  onChange={v => sf("section_general", "dean_name", v)}
                  disabled={!canEdit} placeholder="Насаб ва номи декан" />
                <DocInput val={f("section_general", "dean_title")}
                  onChange={v => sf("section_general", "dean_title", v)}
                  disabled={!canEdit} placeholder="Унвони илмӣ, дараҷа" />
                <p className="text-[11px] text-gray-400 mt-2">«___» ____________ {YEAR} й.</p>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-500">Тартибдиҳанда</p>
                <p className="text-[13px] font-semibold text-gray-900">{teacherName || "—"}</p>
                <DocInput val={f("section_general", "position")}
                  onChange={v => sf("section_general", "position", v)}
                  disabled={!canEdit} placeholder="Вазифа, унвони илмӣ" />
                <p className="text-[12px] text-gray-600 mt-1.5">
                  Кафедра: <span className="font-medium">{selected.subject?.department?.name_tg ?? "—"}</span>
                </p>
                {canEdit && (
                  <div className="flex items-start gap-1.5 mt-2 text-[11px] text-amber-600">
                    <ShieldAlert className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                    <span>Захира кунед то маълумот нигоҳ дошта шавад</span>
                  </div>
                )}
              </div>
            </div>

            <DocDivider />

            {/* ── I. МАЪЛУМОТИ УМУМӢ ── */}
            <DocSection number="I" title="МАЪЛУМОТИ УМУМӢ">
              <table className="w-full border-collapse text-[12.5px] mt-3">
                <tbody>
                  {([
                    { label: "Шакли таҳсил",           key: "study_form",   def: "Рӯзона"   },
                    { label: "Курс",                    key: "course",       def: selected.group?.course?.toString() ?? "" },
                    { label: "Семестр",                 key: "semester",     def: ""          },
                    { label: "Кредити умумӣ",           key: "credits",      def: ""          },
                    { label: "Лексия (соат)",           key: "lecture_h",    def: ""          },
                    { label: "Машғулиятҳои амалӣ (соат)", key: "practice_h", def: ""         },
                    { label: "СРС+П (соат)",            key: "srsp_h",       def: ""          },
                    { label: "СРС (соат)",              key: "srs_h",        def: ""          },
                    { label: "Шакли назорати ниҳоӣ",    key: "exam_form",    def: "Имтиҳон"  },
                  ] as { label: string; key: string; def: string }[]).map(r => (
                    <tr key={r.key}>
                      <td className="px-3 py-2 font-medium text-gray-600 w-[52%]"
                        style={{ border: "1px solid #d1d5db", background: "#f9fafb", fontFamily: "inherit" }}>
                        {r.label}
                      </td>
                      <td className="px-3 py-1.5" style={{ border: "1px solid #d1d5db" }}>
                        {canEdit
                          ? <input value={f("section_general", r.key, r.def)}
                              onChange={e => sf("section_general", r.key, e.target.value)}
                              style={{ fontFamily: "inherit" }}
                              className="w-full border-0 bg-transparent focus:outline-none text-[12.5px] text-gray-800"
                              placeholder={r.def || "—"} />
                          : <span className="text-gray-800">{f("section_general", r.key, r.def) || "—"}</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DocSection>

            {/* ── II. МАЪЛУМОТИ ТАМОС ── */}
            <DocSection number="II" title="МАЪЛУМОТИ ТАМОС">
              <table className="w-full border-collapse text-[11.5px] mt-3">
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    {["№", "Соли таҳсил", "Ф.И.О.", "Хона / Мавзеъ", "Телефон / Email"].map((h, i) => (
                      <th key={i} className="px-3 py-2 text-left font-semibold text-gray-600"
                        style={{ border: "1px solid #d1d5db", fontFamily: "inherit", fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3].map(i => (
                    <tr key={i}>
                      <td className="px-3 py-2 text-center text-gray-500" style={{ border: "1px solid #d1d5db" }}>{i + 1}</td>
                      <td className="px-3 py-2 text-gray-600" style={{ border: "1px solid #d1d5db" }}>
                        {YEAR + i}–{YEAR + i + 1}
                      </td>
                      <td className="px-3 py-1.5" style={{ border: "1px solid #d1d5db" }}>
                        {i === 0 ? <span className="text-gray-800 font-medium">{teacherName || "—"}</span> : ""}
                      </td>
                      <td className="px-3 py-1.5" style={{ border: "1px solid #d1d5db" }}>
                        {i === 0 && canEdit
                          ? <input value={f("section_contacts", "office")} onChange={e => sf("section_contacts", "office", e.target.value)}
                              style={{ fontFamily: "inherit" }}
                              className="w-full border-0 bg-transparent focus:outline-none text-[11.5px]" placeholder="Хона №..." />
                          : i === 0 ? <span>{f("section_contacts", "office", "")}</span> : ""
                        }
                      </td>
                      <td className="px-3 py-1.5" style={{ border: "1px solid #d1d5db" }}>
                        {i === 0 && canEdit
                          ? <div className="flex gap-2">
                              <input value={f("section_contacts", "phone")} onChange={e => sf("section_contacts", "phone", e.target.value)}
                                style={{ fontFamily: "inherit" }}
                                className="w-2/5 border-0 bg-transparent focus:outline-none text-[11.5px]" placeholder="Тел..." />
                              <input value={f("section_contacts", "email")} onChange={e => sf("section_contacts", "email", e.target.value)}
                                style={{ fontFamily: "inherit" }}
                                className="w-3/5 border-0 bg-transparent focus:outline-none text-[11.5px]" placeholder="email@..." />
                            </div>
                          : i === 0
                            ? <span>{[f("section_contacts","phone",""), f("section_contacts","email","")].filter(Boolean).join(" / ")}</span>
                            : ""
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DocSection>

            {/* ── III. ТАВСИФИ МУХТАСАР ── */}
            <DocSection number="III" title="ТАВСИФИ МУХТАСАРИ КУРС">
              <DocProse label="Мақсадҳои курс"
                val={f("section_iii_description", "goal")}
                onChange={v => sf("section_iii_description", "goal", v)} disabled={!canEdit} />
              <DocProse label="Пешниёзҳо (зонишҳои лозим)"
                val={f("section_iii_description", "prerequisites")}
                onChange={v => sf("section_iii_description", "prerequisites", v)} disabled={!canEdit} />
              <DocProse label="Натиҷаҳои таълим (донишҷӯ бояд донад / тавонад / бошад)"
                val={f("section_iii_description", "outcomes")}
                onChange={v => sf("section_iii_description", "outcomes", v)} disabled={!canEdit} />
            </DocSection>

            {/* ── IV. НАҚШАИ ТАҚВИМӢ ── */}
            <DocSection number="IV" title="НАҚШАИ ТАҚВИМӢ-МАВЗУИИ ФАН">
              <table className="w-full border-collapse text-[12px] mt-3">
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    {["№", "Мавзӯи машғулият", "Навъ", "Соат"].map((h, i) => (
                      <th key={i}
                        className={`px-3 py-2 text-left font-semibold text-gray-600 ${i === 1 ? "w-[55%]" : ""}`}
                        style={{ border: "1px solid #d1d5db", fontFamily: "inherit", fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(topics as any[]).map((t: any, idx: number) => (
                    <tr key={t.id} className="group">
                      <td className="px-3 py-2 text-center text-gray-500" style={{ border: "1px solid #d1d5db" }}>{idx + 1}</td>
                      <td className="px-3 py-2 text-gray-800" style={{ border: "1px solid #d1d5db" }}>{t.topic_tg}</td>
                      <td className="px-3 py-2 text-gray-500 text-[11px]" style={{ border: "1px solid #d1d5db" }}>
                        {LESSON_KINDS.find(l => l.value === t.lesson_kind)?.label ?? t.lesson_kind}
                      </td>
                      <td className="px-3 py-2" style={{ border: "1px solid #d1d5db" }}>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-800">{t.hours}</span>
                          {canEdit && (
                            <button onClick={() => deleteTopic(t.id)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity ml-2 text-red-400 hover:text-red-600">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {topics.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-gray-400 text-[12px] italic"
                        style={{ border: "1px solid #d1d5db" }}>
                        Мавзӯҳо ҳанӯз илова нашудаанд
                      </td>
                    </tr>
                  )}
                  {/* Умумӣ */}
                  <tr style={{ background: "#f9fafb" }}>
                    <td colSpan={3} className="px-3 py-2 font-semibold text-gray-700 text-right"
                      style={{ border: "1px solid #d1d5db" }}>Ҷамъ:</td>
                    <td className="px-3 py-2 font-bold text-gray-800"
                      style={{ border: "1px solid #d1d5db" }}>
                      {(topics as any[]).reduce((s, t: any) => s + Number(t.hours || 0), 0)}
                    </td>
                  </tr>
                </tbody>
              </table>
              {canEdit && (
                <button onClick={() => setTopicDlg(true)}
                  className="mt-2 flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg transition-colors hover:bg-gray-100 text-blue-600">
                  <Plus className="h-3.5 w-3.5" />Мавзӯ илова кун
                </button>
              )}
            </DocSection>

            {/* ── V. МУНДАРИҶА ── */}
            <DocSection number="V" title="МУНДАРИҶАИ ФАН">
              <DocProse label="Умумии мундариҷа"
                val={f("section_v_content", "overview")}
                onChange={v => sf("section_v_content", "overview", v)} disabled={!canEdit} />
              <DocProse label="Модулҳо ва блокҳои мавзуӣ"
                val={f("section_v_content", "modules")}
                onChange={v => sf("section_v_content", "modules", v)} disabled={!canEdit} />
            </DocSection>

            {/* ── VI. МАШҒУЛИЯТҲОИ АМАЛӢ ── */}
            <DocSection number="VI" title="МАШҒУЛИЯТҲОИ АМАЛӢ ВА СЕМИНАРӢ">
              <DocProse label="Мавзӯҳо ва топшириқҳои амалӣ"
                val={f("section_vi_practice", null)}
                onChange={v => sf("section_vi_practice", null, v)} disabled={!canEdit} />
            </DocSection>

            {/* ── VII. КОРИ КУРСӢ ── */}
            <DocSection number="VII" title="КОРИ КУРСӢ">
              <DocProse label="Мавзӯ ва тартиби иҷрои кори курсӣ"
                val={f("section_vii_coursework", null)}
                onChange={v => sf("section_vii_coursework", null, v)} disabled={!canEdit} />
            </DocSection>

            {/* ── VIII. МАШҒУЛИЯТҲОИ ЛАБОРАТОРӢ ── */}
            <DocSection number="VIII" title="МАШҒУЛИЯТҲОИ ЛАБОРАТОРӢ">
              <DocProse label="Мавзӯ ва тартиби кори лабораторӣ"
                val={f("section_viii_lab", null)}
                onChange={v => sf("section_viii_lab", null, v)} disabled={!canEdit} />
            </DocSection>

            {/* ── IX. АДАБИЁТ ── */}
            <DocSection number="IX" title="РӮЙХАТИ АДАБИЁТ">
              <DocProse label="Адабиёти асосӣ (китобҳои дарсӣ)"
                val={f("section_ix_literature", "main")}
                onChange={v => sf("section_ix_literature", "main", v)} disabled={!canEdit} />
              <DocProse label="Адабиёти иловагӣ (манбаъҳои иловагӣ)"
                val={f("section_ix_literature", "additional")}
                onChange={v => sf("section_ix_literature", "additional", v)} disabled={!canEdit} />
            </DocSection>

            {/* ── X. ВОСИТАҲОИ ТЕХНИКӢ ── */}
            <DocSection number="X" title="ВОСИТАҲОИ ТЕХНИКӢ ВА ДАСТУРӢ">
              <DocProse label="Таҷҳизот ва нармафзор"
                val={f("section_x_technical", null)}
                onChange={v => sf("section_x_technical", null, v)} disabled={!canEdit} />
            </DocSection>

            {/* ── XI. МЕТОДОЛОГИЯ ── */}
            <DocSection number="XI" title="МЕТОДОЛОГИЯИ ТАЪЛИМ">
              <DocProse label="Усулҳо ва шаклҳои таълим"
                val={f("section_xi_methodology", null)}
                onChange={v => sf("section_xi_methodology", null, v)} disabled={!canEdit} />
            </DocSection>

            {/* ── XII. СРС ── */}
            <DocSection number="XII" title="КОРИ МУСТАҚИЛОНАИ ДОНИШҶӮ (СРС)">
              <DocProse label="СРС бо роҳнамоии устод (СРС+П)"
                val={f("section_xii_independent", "srsp")}
                onChange={v => sf("section_xii_independent", "srsp", v)} disabled={!canEdit} />
              <DocProse label="Кори мустақилонаи донишҷӯ (СРС)"
                val={f("section_xii_independent", "srs")}
                onChange={v => sf("section_xii_independent", "srs", v)} disabled={!canEdit} />
            </DocSection>

            {/* ── XIII. ҚОИДАИ ИНТИЗОМӢ ── */}
            <DocSection number="XIII" title="ҚОИДАИ ИНТИЗОМӢ (COURSE POLICY)">
              {[
                "Ҳузури донишҷӯ дар ҳамаи машғулиятҳо ҳатмист. Ғайриҳозирӣ бе сабаби мӯътабар ба баҳои ниҳоӣ таъсир мерасонад.",
                "Вазифаҳои хонагӣ ва лоиҳаҳо мувофиқи мӯҳлати таъиншуда супорида мешаванд. Таъхир — 10% кам шудани баҳо.",
                "Дар машғулиятҳо истифодаи телефони мобилӣ манъ аст. Саволу ҷавоб — фақат пас аз дарс.",
                "Дар имтиҳон истифодаи маводи ёрирасон, телефон ва ёрии дигарон қатъиян манъ аст.",
              ].map((p, i) => (
                <div key={i} className="flex gap-3 mt-3">
                  <span className="h-5 w-5 rounded flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5"
                    style={{ border: "1px solid #d1d5db", color: "#374151", background: "#f9fafb" }}>
                    {i + 1}
                  </span>
                  <p className="text-[12.5px] text-gray-700 leading-relaxed">{p}</p>
                </div>
              ))}
            </DocSection>

            {/* ── XIV. АРЗЁБӢ ── */}
            <DocSection number="XIV" title="СИСТЕМАИ АРЗЁБИИ ДОНИШҶӮ">
              <table className="w-full border-collapse text-[12px] mt-3">
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    {["Навъи назорат", "Фоиз (%)", "Мӯҳлат"].map(h => (
                      <th key={h} className="px-4 py-2 text-left font-semibold text-gray-600"
                        style={{ border: "1px solid #d1d5db", fontFamily: "inherit", fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { n: "Рейтинги 1 (Р1)",   p: "30%", t: "8-9 ҳафта" },
                    { n: "Рейтинги 2 (Р2)",   p: "30%", t: "16-17 ҳафта" },
                    { n: "Имтиҳони ниҳоӣ",    p: "40%", t: "Давраи имтиҳонот" },
                  ].map(r => (
                    <tr key={r.n}>
                      <td className="px-4 py-2 text-gray-800" style={{ border: "1px solid #d1d5db" }}>{r.n}</td>
                      <td className="px-4 py-2 font-bold text-gray-900" style={{ border: "1px solid #d1d5db" }}>{r.p}</td>
                      <td className="px-4 py-2 text-gray-600" style={{ border: "1px solid #d1d5db" }}>{r.t}</td>
                    </tr>
                  ))}
                  <tr style={{ background: "#f9fafb" }}>
                    <td className="px-4 py-2 font-bold text-gray-800" style={{ border: "1px solid #d1d5db" }}>Ҷамъ</td>
                    <td className="px-4 py-2 font-black text-gray-900" style={{ border: "1px solid #d1d5db" }}>100%</td>
                    <td className="px-4 py-2" style={{ border: "1px solid #d1d5db" }}></td>
                  </tr>
                </tbody>
              </table>

              {/* Grade scale */}
              <p className="mt-5 text-[11.5px] font-bold uppercase tracking-wide text-gray-500">Шкалаи баҳогузорӣ</p>
              <table className="w-full border-collapse text-[12px] mt-2">
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    {["Ҳарфӣ", "Фоизӣ", "Рақамӣ", "Баҳо"].map(h => (
                      <th key={h} className="px-3 py-2 text-center font-semibold text-gray-600"
                        style={{ border: "1px solid #d1d5db", fontFamily: "inherit", fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { l:"A",  p:"95–100", r:"4.0", b:"Аъло"          },
                    { l:"A−", p:"90–94",  r:"3.67",b:"Аъло"          },
                    { l:"B+", p:"85–89",  r:"3.33",b:"Хуб"           },
                    { l:"B",  p:"80–84",  r:"3.0", b:"Хуб"           },
                    { l:"B−", p:"75–79",  r:"2.67",b:"Қаноатбахш"    },
                    { l:"C+", p:"70–74",  r:"2.33",b:"Қаноатбахш"    },
                    { l:"C",  p:"65–69",  r:"2.0", b:"Қаноатбахш"    },
                    { l:"D",  p:"60–64",  r:"1.0", b:"Қаноатбахш"    },
                    { l:"F",  p:"0–59",   r:"0",   b:"Қаноатнобахш"  },
                  ].map(r => (
                    <tr key={r.l}>
                      <td className="px-3 py-1.5 text-center font-bold text-gray-800" style={{ border: "1px solid #d1d5db" }}>{r.l}</td>
                      <td className="px-3 py-1.5 text-center text-gray-700" style={{ border: "1px solid #d1d5db" }}>{r.p}</td>
                      <td className="px-3 py-1.5 text-center text-gray-700" style={{ border: "1px solid #d1d5db" }}>{r.r}</td>
                      <td className="px-3 py-1.5 text-gray-700" style={{ border: "1px solid #d1d5db" }}>{r.b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DocSection>

            {/* ── XV–XVI. ФОРМУЛА ── */}
            <DocSection number="XV–XVI" title="ФОРМУЛАИ ҲИСОБИ БАҲОИ НИҲОӢ">
              <div className="mt-4 p-8 rounded-sm text-center"
                style={{ background: "#111827", color: "#f9fafb", border: "1px solid #374151" }}>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400 mb-3">
                  Формулаи ҳисоб
                </p>
                <p className="text-[20px] font-black text-white tracking-tight" style={{ fontFamily: "'Courier New', monospace" }}>
                  Баҳо = (Р1 + Р2) / 2 × 0.6 + Имтиҳон × 0.4
                </p>
                <p className="text-[11px] mt-3 text-gray-400">
                  Р1, Р2 ва Имтиҳон аз 100 баҳогузорӣ мешаванд. Баҳои ниҳоӣ — аз 100.
                </p>
              </div>
            </DocSection>

            {/* ── ИМЗОИ ПОЙТАГ ── */}
            <DocDivider />
            <div className="grid grid-cols-2 gap-10 text-[12px] text-gray-600">
              <div className="space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Мудири кафедра</p>
                <div className="border-b border-gray-300 pb-1">
                  {canEdit
                    ? <input value={f("section_general","dept_head")} onChange={e => sf("section_general","dept_head",e.target.value)}
                        style={{ fontFamily: "inherit" }}
                        className="w-full border-0 bg-transparent focus:outline-none text-[12px]" placeholder="Насаб ва имзо..." />
                    : <span>{f("section_general","dept_head","_______________________________")}</span>
                  }
                </div>
                <p className="text-gray-400">«___» __________ {YEAR} й.</p>
              </div>
              <div className="space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Раиси Шӯрои методии факултет</p>
                <div className="border-b border-gray-300 pb-1">
                  {canEdit
                    ? <input value={f("section_general","method_council")} onChange={e => sf("section_general","method_council",e.target.value)}
                        style={{ fontFamily: "inherit" }}
                        className="w-full border-0 bg-transparent focus:outline-none text-[12px]" placeholder="Насаб ва имзо..." />
                    : <span>{f("section_general","method_council","_______________________________")}</span>
                  }
                </div>
                <p className="text-gray-400">«___» __________ {YEAR} й.</p>
              </div>
            </div>

          </div>
        </div>

        {/* Диалоги мавзӯ */}
        <Dialog open={topicDlg} onOpenChange={setTopicDlg}>
          <DialogContent className="max-w-sm rounded-2xl">
            <DialogHeader><DialogTitle className="text-[16px] font-bold">Мавзӯи нав</DialogTitle></DialogHeader>
            <div className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Ҳафта №</Label>
                  <Input type="number" min={1} max={32} value={topicForm.week_number}
                    onChange={e => setTopicForm(p => ({ ...p, week_number: e.target.value }))}
                    className="rounded-xl text-center" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Соат</Label>
                  <Input type="number" min={1} max={8} value={topicForm.hours}
                    onChange={e => setTopicForm(p => ({ ...p, hours: e.target.value }))}
                    className="rounded-xl text-center" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Мавзӯи дарс</Label>
                <Input value={topicForm.topic_tg}
                  onChange={e => setTopicForm(p => ({ ...p, topic_tg: e.target.value }))}
                  placeholder="Мавзӯро дохил кунед..." className="rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Навъи машғулият</Label>
                <Select value={topicForm.lesson_kind} onValueChange={v => setTopicForm(p => ({ ...p, lesson_kind: v }))}>
                  <SelectTrigger className="rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LESSON_KINDS.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter className="mt-2">
              <Button variant="outline" onClick={() => setTopicDlg(false)} className="rounded-xl">Бекор</Button>
              <Button onClick={() => addTopic.mutate()} disabled={addTopic.isPending} className="rounded-xl min-w-[90px]">
                {addTopic.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Илова кун"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {aiWizard && (
          <SyllabusAIWizard open={!!aiWizard} onOpenChange={o => { if (!o) setAiWizard(null); }}
            syllabus={aiWizard} onCompleted={() => queryClient.invalidateQueries({ queryKey: ["syllabi"] })} />
        )}
      </div>
    );
  }

  /* ══════════ РӮЙХАТИ СИЛЛАБУСҲО ══════════ */
  return (
    <div className="space-y-5 w-full">
      {dialog}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Академик</p>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Силлабусҳо</h1>
        </div>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)} className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold">
            <Plus className="h-4 w-4" />Силлабуси нав
          </Button>
        )}
      </div>

      {/* Филтрҳо */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input placeholder="Ҷустуҷӯи фан..." className="pl-9 h-9 w-52 rounded-xl text-[13px]"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {(isSuperAdmin || !userFacultyId) && (
          <Select value={filters.faculty_id} onValueChange={v => setFilters({ ...filters, faculty_id: v, department_id: "all" })}>
            <SelectTrigger className="h-9 w-44 rounded-xl text-[12.5px]"><SelectValue placeholder="Факултет" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама факултетҳо</SelectItem>
              {(faculties as any[]).map((fac: any) => <SelectItem key={fac.id} value={fac.id}>{fac.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Select value={filters.department_id} onValueChange={v => setFilters({ ...filters, department_id: v })}>
          <SelectTrigger className="h-9 w-44 rounded-xl text-[12.5px]"><SelectValue placeholder="Кафедра" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама кафедраҳо</SelectItem>
            {(departments as any[]).map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.status} onValueChange={v => setFilters({ ...filters, status: v })}>
          <SelectTrigger className="h-9 w-36 rounded-xl text-[12.5px]"><SelectValue placeholder="Статус" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама статус</SelectItem>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        {(search || (isSuperAdmin && filters.faculty_id !== "all") || filters.department_id !== "all" || filters.status !== "all") && (
          <button onClick={() => { setSearch(""); setFilters({ faculty_id: defaultFaculty, department_id: "all", status: "all" }); }}
            className="h-9 px-3 rounded-xl flex items-center gap-1 text-[12px] transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <X className="h-3.5 w-3.5" />Тоза
          </button>
        )}
        <div className="ml-auto flex items-center rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          {(["grid","table"] as const).map(m => (
            <button key={m} onClick={() => setViewMode(m)}
              className="h-9 w-9 flex items-center justify-center transition-colors"
              style={viewMode === m ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
              {m === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center rounded-2xl" style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <BookOpen className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Силлабусҳо ёфт нашуданд</p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((s: any) => {
            const pal = sPal(s.status);
            const comp = syllabusCompleteness(s, topicCountById[s.id] ?? 0);
            const cpal = COMPLETENESS_PAL[comp.status];
            return (
              <div key={s.id} onClick={() => handleEdit(s)}
                className="group relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-1"
                style={{ background: "hsl(var(--card))", border: `1px solid hsl(var(--border))` }}>
                <div style={{ height: "3px", background: pal.color }} />
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: pal.bg, color: pal.color }}>
                      <FileText className="h-5 w-5" />
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                      style={{ background: pal.bg, color: pal.color, border: `1px solid ${pal.border}` }}>
                      {STATUS_LABEL[s.status]}
                    </span>
                  </div>
                  <h3 className="text-[13.5px] font-semibold leading-snug mb-1 line-clamp-2"
                    style={{ color: "hsl(var(--foreground))" }}>{s.subject?.name_tg}</h3>
                  <p className="text-[11px] mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {s.subject?.code} · {s.group?.name}
                  </p>
                  <span className="inline-block text-[9.5px] font-bold px-2 py-0.5 rounded-lg mb-2"
                    style={{ background: cpal.bg, color: cpal.color }}>
                    {COMPLETENESS_LABEL[comp.status]} · {comp.filled}/{comp.total}
                  </span>
                  <div className="flex items-center justify-between pt-2.5"
                    style={{ borderTop: "1px solid hsl(var(--border))" }}>
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {s.teacher?.first_name} {s.teacher?.last_name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {user?.id === s.teacher_id && (s.status === "draft" || s.status === "rejected") && (
                        <button onClick={e => { e.stopPropagation(); setAiWizard(s); }}
                          className="h-6 w-6 rounded-lg flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
                          style={{ color: "hsl(var(--primary))" }}>
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <ChevronRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ color: "hsl(var(--primary))" }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          <Table>
            <TableHeader>
              <TableRow style={{ background: "hsl(var(--muted)/0.4)" }}>
                {["Фан", "Гурӯҳ", "Устод", "Кафедра", "Мазмун", "Статус", ""].map((h, i) => (
                  <TableHead key={i} className={`text-[11px] font-semibold py-3 ${i===0?"pl-4":""} ${i===6?"w-10 pr-3":""}`}
                    style={{ color: "hsl(var(--muted-foreground))" }}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s: any) => {
                const pal = sPal(s.status);
                const comp = syllabusCompleteness(s, topicCountById[s.id] ?? 0);
                const cpal = COMPLETENESS_PAL[comp.status];
                return (
                  <TableRow key={s.id} onClick={() => handleEdit(s)} className="cursor-pointer" style={{ borderColor: "hsl(var(--border))" }}>
                    <TableCell className="pl-4 py-3">
                      <p className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{s.subject?.name_tg}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.subject?.code}</p>
                    </TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.group?.name}</TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.teacher?.first_name} {s.teacher?.last_name}</TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.subject?.department?.name_tg}</TableCell>
                    <TableCell><span className="text-[9.5px] font-bold px-2 py-0.5 rounded-lg"
                      style={{ background: cpal.bg, color: cpal.color }}>{COMPLETENESS_LABEL[comp.status]} · {comp.filled}/{comp.total}</span></TableCell>
                    <TableCell><span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                      style={{ background: pal.bg, color: pal.color }}>{STATUS_LABEL[s.status]}</span></TableCell>
                    <TableCell className="pr-3"><ChevronRight className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Диалоги эҷод */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader><DialogTitle className="text-[16px] font-bold">Силлабуси нав</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-1">
            {!activeSemester
              ? <p className="text-[13px] text-center py-4" style={{ color: "hsl(var(--muted-foreground))" }}>Семестри фаъол ёфт нашуд</p>
              : <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Сарбор (Фан — Гурӯҳ)</Label>
                  <Select value={newLoadId} onValueChange={setNewLoadId}>
                    <SelectTrigger className="rounded-xl text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                    <SelectContent>
                      {(teacherLoads as any[]).map((l: any) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.subject?.name_tg} — {l.group?.name}
                          {l.teacherProfile ? ` (${l.teacherProfile.first_name} ${l.teacherProfile.last_name})` : ""}
                        </SelectItem>
                      ))}
                      {(teacherLoads as any[]).length === 0 && (
                        <div className="px-3 py-2 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Сарбори озод нест — ё сарборе таъин нашудааст, ё барои ҳамаи сарборҳо аллакай силлабус эҷод шудааст</div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
            }
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)} className="rounded-xl">Бекор</Button>
            <Button onClick={() => createSyllabus.mutate()} disabled={!newLoadId || createSyllabus.isPending} className="rounded-xl min-w-[100px]">
              {createSyllabus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Эҷод кун"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {aiWizard && (
        <SyllabusAIWizard open={!!aiWizard} onOpenChange={o => { if (!o) setAiWizard(null); }}
          syllabus={aiWizard} onCompleted={() => queryClient.invalidateQueries({ queryKey: ["syllabi"] })} />
      )}
    </div>
  );
}

/* ─── Ёрдамчиҳои ҳуҷҷатӣ ─── */
function DocDivider() {
  return <hr style={{ borderColor: "#e5e7eb", borderTopWidth: 1 }} />;
}

function DocSection({ number, title, children }: { number: string; title: string; children: any }) {
  return (
    <div>
      <h2 className="text-[13px] font-black uppercase tracking-wide text-gray-800 flex items-center gap-2">
        <span className="text-[11px] font-bold text-gray-400">{number}.</span>
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function DocInput({ val, onChange, disabled, placeholder }: { val: string; onChange: (v: string) => void; disabled: boolean; placeholder?: string }) {
  if (disabled) return <p className="text-[12.5px] text-gray-700 border-b border-gray-200 pb-0.5 min-h-[24px]">{val || <span className="text-gray-300">—</span>}</p>;
  return (
    <input value={val ?? ""} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ fontFamily: "inherit" }}
      className="w-full text-[12.5px] text-gray-800 border-0 border-b border-dashed border-gray-300 bg-transparent focus:outline-none focus:border-blue-400 pb-0.5" />
  );
}

/* ─── Матни озод (мисли Ворд): сарлавҳача, рӯйхат, bold/italic дар дохили ҳамон майдон ─── */
const RICH_PROSE_CLASSES = "text-[12.5px] text-gray-800 leading-relaxed " +
  "[&_p]:mb-2 [&_p:last-child]:mb-0 [&_h3]:font-bold [&_h3]:text-[13.5px] [&_h3]:mt-2 [&_h3]:mb-1 " +
  "[&_h4]:font-bold [&_h4]:text-[12.5px] [&_h4]:mt-2 [&_h4]:mb-1 " +
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-2 [&_li]:mb-0.5 " +
  "[&_strong]:font-bold [&_em]:italic";

function looksLikeHtml(v: string): boolean {
  return /^\s*<(p|h[1-6]|ul|ol)[ >]/i.test(v);
}
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function plainTextToHtml(v: string): string {
  if (!v?.trim()) return "";
  return v.split(/\n+/).map(line => `<p>${escapeHtml(line) || "<br>"}</p>`).join("");
}

function RichToolbarBtn({ active, onClick, children, title }: { active?: boolean; onClick: () => void; children: any; title: string }) {
  return (
    <button type="button" title={title} onMouseDown={e => e.preventDefault()} onClick={onClick}
      className="p-1.5 rounded-md transition-colors"
      style={{ background: active ? "hsl(var(--accent))" : "transparent", color: active ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))" }}>
      {children}
    </button>
  );
}

function DocProse({ label, val, onChange, disabled }: { label: string; val: string; onChange: (v: string) => void; disabled: boolean }) {
  const editor = useEditor({
    editable: !disabled,
    extensions: [
      StarterKit.configure({ heading: { levels: [3, 4] }, codeBlock: false, code: false, blockquote: false, horizontalRule: false }),
      Placeholder.configure({ placeholder: "Матнро дохил кунед..." }),
    ],
    content: looksLikeHtml(val ?? "") ? val : plainTextToHtml(val ?? ""),
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
    editorProps: { attributes: { class: `${RICH_PROSE_CLASSES} focus:outline-none min-h-[48px]` } },
  }, [disabled]);

  if (disabled) {
    const hasVal = !!val?.trim();
    return (
      <div className="mt-4 space-y-1.5">
        <p className="text-[11.5px] font-bold text-gray-500 uppercase tracking-wide">{label}</p>
        {!hasVal ? (
          <p className="text-[12.5px] text-gray-300 italic min-h-[48px]">—</p>
        ) : looksLikeHtml(val) ? (
          <div className={`${RICH_PROSE_CLASSES} min-h-[48px]`} dangerouslySetInnerHTML={{ __html: val }} />
        ) : (
          <p className="text-[12.5px] text-gray-700 leading-relaxed whitespace-pre-wrap min-h-[48px]">{val}</p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-1.5">
      <p className="text-[11.5px] font-bold text-gray-500 uppercase tracking-wide">{label}</p>
      <div className="rounded-lg border border-gray-200 bg-white/60 overflow-hidden">
        {editor && (
          <div className="flex items-center gap-0.5 px-1.5 py-1 border-b border-gray-200 print:hidden" style={{ fontFamily: "inherit" }}>
            <RichToolbarBtn title="Ғафс" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><BoldIcon className="h-3.5 w-3.5" /></RichToolbarBtn>
            <RichToolbarBtn title="Курсив" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><ItalicIcon className="h-3.5 w-3.5" /></RichToolbarBtn>
            <RichToolbarBtn title="Сарлавҳача" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="h-3.5 w-3.5" /></RichToolbarBtn>
            <RichToolbarBtn title="Рӯйхати нуқтадор" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><ListIcon className="h-3.5 w-3.5" /></RichToolbarBtn>
            <RichToolbarBtn title="Рӯйхати рақамдор" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="h-3.5 w-3.5" /></RichToolbarBtn>
            <div className="w-px h-4 mx-1" style={{ background: "hsl(var(--border))" }} />
            <RichToolbarBtn title="Бекор кардан" onClick={() => editor.chain().focus().undo().run()}><Undo2 className="h-3.5 w-3.5" /></RichToolbarBtn>
            <RichToolbarBtn title="Такрор" onClick={() => editor.chain().focus().redo().run()}><Redo2 className="h-3.5 w-3.5" /></RichToolbarBtn>
          </div>
        )}
        <div style={{ fontFamily: "inherit" }} className="px-2.5 py-2">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
