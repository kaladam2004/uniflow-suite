import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge, SmartPagination, useConfirm } from "@/components/smart";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Briefcase, Plus, Trash2, Clock, Users2, Layers, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { initials, cn } from "@/lib/utils";

const PAGE_SIZE = 20;

export default function HodLoadsPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [open, setOpen] = useState(false);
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
      <div className="premium-page"><div className="premium-page-narrow py-20 text-center">
        <Briefcase className="h-12 w-12 text-slate-200 mx-auto mb-4" />
        <p className="text-slate-400 font-bold">{t('hodLoadsPage.noDept')}</p>
      </div></div>
    );
  }

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      {confirmDialog}
      <div className="premium-page-narrow space-y-8 pb-20">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="premium-eyebrow"><Briefcase className="h-3 w-3 mr-1" />Teaching Loads</div>
            <h1 className="premium-h1">{t('hodLoadsPage.title')}</h1>
            <p className="premium-subtitle">{t('hodLoadsPage.subtitle')}</p>
          </div>
          <Button
            onClick={() => setOpen(true)}
            className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl shadow-indigo-500/20 gap-2 font-black text-[10px] uppercase tracking-wider shrink-0"
          >
            <Plus className="h-4 w-4" /> {t('hodLoadsPage.addBtn')}
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: t('hodLoadsPage.statTotal'), value: stats.total, icon: Layers, color: "indigo", delay: 0 },
            { label: t('hodLoadsPage.statTeachers'), value: stats.teachers, icon: Users2, color: "violet", delay: 0.08 },
            { label: t('hodLoadsPage.statHoursAutumn'), value: stats.hourA, icon: Clock, color: "emerald", delay: 0.16 },
            { label: t('hodLoadsPage.statHoursSpring'), value: stats.hourS, icon: Clock, color: "amber", delay: 0.24 },
          ].map(s => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: s.delay, duration: 0.5 }}>
              <PremiumCard className="p-5 border-none shadow-xl shadow-slate-200/30 bg-white/70 backdrop-blur-xl flex items-center gap-4">
                <div className={cn(
                  "w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xl shrink-0",
                  s.color === "indigo" ? "bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-indigo-500/30" :
                  s.color === "violet" ? "bg-gradient-to-br from-violet-500 to-violet-700 shadow-violet-500/30" :
                  s.color === "emerald" ? "bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-500/30" :
                  "bg-gradient-to-br from-amber-400 to-amber-600 shadow-amber-500/30"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{s.label}</p>
                  <p className="text-2xl font-black text-slate-900 mt-0.5 leading-none">{loadsLoading ? "—" : s.value}</p>
                </div>
              </PremiumCard>
            </motion.div>
          ))}
        </div>

        {/* Table */}
        <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/30 bg-white/70 backdrop-blur-xl">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/30 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Briefcase className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 leading-none">{t('hodLoadsPage.tableTitle')}</h3>
                <p className="text-[10px] font-bold text-slate-400 mt-0.5 uppercase tracking-widest">{t('hodLoadsPage.tableCount', { n: loads.length })}</p>
              </div>
            </div>
            <div className="flex gap-1 bg-white/60 p-1 rounded-xl border border-slate-100 shadow-sm">
              {(["all", "autumn", "spring"] as const).map(v => (
                <button
                  key={v}
                  onClick={() => { setSemFilter(v); setPage(0); }}
                  className={cn(
                    "px-4 h-8 rounded-lg font-black text-[9px] uppercase tracking-widest transition-all",
                    semFilter === v ? "bg-indigo-600 text-white shadow-lg" : "text-slate-500 hover:bg-slate-50"
                  )}
                >
                  {v === "all" ? t('hodLoadsPage.filterAll') : v === "autumn" ? t('hodLoadsPage.filterAutumn') : t('hodLoadsPage.filterSpring')}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/50">
                <tr>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodLoadsPage.colTeacher')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodLoadsPage.colSubject')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodLoadsPage.colGroup')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodLoadsPage.colSemester')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodLoadsPage.colHoursPerWeek')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-right">{t('hodLoadsPage.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {loadsLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><Skeleton className="h-10 w-36 rounded-xl" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-8 w-32 rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-6 w-16 rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-6 w-20 mx-auto rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-6 w-8 mx-auto rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-8 w-8 ml-auto rounded-lg" /></td>
                    </tr>
                  ))
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-4 opacity-40">
                        <Briefcase className="h-12 w-12 text-slate-300" />
                        <p className="text-slate-400 font-bold text-sm">
                          {semFilter !== "all" ? t('hodLoadsPage.emptyForSeason', { season: semFilter === "autumn" ? t('hodLoadsPage.seasonAutumn') : t('hodLoadsPage.seasonSpring') }) : t('hodLoadsPage.emptyDefault')}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((l: any) => (
                    <tr key={l.id} className="group hover:bg-indigo-50/30 transition-all">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="h-8 w-8 rounded-lg border border-slate-100 shrink-0">
                            <AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-[9px] uppercase">
                              {initials(l.teacherName.split(" ")[0], l.teacherName.split(" ")[1])}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-semibold text-xs text-slate-800">{l.teacherName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 text-xs">{l.subject?.name_tg ?? "—"}</span>
                          {l.subject?.code && <span className="font-mono text-[9px] text-slate-400 mt-0.5">{l.subject.code}</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-bold text-slate-700 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-100">{l.group?.name ?? "—"}</span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          <SmartBadge variant={l.semester?.type === "autumn" ? "info" : "warn"} className="text-[8px] uppercase font-black px-2">
                            {l.semester?.type === "autumn" ? t('hodLoadsPage.seasonAutumn') : l.semester?.type === "spring" ? t('hodLoadsPage.seasonSpring') : l.semester?.type ?? "—"}
                          </SmartBadge>
                          <span className="text-[9px] text-slate-400 font-bold">{(l.semester as any)?.academic_year?.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 font-black text-xs border border-indigo-100">
                          {l.hours_per_week}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={async () => {
                            if (await confirm({ title: t('hodLoadsPage.confirmDelete'), destructive: true }))
                              remove.mutate(l.id);
                          }}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:text-white transition-all border border-slate-100 bg-slate-50 ml-auto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-4 border-t border-slate-50">
            <SmartPagination total={loads.length} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </div>
        </PremiumCard>
      </div>

      {/* Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md bg-white/90 backdrop-blur-xl border-white/40 shadow-2xl overflow-hidden p-0 rounded-2xl">
          <div className="p-6 bg-indigo-600 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-black text-white">{t('hodLoadsPage.dialogTitle')}</DialogTitle>
                <p className="text-[10px] text-indigo-200 font-bold uppercase tracking-widest mt-0.5">Teaching Load Assignment</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8 text-white hover:bg-white/10">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="p-6 space-y-4">
            {[
              { label: t('hodLoadsPage.labelTeacher'), key: "teacher_id", placeholder: t('hodLoadsPage.selectTeacher'), options: teacherRows.map(tr => ({ value: tr.user_id, label: `${tr.last_name ?? ""} ${tr.first_name ?? ""}`.trim() || tr.user_id })) },
              { label: t('hodLoadsPage.labelSubject'), key: "subject_id", placeholder: t('hodLoadsPage.selectSubject'), options: (subjects as any[]).map(s => ({ value: s.id, label: s.code ? `[${s.code}] ${s.name_tg}` : s.name_tg })) },
              { label: t('hodLoadsPage.labelGroup'), key: "group_id", placeholder: t('hodLoadsPage.selectGroup'), options: (groups as any[]).map(g => ({ value: g.id, label: `${g.name} (${t('hodLoadsPage.courseLabel', { n: g.course })})` })) },
              { label: t('hodLoadsPage.labelSemester'), key: "semester_id", placeholder: t('hodLoadsPage.selectSemester'), options: (semesters as any[]).map(s => ({ value: s.id, label: `${(s.academic_year as any)?.name} — ${s.type === "autumn" ? t('hodLoadsPage.seasonAutumn') : t('hodLoadsPage.seasonSpring')}` })) },
            ].map(field => (
              <div key={field.key} className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{field.label}</Label>
                <Select value={(form as any)[field.key]} onValueChange={v => setForm(p => ({ ...p, [field.key]: v }))}>
                  <SelectTrigger className="h-11 rounded-xl bg-slate-50 border-slate-200 font-bold text-xs">
                    <SelectValue placeholder={field.placeholder} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl shadow-2xl">
                    {field.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('hodLoadsPage.labelHoursPerWeek')}</Label>
              <Input type="number" min={1} max={20} value={form.hours_per_week} onChange={e => setForm(p => ({ ...p, hours_per_week: e.target.value }))} className="h-11 rounded-xl bg-slate-50 border-slate-200 font-black" />
            </div>
          </div>
          <DialogFooter className="px-6 py-4 bg-slate-50 border-t border-slate-100 gap-2 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-10 px-5 rounded-xl font-black text-xs">{t('hodLoadsPage.cancelBtn')}</Button>
            <Button
              onClick={() => assign.mutate()}
              disabled={assign.isPending || !form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id}
              className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 font-black text-xs gap-2"
            >
              {assign.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('hodLoadsPage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
