import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Users, Plus, CheckCircle, XCircle,
  Calendar, ArrowUpRight, GraduationCap,
  Clock, BookOpen, AlertCircle, UserCheck,
  Activity, FileWarning,
} from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { fetchCurriculumHours } from "@/lib/curriculumHours";

export default function HeadOfDepartmentPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [assignDialog, setAssignDialog] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [form, setForm] = useState({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });

  // Head's department
  const { data: headRole } = useQuery({
    queryKey: ["head-role", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id, faculty_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: department } = useQuery({
    queryKey: ["head-dept", headRole?.department_id],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("*, faculty:faculties(name_tg)").eq("id", headRole!.department_id!).maybeSingle();
      return data;
    },
    enabled: !!headRole?.department_id,
  });

  // Teachers in department (via user_roles — source of truth)
  const { data: teachers = [] } = useQuery({
    queryKey: ["head-teachers", headRole?.department_id],
    queryFn: async () => {
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher")
        .eq("department_id", headRole!.department_id!)
        .is("revoked_at", null);
      const userIds = [...new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean))];
      if (!userIds.length) return [];

      const [profilesRes, tpRes] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email, avatar_url").in("user_id", userIds),
        supabase.from("teacher_profiles").select("user_id, position, academic_degree, is_full_time").in("user_id", userIds).is("deleted_at", null),
      ]);

      const profilesMap = new Map((profilesRes.data ?? []).map((p: any) => [p.user_id, p]));
      const tpMap = new Map((tpRes.data ?? []).map((tp: any) => [tp.user_id, tp]));
      return userIds.map(uid => ({
        user_id: uid,
        ...(tpMap.get(uid) ?? {}),
        profile: profilesMap.get(uid) ?? null,
      }));
    },
    enabled: !!headRole?.department_id,
  });

  // Stable teacher IDs — included in dependent query keys to avoid stale closures
  const teacherIds = useMemo(
    () => teachers.map((tr: any) => tr.user_id).filter(Boolean) as string[],
    [teachers]
  );
  const teacherIdsKey = teacherIds.join(",");

  // Teacher loads — teacher_loads.teacher_id has no declared FK to profiles, so
  // it can't be embedded in the select; resolved via the already-fetched
  // `teachers` list instead (two-step join pattern used across the app).
  const { data: loads = [] } = useQuery({
    queryKey: ["head-loads", headRole?.department_id, teacherIdsKey],
    queryFn: async () => {
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("teacher_loads").select("*, subject:subjects(name_tg), group:groups(name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).is("deleted_at", null).order("created_at", { ascending: false });
      const teacherMap = new Map(teachers.map((tr: any) => [tr.user_id, tr.profile]));
      return (data ?? []).map((l: any) => ({ ...l, teacher: teacherMap.get(l.teacher_id) ?? null }));
    },
    enabled: teacherIds.length > 0,
  });

  // Department Attendance — via nb_records (subject-based, accurate per-department)
  const { data: deptAttendance } = useQuery({
    queryKey: ["head-attendance", headRole?.department_id],
    queryFn: async () => {
      const { data: deptSubjects } = await supabase
        .from("subjects")
        .select("id")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null);
      const subjectIds = (deptSubjects ?? []).map((s: any) => s.id);
      if (!subjectIds.length) return 0;

      const { data: records } = await supabase
        .from("nb_records")
        .select("attendance_pct")
        .in("subject_id", subjectIds);
      const valid = (records ?? []).filter((r: any) => r.attendance_pct !== null);
      if (!valid.length) return 0;
      const avg = valid.reduce((acc: number, r: any) => acc + (r.attendance_pct ?? 0), 0) / valid.length;
      return Math.round(avg);
    },
    enabled: !!headRole?.department_id,
  });

  // Syllabi pending approval
  const { data: pendingSyllabi = [] } = useQuery({
    queryKey: ["head-syllabi", headRole?.department_id, teacherIdsKey],
    queryFn: async () => {
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("syllabi").select("*, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).eq("status", "submitted").order("created_at");
      return data ?? [];
    },
    enabled: teacherIds.length > 0,
  });

  // Teachers who have NOT submitted any syllabus
  const { data: missingCount = 0 } = useQuery({
    queryKey: ["head-missing-syllabi-count", headRole?.department_id, teacherIdsKey],
    queryFn: async () => {
      if (!teacherIds.length) return 0;
      const { data } = await supabase
        .from("syllabi")
        .select("teacher_id")
        .in("teacher_id", teacherIds)
        .in("status", ["submitted", "approved"]);
      const withSyllabi = new Set((data ?? []).map((s: any) => s.teacher_id));
      return teacherIds.filter(id => !withSyllabi.has(id)).length;
    },
    enabled: teachers.length > 0,
  });

  // For selects in assign dialog
  const { data: subjects = [] } = useQuery({
    queryKey: ["head-subjects", headRole?.department_id],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg").eq("department_id", headRole!.department_id!).is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!headRole?.department_id,
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["head-groups", headRole?.faculty_id],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").eq("faculty_id", headRole!.faculty_id!).is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!headRole?.faculty_id,
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-active"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(6);
      return data ?? [];
    },
  });

  const { data: groupStudents = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["group-students-hod", selectedGroupId],
    enabled: !!selectedGroupId && sheetOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url, email)
        `)
        .eq("group_id", selectedGroupId!)
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    }
  });

  const assignLoad = useMutation({
    mutationFn: async () => {
      // Granular hours resolved from the group's real curriculum link
      // (never guessed) — the AI scheduler and readiness dashboard read
      // only lecture_hours/seminar_hours/lab_hours, never hours_per_week,
      // so a load without these is invisible to the scheduler. Falls back
      // to 0 (with a heads-up toast) only when the group isn't
      // curriculum-linked for this semester — same as /hod/loads.
      const hours = await fetchCurriculumHours(form.group_id, form.semester_id, form.subject_id);
      if (!hours) toast.info(t('hodLoadsPage.curriculumNotLinked'));
      const lecture_hours = hours?.lecture_hours ?? 0;
      const seminar_hours = hours?.seminar_hours ?? 0;
      const lab_hours = hours?.lab_hours ?? 0;
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: form.teacher_id,
        subject_id: form.subject_id,
        group_id: form.group_id,
        semester_id: form.semester_id,
        lecture_hours, seminar_hours, lab_hours,
        hours_per_week: (lecture_hours + seminar_hours + lab_hours) || Number(form.hours_per_week) || 2,
        assigned_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["head-loads"] });
      setAssignDialog(false);
      setForm({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });
      toast.success(t('hodPortal.toastAssigned'));
    },
    onError: (e: any) => toast.error(e?.code === "23505" ? t('hodLoadsPage.duplicateError') : e.message),
  });

  const removeLoad = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_loads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-loads"] }); toast.success(t('hodPortal.toastRemoved')); },
    onError: () => toast.error(t('hodPortal.toastError')),
  });

  const reviewSyllabus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const update: any = { status };
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-syllabi"] }); toast.success(t('hodPortal.toastStatusUpdated')); },
    onError: () => toast.error(t('hodPortal.toastError')),
  });

  const fullTimeCount = teachers.filter((tr: any) => tr.is_full_time).length;
  const partTimeCount = teachers.filter((tr: any) => !tr.is_full_time).length;
  const scientificCount = teachers.filter((tr: any) => tr.academic_degree === "phd" || tr.academic_degree === "professor").length;

  const decisions = [
    pendingSyllabi.length > 0 && {
      icon: FileWarning, href: "/hod/syllabi", critical: false,
      title: "Силлабусҳо дар баррасӣ", desc: `${pendingSyllabi.length} силлабус мунтазири тасдиқи шумост`,
    },
    missingCount > 0 && {
      icon: AlertCircle, href: "/hod/syllabi", critical: true,
      title: "Силлабуси сабтнашуда", desc: t('hodPortal.alertText', { n: missingCount }),
    },
  ].filter(Boolean) as { icon: typeof FileWarning; href: string; critical: boolean; title: string; desc: string }[];

  return (
    <div className="space-y-5 w-full pb-6">

      {/* ── Aurora Hero ── */}
      <div className="relative overflow-hidden rounded-3xl p-7 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">Панели кафедра</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              {department?.name_tg ?? t('hodPortal.defaultDept')}
            </h1>
            <p className="text-slate-400 text-sm">{department?.faculty?.name_tg || t('hodPortal.defaultFaculty')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { l: t('hodPortal.statStaff'), v: teachers.length, c: "#818cf8" },
                { l: t('hodPortal.statFullTime'), v: fullTimeCount, c: "#34d399" },
                { l: t('hodPortal.statScientific'), v: scientificCount, c: "#38bdf8" },
                { l: "Силлабуси мунтазир", v: pendingSyllabi.length, c: "#f87171" },
              ].map((m, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: m.c }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{m.l}</div>
                    <span className="text-lg font-black leading-none" style={{ color: m.c }}>{m.v}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 flex-shrink-0">
            <button onClick={() => setAssignDialog(true)}
              className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm"
              style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <Plus className="h-4 w-4" />{t('hodPortal.assignLoadBtn')}
            </button>
            <button onClick={() => navigate("/hod/reports")}
              className="h-12 px-8 rounded-2xl font-black bg-white/5 border border-white/20 text-white hover:bg-white/10 text-sm flex items-center justify-center">
              Гузоришҳо
            </button>
          </div>
        </div>
      </div>

      {decisions.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
            Ниёз ба қарори шумо
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {decisions.map((d, i) => (
              <button key={i} onClick={() => navigate(d.href)}
                className="group rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                style={{ background: "hsl(var(--card))", border: `1px solid ${d.critical ? "hsl(0 84% 60% / 0.35)" : "hsl(var(--border))"}` }}>
                <div className="flex items-start justify-between mb-3">
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: d.critical ? "hsl(0 78% 52% / 0.1)" : "hsl(38 92% 50% / 0.1)" }}>
                    <d.icon className="h-4.5 w-4.5" style={{ color: d.critical ? "hsl(0 72% 44%)" : "hsl(38 84% 38%)" }} />
                  </div>
                  <ArrowUpRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{d.title}</p>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{d.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Users, label: t('hodPortal.statStaff'), value: teachers.length, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: UserCheck, label: t('hodPortal.statFullTime'), value: fullTimeCount, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: Clock, label: t('hodPortal.statPartTime'), value: partTimeCount, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: GraduationCap, label: t('hodPortal.statScientific'), value: scientificCount, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <Tabs defaultValue="teachers" className="w-full">
            <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full flex flex-nowrap justify-start overflow-x-auto [&::-webkit-scrollbar]:hidden mb-3"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", scrollbarWidth: "none" }}>
              <TabsTrigger value="teachers" className="rounded-lg px-4 py-2 text-[12.5px] font-semibold flex-shrink-0">{t('hodPortal.tabTeachers')}</TabsTrigger>
              <TabsTrigger value="groups" className="rounded-lg px-4 py-2 text-[12.5px] font-semibold flex-shrink-0">{t('hodPortal.tabGroups')}</TabsTrigger>
              <TabsTrigger value="loads" className="rounded-lg px-4 py-2 text-[12.5px] font-semibold flex-shrink-0">{t('hodPortal.tabLoads')}</TabsTrigger>
              <TabsTrigger value="syllabi" className="rounded-lg px-4 py-2 text-[12.5px] font-semibold flex-shrink-0 gap-1.5">
                {t('hodPortal.tabSyllabi')}
                {pendingSyllabi.length > 0 && (
                  <span className="h-4.5 min-w-[18px] px-1 rounded-full text-[9.5px] font-bold flex items-center justify-center" style={{ background: "hsl(0 78% 52% / 0.15)", color: "hsl(0 72% 44%)" }}>{pendingSyllabi.length}</span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="teachers">
              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                {teachers.length === 0 ? (
                  <EmptyRow icon={Users} text={t('hodPortal.defaultPosition')} />
                ) : (
                  <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                    {teachers.map((tr: any) => {
                      const tLoads = loads.filter((l: any) => l.teacher_id === tr.user_id);
                      return (
                        <div key={tr.user_id} onClick={() => navigate(`/hod/teachers/${tr.user_id}`)}
                          className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer"
                          style={{ borderColor: "hsl(var(--border))" }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                          <div className="h-10 w-10 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[12px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                            {tr.profile?.avatar_url ? <img src={tr.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{(tr.profile?.first_name?.[0] ?? "")}{(tr.profile?.last_name?.[0] ?? "")}</span>}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{tr.profile?.last_name} {tr.profile?.first_name}</p>
                            <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{tr.profile?.email}</p>
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg flex-shrink-0" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                            {tr.position || t('hodPortal.defaultPosition')}
                          </span>
                          <span className="text-[10.5px] font-semibold px-2 py-1 rounded-lg flex-shrink-0 hidden sm:inline-block" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                            {t('hodPortal.subjectsCount', { n: tLoads.length })}
                          </span>
                          <ArrowUpRight className="h-4 w-4 flex-shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="groups">
              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                {groups.length === 0 ? (
                  <EmptyRow icon={Users} text="—" />
                ) : (
                  <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                    {groups.map((g: any) => {
                      const groupLoads = loads.filter((l: any) => l.group_id === g.id);
                      return (
                        <div key={g.id} onClick={() => { setSelectedGroupId(g.id); setSheetOpen(true); }}
                          className="group flex items-start gap-3.5 px-4 py-3.5 cursor-pointer transition-colors"
                          onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                          <div className="h-10 w-10 rounded-xl flex items-center justify-center font-bold text-[12px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                            {g.name?.slice(0, 2)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{g.name}</p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {groupLoads.length === 0 ? (
                                <span className="text-[10.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.noLoads')}</span>
                              ) : groupLoads.map((l: any) => (
                                <span key={l.id} className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{l.subject?.name_tg}</span>
                              ))}
                            </div>
                          </div>
                          <ArrowUpRight className="h-4 w-4 flex-shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="loads">
              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                {loads.length === 0 ? (
                  <EmptyRow icon={BookOpen} text={t('hodPortal.noLoads')} />
                ) : (
                  <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                    {loads.map((l: any) => (
                      <div key={l.id} className="flex items-center gap-3.5 px-4 py-3.5">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.subject?.name_tg}</p>
                          <p className="text-[11px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>{l.group?.name}</p>
                        </div>
                        <p className="text-[12px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{l.teacher?.last_name} {l.teacher?.first_name}</p>
                        <span className="flex items-center gap-1 text-[11px] font-bold flex-shrink-0" style={{ color: "hsl(var(--foreground))" }}>
                          <Clock className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground))" }} />{l.hours_per_week}
                        </span>
                        <Button variant="ghost" size="icon" onClick={() => removeLoad.mutate(l.id)} className="h-8 w-8 rounded-lg flex-shrink-0 hover:text-rose-600">
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="syllabi">
              <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                {pendingSyllabi.length === 0 ? (
                  <EmptyRow icon={CheckCircle} text="—" />
                ) : (
                  <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                    {pendingSyllabi.map((s: any) => (
                      <div key={s.id} className="flex items-center gap-3.5 px-4 py-3.5">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.title || s.subject?.name_tg}</p>
                          <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.teacher?.last_name} {s.teacher?.first_name} · {s.semester?.academic_year?.name}</p>
                        </div>
                        <div className="flex gap-1.5 flex-shrink-0">
                          <Button size="sm" className="h-8 px-3 rounded-lg text-[11px] gap-1" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "approved" })}>
                            <CheckCircle className="h-3 w-3" />{t('hodPortal.approveBtn')}
                          </Button>
                          <Button size="sm" variant="outline" className="h-8 px-3 rounded-lg text-[11px] gap-1 hover:text-rose-600" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "rejected" })}>
                            <XCircle className="h-3 w-3" />{t('hodPortal.rejectBtn')}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.sideTitle')}</p>
            <div className="space-y-1.5">
              <QuickAction label={t('hodPortal.quickSchedule')} icon={Calendar} onClick={() => navigate("/hod/schedule")} />
              <QuickAction label={t('hodPortal.quickTeachers')} icon={Users} onClick={() => navigate("/hod/teachers")} />
              <QuickAction label={t('hodPortal.quickJournals')} icon={BookOpen} onClick={() => navigate("/hod/journals")} />
              <QuickAction label={t('hodPortal.quickLoads')} icon={ArrowUpRight} onClick={() => navigate("/hod/loads")} />
            </div>
          </div>

          {typeof deptAttendance === "number" && (
            <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Давомоти кафедра</p>
              <div className="flex items-baseline gap-2">
                <span className="text-[24px] font-bold tabular-nums" style={{ color: deptAttendance >= 75 ? "hsl(160 68% 30%)" : "hsl(0 72% 44%)" }}>{deptAttendance}%</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden mt-2" style={{ background: "hsl(var(--muted))" }}>
                <div className="h-full rounded-full" style={{ width: `${deptAttendance}%`, background: deptAttendance >= 75 ? "hsl(160 84% 39%)" : "hsl(0 84% 60%)" }} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Assign load dialog */}
      <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Plus className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">{t('hodPortal.dialogTitle')}</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.labelTeacher')}</Label>
              <Select value={form.teacher_id} onValueChange={v => setForm(p => ({ ...p, teacher_id: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder={t('hodPortal.selectPlaceholder')} /></SelectTrigger>
                <SelectContent>
                  {(teachers as any[]).map(tr => <SelectItem key={tr.user_id} value={tr.user_id}>{tr.profile?.last_name} {tr.profile?.first_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.labelSubject')}</Label>
              <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder={t('hodPortal.selectPlaceholder')} /></SelectTrigger>
                <SelectContent>
                  {(subjects as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.labelGroup')}</Label>
                <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder={t('hodPortal.selectShort')} /></SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.labelHoursPerWeek')}</Label>
                <Input type="number" className="h-10 rounded-xl text-[13px]" value={form.hours_per_week} onChange={e => setForm(p => ({ ...p, hours_per_week: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.labelSemester')}</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder={t('hodPortal.selectSemester')} /></SelectTrigger>
                <SelectContent>
                  {(semesters as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setAssignDialog(false)} className="rounded-xl text-[13px]">{t('hodPortal.cancelBtn')}</Button>
            <Button
              onClick={() => {
                if (!form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id) return;
                assignLoad.mutate();
              }}
              disabled={assignLoad.isPending}
              className="flex-1 rounded-xl text-[13px]"
            >
              {t('hodPortal.assignBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Group Details Sheet ── */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <Users className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <div className="min-w-0 text-left">
                <SheetTitle className="text-[16px] font-bold text-left">{groups.find(g => g.id === selectedGroupId)?.name}</SheetTitle>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodPortal.sheetStudentsTitle')}</p>
              </div>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-2">
            {studentsLoading ? (
              Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
            ) : groupStudents.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-3">
                <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodPortal.noStudents')}</p>
              </div>
            ) : (
              groupStudents.map((s: any) => (
                <div key={s.id} onClick={() => navigate(`/shared/students/${s.id}`)}
                  className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="h-10 w-10 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[12px] flex-shrink-0" style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
                    {s.profile?.avatar_url ? <img src={s.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{s.profile?.last_name?.[0]}{s.profile?.first_name?.[0]}</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.profile?.last_name} {s.profile?.first_name}</p>
                    <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.profile?.email}</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function EmptyRow({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
    <div className="py-16 flex flex-col items-center gap-3">
      <Icon className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
      <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{text}</p>
    </div>
  );
}

function QuickAction({ label, icon: Icon, onClick }: { label: string; icon: React.ElementType; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
      style={{ background: "hsl(var(--muted)/0.5)" }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
        <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
      </div>
      <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
    </button>
  );
}
