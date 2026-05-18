import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { format } from "date-fns";
import {
  Award, Plus, Edit, Trash2, Search, CalendarDays,
  Clock, Loader2, X, CheckCircle, Eye, EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const STATUS_VARIANT: Record<string, "info" | "warn" | "success" | "rose" | "neutral"> = {
  draft: "neutral", scheduled: "info", in_progress: "warn", finished: "success", cancelled: "rose",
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
  const [open, setOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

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

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["hod-exams-list", subjectIds.length],
    enabled: subjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("exams")
        .select("id, exam_date, session, status, duration_minutes, is_published, notes, subject_id, group_id, examiner_id, classroom_id, subject:subjects(name_tg, code), group:groups(name), examiner:profiles!exams_examiner_id_fkey(first_name, last_name), classroom:classrooms(name, building, number)")
        .in("subject_id", subjectIds)
        .order("exam_date", { ascending: false });
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    return (exams as any[]).filter((e) => {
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
  }, [exams, sessionFilter, statusFilter, search]);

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

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Award className="h-3 w-3 mr-1" />
              {t('hodExams.eyebrow')}
            </div>
            <h1 className="premium-h1">{t('hodExams.title')}</h1>
            <p className="premium-subtitle">{t('hodExams.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('hodExams.searchPlaceholder')}
                className="h-10 pl-10 w-[220px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <Button onClick={handleAdd} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
              <Plus className="h-4 w-4" />
              {t('hodExams.newBtn')}
            </Button>
          </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: t('hodExams.statTotal'), value: stats.total, color: "blue" },
            { label: t('hodExams.statUpcoming'), value: stats.upcoming, color: "amber" },
            { label: t('hodExams.statPublished'), value: stats.published, color: "green" },
            { label: t('hodExams.statFinished'), value: stats.finished, color: "violet" },
          ].map((s) => (
            <div key={s.label} className="premium-card p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <p className={cn("text-3xl font-black mt-1",
                s.color === "blue" ? "text-blue-600" : s.color === "amber" ? "text-amber-600" :
                s.color === "green" ? "text-emerald-600" : "text-violet-600"
              )}>
                {isLoading ? "—" : s.value}
              </p>
            </div>
          ))}
        </div>

        {/* ── Filters + Table ─────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b bg-white/50 flex flex-wrap items-center gap-3 justify-between">
            <h3 className="font-bold text-sm">{t('hodExams.listTitle', { count: filtered.length })}</h3>
            <div className="flex items-center gap-2">
              <Select value={sessionFilter} onValueChange={setSessionFilter}>
                <SelectTrigger className="h-9 w-[160px] text-xs border-slate-200">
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
                <SelectTrigger className="h-9 w-[160px] text-xs border-slate-200">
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
          </div>

          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>{t('hodExams.colDateTime')}</th>
                  <th>{t('hodExams.colSubject')}</th>
                  <th>{t('hodExams.colGroup')}</th>
                  <th>{t('hodExams.colExaminer')}</th>
                  <th>{t('hodExams.colSession')}</th>
                  <th>{t('hodExams.colStatus')}</th>
                  <th className="text-right">{t('hodExams.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}><td colSpan={7}><Skeleton className="h-12 w-full" /></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-20 text-center text-muted-foreground italic">
                      {t('hodExams.noExams')}
                    </td>
                  </tr>
                ) : (
                  filtered.map((e: any) => (
                    <tr key={e.id} className="group hover:bg-slate-50/50 transition-colors">
                      <td>
                        <div className="flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 text-primary shrink-0" />
                          <div>
                            <p className="font-bold text-xs text-slate-800">
                              {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy") : "—"}
                            </p>
                            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="h-2.5 w-2.5" />
                              {e.exam_date ? format(new Date(e.exam_date), "HH:mm") : "—"}
                              {e.duration_minutes ? ` · ${e.duration_minutes} ${t('hodExams.mins')}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="font-bold text-sm">{e.subject?.name_tg ?? "—"}</p>
                        {e.subject?.code && (
                          <span className="font-mono text-[10px] text-muted-foreground">{e.subject.code}</span>
                        )}
                      </td>
                      <td className="text-sm font-medium">{e.group?.name ?? "—"}</td>
                      <td className="text-xs text-muted-foreground">
                        {e.examiner ? `${e.examiner.last_name ?? ""} ${e.examiner.first_name ?? ""}`.trim() : "—"}
                      </td>
                      <td>
                        <SmartBadge variant={e.session === "regular" ? "info" : "warn"} className="text-[9px]">
                          {SESSION_LABEL[e.session] ?? e.session}
                        </SmartBadge>
                      </td>
                      <td>
                        <div className="flex flex-col gap-1">
                          <SmartBadge variant={STATUS_VARIANT[e.status] ?? "neutral"} className="text-[9px]">
                            {STATUS_LABEL[e.status] ?? e.status}
                          </SmartBadge>
                          {e.is_published && (
                            <SmartBadge variant="success" className="text-[9px]">{t('hodExams.publishedBadge')}</SmartBadge>
                          )}
                        </div>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => togglePublish(e)}
                            className={cn("h-8 w-8 p-0 rounded-lg",
                              e.is_published ? "hover:bg-amber-50 hover:text-amber-600" : "hover:bg-emerald-50 hover:text-emerald-600"
                            )}
                            title={e.is_published ? t('hodExams.unpublishTooltip') : t('hodExams.publishTooltip')}
                          >
                            {e.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => handleEdit(e)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => handleDelete(e.id)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* ── Dialog ────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                {editingExam ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">
                  {editingExam ? t('hodExams.editTitle') : t('hodExams.newTitle')}
                </DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">{t('hodExams.eyebrow')}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelSubject')}</Label>
                <Select value={form.subject_id} onValueChange={(v) => setForm({ ...form, subject_id: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue placeholder={t('hodExams.selectSubject')} />
                  </SelectTrigger>
                  <SelectContent>
                    {(subjects as any[]).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.code ? `[${s.code}] ` : ""}{s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelGroup')}</Label>
                <Select value={form.group_id} onValueChange={(v) => setForm({ ...form, group_id: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue placeholder={t('hodExams.selectGroup')} />
                  </SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name} ({t('hodExams.courseLabel', { n: g.course })})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelDateTime')}</Label>
                <Input
                  type="datetime-local"
                  value={form.exam_date}
                  onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-medium"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelSession')}</Label>
                <Select value={form.session} onValueChange={(v) => setForm({ ...form, session: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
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

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelStatus')}</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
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

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelDuration')}</Label>
                <Input
                  type="number"
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold"
                  min={10}
                  max={480}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelClassroom')}</Label>
                <Select value={form.classroom_id || "__none"} onValueChange={(v) => setForm({ ...form, classroom_id: v === "__none" ? "" : v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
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

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelExaminer')}</Label>
                <Select value={form.examiner_id || "__none"} onValueChange={(v) => setForm({ ...form, examiner_id: v === "__none" ? "" : v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue placeholder={t('hodExams.noneOption')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">{t('hodExams.noneOption')}</SelectItem>
                    {(teachers as any[]).map((t) => (
                      <SelectItem key={t.user_id} value={t.user_id}>
                        {t.last_name} {t.first_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('hodExams.labelNotes')}</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200"
                  placeholder={t('hodExams.notesPlaceholder')}
                />
              </div>

              <div className="col-span-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    onClick={() => setForm({ ...form, is_published: !form.is_published })}
                    className={cn(
                      "w-10 h-6 rounded-full transition-colors flex items-center px-0.5",
                      form.is_published ? "bg-emerald-500" : "bg-slate-200"
                    )}
                  >
                    <div className={cn(
                      "w-5 h-5 rounded-full bg-white shadow transition-transform",
                      form.is_published ? "translate-x-4" : "translate-x-0"
                    )} />
                  </div>
                  <span className="text-xs font-bold text-slate-700">
                    {form.is_published ? t('hodExams.publishedHint') : t('hodExams.draftHint')}
                  </span>
                </label>
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
              {t('hodExams.cancelBtn')}
            </Button>
            <Button onClick={saveExam} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              {t('hodExams.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
