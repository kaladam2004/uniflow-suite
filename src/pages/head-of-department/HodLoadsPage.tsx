import { useState, useMemo } from "react";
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
import { Briefcase, Plus, Trash2, Clock, Users2, Layers, Loader2, BookOpen, Calendar } from "lucide-react";
import { toast } from "sonner";
import { initials } from "@/lib/utils";

const PAGE_SIZE = 20;

export default function HodLoadsPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);
  const [semFilter, setSemFilter] = useState<"all" | "autumn" | "spring">("all");
  const [page, setPage] = useState(0);
  const [form, setForm] = useState({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });

  const hodRole = roles.find(r => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;
  const facultyId = hodRole?.faculty_id ?? null;

  const { data: teacherRows = [] } = useQuery({
    queryKey: ["hod-teachers-loads", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: tp } = await supabase.from("teacher_profiles").select("user_id").eq("department_id", departmentId!);
      const userIds = (tp ?? []).map(t => t.user_id).filter(Boolean);
      if (!userIds.length) return [];
      const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds);
      return (profs ?? []) as { user_id: string; first_name: string | null; last_name: string | null }[];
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
        .select(`id, hours_per_week, status, teacher_id, subject:subjects(id, name_tg, code), group:groups(id, name), semester:semesters(id, type, academic_year:academic_years(name))`)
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

  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: form.teacher_id, subject_id: form.subject_id, group_id: form.group_id,
        semester_id: form.semester_id, hours_per_week: Number(form.hours_per_week) || 2, assigned_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page-v2"] });
      setOpen(false);
      setForm({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });
      toast.success(t('hodLoadsPage.toastAssigned'));
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_loads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hod-loads-page-v2"] }); toast.success(t('hodLoadsPage.toastDeleted')); },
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
        <Button size="sm" onClick={() => setOpen(true)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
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
                    <TableCell className="pr-5"><Skeleton className="h-8 w-8 ml-auto rounded-lg" /></TableCell>
                  </TableRow>
                ))
              ) : paged.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="py-16 flex flex-col items-center gap-3">
                      <Briefcase className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                      <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                        {semFilter !== "all" ? t('hodLoadsPage.emptyForSeason', { season: semFilter === "autumn" ? t('hodLoadsPage.seasonAutumn') : t('hodLoadsPage.seasonSpring') }) : t('hodLoadsPage.emptyDefault')}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((l: any) => (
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
                    <TableCell className="py-3 pr-5 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (await confirm({ title: t('hodLoadsPage.confirmDelete'), destructive: true }))
                            remove.mutate(l.id);
                        }}
                        className="h-8 w-8 rounded-lg ml-auto hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="px-5 py-3.5" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <SmartPagination total={loads.length} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      </div>

      {/* Assign dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Briefcase className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">{t('hodLoadsPage.dialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4">
            {[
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
            ))}
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodLoadsPage.labelHoursPerWeek')}</Label>
              <Input type="number" min={1} max={20} value={form.hours_per_week} onChange={e => setForm(p => ({ ...p, hours_per_week: e.target.value }))} className="h-10 rounded-xl text-[13px]" />
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">{t('hodLoadsPage.cancelBtn')}</Button>
            <Button
              onClick={() => assign.mutate()}
              disabled={assign.isPending || !form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id}
              className="flex-1 rounded-xl text-[13px] gap-1.5"
            >
              {assign.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('hodLoadsPage.saveBtn')}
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
              </div>

              <div className="flex-shrink-0 flex items-center gap-2 px-6 py-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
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
