import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge, SmartPagination, useConfirm } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Briefcase, Plus, Trash2, Clock, Users2, Layers, Loader2, BookOpen, Calendar,
  Pencil, CheckCircle2, RotateCcw, Sparkles, AlertTriangle, Lock,
} from "lucide-react";
import { toast } from "sonner";
import { initials } from "@/lib/utils";
import { fetchCurriculumHours } from "@/lib/curriculumHours";

const PAGE_SIZE = 20;

const STATUS_PAL: Record<string, { color: string; bg: string }> = {
  draft:     { color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
  confirmed: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  archived:  { color: "hsl(215 16% 47%)", bg: "hsl(215 16% 47% / 0.12)" },
};

const BLANK_FORM = {
  teacher_id: "", subject_id: "", group_id: "", semester_id: "",
  lecture_hours: "0", seminar_hours: "0", lab_hours: "0",
};

export default function HodLoadsPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [semFilter, setSemFilter] = useState<"all" | "autumn" | "spring">("all");
  const [page, setPage] = useState(0);
  const [form, setForm] = useState({ ...BLANK_FORM });
  const [hoursSource, setHoursSource] = useState<"curriculum" | "manual" | null>(null);
  const [curriculumLoading, setCurriculumLoading] = useState(false);

  const hodRole = roles.find(r => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;
  const facultyId = hodRole?.faculty_id ?? null;

  const { data: teacherRows = [] } = useQuery({
    queryKey: ["hod-teachers-loads", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: tp } = await supabase.from("teacher_profiles").select("user_id, weekly_hours_limit").eq("department_id", departmentId!);
      const userIds = (tp ?? []).map(t => t.user_id).filter(Boolean);
      if (!userIds.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      const limitByUser = new Map((tp ?? []).map(t => [t.user_id, t.weekly_hours_limit]));
      return (profs ?? []).map(p => ({ ...p, weekly_hours_limit: limitByUser.get(p.user_id) ?? 36 })) as
        { user_id: string; first_name: string | null; last_name: string | null; weekly_hours_limit: number }[];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-subjects-loads", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").eq("department_id", departmentId!).is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["hod-groups-loads", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, course").eq("faculty_id", facultyId!).is("deleted_at", null).order("course").order("name");
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-semesters-loads"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(8);
      return data ?? [];
    },
  });

  const teacherUserIds = teacherRows.map(t => t.user_id);

  // teacher_loads.teacher_id has no declared FK to profiles, so it can't be
  // embedded in the select — resolved via the already-fetched `teacherRows`
  // list instead (two-step join pattern used across the app). Keep as-is.
  const { data: rawLoads = [], isLoading: loadsLoading } = useQuery({
    queryKey: ["hod-loads-page-v2", departmentId, teacherUserIds.join(",")],
    enabled: teacherUserIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select(`id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status, teacher_id, semester_id, subject:subjects(id, name_tg, code), group:groups(id, name), semester:semesters(id, type, academic_year:academic_years(name))`)
        .in("teacher_id", teacherUserIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      const tMap = new Map(teacherRows.map(t => [t.user_id, t]));
      return (data ?? []).map((l: any) => {
        const tp = tMap.get(l.teacher_id);
        return { ...l, teacherName: tp ? `${tp.last_name ?? ""} ${tp.first_name ?? ""}`.trim() || "—" : "—" };
      });
    },
  });

  const loads = useMemo(() => {
    if (semFilter === "all") return rawLoads as any[];
    return (rawLoads as any[]).filter(l => l.semester?.type === semFilter);
  }, [rawLoads, semFilter]);

  const paged = loads.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const stats = useMemo(() => {
    const arr = rawLoads as any[];
    const autumn = arr.filter(l => l.semester?.type === "autumn");
    const spring = arr.filter(l => l.semester?.type === "spring");
    const sumH = (a: any[]) => a.reduce((s, l) => s + (Number(l.hours_per_week) || 0), 0);
    return { total: arr.length, hourA: sumH(autumn), hourS: sumH(spring), teachers: new Set(arr.map(l => l.teacher_id)).size };
  }, [rawLoads]);

  const computedHoursPerWeek = (Number(form.lecture_hours) || 0) + (Number(form.seminar_hours) || 0) + (Number(form.lab_hours) || 0);

  const selectedTeacher = teacherRows.find(tr => tr.user_id === form.teacher_id);
  const overload = useMemo(() => {
    if (!selectedTeacher || !form.semester_id) return null;
    const current = (rawLoads as any[])
      .filter(l => l.teacher_id === form.teacher_id && l.semester_id === form.semester_id && l.id !== editingId)
      .reduce((s, l) => s + (Number(l.hours_per_week) || 0), 0);
    const total = current + computedHoursPerWeek;
    const limit = selectedTeacher.weekly_hours_limit ?? 36;
    if (total <= limit) return null;
    return { current, added: computedHoursPerWeek, total, limit };
  }, [selectedTeacher, form.semester_id, form.teacher_id, computedHoursPerWeek, rawLoads, editingId]);

  // Auto-fill lecture/seminar/lab hours from the real curriculum the moment
  // teacher+subject+group+semester are all picked — only while creating; in
  // edit mode identity fields are locked and re-sync happens via its own button.
  useEffect(() => {
    if (editingId) return;
    if (!form.subject_id || !form.group_id || !form.semester_id) return;
    let cancelled = false;
    setCurriculumLoading(true);
    fetchCurriculumHours(form.group_id, form.semester_id, form.subject_id).then(hours => {
      if (cancelled) return;
      setCurriculumLoading(false);
      if (hours) {
        setForm(p => ({ ...p, lecture_hours: String(hours.lecture_hours), seminar_hours: String(hours.seminar_hours), lab_hours: String(hours.lab_hours) }));
        setHoursSource("curriculum");
      } else {
        setHoursSource("manual");
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.subject_id, form.group_id, form.semester_id, editingId]);

  const resetForm = () => { setForm({ ...BLANK_FORM }); setHoursSource(null); setEditingId(null); };

  const openCreate = () => { resetForm(); setOpen(true); };
  const openEdit = (l: any) => {
    setEditingId(l.id);
    setForm({
      teacher_id: l.teacher_id, subject_id: l.subject?.id ?? "", group_id: l.group?.id ?? "", semester_id: l.semester?.id ?? "",
      lecture_hours: String(l.lecture_hours ?? 0), seminar_hours: String(l.seminar_hours ?? 0), lab_hours: String(l.lab_hours ?? 0),
    });
    setHoursSource(null);
    setSelected(null);
    setOpen(true);
  };

  const refetchFromCurriculum = async () => {
    if (!form.subject_id || !form.group_id || !form.semester_id) return;
    setCurriculumLoading(true);
    const hours = await fetchCurriculumHours(form.group_id, form.semester_id, form.subject_id);
    setCurriculumLoading(false);
    if (hours) {
      setForm(p => ({ ...p, lecture_hours: String(hours.lecture_hours), seminar_hours: String(hours.seminar_hours), lab_hours: String(hours.lab_hours) }));
      setHoursSource("curriculum");
    } else {
      toast.info(t('hodLoadsPage.curriculumNotLinked'));
    }
  };

  const friendlyError = (e: any) => {
    if (e?.code === "23505") return t('hodLoadsPage.duplicateError');
    return e?.message ?? String(e);
  };

  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: form.teacher_id, subject_id: form.subject_id, group_id: form.group_id, semester_id: form.semester_id,
        lecture_hours: Number(form.lecture_hours) || 0, seminar_hours: Number(form.seminar_hours) || 0, lab_hours: Number(form.lab_hours) || 0,
        hours_per_week: computedHoursPerWeek || 1, assigned_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page-v2"] });
      setOpen(false);
      resetForm();
      toast.success(t('hodLoadsPage.toastAssigned'));
    },
    onError: (e: any) => toast.error(friendlyError(e)),
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editingId) return;
      const { error } = await supabase.from("teacher_loads").update({
        lecture_hours: Number(form.lecture_hours) || 0, seminar_hours: Number(form.seminar_hours) || 0, lab_hours: Number(form.lab_hours) || 0,
        hours_per_week: computedHoursPerWeek || 1,
      }).eq("id", editingId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page-v2"] });
      setOpen(false);
      resetForm();
      toast.success(t('hodLoadsPage.toastAssigned'));
    },
    onError: (e: any) => toast.error(friendlyError(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_loads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hod-loads-page-v2"] }); toast.success(t('hodLoadsPage.toastDeleted')); },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "confirmed" | "draft" }) => {
      const { error } = await supabase.from("teacher_loads").update({ status }).eq("id", id);
      if (error) throw error;
      return status;
    },
    onSuccess: (status) => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page-v2"] });
      toast.success(status === "confirmed" ? t('hodLoadsPage.toastConfirmed') : t('hodLoadsPage.toastReverted'));
      setSelected((p: any) => p ? { ...p, status } : p);
    },
    onError: (e: any) => toast.error(friendlyError(e)),
  });

  if (!departmentId) {
    return (
      <div className="space-y-5 w-full">
        <div className="py-20 flex flex-col items-center gap-3">
          <Briefcase className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.noDept')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      {confirmDialog}

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodLoadsPage.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.subtitle')}</p>
        </div>
        <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" /> {t('hodLoadsPage.addBtn')}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Layers, label: t('hodLoadsPage.statTotal'), value: stats.total, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: Users2, label: t('hodLoadsPage.statTeachers'), value: stats.teachers, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Clock, label: t('hodLoadsPage.statHoursAutumn'), value: stats.hourA, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: Clock, label: t('hodLoadsPage.statHoursSpring'), value: stats.hourS, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
        ].map(s => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{loadsLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table panel */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex items-center justify-between gap-3 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <Briefcase className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
            </div>
            <div>
              <h3 className="text-[14px] font-bold leading-none" style={{ color: "hsl(var(--foreground))" }}>{t('hodLoadsPage.tableTitle')}</h3>
              <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.tableCount', { n: loads.length })}</p>
            </div>
          </div>
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
            {(["all", "autumn", "spring"] as const).map(v => (
              <button
                key={v}
                onClick={() => { setSemFilter(v); setPage(0); }}
                className="px-3.5 h-7 rounded-lg text-[11.5px] font-semibold transition-colors"
                style={semFilter === v
                  ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                  : { color: "hsl(var(--muted-foreground))" }}
              >
                {v === "all" ? t('hodLoadsPage.filterAll') : v === "autumn" ? t('hodLoadsPage.filterAutumn') : t('hodLoadsPage.filterSpring')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow style={{ background: "hsl(var(--muted)/0.4)" }}>
                <TableHead className="text-[11px] font-semibold pl-5 py-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colTeacher')}</TableHead>
                <TableHead className="text-[11px] font-semibold py-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colSubject')}</TableHead>
                <TableHead className="text-[11px] font-semibold py-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colGroup')}</TableHead>
                <TableHead className="text-[11px] font-semibold py-3 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colSemester')}</TableHead>
                <TableHead className="text-[11px] font-semibold py-3 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colHoursPerWeek')}</TableHead>
                <TableHead className="text-[11px] font-semibold py-3 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colStatus')}</TableHead>
                <TableHead className="text-[11px] font-semibold py-3 text-right pr-5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colActions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadsLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i} style={{ borderColor: "hsl(var(--border))" }}>
                    <TableCell className="pl-5"><Skeleton className="h-9 w-36 rounded-xl" /></TableCell>
                    <TableCell><Skeleton className="h-7 w-32 rounded-lg" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-16 rounded-lg" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20 mx-auto rounded-lg" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-8 mx-auto rounded-lg" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-16 mx-auto rounded-lg" /></TableCell>
                    <TableCell className="pr-5"><Skeleton className="h-8 w-16 ml-auto rounded-lg" /></TableCell>
                  </TableRow>
                ))
              ) : paged.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="py-16 flex flex-col items-center gap-3">
                      <Briefcase className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                      <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                        {semFilter !== "all" ? t('hodLoadsPage.emptyForSeason', { season: semFilter === "autumn" ? t('hodLoadsPage.seasonAutumn') : t('hodLoadsPage.seasonSpring') }) : t('hodLoadsPage.emptyDefault')}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((l: any) => {
                  const sp = STATUS_PAL[l.status] ?? STATUS_PAL.draft;
                  return (
                    <TableRow key={l.id} onClick={() => setSelected(l)} className="cursor-pointer" style={{ borderColor: "hsl(var(--border))" }}>
                      <TableCell className="pl-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="h-8 w-8 rounded-lg flex-shrink-0" style={{ border: "1px solid hsl(var(--border))" }}>
                            <AvatarFallback className="text-[10px] font-bold uppercase" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                              {initials(l.teacherName.split(" ")[0], l.teacherName.split(" ")[1])}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.teacherName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex flex-col">
                          <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.subject?.name_tg ?? "—"}</span>
                          {l.subject?.code && <span className="text-[10.5px] font-mono mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{l.subject.code}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <span className="text-[11.5px] font-semibold px-2 py-1 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{l.group?.name ?? "—"}</span>
                      </TableCell>
                      <TableCell className="py-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <SmartBadge variant={l.semester?.type === "autumn" ? "info" : "warn"} className="text-[9.5px] uppercase font-bold px-2">
                            {l.semester?.type === "autumn" ? t('hodLoadsPage.seasonAutumn') : l.semester?.type === "spring" ? t('hodLoadsPage.seasonSpring') : l.semester?.type ?? "—"}
                          </SmartBadge>
                          <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(l.semester as any)?.academic_year?.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-center">
                        <div className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-[12.5px] font-bold" style={{ background: "hsl(258 83% 58% / 0.1)", color: "hsl(258 76% 50%)" }}>
                          {l.hours_per_week}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-center">
                        <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: sp.bg, color: sp.color }}>
                          {t(`hodLoadsPage.status${l.status.charAt(0).toUpperCase()}${l.status.slice(1)}`)}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 pr-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost" size="icon"
                            onClick={(e) => { e.stopPropagation(); openEdit(l); }}
                            className="h-8 w-8 rounded-lg"
                            title={t('hodLoadsPage.editBtn')}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (await confirm({ title: t('hodLoadsPage.confirmDelete'), destructive: true }))
                                remove.mutate(l.id);
                            }}
                            className="h-8 w-8 rounded-lg hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="px-5 py-3.5" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <SmartPagination total={loads.length} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      </div>

      {/* Assign / Edit dialog */}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Briefcase className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">{editingId ? t('hodLoadsPage.editDialogTitle') : t('hodLoadsPage.dialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
            {editingId ? (
              <div className="p-3.5 rounded-xl flex items-start gap-2" style={{ background: "hsl(var(--muted)/0.5)" }}>
                <Lock className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.identityLockedNote')}</p>
              </div>
            ) : (
              [
                { label: t('hodLoadsPage.labelTeacher'), key: "teacher_id", placeholder: t('hodLoadsPage.selectTeacher'), options: teacherRows.map(tr => ({ value: tr.user_id, label: `${tr.last_name ?? ""} ${tr.first_name ?? ""}`.trim() || tr.user_id })) },
                { label: t('hodLoadsPage.labelSubject'), key: "subject_id", placeholder: t('hodLoadsPage.selectSubject'), options: (subjects as any[]).map(s => ({ value: s.id, label: s.code ? `[${s.code}] ${s.name_tg}` : s.name_tg })) },
                { label: t('hodLoadsPage.labelGroup'), key: "group_id", placeholder: t('hodLoadsPage.selectGroup'), options: (groups as any[]).map(g => ({ value: g.id, label: `${g.name} (${t('hodLoadsPage.courseLabel', { n: g.course })})` })) },
                { label: t('hodLoadsPage.labelSemester'), key: "semester_id", placeholder: t('hodLoadsPage.selectSemester'), options: (semesters as any[]).map(s => ({ value: s.id, label: `${(s.academic_year as any)?.name} — ${s.type === "autumn" ? t('hodLoadsPage.seasonAutumn') : t('hodLoadsPage.seasonSpring')}` })) },
              ].map(field => (
                <div key={field.key} className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{field.label}</Label>
                  <Select value={(form as any)[field.key]} onValueChange={v => setForm(p => ({ ...p, [field.key]: v }))}>
                    <SelectTrigger className="h-10 rounded-xl text-[13px]">
                      <SelectValue placeholder={field.placeholder} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))
            )}

            {/* Curriculum hour source indicator */}
            {curriculumLoading ? (
              <div className="flex items-center gap-2 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />Дар ҳоли гирифтани соатҳо аз нақшаи таълимӣ...
              </div>
            ) : hoursSource === "curriculum" ? (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                <Sparkles className="h-3 w-3" />{t('hodLoadsPage.curriculumAutoFilled')}
              </div>
            ) : hoursSource === "manual" ? (
              <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.1)" }}>
                <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" style={{ color: "hsl(38 84% 38%)" }} />
                <p className="text-[11.5px]" style={{ color: "hsl(38 84% 30%)" }}>{t('hodLoadsPage.curriculumNotLinked')}</p>
              </div>
            ) : null}

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.labelLectureHours')}</Label>
                <Input type="number" min={0} max={20} value={form.lecture_hours} onChange={e => { setForm(p => ({ ...p, lecture_hours: e.target.value })); setHoursSource("manual"); }} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.labelSeminarHours')}</Label>
                <Input type="number" min={0} max={20} value={form.seminar_hours} onChange={e => { setForm(p => ({ ...p, seminar_hours: e.target.value })); setHoursSource("manual"); }} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.labelLabHours')}</Label>
                <Input type="number" min={0} max={20} value={form.lab_hours} onChange={e => { setForm(p => ({ ...p, lab_hours: e.target.value })); setHoursSource("manual"); }} className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
              <div>
                <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('hodLoadsPage.labelHoursPerWeek')} = {computedHoursPerWeek}</p>
                <p className="text-[10.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.computedHoursNote')}</p>
              </div>
              {(form.subject_id && form.group_id && form.semester_id) && (
                <Button type="button" variant="outline" size="sm" onClick={refetchFromCurriculum} className="h-8 gap-1.5 text-[11.5px] rounded-lg flex-shrink-0">
                  <RotateCcw className="h-3 w-3" />{t('hodLoadsPage.refetchCurriculumBtn')}
                </Button>
              )}
            </div>

            {overload && (
              <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "hsl(0 84% 55% / 0.1)" }}>
                <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" style={{ color: "hsl(0 84% 45%)" }} />
                <p className="text-[11.5px]" style={{ color: "hsl(0 84% 40%)" }}>
                  {t('hodLoadsPage.overloadWarning', { current: overload.current, added: overload.added, total: overload.total, limit: overload.limit })}
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => { setOpen(false); resetForm(); }} className="rounded-xl text-[13px]">{t('hodLoadsPage.cancelBtn')}</Button>
            <Button
              onClick={() => editingId ? editMutation.mutate() : assign.mutate()}
              disabled={
                (assign.isPending || editMutation.isPending) ||
                (!editingId && (!form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id))
              }
              className="flex-1 rounded-xl text-[13px] gap-1.5"
            >
              {(assign.isPending || editMutation.isPending) ? <Loader2 className="h-4 w-4 animate-spin" /> : t('hodLoadsPage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Load detail Sheet ── */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          {selected && (
            <>
              <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                    <Briefcase className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
                  </div>
                  <div className="min-w-0 text-left">
                    <SheetTitle className="text-[16px] font-bold text-left">{selected.subject?.name_tg ?? "—"}</SheetTitle>
                    {selected.subject?.code && <p className="text-[11px] font-mono mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{selected.subject.code}</p>}
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
                <div className="flex items-center gap-3 p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <Avatar className="h-9 w-9 rounded-lg flex-shrink-0" style={{ border: "1px solid hsl(var(--border))" }}>
                    <AvatarFallback className="text-[10px] font-bold uppercase" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                      {initials(selected.teacherName.split(" ")[0], selected.teacherName.split(" ")[1])}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colTeacher')}</p>
                    <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{selected.teacherName}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><Users2 className="h-3.5 w-3.5" />{t('hodLoadsPage.colGroup')}</div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{selected.group?.name ?? "—"}</p>
                  </div>
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><Clock className="h-3.5 w-3.5" />{t('hodLoadsPage.colHoursPerWeek')}</div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{selected.hours_per_week}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {selected.lecture_hours}Л + {selected.seminar_hours}С + {selected.lab_hours}Лаб
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><Calendar className="h-3.5 w-3.5" />{t('hodLoadsPage.colSemester')}</div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>
                      {selected.semester?.type === "autumn" ? t('hodLoadsPage.seasonAutumn') : selected.semester?.type === "spring" ? t('hodLoadsPage.seasonSpring') : selected.semester?.type ?? "—"}
                    </p>
                    <p className="text-[10.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{(selected.semester as any)?.academic_year?.name}</p>
                  </div>
                  <div className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}><BookOpen className="h-3.5 w-3.5" />{t('hodLoadsPage.colSubject')}</div>
                    <p className="text-[13.5px] font-bold mt-1" style={{ color: "hsl(var(--foreground))" }}>{selected.subject?.name_tg ?? "—"}</p>
                  </div>
                </div>

                {/* Status + confirm workflow */}
                <div className="p-3.5 rounded-xl space-y-2.5" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.colStatus')}</div>
                    <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: (STATUS_PAL[selected.status] ?? STATUS_PAL.draft).bg, color: (STATUS_PAL[selected.status] ?? STATUS_PAL.draft).color }}>
                      {t(`hodLoadsPage.status${selected.status.charAt(0).toUpperCase()}${selected.status.slice(1)}`)}
                    </span>
                  </div>
                  {selected.status === "draft" && (
                    <>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.confirmLoadHint')}</p>
                      <Button size="sm" onClick={() => setStatus.mutate({ id: selected.id, status: "confirmed" })} disabled={setStatus.isPending} className="w-full gap-1.5 rounded-xl text-[12.5px]" style={{ background: "hsl(160 70% 36%)", color: "#fff" }}>
                        {setStatus.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}{t('hodLoadsPage.confirmLoadBtn')}
                      </Button>
                    </>
                  )}
                  {selected.status === "confirmed" && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus.mutate({ id: selected.id, status: "draft" })} disabled={setStatus.isPending} className="w-full gap-1.5 rounded-xl text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <RotateCcw className="h-3.5 w-3.5" />{t('hodLoadsPage.revertToDraftBtn')}
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex-shrink-0 flex items-center gap-2 px-6 py-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <Button variant="outline" className="flex-1 rounded-xl text-[13px] gap-1.5" onClick={() => openEdit(selected)}>
                  <Pencil className="h-3.5 w-3.5" />{t('hodLoadsPage.editBtn')}
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl text-[13px] gap-1.5 hover:text-rose-600"
                  onClick={async () => {
                    if (await confirm({ title: t('hodLoadsPage.confirmDelete'), destructive: true })) {
                      remove.mutate(selected.id);
                      setSelected(null);
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />Ҳазф кардан
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
