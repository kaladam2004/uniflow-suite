import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users, Edit, Trash2, UserPlus, Search, Mail, BookOpen,
  Loader2, Check, Zap, UserCheck, ArrowUpRight, ShieldCheck,
  Copy, Info, GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useMemo, useEffect } from "react";
import { fetchCurriculumHours } from "@/lib/curriculumHours";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

export default function HodTeachersPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [addStep, setAddStep] = useState<1 | 2 | 3>(1);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [targetTeacher, setTargetTeacher] = useState<any>(null);
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [form, setForm] = useState({
    position: "",
    academic_degree: "none",
    work_start_date: "",
    specialization: "",
    is_full_time: true,
    weekly_hours_limit: "18"
  });
  const [regForm, setRegForm] = useState({
    first_name: "",
    last_name: "",
    email: ""
  });
  const [assignForm, setAssignForm] = useState({
    subject_id: "",
    group_id: "",
    semester_id: "",
    hours_per_week: "2",
    lecture_hours: "0",
    lab_hours: "0",
    seminar_hours: "0"
  });

  // Auto-fill lecture/seminar/lab hours from the group's real curriculum
  // link the moment all three are picked — matches /hod/loads. Without
  // this, HODs were left to type hours from memory (or leave them at the
  // "0" default), which made the assignment invisible to the AI scheduler.
  useEffect(() => {
    if (!assignForm.subject_id || !assignForm.group_id || !assignForm.semester_id) return;
    let cancelled = false;
    fetchCurriculumHours(assignForm.group_id, assignForm.semester_id, assignForm.subject_id).then(hours => {
      if (cancelled || !hours) return;
      setAssignForm(p => ({
        ...p,
        lecture_hours: String(hours.lecture_hours),
        seminar_hours: String(hours.seminar_hours),
        lab_hours: String(hours.lab_hours),
        hours_per_week: String(hours.lecture_hours + hours.seminar_hours + hours.lab_hours),
      }));
    });
    return () => { cancelled = true; };
  }, [assignForm.subject_id, assignForm.group_id, assignForm.semester_id]);
  const [saving, setSaving] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);

  // Get department info
  const hodRole = roles.find(r => r.role === 'head_of_department');
  const departmentId = hodRole?.department_id;
  const facultyId = hodRole?.faculty_id;

  const { data: teachers = [], isLoading } = useQuery({
    queryKey: ["hod-teachers-premium-full", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data: roleRows, error: roleErr } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .eq("department_id", departmentId!)
        .is("revoked_at", null);

      if (roleErr) throw roleErr;
      const userIds = Array.from(new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean)));
      if (userIds.length === 0) return [];

      const [profilesRes, tpRes] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email, avatar_url").in("user_id", userIds),
        supabase.from("teacher_profiles").select("*").in("user_id", userIds).is("deleted_at", null),
      ]);

      const profilesMap = new Map((profilesRes.data ?? []).map((p: any) => [p.user_id, p]));
      const tpMap = new Map((tpRes.data ?? []).map((t: any) => [t.user_id, t]));
      const roleMap = new Map((roleRows ?? []).map((r: any) => [r.user_id, r.role]));

      return userIds.map((uid: any) => {
        const tp = (tpMap.get(uid) ?? {}) as any;
        const prof = profilesMap.get(uid) ?? null;
        return {
          id: tp.id ?? `pending-${uid}`,
          user_id: uid,
          role: roleMap.get(uid) ?? 'teacher',
          ...tp,
          profile: prof,
          fullName: prof ? `${prof.last_name} ${prof.first_name}` : "—",
        };
      });
    },
  });

  const { data: loadsCount = {} } = useQuery({
    queryKey: ["hod-loads-count-premium", departmentId],
    enabled: teachers.length > 0,
    queryFn: async () => {
      const userIds = teachers.map((t: any) => t.user_id).filter(Boolean);
      if (!userIds.length) return {};
      const { data } = await supabase
        .from("teacher_loads")
        .select("teacher_id")
        .in("teacher_id", userIds)
        .is("deleted_at", null);
      return (data ?? []).reduce((acc: Record<string, number>, r: any) => {
        acc[r.teacher_id] = (acc[r.teacher_id] || 0) + 1;
        return acc;
      }, {});
    }
  });

  // Data needed for the "assign load" dialog selects
  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-teachers-subjects", departmentId],
    enabled: !!departmentId && assignOpen,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg").eq("department_id", departmentId!).is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["hod-teachers-groups", facultyId],
    enabled: !!facultyId && assignOpen,
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").eq("faculty_id", facultyId!).is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-teachers-semesters"],
    enabled: assignOpen,
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(6);
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    const s = search.toLowerCase().trim();
    if (!s) return teachers;
    return teachers.filter(t =>
      t.fullName.toLowerCase().includes(s) ||
      (t.position ?? "").toLowerCase().includes(s) ||
      (t.specialization ?? "").toLowerCase().includes(s)
    );
  }, [teachers, search]);

  const fullTimeCount = teachers.filter((tr: any) => tr.is_full_time).length;
  const scientificCount = teachers.filter((tr: any) => tr.academic_degree === "phd" || tr.academic_degree === "professor").length;
  const totalLoads = Object.values(loadsCount as Record<string, number>).reduce((a, b) => a + b, 0);

  const handleEdit = (t: any) => {
    setEditingTeacher(t);
    setForm({
      position: t.position || "",
      academic_degree: t.academic_degree || "none",
      work_start_date: t.work_start_date ? t.work_start_date.slice(0, 10) : "",
      specialization: t.specialization || "",
      is_full_time: t.is_full_time ?? true,
      weekly_hours_limit: t.weekly_hours_limit ? t.weekly_hours_limit.toString() : "18",
    });
    setOpen(true);
  };

  const deleteTeacher = async (id: string, userId: string) => {
    if (!confirm(t('hodTeachersPage.confirmDelete'))) return;
    try {
       if (typeof id === "string" && !id.startsWith("pending-")) {
         await supabase.from("teacher_profiles").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
       }
       if (userId && departmentId) {
         await supabase.from("user_roles").update({ revoked_at: new Date().toISOString() } as any).eq("user_id", userId).eq("role", "teacher").eq("department_id", departmentId).is("revoked_at", null);
       }
       toast.success(t('hodTeachersPage.toastDeleted'));
       qc.invalidateQueries({ queryKey: ["hod-teachers-premium-full"] });
    } catch (e: any) {
       toast.error(e.message);
    }
  };

  const handleAssignClick = (t: any) => {
    setTargetTeacher(t);
    setAssignForm({ subject_id: "", group_id: "", semester_id: "", hours_per_week: "2", lecture_hours: "0", lab_hours: "0", seminar_hours: "0" });
    setAssignOpen(true);
  };

  const openAddDialog = () => {
    setRegForm({ first_name: "", last_name: "", email: "" });
    setForm({ position: "", academic_degree: "none", work_start_date: "", specialization: "", is_full_time: true, weekly_hours_limit: "18" });
    setSelectedUser(null);
    setTempPassword(null);
    setAddStep(1);
    setAddOpen(true);
  };

  const closeAddDialog = () => {
    setAddOpen(false);
    setAddStep(1);
    setSelectedUser(null);
    setTempPassword(null);
  };

  const registerNewTeacher = async () => {
    if (!regForm.first_name.trim() || !regForm.last_name.trim() || !regForm.email.trim()) {
      toast.error("Майдонҳои ҳатмиро пур кунед");
      return;
    }
    setAddSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: {
          email: regForm.email.trim(),
          first_name: regForm.first_name.trim(),
          last_name: regForm.last_name.trim(),
          role: "teacher",
          faculty_id: facultyId,
          department_id: departmentId,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setSelectedUser({ user_id: (data as any).user_id, first_name: regForm.first_name, last_name: regForm.last_name, email: regForm.email });
      setTempPassword((data as any).temp_password);
      setAddStep(2);
    } catch (e: any) {
      toast.error(e.message || "Хатогӣ рух дод");
    } finally {
      setAddSaving(false);
    }
  };

  const finishAddTeacher = async () => {
    if (!selectedUser?.user_id) return;
    setAddSaving(true);
    try {
      const { error } = await supabase.from("teacher_profiles").insert({
        user_id: selectedUser.user_id,
        faculty_id: facultyId,
        department_id: departmentId,
        position: form.position || null,
        academic_degree: (form.academic_degree || "none") as any,
        specialization: form.specialization || null,
        is_full_time: form.is_full_time,
        weekly_hours_limit: parseInt(form.weekly_hours_limit, 10) || 18,
        work_start_date: form.work_start_date || null,
      } as any);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["hod-teachers-premium-full"] });
      setAddStep(3);
    } catch (e: any) {
      toast.error(e.message || "Хатогӣ рух дод");
    } finally {
      setAddSaving(false);
    }
  };

  const copyPassword = () => {
    if (!tempPassword) return;
    navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const saveAssign = async () => {
    if (!targetTeacher?.user_id || !assignForm.subject_id || !assignForm.group_id || !assignForm.semester_id) {
      toast.error("Майдонҳои ҳатмиро пур кунед");
      return;
    }
    setAssignSaving(true);
    try {
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: targetTeacher.user_id,
        subject_id: assignForm.subject_id,
        group_id: assignForm.group_id,
        semester_id: assignForm.semester_id,
        hours_per_week: Number(assignForm.hours_per_week) || 2,
        lecture_hours: Number(assignForm.lecture_hours) || 0,
        lab_hours: Number(assignForm.lab_hours) || 0,
        seminar_hours: Number(assignForm.seminar_hours) || 0,
        assigned_by: user!.id,
      } as any);
      if (error) throw error;
      toast.success("Сарбор вобаста карда шуд");
      qc.invalidateQueries({ queryKey: ["hod-loads-count-premium"] });
      setAssignOpen(false);
    } catch (e: any) {
      toast.error(e?.code === "23505" ? "Ин муаллим аллакай ба ҳамин фан/гурӯҳ/семестр таъин шудааст" : (e.message || "Хатогӣ рух дод"));
    } finally {
      setAssignSaving(false);
    }
  };

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodTeachersPage.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder={t('hodTeachersPage.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-9 pr-3 w-[200px] text-[12.5px] rounded-xl outline-none"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}
            />
          </div>
          <Button size="sm" onClick={openAddDialog} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
            <UserPlus className="h-3.5 w-3.5" />{t('hodTeachersPage.addBtn')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Users, label: "Ҷамъи омӯзгорон", value: teachers.length, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: UserCheck, label: "Штатӣ", value: fullTimeCount, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: GraduationCap, label: "Дараҷадор", value: scientificCount, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: BookOpen, label: "Ҷамъи сарбор", value: totalLoads, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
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

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
                <Skeleton className="h-10 w-10 rounded-xl flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-40 rounded" />
                  <Skeleton className="h-3 w-56 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodTeachersPage.emptyState')}</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((tr: any) => {
              const roleLabel = tr.role === "head_of_department" ? t('hodTeachersPage.roleHod') : t('hodTeachersPage.roleTeacher');
              const loadN = (loadsCount as any)[tr.user_id] || 0;
              return (
                <div
                  key={tr.id}
                  onClick={() => navigate(`/hod/teachers/${tr.user_id}`)}
                  className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-10 w-10 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[12px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                    {tr.profile?.avatar_url ? (
                      <img src={tr.profile.avatar_url} className="h-full w-full object-cover" alt="" />
                    ) : (
                      <span>{initials(tr.profile?.last_name, tr.profile?.first_name)}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{tr.profile?.last_name} {tr.profile?.first_name}</p>
                    <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{tr.specialization || t('hodTeachersPage.noSpecialization')}</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg flex-shrink-0 hidden sm:inline-block" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                    {tr.position || roleLabel}
                  </span>
                  <span className="text-[10.5px] truncate max-w-[160px] flex-shrink-0 hidden md:inline-block" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Mail className="h-3 w-3 inline mr-1 -mt-0.5" />{tr.profile?.email || t('hodTeachersPage.noEmail')}
                  </span>
                  <span className="text-[10.5px] font-semibold px-2 py-1 rounded-lg flex-shrink-0 hidden sm:inline-block" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                    {t('hodTeachersPage.loadCount', { n: loadN })}
                  </span>

                  <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => { e.stopPropagation(); handleAssignClick(tr); }}
                      className="h-8 w-8 rounded-lg"
                      title={t('hodTeachersPage.assignBtn')}
                    >
                      <Zap className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => { e.stopPropagation(); handleEdit(tr); }}
                      className="h-8 w-8 rounded-lg"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => { e.stopPropagation(); deleteTeacher(tr.id, tr.user_id); }}
                      className="h-8 w-8 rounded-lg hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <ArrowUpRight className="h-4 w-4 flex-shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Edit teacher dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <ShieldCheck className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">{t('hodTeachersPage.dialogTitle')}</DialogTitle>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{editingTeacher?.profile?.last_name} {editingTeacher?.profile?.first_name}</p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelPosition')}</Label>
                <Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelDegree')}</Label>
                <Select value={form.academic_degree} onValueChange={(v) => setForm({ ...form, academic_degree: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('hodTeachersPage.degreeNone')}</SelectItem>
                    <SelectItem value="phd">{t('hodTeachersPage.degreePhd')}</SelectItem>
                    <SelectItem value="professor">{t('hodTeachersPage.degreeProfessor')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelSpecialization')}</Label>
                <Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelWorkStart')}</Label>
                <Input type="date" value={form.work_start_date} onChange={(e) => setForm({ ...form, work_start_date: e.target.value })} className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">{t('hodTeachersPage.cancelBtn')}</Button>
            <Button onClick={async () => {
              setSaving(true);
              try {
                await supabase.from("teacher_profiles").update({
                  position: form.position || null,
                  academic_degree: (form.academic_degree || "none") as any,
                  specialization: form.specialization || null,
                  is_full_time: form.is_full_time,
                  weekly_hours_limit: parseInt(form.weekly_hours_limit, 10) || 18,
                  work_start_date: form.work_start_date || null,
                }).eq("id", editingTeacher.id);
                toast.success(t('hodTeachersPage.toastUpdated'));
                setOpen(false);
                qc.invalidateQueries({ queryKey: ["hod-teachers-premium-full"] });
              } catch (e: any) { toast.error(e.message); }
              finally { setSaving(false); }
            }} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {t('hodTeachersPage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add teacher dialog (register user → fill профили) ── */}
      <Dialog open={addOpen} onOpenChange={(v) => { if (!v) closeAddDialog(); else setAddOpen(true); }}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <UserPlus className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">{t('hodTeachersPage.addBtn')}</DialogTitle>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {addStep === 1 ? "Қадами 1 аз 2 — маълумоти корбар" : addStep === 2 ? "Қадами 2 аз 2 — маълумоти касбӣ" : "Тайёр аст"}
                </p>
              </div>
            </div>
          </DialogHeader>

          {addStep === 1 && (
            <>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ном <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                    <Input value={regForm.first_name} onChange={(e) => setRegForm({ ...regForm, first_name: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Насаб <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                    <Input value={regForm.last_name} onChange={(e) => setRegForm({ ...regForm, last_name: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Email <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                  <Input type="email" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} className="h-10 rounded-xl text-[13px]" placeholder="example@smartums.tj" />
                </div>
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 80% 48% / 0.2)" }}>
                  <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(217 80% 48%)" }} />
                  <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(217 80% 42%)" }}>
                    Ба омӯзгор ҳисоби нав бо парол сохта мешавад ва нақши "Омӯзгор" дар кафедраи шумо дода мешавад.
                  </p>
                </div>
              </div>
              <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
                <Button variant="ghost" onClick={closeAddDialog} className="rounded-xl text-[13px]">{t('hodTeachersPage.cancelBtn')}</Button>
                <Button onClick={registerNewTeacher} disabled={addSaving} className="flex-1 rounded-xl text-[13px] gap-1.5">
                  {addSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Идома
                </Button>
              </DialogFooter>
            </>
          )}

          {addStep === 2 && (
            <>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelPosition')}</Label>
                    <Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelDegree')}</Label>
                    <Select value={form.academic_degree} onValueChange={(v) => setForm({ ...form, academic_degree: v })}>
                      <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t('hodTeachersPage.degreeNone')}</SelectItem>
                        <SelectItem value="phd">{t('hodTeachersPage.degreePhd')}</SelectItem>
                        <SelectItem value="professor">{t('hodTeachersPage.degreeProfessor')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelSpecialization')}</Label>
                    <Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodTeachersPage.labelWorkStart')}</Label>
                    <Input type="date" value={form.work_start_date} onChange={(e) => setForm({ ...form, work_start_date: e.target.value })} className="h-10 rounded-xl text-[13px]" />
                  </div>
                </div>
              </div>
              <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
                <Button variant="ghost" onClick={closeAddDialog} className="rounded-xl text-[13px]">{t('hodTeachersPage.cancelBtn')}</Button>
                <Button onClick={finishAddTeacher} disabled={addSaving} className="flex-1 rounded-xl text-[13px] gap-1.5">
                  {addSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{t('hodTeachersPage.saveBtn')}
                </Button>
              </DialogFooter>
            </>
          )}

          {addStep === 3 && (
            <div className="p-6 space-y-5 text-center">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center mx-auto" style={{ background: "hsl(160 70% 36% / 0.1)" }}>
                <ShieldCheck className="h-7 w-7" style={{ color: "hsl(160 68% 30%)" }} />
              </div>
              <div>
                <h3 className="text-[16px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Омӯзгор илова карда шуд!</h3>
                <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумотро ба омӯзгор фиристед</p>
              </div>
              <div className="rounded-xl p-5 space-y-4 text-left" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Email</p>
                  <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{selectedUser?.email}</p>
                </div>
                <div className="h-px" style={{ background: "hsl(var(--border))" }} />
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Пароли муваққатӣ</p>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                    <code className="text-[18px] font-bold tracking-wider" style={{ color: "hsl(var(--foreground))" }}>{tempPassword}</code>
                    <Button variant="ghost" size="icon" onClick={copyPassword} className="h-8 w-8 rounded-lg flex-shrink-0">
                      {copied ? <Check className="h-4 w-4" style={{ color: "hsl(160 84% 39%)" }} /> : <Copy className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />}
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl text-left" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
                <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(38 84% 38%)" }} />
                <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(38 70% 30%)" }}>
                  Ин парол танҳо як бор нишон дода мешавад. Корбар дар воридшавии аввал бояд онро иваз кунад.
                </p>
              </div>
              <Button onClick={closeAddDialog} className="w-full rounded-xl text-[13px]">Хуб шуд</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Assign load dialog ── */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(38 92% 50% / 0.12)" }}>
                <Zap className="h-5 w-5" style={{ color: "hsl(38 84% 38%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">{t('hodTeachersPage.assignBtn')}</DialogTitle>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{targetTeacher?.profile?.last_name} {targetTeacher?.profile?.first_name}</p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фан <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Select value={assignForm.subject_id} onValueChange={(v) => setAssignForm({ ...assignForm, subject_id: v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Фанро интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  {(subjects as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Select value={assignForm.group_id} onValueChange={(v) => setAssignForm({ ...assignForm, group_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Гурӯҳ" /></SelectTrigger>
                  <SelectContent>
                    {(groups as any[]).map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Семестр <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Select value={assignForm.semester_id} onValueChange={(v) => setAssignForm({ ...assignForm, semester_id: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Семестр" /></SelectTrigger>
                  <SelectContent>
                    {(semesters as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соат/ҳафта</Label>
                <Input type="number" className="h-10 rounded-xl text-[13px]" value={assignForm.hours_per_week} onChange={(e) => setAssignForm({ ...assignForm, hours_per_week: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Лексия</Label>
                <Input type="number" className="h-10 rounded-xl text-[13px]" value={assignForm.lecture_hours} onChange={(e) => setAssignForm({ ...assignForm, lecture_hours: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Амалӣ</Label>
                <Input type="number" className="h-10 rounded-xl text-[13px]" value={assignForm.seminar_hours} onChange={(e) => setAssignForm({ ...assignForm, seminar_hours: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Лаборат.</Label>
                <Input type="number" className="h-10 rounded-xl text-[13px]" value={assignForm.lab_hours} onChange={(e) => setAssignForm({ ...assignForm, lab_hours: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setAssignOpen(false)} className="rounded-xl text-[13px]">{t('hodTeachersPage.cancelBtn')}</Button>
            <Button onClick={saveAssign} disabled={assignSaving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {assignSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}{t('hodTeachersPage.assignBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
