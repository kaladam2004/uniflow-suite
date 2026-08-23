import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import {
  Award, Plus, Edit, Trash2, Search, CalendarDays,
  Clock, Loader2, CheckCircle, Eye, EyeOff, Users,
  BookOpen, MapPin, User, GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { useTranslation } from "react-i18next";

const STATUS_META: Record<string, { color: string; bg: string }> = {
  draft: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
  scheduled: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  in_progress: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  finished: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  cancelled: { color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
};

const SESSION_META: Record<string, { color: string; bg: string }> = {
  regular: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  retake1: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  retake2: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  commission: { color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
};

const EMPTY_FORM = {
  subject_id: "", group_id: "", exam_date: "", session: "regular",
  status: "draft", duration_minutes: "60", examiner_id: "",
  classroom_id: "", notes: "", is_published: false,
};

export default function HodExamsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();

  const SESSION_LABEL: Record<string, string> = {
    regular: t('hodExams.sessionRegular'),
    retake1: t('hodExams.sessionRetake1'),
    retake2: t('hodExams.sessionRetake2'),
    commission: t('hodExams.sessionCommission'),
  };
  const STATUS_LABEL: Record<string, string> = {
    draft: t('hodExams.statusDraft'),
    scheduled: t('hodExams.statusScheduled'),
    in_progress: t('hodExams.statusInProgress'),
    finished: t('hodExams.statusFinished'),
    cancelled: t('hodExams.statusCancelled'),
  };
  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState<"all" | "past" | "upcoming">("all");
  const [open, setOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [selectedExam, setSelectedExam] = useState<any | null>(null);

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-exams", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("department_id, faculty_id")
        .eq("user_id", user!.id)
        .eq("role", "head_of_department")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  const deptId = headRole?.department_id;
  const facId = headRole?.faculty_id;

  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-exams-subjects", deptId],
    enabled: !!deptId,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects").select("id, name_tg, code")
        .eq("department_id", deptId!).is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const subjectIds = (subjects as any[]).map((s) => s.id);

  const { data: groups = [] } = useQuery({
    queryKey: ["hod-exams-groups", facId],
    enabled: !!facId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups").select("id, name, course")
        .eq("faculty_id", facId!).is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-exams-teachers", deptId],
    enabled: !!deptId,
    queryFn: async () => {
      const { data: tp } = await supabase
        .from("teacher_profiles").select("user_id")
        .eq("department_id", deptId!).is("deleted_at", null);
      const ids = (tp ?? []).map((t: any) => t.user_id).filter(Boolean);
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles")
        .select("user_id, first_name, last_name").in("user_id", ids);
      return (data ?? []).sort((a: any, b: any) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    },
  });

  const { data: classrooms = [] } = useQuery({
    queryKey: ["all-classrooms"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms")
        .select("id, name, building, number")
        .is("deleted_at", null).eq("is_active", true).order("building");
      return data ?? [];
    },
  });

  // Current academic year's semesters — exams are scoped to "this year" by
  // default, matching how a HOD actually thinks about the exam calendar.
  const { data: currentYearSemesterIds = [] } = useQuery({
    queryKey: ["current-academic-year-semesters"],
    queryFn: async () => {
      const { data: year } = await supabase.from("academic_years").select("id").eq("is_current", true).maybeSingle();
      if (!year) return [];
      const { data: sems } = await supabase.from("semesters").select("id").eq("academic_year_id", year.id);
      return (sems ?? []).map((s) => s.id);
    },
  });

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["hod-exams-list", subjectIds.length, currentYearSemesterIds.join(",")],
    enabled: subjectIds.length > 0 && currentYearSemesterIds.length > 0,
    queryFn: async () => {
      // examiner_id has no declared FK to profiles, so it can't be embedded
      // in the select — resolved as a separate query below instead.
      const { data } = await supabase
        .from("exams")
        .select("id, exam_date, session, status, duration_minutes, is_published, notes, subject_id, group_id, examiner_id, classroom_id, subject:subjects(name_tg, code), group:groups(name), classroom:classrooms(name, building, number)")
        .in("subject_id", subjectIds)
        .in("semester_id", currentYearSemesterIds)
        .order("exam_date", { ascending: false });
      const rows = data ?? [];

      const examinerIds = [...new Set(rows.map((r: any) => r.examiner_id).filter(Boolean))];
      const examinerMap = new Map<string, { first_name: string; last_name: string }>();
      if (examinerIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", examinerIds);
        (profs ?? []).forEach((p) => examinerMap.set(p.user_id, { first_name: p.first_name ?? "", last_name: p.last_name ?? "" }));
      }

      return rows.map((r: any) => ({ ...r, examiner: r.examiner_id ? (examinerMap.get(r.examiner_id) ?? null) : null }));
    },
  });

  const filtered = useMemo(() => {
    const now = new Date();
    return (exams as any[]).filter((e) => {
      if (timeFilter === "past" && new Date(e.exam_date) >= now) return false;
      if (timeFilter === "upcoming" && new Date(e.exam_date) < now) return false;
      if (sessionFilter !== "all" && e.session !== sessionFilter) return false;
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      const q = search.toLowerCase();
      if (q) {
        const subName = (e.subject?.name_tg ?? "").toLowerCase();
        const grpName = (e.group?.name ?? "").toLowerCase();
        if (!subName.includes(q) && !grpName.includes(q)) return false;
      }
      return true;
    });
  }, [exams, sessionFilter, statusFilter, timeFilter, search]);

  const stats = useMemo(() => {
    const arr = exams as any[];
    return {
      total: arr.length,
      upcoming: arr.filter((e) => new Date(e.exam_date) >= new Date()).length,
      published: arr.filter((e) => e.is_published).length,
      finished: arr.filter((e) => e.status === "finished").length,
    };
  }, [exams]);

  const handleAdd = () => {
    setEditingExam(null);
    setForm({ ...EMPTY_FORM });
    setOpen(true);
  };

  const handleEdit = (e: any) => {
    setEditingExam(e);
    setForm({
      subject_id: e.subject_id ?? "",
      group_id: e.group_id ?? "",
      exam_date: e.exam_date ? e.exam_date.slice(0, 16) : "",
      session: e.session ?? "regular",
      status: e.status ?? "draft",
      duration_minutes: e.duration_minutes?.toString() ?? "60",
      examiner_id: e.examiner_id ?? "",
      classroom_id: e.classroom_id ?? "",
      notes: e.notes ?? "",
      is_published: e.is_published ?? false,
    });
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog(t('hodExams.confirmDelete')))) return;
    try {
      const { error } = await supabase.from("exams")
        .update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
      toast.success(t('hodExams.deleted'));
      qc.invalidateQueries({ queryKey: ["hod-exams-list"] });
    } catch (e: any) { toast.error(e.message); }
  };

  const togglePublish = async (exam: any) => {
    try {
      const { error } = await supabase.from("exams")
        .update({ is_published: !exam.is_published } as any).eq("id", exam.id);
      if (error) throw error;
      toast.success(exam.is_published ? t('hodExams.unpublished') : t('hodExams.publishedToast'));
      qc.invalidateQueries({ queryKey: ["hod-exams-list"] });
    } catch (e: any) { toast.error(e.message); }
  };

  const saveExam = async () => {
    if (!form.subject_id || !form.group_id || !form.exam_date) {
      toast.error(t('hodExams.errRequired'));
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        subject_id: form.subject_id,
        group_id: form.group_id,
        exam_date: form.exam_date,
        session: form.session,
        status: form.status,
        duration_minutes: parseInt(form.duration_minutes) || 60,
        examiner_id: form.examiner_id || null,
        classroom_id: form.classroom_id || null,
        notes: form.notes || null,
        is_published: form.is_published,
      };
      if (editingExam) {
        const { error } = await supabase.from("exams").update(payload).eq("id", editingExam.id);
        if (error) throw error;
        toast.success(t('hodExams.updated'));
      } else {
        const { error } = await supabase.from("exams").insert([payload]);
        if (error) throw error;
        toast.success(t('hodExams.created'));
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-exams-list"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  const selectedMeta = selectedExam ? (STATUS_META[selectedExam.status] ?? STATUS_META.draft) : null;

  return (
    <div className="space-y-5 w-full">

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodExams.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.subtitle')}</p>
        </div>
        <Button size="sm" onClick={handleAdd} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" />
          {t('hodExams.newBtn')}
        </Button>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: CalendarDays, label: t('hodExams.statTotal'), value: stats.total, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Clock, label: t('hodExams.statUpcoming'), value: stats.upcoming, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: Eye, label: t('hodExams.statPublished'), value: stats.published, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: GraduationCap, label: t('hodExams.statFinished'), value: stats.finished, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filters ────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 rounded-xl w-fit" style={{ background: "hsl(var(--muted)/0.5)" }}>
        {([
          { key: "all", label: "Ҳама" },
          { key: "past", label: "Гузашта" },
          { key: "upcoming", label: "Нагузашта" },
        ] as const).map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setTimeFilter(f.key)}
            className="px-3.5 h-8 rounded-lg text-[12px] font-semibold transition-colors"
            style={timeFilter === f.key
              ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
              : { color: "hsl(var(--muted-foreground))" }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input
            type="text"
            placeholder={t('hodExams.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
            style={{ color: "hsl(var(--foreground))" }}
          />
        </div>
        <Select value={sessionFilter} onValueChange={setSessionFilter}>
          <SelectTrigger className="h-9 w-[150px] rounded-lg text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('hodExams.allSessions')}</SelectItem>
            <SelectItem value="regular">{t('hodExams.sessionRegular')}</SelectItem>
            <SelectItem value="retake1">{t('hodExams.sessionRetake1')}</SelectItem>
            <SelectItem value="retake2">{t('hodExams.sessionRetake2')}</SelectItem>
            <SelectItem value="commission">{t('hodExams.sessionCommission')}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[150px] rounded-lg text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('hodExams.allStatuses')}</SelectItem>
            <SelectItem value="draft">{t('hodExams.statusDraft')}</SelectItem>
            <SelectItem value="scheduled">{t('hodExams.statusScheduled')}</SelectItem>
            <SelectItem value="in_progress">{t('hodExams.statusInProgress')}</SelectItem>
            <SelectItem value="finished">{t('hodExams.statusFinished')}</SelectItem>
            <SelectItem value="cancelled">{t('hodExams.statusCancelled')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── List ───────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('hodExams.listTitle', { count: filtered.length })}</h3>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Award className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodExams.noExams')}</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((e: any) => {
              const statusMeta = STATUS_META[e.status] ?? STATUS_META.draft;
              const sessionMeta = SESSION_META[e.session] ?? SESSION_META.regular;
              return (
                <div
                  key={e.id}
                  onClick={() => setSelectedExam(e)}
                  className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer"
                  onMouseEnter={(ev) => { ev.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(ev) => { ev.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: sessionMeta.bg, color: sessionMeta.color }}>
                    <CalendarDays className="h-4 w-4" />
                  </div>

                  <div className="flex-shrink-0 w-[86px]">
                    <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                      {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy") : "—"}
                    </p>
                    <p className="text-[10.5px] flex items-center gap-1 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-2.5 w-2.5" />
                      {e.exam_date ? format(new Date(e.exam_date), "HH:mm") : "—"}
                    </p>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{e.subject?.name_tg ?? "—"}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Users className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                      <span className="text-[11px] font-semibold truncate" style={{ color: "hsl(258 76% 50%)" }}>{e.group?.name ?? "—"}</span>
                    </div>
                  </div>

                  <div className="hidden md:block flex-shrink-0 w-[140px] text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {e.examiner ? `${e.examiner.last_name ?? ""} ${e.examiner.first_name ?? ""}`.trim() : "—"}
                  </div>

                  <span className="hidden sm:inline-flex flex-shrink-0 text-[9.5px] font-bold uppercase tracking-widest px-2 py-1 rounded-lg" style={{ background: sessionMeta.bg, color: sessionMeta.color }}>
                    {SESSION_LABEL[e.session] ?? e.session}
                  </span>

                  <div className="flex flex-col items-end gap-1 flex-shrink-0 w-[110px]">
                    <span className="text-[9.5px] font-bold uppercase tracking-widest px-2 py-1 rounded-lg" style={{ background: statusMeta.bg, color: statusMeta.color }}>
                      {STATUS_LABEL[e.status] ?? e.status}
                    </span>
                    {e.is_published && (
                      <span className="text-[9.5px] font-bold uppercase tracking-widest px-2 py-1 rounded-lg" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                        {t('hodExams.publishedBadge')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0" onClick={(ev) => ev.stopPropagation()}>
                    <Button
                      variant="ghost" size="icon"
                      onClick={() => togglePublish(e)}
                      className="h-8 w-8 rounded-lg"
                      title={e.is_published ? t('hodExams.unpublishTooltip') : t('hodExams.publishTooltip')}
                    >
                      {e.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(e)} className="h-8 w-8 rounded-lg">
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(e.id)} className="h-8 w-8 rounded-lg hover:text-rose-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Create / Edit Dialog ─────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                {editingExam ? <Edit className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />}
              </div>
              <DialogTitle className="text-[15px] font-bold">
                {editingExam ? t('hodExams.editTitle') : t('hodExams.newTitle')}
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelSubject')}</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue placeholder={t('hodExams.selectSubject')} />
                  </SelectTrigger>
                  <SelectContent>
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.code ? `[${s.code}] ` : ""}{s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelGroup')}</Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue placeholder={t('hodExams.selectGroup')} />
                  </SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name} ({t('hodExams.courseLabel', { n: g.course })})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelDateTime')}</Label>
                <Input
                  type="datetime-local"
                  value={form.exam_date}
                  onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelSession')}</Label>
                <Select value={form.session} onValueChange={(v) => setForm({ ...form, session: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="regular">{t('hodExams.sessionRegular')}</SelectItem>
                    <SelectItem value="retake1">{t('hodExams.sessionRetake1')}</SelectItem>
                    <SelectItem value="retake2">{t('hodExams.sessionRetake2')}</SelectItem>
                    <SelectItem value="commission">{t('hodExams.sessionCommission')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelStatus')}</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">{t('hodExams.statusDraft')}</SelectItem>
                    <SelectItem value="scheduled">{t('hodExams.statusScheduled')}</SelectItem>
                    <SelectItem value="in_progress">{t('hodExams.statusInProgress')}</SelectItem>
                    <SelectItem value="finished">{t('hodExams.statusFinished')}</SelectItem>
                    <SelectItem value="cancelled">{t('hodExams.statusCancelled')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelDuration')}</Label>
                <Input
                  type="number"
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                  min={10}
                  max={480}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelClassroom')}</Label>
                <Select value={form.classroom_id || "__none"} onValueChange={(v) => setForm({ ...form, classroom_id: v === "__none" ? "" : v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue placeholder={t('hodExams.noneOption')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">{t('hodExams.noneOption')}</SelectItem>
                    {(classrooms as any[]).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name ?? `${c.building}-${c.number}`}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelExaminer')}</Label>
                <Select value={form.examiner_id || "__none"} onValueChange={(v) => setForm({ ...form, examiner_id: v === "__none" ? "" : v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]">
                    <SelectValue placeholder={t('hodExams.noneOption')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">{t('hodExams.noneOption')}</SelectItem>
                    {(teachers as any[]).map((tc) => (
                      <SelectItem key={tc.user_id} value={tc.user_id}>
                        {tc.last_name} {tc.first_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelNotes')}</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                  placeholder={t('hodExams.notesPlaceholder')}
                />
              </div>

              <div className="col-span-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    onClick={() => setForm({ ...form, is_published: !form.is_published })}
                    className="w-10 h-6 rounded-full transition-colors flex items-center px-0.5"
                    style={{ background: form.is_published ? "hsl(160 68% 30%)" : "hsl(var(--muted))" }}
                  >
                    <div
                      className="w-5 h-5 rounded-full shadow transition-transform"
                      style={{ background: "hsl(var(--card))", transform: form.is_published ? "translateX(1rem)" : "translateX(0)" }}
                    />
                  </div>
                  <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {form.is_published ? t('hodExams.publishedHint') : t('hodExams.draftHint')}
                  </span>
                </label>
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">
              {t('hodExams.cancelBtn')}
            </Button>
            <Button onClick={saveExam} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              {t('hodExams.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Detail Sheet ──────────────────────────────────────── */}
      <Sheet open={!!selectedExam} onOpenChange={(o) => !o && setSelectedExam(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          {selectedExam && selectedMeta && (
            <>
              <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: selectedMeta.bg, color: selectedMeta.color }}>
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 text-left">
                    <SheetTitle className="text-[16px] font-bold text-left">{selectedExam.subject?.name_tg ?? "—"}</SheetTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-md" style={{ background: selectedMeta.bg, color: selectedMeta.color }}>
                        {STATUS_LABEL[selectedExam.status] ?? selectedExam.status}
                      </span>
                      {selectedExam.is_published && (
                        <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-md" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                          {t('hodExams.publishedBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>
                  <Users className="h-4 w-4" />{selectedExam.group?.name ?? "—"}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <CalendarDays className="h-3.5 w-3.5" />{t('hodExams.colDateTime')}
                    </div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>
                      {selectedExam.exam_date ? format(new Date(selectedExam.exam_date), "dd.MM.yyyy") : "—"}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-3.5 w-3.5" />{t('hodExams.labelDuration')}
                    </div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>
                      {selectedExam.exam_date ? format(new Date(selectedExam.exam_date), "HH:mm") : "—"}
                      {selectedExam.duration_minutes ? ` · ${selectedExam.duration_minutes} ${t('hodExams.mins')}` : ""}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <MapPin className="h-3.5 w-3.5" />{t('hodExams.labelClassroom')}
                    </div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>
                      {selectedExam.classroom ? (selectedExam.classroom.name ?? `${selectedExam.classroom.building}-${selectedExam.classroom.number}`) : t('hodExams.noneOption')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <User className="h-3.5 w-3.5" />{t('hodExams.labelExaminer')}
                    </div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>
                      {selectedExam.examiner ? `${selectedExam.examiner.last_name ?? ""} ${selectedExam.examiner.first_name ?? ""}`.trim() : t('hodExams.noneOption')}
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl flex items-center justify-between" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                  <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.colSession')}</span>
                  <span className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{SESSION_LABEL[selectedExam.session] ?? selectedExam.session}</span>
                </div>

                {selectedExam.notes && (
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodExams.labelNotes')}</p>
                    <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--foreground))" }}>{selectedExam.notes}</p>
                  </div>
                )}
              </div>

              <div className="flex-shrink-0 flex items-center gap-2 px-6 py-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <Button
                  variant="outline" className="rounded-xl text-[13px] gap-1.5"
                  onClick={() => togglePublish(selectedExam)}
                >
                  {selectedExam.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {selectedExam.is_published ? t('hodExams.unpublishTooltip') : t('hodExams.publishTooltip')}
                </Button>
                <Button
                  variant="outline" className="flex-1 rounded-xl text-[13px] gap-1.5"
                  onClick={() => { const e = selectedExam; setSelectedExam(null); handleEdit(e); }}
                >
                  <Edit className="h-3.5 w-3.5" />{t('hodExams.editTitle')}
                </Button>
                <Button
                  variant="outline" className="rounded-xl text-[13px] gap-1.5 hover:text-rose-600"
                  onClick={() => { const id = selectedExam.id; setSelectedExam(null); void handleDelete(id); }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
