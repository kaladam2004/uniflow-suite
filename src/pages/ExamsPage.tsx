/**
 * ExamsPage — Exam Control Center
 * Full workspace with tabs, multi-filter, bulk actions, sorting, pagination, conflict detection
 */
import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  Plus, Pencil, Trash2, Save, ChevronLeft, Send, Eye,
  ClipboardList, Search, CheckCircle2, AlertCircle, BookOpen,
  Clock, Users, Calendar, Copy, ChevronUp, ChevronDown,
  ChevronRight, X, Filter, AlertTriangle, Archive,
  LayoutGrid, SlidersHorizontal,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database } from "@/integrations/supabase/types";
import { EXAM_SESSIONS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { logAudit } from "@/lib/auditLog";

type ExamSession = Database["public"]["Enums"]["exam_session"];
type SortField   = "exam_date" | "subject" | "group" | "session";
type TabKey      = "all" | "published" | "upcoming" | "draft" | "conflicts";

interface Exam      { id: string; semester_id: string; subject_id: string; group_id: string; examiner_id: string; classroom_id: string | null; exam_date: string; duration_minutes: number; session: ExamSession; is_published: boolean; notes: string | null; }
interface Group     { id: string; name: string; }
interface Subject   { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester  { id: string; type: string; is_current: boolean; }
interface Classroom { id: string; building: string; number: string; }
interface Teacher   { user_id: string; first_name: string | null; last_name: string | null; }
interface Student   { id: string; student_id_number: string; first_name?: string; last_name?: string; isAdmitted?: boolean; }

function initials(s: Student) { return `${(s.last_name?.[0] ?? "").toUpperCase()}${(s.first_name?.[0] ?? "").toUpperCase()}`; }

const SESSION_CFG: Record<string, { color: string; bg: string; border: string; label: string }> = {
  regular:    { color: "hsl(221 83% 53%)", bg: "hsl(221 83% 53% / 0.10)", border: "hsl(221 83% 53% / 0.25)", label: "Асосӣ" },
  commission: { color: "hsl(262 83% 46%)", bg: "hsl(262 83% 58% / 0.10)", border: "hsl(262 83% 58% / 0.25)", label: "Комиссия" },
  retake:     { color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.10)",  border: "hsl(38 92% 44% / 0.25)",  label: "Қарздорӣ" },
};

const PAGE_SIZE = 20;

export default function ExamsPage() {
  const { t, i18n } = useTranslation();
  const labels    = useEnumLabels();
  const { user, hasAnyRole, activeRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "exam_manager", "dean", "vice_dean", "registrar"]);
  // /teacher/exams shares this same component with /super-admin/exams and
  // /rector/exams (no dedicated teacher page, unlike dean/HOD/academic-
  // council). RLS already scopes `exams` correctly (examiner_id = self OR
  // current_user_can_view_curator_group), but the UI showed every semester
  // ever and every subject/group in the university in the filter dropdowns
  // regardless — technically safe, but reads as "the whole university" to
  // a teacher who just wants their own courses.
  const isTeacherView = activeRole === "teacher";

  /* ── Reference data ── */
  const [exams,      setExams]      = useState<Exam[]>([]);
  const [groups,     setGroups]     = useState<Group[]>([]);
  const [subjects,   setSubjects]   = useState<Subject[]>([]);
  const [semesters,  setSemesters]  = useState<Semester[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachers,   setTeachers]   = useState<Teacher[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [teacherGroupIds,   setTeacherGroupIds]   = useState<Set<string> | null>(null);
  const [teacherSubjectIds, setTeacherSubjectIds] = useState<Set<string> | null>(null);

  /* ── Create / Edit dialog ── */
  const [open,    setOpen]    = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [form,    setForm]    = useState({ semester_id: "", subject_id: "", group_id: "", examiner_id: "", classroom_id: "", exam_date: "", duration_minutes: 90, session: "regular" as ExamSession, notes: "" });

  /* ── Results editor ── */
  const [activeExam,     setActiveExam]     = useState<Exam | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [students,       setStudents]       = useState<Student[]>([]);
  const [results,        setResults]        = useState<Record<string, { score: string; absent: boolean; reason: string }>>({});
  const [savingRes,      setSavingRes]      = useState(false);

  /* ── Filter / Sort / Pagination / Selection ── */
  const [search,         setSearch]         = useState("");
  const [tab,            setTab]            = useState<TabKey>("all");
  const [filterSemester, setFilterSemester] = useState("all");
  const [filterSubject,  setFilterSubject]  = useState("all");
  const [filterGroup,    setFilterGroup]    = useState("all");
  const [filterSession,  setFilterSession]  = useState("all");
  const [filterTeacher,  setFilterTeacher]  = useState("all");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo,   setFilterDateTo]   = useState("");
  const [sortField,      setSortField]      = useState<SortField>("exam_date");
  const [sortDir,        setSortDir]        = useState<"asc" | "desc">("desc");
  const [page,           setPage]           = useState(1);
  const [selectedIds,    setSelectedIds]    = useState<Set<string>>(new Set());
  // Teachers should land on an already-scoped view instead of an empty-
  // looking "0 active filters" panel they have to open and set themselves.
  const [showFilters,    setShowFilters]    = useState(isTeacherView);

  /* ── Load ── */
  const load = useCallback(async () => {
    setLoading(true);
    const [e, g, sub, sem, cl, teacherDir, tl] = await Promise.all([
      supabase.from("exams").select("*").order("exam_date", { ascending: false }),
      supabase.from("groups").select("id, name").is("deleted_at", null).order("name"),
      supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
      supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      supabase.from("classrooms").select("id, building, number").is("deleted_at", null).order("building"),
      // Was profiles?deleted_at=is.null (every profile in the university)
      // filtered client-side against a separate user_roles fetch — hit the
      // same profiles_select_refined per-row RLS timeout as the journal
      // roster bug. get_teacher_directory() authorizes once instead.
      (supabase as any).rpc("get_teacher_directory"),
      user ? supabase.from("teacher_loads").select("group_id, subject_id").eq("teacher_id", user.id).is("deleted_at", null) : Promise.resolve({ data: [] as any[] }),
    ]);
    setExams((e.data ?? []) as Exam[]);
    setGroups((g.data ?? []) as Group[]);
    setSubjects((sub.data ?? []) as Subject[]);
    setSemesters((sem.data ?? []) as Semester[]);
    setTeacherGroupIds(new Set((tl.data ?? []).map((l: any) => l.group_id)));
    setTeacherSubjectIds(new Set((tl.data ?? []).map((l: any) => l.subject_id)));
    setClassrooms((cl.data ?? []) as Classroom[]);
    setTeachers((teacherDir.data ?? []) as Teacher[]);
    setLoading(false);
  }, [user]);
  useEffect(() => { void load(); }, [load]);

  /* ── Helpers ── */
  const subjName  = (id: string) => { const s = subjects.find(x => x.id === id); return s ? `${s.code} — ${i18n.language === "ru" ? s.name_ru : s.name_tg}` : "—"; };
  const subjShort = (id: string) => { const s = subjects.find(x => x.id === id); return s ? (i18n.language === "ru" ? s.name_ru : s.name_tg) : "—"; };
  const groupName = (id: string) => groups.find(x => x.id === id)?.name ?? "—";
  const teacherName = (id: string) => { const t = teachers.find(x => x.user_id === id); return t ? `${t.last_name ?? ""} ${(t.first_name?.[0] ?? "").toUpperCase()}.` : "—"; };

  /* ── Conflict detection (same group, same calendar day) ── */
  const conflictIds = useMemo(() => {
    const groupDates: Record<string, string[]> = {};
    exams.forEach(e => {
      const day = new Date(e.exam_date).toDateString();
      const key = `${e.group_id}-${day}`;
      if (!groupDates[key]) groupDates[key] = [];
      groupDates[key].push(e.id);
    });
    const s = new Set<string>();
    Object.values(groupDates).forEach(ids => { if (ids.length > 1) ids.forEach(id => s.add(id)); });
    return s;
  }, [exams]);

  /* ── KPIs ── */
  const kpi = useMemo(() => ({
    total:     exams.length,
    published: exams.filter(e => e.is_published).length,
    upcoming:  exams.filter(e => new Date(e.exam_date) > new Date()).length,
    draft:     exams.filter(e => !e.is_published).length,
    conflicts: conflictIds.size,
  }), [exams, conflictIds]);

  /* ── Tabs config ── */
  const TABS: Array<{ key: TabKey; label: string; count: number; color?: string }> = [
    { key: "all",       label: "Ҳама",         count: kpi.total     },
    { key: "published", label: "Нашр шуд",      count: kpi.published, color: "hsl(142 71% 34%)" },
    { key: "upcoming",  label: "Оянда",          count: kpi.upcoming,  color: "hsl(221 83% 53%)" },
    { key: "draft",     label: "Лоиҳа",          count: kpi.draft,     color: "hsl(var(--muted-foreground))" },
    { key: "conflicts", label: "Мушкил",          count: kpi.conflicts, color: kpi.conflicts > 0 ? "hsl(0 84% 42%)" : undefined },
  ];

  /* ── Filtered + sorted ── */
  // Current + the one immediately before it, by start_date — for a teacher's
  // default view. `semesters` is already ordered start_date desc.
  const recentSemesterIds = useMemo(() => {
    const curIdx = semesters.findIndex(s => s.is_current);
    const anchor = curIdx >= 0 ? curIdx : 0;
    return new Set(semesters.slice(anchor, anchor + 2).map(s => s.id));
  }, [semesters]);

  const visibleGroups   = useMemo(() => teacherGroupIds   ? groups.filter(g => teacherGroupIds.has(g.id))     : groups,   [groups, teacherGroupIds]);
  const visibleSubjects = useMemo(() => teacherSubjectIds ? subjects.filter(s => teacherSubjectIds.has(s.id)) : subjects, [subjects, teacherSubjectIds]);

  const processed = useMemo(() => {
    const now = new Date();
    let r = exams.filter(e => {
      if (tab === "published" && !e.is_published) return false;
      if (tab === "upcoming"  && new Date(e.exam_date) <= now) return false;
      if (tab === "draft"     && e.is_published) return false;
      if (tab === "conflicts" && !conflictIds.has(e.id)) return false;
      // A teacher who hasn't touched the semester filter (still "all") gets
      // the current+previous semester by default rather than every semester
      // the university has ever had — same intent as "Ҳама" for everyone
      // else, just scoped to what's actually relevant to them.
      if (isTeacherView && filterSemester === "all") {
        if (!recentSemesterIds.has(e.semester_id)) return false;
      } else if (filterSemester !== "all" && e.semester_id !== filterSemester) return false;
      if (filterSubject  !== "all" && e.subject_id   !== filterSubject)  return false;
      if (filterGroup    !== "all" && e.group_id     !== filterGroup)     return false;
      if (filterSession  !== "all" && e.session      !== filterSession)   return false;
      if (filterTeacher  !== "all" && e.examiner_id  !== filterTeacher)   return false;
      if (filterDateFrom && new Date(e.exam_date) < new Date(filterDateFrom)) return false;
      if (filterDateTo   && new Date(e.exam_date) > new Date(filterDateTo))   return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${subjShort(e.subject_id)} ${groupName(e.group_id)} ${teacherName(e.examiner_id)}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
    r = [...r].sort((a, b) => {
      let va: any, vb: any;
      if (sortField === "exam_date") { va = new Date(a.exam_date).getTime(); vb = new Date(b.exam_date).getTime(); }
      else if (sortField === "subject") { va = subjShort(a.subject_id); vb = subjShort(b.subject_id); }
      else if (sortField === "group")   { va = groupName(a.group_id);   vb = groupName(b.group_id); }
      else { va = a.session; vb = b.session; }
      if (typeof va === "string") return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortDir === "asc" ? va - vb : vb - va;
    });
    return r;
  }, [exams, tab, filterSemester, filterSubject, filterGroup, filterSession, filterTeacher, filterDateFrom, filterDateTo, search, sortField, sortDir, conflictIds, i18n.language, isTeacherView, recentSemesterIds]);

  const totalPages    = Math.max(1, Math.ceil(processed.length / PAGE_SIZE));
  const paginated     = processed.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeFilters = [filterSemester, filterSubject, filterGroup, filterSession, filterTeacher].filter(v => v !== "all").length + (filterDateFrom ? 1 : 0) + (filterDateTo ? 1 : 0);

  const resetFilters = () => {
    setFilterSemester("all"); setFilterSubject("all"); setFilterGroup("all");
    setFilterSession("all"); setFilterTeacher("all");
    setFilterDateFrom(""); setFilterDateTo(""); setSearch(""); setPage(1);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("asc"); }
    setPage(1);
  };

  /* ── CRUD ── */
  const openCreate = () => {
    setEditing(null);
    setForm({ semester_id: semesters.find(s => s.is_current)?.id ?? semesters[0]?.id ?? "", subject_id: subjects[0]?.id ?? "", group_id: groups[0]?.id ?? "", examiner_id: teachers[0]?.user_id ?? user?.id ?? "", classroom_id: "", exam_date: "", duration_minutes: 90, session: "regular", notes: "" });
    setOpen(true);
  };
  const openEdit = (e: Exam) => {
    setEditing(e);
    setForm({ semester_id: e.semester_id, subject_id: e.subject_id, group_id: e.group_id, examiner_id: e.examiner_id, classroom_id: e.classroom_id ?? "", exam_date: e.exam_date.slice(0, 16), duration_minutes: e.duration_minutes, session: e.session, notes: e.notes ?? "" });
    setOpen(true);
  };
  const duplicate = (e: Exam) => {
    setEditing(null);
    setForm({ semester_id: e.semester_id, subject_id: e.subject_id, group_id: e.group_id, examiner_id: e.examiner_id, classroom_id: e.classroom_id ?? "", exam_date: "", duration_minutes: e.duration_minutes, session: e.session, notes: e.notes ?? "" });
    setOpen(true);
  };
  const save = async () => {
    if (!form.subject_id || !form.group_id || !form.examiner_id || !form.exam_date) return toast.error(t("common.required"));
    const payload = { ...form, classroom_id: form.classroom_id || null, exam_date: new Date(form.exam_date).toISOString(), notes: form.notes || null };
    const { data, error } = editing
      ? await supabase.from("exams").update(payload).eq("id", editing.id).select("id").single()
      : await supabase.from("exams").insert(payload).select("id").single();
    if (error) return toast.error(error.message);
    await logAudit({ action: editing ? "exam.updated" : "exam.created", resource_type: "exams", resource_id: data?.id, details: payload, user_id: user?.id });
    setOpen(false); toast.success(t("common.success")); void load();
  };
  const remove = async (e: Exam) => {
    if (!(await confirmDialog(t("common.delete") + "?"))) return;
    const { error } = await supabase.from("exams").delete().eq("id", e.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "exam.deleted", resource_type: "exams", resource_id: e.id, user_id: user?.id });
    setSelectedIds(prev => { const s = new Set(prev); s.delete(e.id); return s; });
    void load();
  };
  const togglePublish = async (e: Exam) => {
    const { error } = await supabase.from("exams").update({ is_published: !e.is_published }).eq("id", e.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: e.is_published ? "exam.unpublished" : "exam.published", resource_type: "exams", resource_id: e.id, user_id: user?.id });
    void load();
  };

  /* ── Bulk actions ── */
  const bulkPublish = async (publish: boolean) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    const { error } = await supabase.from("exams").update({ is_published: publish }).in("id", ids);
    if (error) return toast.error(error.message);
    await logAudit({ action: publish ? "exam.bulk_published" : "exam.bulk_unpublished", resource_type: "exams", details: { ids }, user_id: user?.id });
    toast.success(`${ids.length} имтиҳон ${publish ? "нашр шуд" : "лоиҳа шуд"}`);
    setSelectedIds(new Set()); void load();
  };
  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!(await confirmDialog(`${ids.length} имтиҳонро нест кунам?`))) return;
    const { error } = await supabase.from("exams").delete().in("id", ids);
    if (error) return toast.error(error.message);
    await logAudit({ action: "exam.bulk_deleted", resource_type: "exams", details: { ids }, user_id: user?.id });
    setSelectedIds(new Set()); void load();
  };

  /* ── Results ── */
  const openResults = async (e: Exam) => {
    setActiveExam(e); setResultsLoading(true); setStudents([]); setResults({});
    const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number, faculty_id").eq("group_id", e.group_id).is("deleted_at", null);
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const studentIds = (studs ?? []).map((s: any) => s.id);
    const [profs, rs, nbs, rScores] = await Promise.all([
      userIds.length ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds) : { data: [] },
      supabase.from("exam_results").select("*").eq("exam_id", e.id),
      supabase.from("nb_records").select("*").in("student_id", studentIds).eq("semester_id", e.semester_id),
      supabase.from("risk_scores").select("*").in("student_id", studentIds).eq("semester_id", e.semester_id),
    ]);
    const merged = (studs ?? []).map((s: any) => {
      const p    = (profs.data ?? []).find((p: any) => p.user_id === s.user_id);
      const nb   = (nbs.data  ?? []).find((n: any) => n.student_id === s.id);
      const risk = (rScores.data ?? []).find((r: any) => r.student_id === s.id);
      return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name, isAdmitted: (nb ? Number(nb.attendance_pct) > 50 : true) && (risk ? risk.risk_level !== "critical" : true) };
    });
    merged.sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged as any);
    const map: Record<string, { score: string; absent: boolean; reason: string }> = {};
    (rs.data ?? []).forEach((r: any) => { map[r.student_id] = { score: r.score !== null ? String(r.score) : "", absent: r.is_absent, reason: r.absent_reason ?? "" }; });
    setResults(map); setResultsLoading(false);
  };
  const saveResults = async () => {
    if (!activeExam) return;
    setSavingRes(true);
    const rows = students.filter(s => results[s.id] && (results[s.id].score !== "" || results[s.id].absent)).map(s => ({ exam_id: activeExam.id, student_id: s.id, score: results[s.id].absent ? null : (results[s.id].score === "" ? null : Number(results[s.id].score)), is_absent: results[s.id].absent, absent_reason: results[s.id].absent ? (results[s.id].reason || null) : null }));
    if (rows.length) {
      const { error } = await supabase.from("exam_results").upsert(rows, { onConflict: "exam_id,student_id" });
      if (error) { setSavingRes(false); return toast.error(error.message); }
      await logAudit({ action: "exam.results_saved", resource_type: "exam_results", resource_id: activeExam.id, details: { count: rows.length }, user_id: user?.id });
    }
    setSavingRes(false); toast.success(t("common.success"));
  };

  /* ════════════════ RESULTS EDITOR VIEW (unchanged look) ════════════════ */
  if (activeExam) {
    const filledCount = students.filter(s => results[s.id]?.score || results[s.id]?.absent).length;
    return (
      <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>
        <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-start gap-4">
            <div className="h-11 w-11 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(221 83% 53% / 0.1)", border: "1px solid hsl(221 83% 53% / 0.2)" }}>
              <ClipboardList style={{ width: 20, height: 20, color: "hsl(221 83% 53%)" }} />
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.15em]" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷаи имтиҳон</p>
              <h1 className="text-[18px] font-black leading-tight" style={{ color: "hsl(var(--foreground))" }}>{subjShort(activeExam.subject_id)}</h1>
              <div className="flex items-center gap-2 mt-1">
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: "hsl(262 83% 58% / 0.1)", color: "hsl(262 83% 46%)", border: "1px solid hsl(262 83% 58% / 0.2)" }}>
                  <Users style={{ width: 9, height: 9 }} />{groupName(activeExam.group_id)}
                </span>
                <span className="text-[10px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(activeExam.exam_date).toLocaleDateString("tg-TJ")}</span>
                <span className="text-[10px] font-bold" style={{ color: "hsl(var(--muted-foreground))" }}>{filledCount}/{students.length} пур шуд</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={() => { setActiveExam(null); setStudents([]); setResults({}); }}
              className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold"
              style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}>
              <ChevronLeft style={{ width: 13, height: 13 }} />Ба рӯйхат
            </button>
            <button onClick={saveResults} disabled={savingRes}
              className="flex items-center gap-1.5 h-8 px-4 rounded-xl text-[12px] font-bold disabled:opacity-50"
              style={{ background: "hsl(221 83% 53%)", color: "white" }}>
              <Save style={{ width: 13, height: 13 }} />{savingRes ? "Захира..." : "Захира"}
            </button>
          </div>
        </div>
        <div className="flex-1 px-4 md:px-7 py-5 overflow-y-auto">
          <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
            {resultsLoading ? (
              <div className="flex items-center justify-center py-20 gap-3" style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
                <div className="w-5 h-5 rounded-full border-2 animate-spin" style={{ borderColor: "hsl(var(--border))", borderTopColor: "hsl(221 83% 53%)" }} />
                <span className="text-[13px] font-semibold">Боргузорӣ...</span>
              </div>
            ) : students.length === 0 ? (
              <EmptyState icon={Users} text="Донишҷӯ ёфт нашуд" />
            ) : (
              <div className="overflow-x-auto">
                <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 700 }}>
                  <thead>
                    <tr style={{ background: "hsl(var(--card))", borderBottom: "2px solid hsl(var(--border))" }}>
                      {["Донишҷӯ", "Иҷозат", "Балл (0–100)", "Ғоиб", "Сабаб"].map((h, i) => (
                        <th key={i} style={{ padding: "10px 14px", textAlign: i === 0 ? "left" : "center", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", minWidth: i === 0 ? 240 : i === 4 ? 180 : 100 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s: any, idx) => {
                      const r = results[s.id] ?? { score: "", absent: false, reason: "" };
                      const admitted = s.isAdmitted !== false;
                      return (
                        <tr key={s.id} style={{ background: !admitted ? "hsl(0 84% 52% / 0.04)" : idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)", borderBottom: "1px solid hsl(var(--border)/0.4)" }}>
                          <td style={{ padding: "8px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <Avatar style={{ width: 30, height: 30, borderRadius: 10, flexShrink: 0 }}>
                                <AvatarFallback style={{ fontSize: 10, fontWeight: 800, borderRadius: 10, background: admitted ? "hsl(221 83% 53% / 0.1)" : "hsl(0 84% 52% / 0.1)", color: admitted ? "hsl(221 83% 53%)" : "hsl(0 84% 42%)" }}>{initials(s)}</AvatarFallback>
                              </Avatar>
                              <div>
                                <p style={{ fontSize: 12.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{s.last_name} {s.first_name}</p>
                                <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}>{s.student_id_number}</p>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "8px 14px", textAlign: "center" }}>
                            <span style={{ fontSize: 10, fontWeight: 800, padding: "3px 8px", borderRadius: 8, background: admitted ? "hsl(142 71% 45% / 0.12)" : "hsl(0 84% 52% / 0.12)", color: admitted ? "hsl(142 71% 34%)" : "hsl(0 84% 42%)" }}>
                              {admitted ? "Роҳ дода шуд" : "Рад шуд"}
                            </span>
                          </td>
                          <td style={{ padding: "6px 14px", textAlign: "center" }}>
                            <input type="number" min={0} max={100} step="0.5" disabled={r.absent || !admitted} value={r.score}
                              onChange={ev => setResults({ ...results, [s.id]: { ...r, score: ev.target.value } })}
                              style={{ width: 72, height: 30, textAlign: "center", borderRadius: 8, fontSize: 13, fontWeight: 700, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none", opacity: (r.absent || !admitted) ? 0.4 : 1 }}
                              onFocus={e => { e.target.style.borderColor = "hsl(221 83% 53%)"; }}
                              onBlur={e => { e.target.style.borderColor = "hsl(var(--border))"; }} />
                          </td>
                          <td style={{ padding: "8px 14px", textAlign: "center" }}>
                            <Checkbox checked={r.absent} disabled={!admitted} onCheckedChange={v => setResults({ ...results, [s.id]: { ...r, absent: v === true } })} />
                          </td>
                          <td style={{ padding: "6px 14px" }}>
                            <input disabled={!r.absent || !admitted} value={r.reason}
                              onChange={ev => setResults({ ...results, [s.id]: { ...r, reason: ev.target.value } })}
                              placeholder="Сабаб..."
                              style={{ width: "100%", height: 30, padding: "0 10px", borderRadius: 8, fontSize: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none", opacity: (!r.absent || !admitted) ? 0.4 : 1 }}
                              onFocus={e => { e.target.style.borderColor = "hsl(221 83% 53%)"; }}
                              onBlur={e => { e.target.style.borderColor = "hsl(var(--border))"; }} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ════════════════ EXAM CONTROL CENTER ════════════════ */
  const allPageSelected = paginated.length > 0 && paginated.every(e => selectedIds.has(e.id));
  const someSelected = selectedIds.size > 0;

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>

      {/* ── Command Header ── */}
      <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4 flex-wrap"
        style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.15em] mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Академик назорат
          </p>
          <h1 className="text-[22px] font-black leading-tight" style={{ color: "hsl(var(--foreground))" }}>
            Exam Control Center
          </h1>
          {/* Status chips */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <StatusChip label="Нашр" value={kpi.published} total={kpi.total} color="hsl(142 71% 34%)" bg="hsl(142 71% 45% / 0.10)" />
            <StatusChip label="Оянда"  value={kpi.upcoming}  total={kpi.total} color="hsl(221 83% 53%)" bg="hsl(221 83% 53% / 0.10)" />
            <StatusChip label="Лоиҳа"  value={kpi.draft}     total={kpi.total} color="hsl(var(--muted-foreground))" bg="hsl(var(--muted)/0.5)" />
            {kpi.conflicts > 0 && (
              <StatusChip label="Мушкил" value={kpi.conflicts} total={kpi.total} color="hsl(0 84% 42%)" bg="hsl(0 84% 52% / 0.10)" />
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setShowFilters(v => !v)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12px] font-bold relative"
            style={{ border: `1px solid ${activeFilters > 0 ? "hsl(221 83% 53% / 0.4)" : "hsl(var(--border))"}`, background: activeFilters > 0 ? "hsl(221 83% 53% / 0.08)" : "hsl(var(--card))", color: activeFilters > 0 ? "hsl(221 83% 53%)" : "hsl(var(--foreground))" }}>
            <SlidersHorizontal style={{ width: 12, height: 12 }} />
            Филтрҳо
            {activeFilters > 0 && (
              <span style={{ width: 16, height: 16, borderRadius: "50%", background: "hsl(221 83% 53%)", color: "white", fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {activeFilters}
              </span>
            )}
          </button>
          {canManage && (
            <button onClick={openCreate}
              className="flex items-center gap-1.5 h-8 px-4 rounded-xl text-[12px] font-bold"
              style={{ background: "hsl(221 83% 53%)", color: "white" }}>
              <Plus style={{ width: 13, height: 13 }} />Имтиҳони нав
            </button>
          )}
        </div>
      </div>

      {/* ── Filter panel (expandable) ── */}
      {showFilters && (
        <div className="flex-shrink-0 px-4 md:px-7 py-4 flex items-center gap-3 flex-wrap"
          style={{ background: "hsl(var(--card)/0.6)", borderBottom: "1px solid hsl(var(--border))" }}>
          <FilterSelect label="Семестр"  value={filterSemester} onChange={v => { setFilterSemester(v); setPage(1); }}>
            <SelectItem value="all" className="text-xs">{isTeacherView ? "Семестри ҷорӣ ва гузашта" : "Ҳама семестрҳо"}</SelectItem>
            {semesters.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>)}
          </FilterSelect>
          <FilterSelect label="Фан" value={filterSubject} onChange={v => { setFilterSubject(v); setPage(1); }}>
            <SelectItem value="all" className="text-xs">{isTeacherView ? "Ҳама фанҳои ман" : "Ҳама фанҳо"}</SelectItem>
            {visibleSubjects.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}</SelectItem>)}
          </FilterSelect>
          <FilterSelect label="Гурӯҳ" value={filterGroup} onChange={v => { setFilterGroup(v); setPage(1); }}>
            <SelectItem value="all" className="text-xs">{isTeacherView ? "Ҳама гурӯҳҳои ман" : "Ҳама гурӯҳҳо"}</SelectItem>
            {visibleGroups.map(g => <SelectItem key={g.id} value={g.id} className="text-xs">{g.name}</SelectItem>)}
          </FilterSelect>
          <FilterSelect label="Навъ" value={filterSession} onChange={v => { setFilterSession(v); setPage(1); }}>
            <SelectItem value="all" className="text-xs">Ҳама навъҳо</SelectItem>
            {EXAM_SESSIONS.map(s => <SelectItem key={s} value={s} className="text-xs">{labels.examSession(s)}</SelectItem>)}
          </FilterSelect>
          <FilterSelect label="Омӯзгор" value={filterTeacher} onChange={v => { setFilterTeacher(v); setPage(1); }}>
            <SelectItem value="all" className="text-xs">Ҳама омӯзгорон</SelectItem>
            {teachers.map(t => <SelectItem key={t.user_id} value={t.user_id} className="text-xs">{t.last_name} {t.first_name}</SelectItem>)}
          </FilterSelect>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="date" value={filterDateFrom} onChange={e => { setFilterDateFrom(e.target.value); setPage(1); }}
              style={{ height: 30, padding: "0 8px", borderRadius: 8, fontSize: 11, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none" }} />
            <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>—</span>
            <input type="date" value={filterDateTo} onChange={e => { setFilterDateTo(e.target.value); setPage(1); }}
              style={{ height: 30, padding: "0 8px", borderRadius: 8, fontSize: 11, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none" }} />
          </div>
          {activeFilters > 0 && (
            <button onClick={resetFilters}
              className="flex items-center gap-1 h-7 px-3 rounded-lg text-[11px] font-bold"
              style={{ border: "1px solid hsl(0 84% 52% / 0.3)", background: "hsl(0 84% 52% / 0.08)", color: "hsl(0 84% 42%)" }}>
              <X style={{ width: 11, height: 11 }} />Тоза
            </button>
          )}
        </div>
      )}

      {/* ── Tabs ── */}
      <div className="flex-shrink-0 px-4 md:px-7 flex items-center gap-1 pt-3 pb-0"
        style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        {TABS.map(tb => (
          <button key={tb.key} onClick={() => { setTab(tb.key); setPage(1); setSelectedIds(new Set()); }}
            className="flex items-center gap-1.5 px-3 pb-2.5 pt-1 text-[12px] font-bold transition-colors relative"
            style={{ color: tab === tb.key ? (tb.color ?? "hsl(221 83% 53%)") : "hsl(var(--muted-foreground))", borderBottom: tab === tb.key ? `2px solid ${tb.color ?? "hsl(221 83% 53%)"}` : "2px solid transparent", marginBottom: -1 }}>
            {tb.label}
            <span style={{ fontSize: 10, fontWeight: 900, padding: "1px 5px", borderRadius: 6, background: tab === tb.key ? (tb.color ? `${tb.color}20` : "hsl(221 83% 53% / 0.12)") : "hsl(var(--muted)/0.5)", color: tab === tb.key ? (tb.color ?? "hsl(221 83% 53%)") : "hsl(var(--muted-foreground))" }}>
              {tb.count}
            </span>
            {tb.key === "conflicts" && tb.count > 0 && (
              <span style={{ position: "absolute", top: 0, right: 0, width: 6, height: 6, borderRadius: "50%", background: "hsl(0 84% 52%)" }} />
            )}
          </button>
        ))}
      </div>

      {/* ── Search bar ── */}
      <div className="flex-shrink-0 px-4 md:px-7 py-2.5 flex items-center gap-3"
        style={{ background: "hsl(var(--card)/0.5)", borderBottom: "1px solid hsl(var(--border))" }}>
        <Search style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
        <input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Ҷустуҷӯ бо фан, гурӯҳ, омӯзгор..."
          className="flex-1 bg-transparent outline-none text-[12px]"
          style={{ color: "hsl(var(--foreground))" }} />
        <span style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>
          {processed.length} / {exams.length}
        </span>
      </div>

      {/* ── Bulk action bar ── */}
      {someSelected && (
        <div className="flex-shrink-0 px-4 md:px-7 py-2 flex items-center gap-3 flex-wrap"
          style={{ background: "hsl(221 83% 53% / 0.06)", borderBottom: "1px solid hsl(221 83% 53% / 0.2)" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "hsl(221 83% 53%)" }}>
            {selectedIds.size} танлаб гирифта шуд
          </span>
          <div style={{ flex: 1 }} />
          <button onClick={() => bulkPublish(true)}
            className="flex items-center gap-1.5 h-7 px-3 rounded-lg text-[11px] font-bold"
            style={{ border: "1px solid hsl(142 71% 45% / 0.3)", background: "hsl(142 71% 45% / 0.08)", color: "hsl(142 71% 34%)" }}>
            <Send style={{ width: 11, height: 11 }} />Нашр
          </button>
          <button onClick={() => bulkPublish(false)}
            className="flex items-center gap-1.5 h-7 px-3 rounded-lg text-[11px] font-bold"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
            <Archive style={{ width: 11, height: 11 }} />Лоиҳа
          </button>
          <button onClick={bulkDelete}
            className="flex items-center gap-1.5 h-7 px-3 rounded-lg text-[11px] font-bold"
            style={{ border: "1px solid hsl(0 84% 52% / 0.3)", background: "hsl(0 84% 52% / 0.08)", color: "hsl(0 84% 42%)" }}>
            <Trash2 style={{ width: 11, height: 11 }} />Нест
          </button>
          <button onClick={() => setSelectedIds(new Set())}
            className="h-7 px-2 rounded-lg"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <X style={{ width: 13, height: 13 }} />
          </button>
        </div>
      )}

      {/* ── Table ── */}
      <div className="flex-1 overflow-y-auto" style={{ background: "hsl(var(--background))" }}>
        {loading ? (
          <div className="flex items-center justify-center py-24 gap-3" style={{ color: "hsl(var(--muted-foreground))" }}>
            <div className="w-6 h-6 rounded-full border-2 animate-spin" style={{ borderColor: "hsl(var(--border))", borderTopColor: "hsl(221 83% 53%)" }} />
            <span className="text-[13px] font-semibold">Боргузорӣ...</span>
          </div>
        ) : processed.length === 0 ? (
          <EmptyState icon={ClipboardList} text={search || activeFilters > 0 ? "Имтиҳон ёфт нашуд" : "Имтиҳон нест"} sub={search || activeFilters > 0 ? "Филтр ё ҷустуҷӯро тағйир диҳед" : "Барои илова кардани имтиҳон «+ Имтиҳони нав» -ро пахш кунед"} />
        ) : (
          <table style={{ borderCollapse: "collapse", width: "100%", tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: 40 }} />
              <col style={{ width: "28%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "16%" }} />
            </colgroup>
            <thead>
              <tr style={{ background: "hsl(var(--card))", borderBottom: "2px solid hsl(var(--border))", position: "sticky", top: 0, zIndex: 10 }}>
                {/* Checkbox header */}
                <th style={{ padding: "10px 0 10px 14px" }}>
                  <Checkbox
                    checked={allPageSelected}
                    onCheckedChange={v => {
                      if (v) setSelectedIds(prev => new Set([...prev, ...paginated.map(e => e.id)]));
                      else setSelectedIds(prev => { const s = new Set(prev); paginated.forEach(e => s.delete(e.id)); return s; });
                    }}
                  />
                </th>
                {[
                  { label: "Фан",           field: "subject"  as SortField },
                  { label: "Гурӯҳ",         field: "group"    as SortField },
                  { label: "Омӯзгор",       field: null },
                  { label: "Навъ",           field: "session"  as SortField },
                  { label: "Ҳолат",         field: null },
                  { label: "Сана",           field: "exam_date" as SortField },
                  { label: "Амалҳо",        field: null },
                ].map((col, i) => (
                  <th key={i}
                    style={{ padding: "10px 10px 10px 12px", textAlign: i === 6 ? "right" : "left", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: col.field === sortField ? "hsl(221 83% 53%)" : "hsl(var(--muted-foreground))", cursor: col.field ? "pointer" : "default", userSelect: "none", whiteSpace: "nowrap" }}
                    onClick={() => col.field && toggleSort(col.field)}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      {col.label}
                      {col.field && (
                        sortField === col.field
                          ? (sortDir === "asc" ? <ChevronUp style={{ width: 11, height: 11 }} /> : <ChevronDown style={{ width: 11, height: 11 }} />)
                          : <ChevronDown style={{ width: 11, height: 11, opacity: 0.3 }} />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginated.map((e, idx) => {
                const scfg = SESSION_CFG[e.session] ?? SESSION_CFG.regular;
                const examDate = new Date(e.exam_date);
                const isPast = examDate < new Date();
                const isConflict = conflictIds.has(e.id);
                const isSelected = selectedIds.has(e.id);

                return (
                  <tr key={e.id}
                    style={{
                      background: isSelected
                        ? "hsl(221 83% 53% / 0.06)"
                        : isConflict
                          ? "hsl(0 84% 52% / 0.03)"
                          : idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)",
                      borderBottom: "1px solid hsl(var(--border)/0.4)",
                      borderLeft: isConflict ? "3px solid hsl(0 84% 52% / 0.5)" : isSelected ? "3px solid hsl(221 83% 53% / 0.5)" : "3px solid transparent",
                      transition: "background 0.12s",
                    }}
                    onMouseEnter={ev => { if (!isSelected) ev.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={ev => { ev.currentTarget.style.background = isSelected ? "hsl(221 83% 53% / 0.06)" : isConflict ? "hsl(0 84% 52% / 0.03)" : idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)"; }}>

                    {/* Checkbox */}
                    <td style={{ padding: "10px 0 10px 14px" }} onClick={ev => ev.stopPropagation()}>
                      <Checkbox checked={isSelected}
                        onCheckedChange={v => setSelectedIds(prev => { const s = new Set(prev); v ? s.add(e.id) : s.delete(e.id); return s; })} />
                    </td>

                    {/* Subject */}
                    <td style={{ padding: "10px 10px 10px 12px", cursor: "pointer" }} onClick={() => openResults(e)}>
                      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                        <div style={{ width: 30, height: 30, borderRadius: 9, background: scfg.bg, border: `1px solid ${scfg.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <BookOpen style={{ width: 13, height: 13, color: scfg.color }} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontSize: 12.5, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {subjShort(e.subject_id)}
                          </p>
                          <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>
                            {subjects.find(s => s.id === e.subject_id)?.code ?? ""}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Group */}
                    <td style={{ padding: "10px 10px 10px 12px" }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{groupName(e.group_id)}</span>
                    </td>

                    {/* Teacher */}
                    <td style={{ padding: "10px 10px 10px 12px" }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: "hsl(var(--muted-foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                        {teacherName(e.examiner_id)}
                      </span>
                    </td>

                    {/* Session */}
                    <td style={{ padding: "10px 10px 10px 12px" }}>
                      <span style={{ fontSize: 10, fontWeight: 800, padding: "3px 7px", borderRadius: 7, background: scfg.bg, color: scfg.color, whiteSpace: "nowrap" }}>
                        {labels.examSession(e.session)}
                      </span>
                    </td>

                    {/* Status */}
                    <td style={{ padding: "10px 10px 10px 12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 7, background: e.is_published ? "hsl(142 71% 45% / 0.12)" : "hsl(var(--muted)/0.5)", color: e.is_published ? "hsl(142 71% 34%)" : "hsl(var(--muted-foreground))", display: "inline-block" }}>
                          {e.is_published ? "Нашр" : "Лоиҳа"}
                        </span>
                        {isConflict && (
                          <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 6px", borderRadius: 6, background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 42%)", display: "inline-flex", alignItems: "center", gap: 3 }}>
                            <AlertTriangle style={{ width: 8, height: 8 }} />Мушкил
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Date */}
                    <td style={{ padding: "10px 10px 10px 12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <Calendar style={{ width: 11, height: 11, color: isPast ? "hsl(var(--muted-foreground))" : "hsl(221 83% 53%)", flexShrink: 0 }} />
                        <div>
                          <p style={{ fontSize: 12, fontWeight: 700, color: isPast ? "hsl(var(--muted-foreground))" : "hsl(var(--foreground))", fontFamily: "monospace" }}>
                            {examDate.toLocaleDateString("ru-RU")}
                          </p>
                          <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                            {examDate.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} · {e.duration_minutes} дақ
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: "10px 14px 10px 10px", textAlign: "right" }} onClick={ev => ev.stopPropagation()}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 2 }}>
                        <ABtn onClick={() => openResults(e)} title="Натиҷаҳо" color="hsl(221 83% 53%)"><Eye style={{ width: 12, height: 12 }} /></ABtn>
                        {canManage && (<>
                          <ABtn onClick={() => togglePublish(e)} title={e.is_published ? "Бекор кардан" : "Нашр кардан"} color="hsl(142 71% 34%)"><Send style={{ width: 12, height: 12 }} /></ABtn>
                          <ABtn onClick={() => openEdit(e)} title="Таҳрир" color="hsl(262 83% 46%)"><Pencil style={{ width: 12, height: 12 }} /></ABtn>
                          <ABtn onClick={() => duplicate(e)} title="Нусха" color="hsl(38 92% 32%)"><Copy style={{ width: 12, height: 12 }} /></ABtn>
                          <ABtn onClick={() => remove(e)} title="Нест кардан" color="hsl(0 84% 42%)"><Trash2 style={{ width: 12, height: 12 }} /></ABtn>
                        </>)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Pagination ── */}
      {!loading && totalPages > 1 && (
        <div className="flex-shrink-0 px-4 md:px-7 py-3 flex items-center justify-between flex-wrap gap-2"
          style={{ borderTop: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.5)" }}>
          <span style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", fontWeight: 600 }}>
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, processed.length)} / {processed.length}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <PageBtn disabled={page === 1} onClick={() => setPage(p => p - 1)}><ChevronLeft style={{ width: 13, height: 13 }} /></PageBtn>
            {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
              const p = totalPages <= 7 ? i + 1 : page <= 4 ? i + 1 : page >= totalPages - 3 ? totalPages - 6 + i : page - 3 + i;
              return (
                <PageBtn key={p} active={p === page} onClick={() => setPage(p)}>
                  {p}
                </PageBtn>
              );
            })}
            <PageBtn disabled={page === totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight style={{ width: 13, height: 13 }} /></PageBtn>
          </div>
        </div>
      )}

      {/* ── Create / Edit dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[600px] [&>button]:hidden p-0 overflow-hidden" style={{ borderRadius: 20, border: "1px solid hsl(var(--border))" }}>
          <div className="px-6 pt-5 pb-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <DialogTitle className="text-[16px] font-black" style={{ color: "hsl(var(--foreground))" }}>
              {editing ? "Имтиҳонро таҳрир кун" : "Имтиҳони нав"}
            </DialogTitle>
            <DialogDescription className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Маълумоти имтиҳонро ворид кунед
            </DialogDescription>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FF label="Семестр *">
                <Select value={form.semester_id} onValueChange={v => setForm({ ...form, semester_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{semesters.map(s => <SelectItem key={s.id} value={s.id}>{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>)}</SelectContent>
                </Select>
              </FF>
              <FF label="Навъ *">
                <Select value={form.session} onValueChange={v => setForm({ ...form, session: v as ExamSession })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{EXAM_SESSIONS.map(s => <SelectItem key={s} value={s}>{labels.examSession(s)}</SelectItem>)}</SelectContent>
                </Select>
              </FF>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FF label="Фан *">
                <Select value={form.subject_id} onValueChange={v => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{subjects.map(s => <SelectItem key={s.id} value={s.id}>{s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </FF>
              <FF label="Гурӯҳ *">
                <Select value={form.group_id} onValueChange={v => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </FF>
            </div>
            <FF label="Омӯзгор *">
              <Select value={form.examiner_id} onValueChange={v => setForm({ ...form, examiner_id: v })}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{teachers.map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.last_name} {t.first_name}</SelectItem>)}</SelectContent>
              </Select>
            </FF>
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2">
                <FF label="Сана ва вақт *">
                  <input type="datetime-local" value={form.exam_date} onChange={e => setForm({ ...form, exam_date: e.target.value })}
                    style={{ height: 36, width: "100%", padding: "0 10px", borderRadius: 8, fontSize: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none" }} />
                </FF>
              </div>
              <FF label="Давомнокӣ (дақ)">
                <input type="number" min={15} value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: Number(e.target.value) })}
                  style={{ height: 36, width: "100%", padding: "0 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none", textAlign: "center" }} />
              </FF>
            </div>
          </div>
          <DialogFooter className="px-6 pb-5 flex items-center justify-end gap-2">
            <button onClick={() => setOpen(false)}
              className="h-8 px-4 rounded-xl text-[12px] font-bold"
              style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}>
              Бекор
            </button>
            <button onClick={save}
              className="h-8 px-5 rounded-xl text-[12px] font-bold"
              style={{ background: "hsl(221 83% 53%)", color: "white" }}>
              Захира
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Helpers ── */
function StatusChip({ label, value, total, color, bg }: { label: string; value: number; total: number; color: string; bg: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 8, background: bg, fontSize: 11, fontWeight: 700, color }}>
      {value} {label} <span style={{ fontWeight: 500, opacity: 0.7 }}>({pct}%)</span>
    </span>
  );
}

function ABtn({ onClick, title, color, children }: { onClick: () => void; title: string; color: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={title}
      style={{ width: 26, height: 26, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", color, background: "transparent", cursor: "pointer" }}
      onMouseEnter={e => (e.currentTarget.style.background = `${color}18`)}
      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
      {children}
    </button>
  );
}

function FF({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</Label>
      {children}
    </div>
  );
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div style={{ minWidth: 140 }}>
      <p style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 3 }}>{label}</p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-[30px] rounded-lg text-[11px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

function PageBtn({ onClick, disabled, active, children }: { onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ width: 28, height: 28, borderRadius: 8, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.4 : 1, background: active ? "hsl(221 83% 53%)" : "hsl(var(--card))", color: active ? "white" : "hsl(var(--foreground))", border: `1px solid ${active ? "hsl(221 83% 53%)" : "hsl(var(--border))"}`, transition: "all 0.15s" }}>
      {children}
    </button>
  );
}

function EmptyState({ icon: Icon, text, sub }: { icon: any; text: string; sub?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 20px", gap: 12 }}>
      <div style={{ width: 56, height: 56, borderRadius: 18, background: "hsl(221 83% 53% / 0.08)", border: "1px solid hsl(221 83% 53% / 0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon style={{ width: 24, height: 24, color: "hsl(221 83% 53%)" }} />
      </div>
      <p style={{ fontSize: 14, fontWeight: 700, color: "hsl(var(--foreground))" }}>{text}</p>
      {sub && <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))", textAlign: "center" }}>{sub}</p>}
    </div>
  );
}
