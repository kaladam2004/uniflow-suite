import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { 
  Users, Edit, Trash2, UserPlus, Search, Filter, Mail, Phone, 
  Briefcase, GraduationCap, Clock, ChevronRight, Loader2, X, Check, BookOpen, Plus 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function HodTeachersPage() {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  
  const [open, setOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [addStep, setAddStep] = useState<1 | 2>(1);
  const [addTab, setAddTab] = useState("search");
  const [search, setSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<any>(null);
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
  const [saving, setSaving] = useState(false);

  // Get department info
  const hodRole = roles.find(r => r.role === 'head_of_department');
  const departmentId = hodRole?.department_id;
  const facultyId = hodRole?.faculty_id;

  const { data: teachers = [], isLoading } = useQuery({
    queryKey: ["hod-teachers-full", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      // 1. Get all teacher user_ids assigned to this department via user_roles
      const { data: roleRows, error: roleErr } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "teacher")
        .eq("department_id", departmentId!)
        .is("revoked_at", null);
      if (roleErr) {
        console.error("HOD teachers role query error:", roleErr);
        return [];
      }
      const userIds = Array.from(new Set((roleRows ?? []).map((r: any) => r.user_id).filter(Boolean)));
      if (userIds.length === 0) return [];

      // 2. Fetch teacher_profiles + profiles in parallel
      const [profilesRes, tpRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_id, first_name, last_name, email, phone, avatar_url")
          .in("user_id", userIds),
        supabase
          .from("teacher_profiles")
          .select("*")
          .in("user_id", userIds)
          .is("deleted_at", null),
      ]);

      const profilesMap = new Map((profilesRes.data ?? []).map((p: any) => [p.user_id, p]));
      const tpMap = new Map((tpRes.data ?? []).map((t: any) => [t.user_id, t]));

      // 3. Merge — every teacher (by user_role) appears, with optional profile/teacher_profile
      return userIds.map((uid) => {
        const tp = tpMap.get(uid) ?? {};
        const prof = profilesMap.get(uid) ?? null;
        return {
          id: tp.id ?? `pending-${uid}`,
          user_id: uid,
          ...tp,
          profile: prof,
        };
      });
    },
  });

  const { data: searchResults = [], isLoading: searchLoading } = useQuery({
    queryKey: ["hod-user-search", userSearch],
    enabled: userSearch.length > 2,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, email")
        .or(`first_name.ilike.%${userSearch}%,last_name.ilike.%${userSearch}%,email.ilike.%${userSearch}%`)
        .limit(5);
      return data ?? [];
    }
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-subjects-assignment", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("id, name_tg, code")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      return data ?? [];
    }
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["hod-groups-assignment", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("groups")
        .select("id, name, course")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null);
      return data ?? [];
    }
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-semesters-assignment"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .order("start_date", { ascending: false })
        .limit(4);
      return data ?? [];
    }
  });

  const handleRegisterTeacher = async () => {
    if (!regForm.email || !regForm.first_name || !regForm.last_name) {
       toast.error("Лутфан тамоми майдонҳоро пур кунед");
       return;
    }
    try {
       setSaving(true);
       const { data, error } = await supabase.functions.invoke("admin-manage-user", {
          body: {
             ...regForm,
             role: "teacher",
             department_id: departmentId,
             faculty_id: facultyId
          }
       });

       if (error) throw error;
       
       setSelectedUser({ user_id: data.user_id, ...regForm });
       setAddStep(2);
       toast.success("Корбар бақайд гирифта шуд. Акнун профили омӯзгориро пур кунед.");
    } catch (e: any) {
       console.error("Registration error:", e);
       const errorMsg = e.context?.json?.error || e.message || "Хатогӣ ҳангоми бақайдгирӣ";
       toast.error(errorMsg);
    } finally {
       setSaving(false);
    }
  };

  const handleAssignSubject = async () => {
    if (!targetTeacher || !assignForm.subject_id || !assignForm.group_id || !assignForm.semester_id) return;
    try {
      setSaving(true);
      const teacherUserId = targetTeacher.profile?.user_id ?? targetTeacher.user_id;
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: teacherUserId,
        subject_id: assignForm.subject_id,
        group_id: assignForm.group_id,
        semester_id: assignForm.semester_id,
        hours_per_week: parseInt(assignForm.hours_per_week, 10) || 2,
        lecture_hours: parseInt(assignForm.lecture_hours, 10) || 0,
        lab_hours: parseInt(assignForm.lab_hours, 10) || 0,
        seminar_hours: parseInt(assignForm.seminar_hours, 10) || 0,
        assigned_by: user?.id
      });
      if (error) throw error;
      toast.success("Фан бо муваффақият вобаста карда шуд");
      setAssignOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddTeacher = async () => {
    if (!selectedUser || !departmentId) return;
    try {
      setSaving(true);
      
      // 1. Create/Update teacher profile
      const { data: existingProf } = await supabase
        .from("teacher_profiles")
        .select("id")
        .eq("user_id", selectedUser.user_id)
        .maybeSingle();

      const profileData = {
        department_id: departmentId,
        faculty_id: facultyId,
        position: form.position || null,
        academic_degree: (form.academic_degree || "none") as any,
        specialization: form.specialization || null,
        is_full_time: form.is_full_time,
        weekly_hours_limit: parseInt(form.weekly_hours_limit, 10) || 18,
        work_start_date: form.work_start_date || null,
        deleted_at: null,
      };

      if (existingProf) {
        const { error: upErr } = await supabase
          .from("teacher_profiles")
          .update(profileData)
          .eq("id", existingProf.id);
        if (upErr) throw upErr;
      } else {
        const { error: insErr } = await supabase
          .from("teacher_profiles")
          .insert({ user_id: selectedUser.user_id, ...profileData });
        if (insErr) throw insErr;
      }

      // 2. Grant teacher role for this department
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", selectedUser.user_id)
        .eq("role", "teacher")
        .eq("department_id", departmentId)
        .maybeSingle();

      if (!existingRole) {
        await supabase.from("user_roles").insert({
          user_id: selectedUser.user_id,
          role: "teacher",
          department_id: departmentId,
          faculty_id: facultyId,
          granted_by: user?.id
        } as any);
      }

      toast.success("Омӯзгор бо муваффақият илова шуд");
      setAddOpen(false);
      setAddStep(1);
      setAddTab("search");
      setSelectedUser(null);
      setUserSearch("");
      setRegForm({ first_name: "", last_name: "", email: "" });
      setForm({ position: "", academic_degree: "none", work_start_date: "", specialization: "", is_full_time: true, weekly_hours_limit: "18" });
      qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const saveTeacher = async () => {
    if (!editingTeacher) return;
    try {
      setSaving(true);
      const { error } = await supabase.from("teacher_profiles").update({
        position: form.position || null,
        academic_degree: (form.academic_degree || "none") as any,
        specialization: form.specialization || null,
        is_full_time: form.is_full_time,
        weekly_hours_limit: parseInt(form.weekly_hours_limit, 10) || 18,
        work_start_date: form.work_start_date || null,
      }).eq("id", editingTeacher.id);
      
      if (error) throw error;
      
      toast.success("Маълумот навсозӣ шуд");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteTeacher = async (id: string) => {
    if (!confirm("Оё шумо мутмаинед, ки ин омӯзгорро аз кафедра хориҷ кардан мехоҳед?")) return;
    try {
       // Find the teacher record
       const t = teachers.find((x: any) => x.id === id);
       if (!t) return;

       // Soft-delete teacher_profiles if it exists (real id, not "pending-*")
       if (typeof id === "string" && !id.startsWith("pending-")) {
         const { error } = await supabase
           .from("teacher_profiles")
           .update({ deleted_at: new Date().toISOString() } as any)
           .eq("id", id);
         if (error) throw error;
       }

       // Revoke teacher role for this department
       if (t.user_id && departmentId) {
         await supabase
           .from("user_roles")
           .update({ revoked_at: new Date().toISOString() } as any)
           .eq("user_id", t.user_id)
           .eq("role", "teacher")
           .eq("department_id", departmentId)
           .is("revoked_at", null);
       }

       toast.success("Омӯзгор хориҷ карда шуд");
       qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
       toast.error(e.message);
    }
  };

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

  const handleAddClick = () => {
    setAddStep(1);
    setAddTab("search");
    setSelectedUser(null);
    setUserSearch("");
    setRegForm({ first_name: "", last_name: "", email: "" });
    setForm({
      position: "",
      academic_degree: "none",
      work_start_date: "",
      specialization: "",
      is_full_time: true,
      weekly_hours_limit: "18"
    });
    setAddOpen(true);
  };

  const handleAssignClick = (t: any) => {
    setTargetTeacher(t);
    setAssignForm({ subject_id: "", group_id: "", semester_id: "", hours_per_week: "2", lecture_hours: "0", lab_hours: "0", seminar_hours: "0" });
    setAssignOpen(true);
  };

  const calcExperienceYears = (workStartDate: string | null): number => {
    if (!workStartDate) return 0;
    const start = new Date(workStartDate);
    const now = new Date();
    return Math.max(0, now.getFullYear() - start.getFullYear() - (
      now.getMonth() < start.getMonth() ||
      (now.getMonth() === start.getMonth() && now.getDate() < start.getDate()) ? 1 : 0
    ));
  };

  const filtered = teachers.filter((t: any) => {
     const name = `${t.profile?.last_name} ${t.profile?.first_name}`.toLowerCase();
     return name.includes(search.toLowerCase()) || (t.position ?? "").toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Users className="h-3 w-3 mr-1" />
              Ҳайати таълимӣ
            </div>
            <h1 className="premium-h1">Омӯзгорони кафедра</h1>
            <p className="premium-subtitle">Идоракунии ҳайати профессорону омӯзгорони кафедра ва таҷрибаи онҳо.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи омӯзгор..."
                className="h-10 pl-10 w-[240px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button onClick={handleAddClick} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
               <UserPlus className="h-4 w-4" />
               Иловаи омӯзгор
            </Button>
          </div>
        </div>

        {/* ── Grid ───────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                 <div key={i} className="premium-card p-6 space-y-4">
                    <div className="flex items-center gap-4">
                       <Skeleton className="h-12 w-12 rounded-2xl" />
                       <div className="space-y-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-20" />
                       </div>
                    </div>
                    <Skeleton className="h-20 w-full rounded-xl" />
                 </div>
              ))
           ) : filtered.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
                 <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <Users className="h-8 w-8 text-slate-300" />
                 </div>
                 <h3 className="font-bold text-slate-700">Омӯзгорон нестанд</h3>
                 <p className="text-xs text-muted-foreground mt-1">Ягон омӯзгор ба ин кафедра вобаста нашудааст.</p>
              </div>
           ) : (
              filtered.map((t: any) => (
                 <div key={t.id} className="premium-card p-6 group hover:border-primary/30 transition-all hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex flex-col h-full">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
                       <GraduationCap className="h-16 w-16 text-primary" />
                    </div>

                    <div className="flex items-start gap-4 mb-5">
                       <Avatar className="h-14 w-14 rounded-2xl ring-2 ring-white shadow-md">
                          {t.profile?.avatar_url && <img src={t.profile.avatar_url} className="object-cover" />}
                          <AvatarFallback className="bg-primary/5 text-primary text-sm font-black">
                             {initials(t.profile?.last_name, t.profile?.first_name)}
                          </AvatarFallback>
                       </Avatar>
                       <div className="min-w-0">
                          <h4 className="font-bold text-sm leading-tight group-hover:text-primary transition-colors truncate">
                             {t.profile?.last_name} {t.profile?.first_name}
                          </h4>
                          <div className="mt-1.5">
                             <SmartBadge variant="info" className="text-[9px] px-2 py-0.5">
                                {t.position || "Омӯзгор"}
                             </SmartBadge>
                          </div>
                       </div>
                    </div>

                    <div className="space-y-3 flex-1">
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{t.profile?.email ?? "Email мавҷуд нест"}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{t.profile?.phone ?? "Телефон мавҷуд нест"}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <GraduationCap className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{t.academic_degree ?? "Дараҷа мавҷуд нест"}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>Таҷриба: <span className="font-black text-slate-800">{calcExperienceYears(t.work_start_date)} сол</span></span>
                       </div>
                    </div>

                    <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between">
                       <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(t)} className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary">
                             <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteTeacher(t.id)} className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600">
                             <Trash2 className="h-4 w-4" />
                          </Button>
                       </div>
                        <div onClick={() => handleAssignClick(t)} className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all cursor-pointer shadow-sm">
                           <ChevronRight className="h-4 w-4" />
                        </div>
                     </div>
                  </div>
               ))
            )}
         </div>

      </div>

      {/* ── Assign Subject Modal ────────────────────────────── */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-amber-500/5 border-b border-amber-500/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20">
                   <BookOpen className="h-5 w-5" />
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">Вобастакунии фан</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Омӯзгор: {targetTeacher?.profile?.last_name} {targetTeacher?.profile?.first_name}</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={() => setAssignOpen(false)} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-5">
             <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Фанни таълимӣ</Label>
                <Select value={assignForm.subject_id} onValueChange={(v) => setAssignForm({ ...assignForm, subject_id: v })}>
                   <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                      <SelectValue placeholder="Интихоби фан..." />
                   </SelectTrigger>
                   <SelectContent className="rounded-xl">
                      {subjects.map((s: any) => (
                         <SelectItem key={s.id} value={s.id}>{s.code ? `[${s.code}] ` : ""}{s.name_tg}</SelectItem>
                      ))}
                   </SelectContent>
                </Select>
             </div>

             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Гурӯҳи академӣ</Label>
                   <Select value={assignForm.group_id} onValueChange={(v) => setAssignForm({ ...assignForm, group_id: v })}>
                      <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                         <SelectValue placeholder="Интихоб..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                         {groups.map((g: any) => (
                            <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                         ))}
                      </SelectContent>
                   </Select>
                </div>
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Соат дар ҳафта</Label>
                   <Input
                      type="number"
                      min="1"
                      value={assignForm.hours_per_week}
                      onChange={(e) => setAssignForm({ ...assignForm, hours_per_week: e.target.value })}
                      className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                   />
                </div>
             </div>

             <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Маъруза</Label>
                   <Input
                      type="number"
                      min="0"
                      value={assignForm.lecture_hours}
                      onChange={(e) => setAssignForm({ ...assignForm, lecture_hours: e.target.value })}
                      className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold text-center"
                   />
                </div>
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Амалӣ</Label>
                   <Input
                      type="number"
                      min="0"
                      value={assignForm.seminar_hours}
                      onChange={(e) => setAssignForm({ ...assignForm, seminar_hours: e.target.value })}
                      className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold text-center"
                   />
                </div>
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Лаборатория</Label>
                   <Input
                      type="number"
                      min="0"
                      value={assignForm.lab_hours}
                      onChange={(e) => setAssignForm({ ...assignForm, lab_hours: e.target.value })}
                      className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold text-center"
                   />
                </div>
             </div>

             <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Семестр</Label>
                <Select value={assignForm.semester_id} onValueChange={(v) => setAssignForm({ ...assignForm, semester_id: v })}>
                   <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold text-xs">
                      <SelectValue placeholder="Интихоби семестр..." />
                   </SelectTrigger>
                   <SelectContent className="rounded-xl">
                      {semesters.map((s: any) => (
                         <SelectItem key={s.id} value={s.id}>
                            {s.academic_year?.name} — {s.type === "autumn" ? "Баст 1" : "Баст 2"}
                         </SelectItem>
                      ))}
                   </SelectContent>
                </Select>
             </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setAssignOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
               Бекор
            </Button>
            <Button onClick={handleAssignSubject} disabled={saving || !assignForm.subject_id || !assignForm.group_id || !assignForm.semester_id || !assignForm.hours_per_week} className="h-11 px-8 rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/20 font-black text-xs gap-2 border-none">
               {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Вобаста кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Modal ─────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                   <Edit className="h-5 w-5" />
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">Таҳрири маълумот</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Омӯзгори кафедра</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-6">
             <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Вазифа</Label>
                      <Input 
                         value={form.position} 
                         onChange={(e) => setForm({ ...form, position: e.target.value })} 
                         className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                         placeholder="масалан: Дотсент"
                      />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Дараҷаи илмӣ</Label>
                      <Select value={form.academic_degree} onValueChange={(v) => setForm({ ...form, academic_degree: v })}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                            <SelectValue />
                         </SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl">
                            <SelectItem value="none">Мавҷуд нест</SelectItem>
                            <SelectItem value="bachelor">Бакалавр</SelectItem>
                            <SelectItem value="specialist">Специалист</SelectItem>
                            <SelectItem value="master">Магистр</SelectItem>
                            <SelectItem value="phd">PhD / Номзади илм</SelectItem>
                            <SelectItem value="professor">Профессор / Доктори илм</SelectItem>
                         </SelectContent>
                      </Select>
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ихтисос</Label>
                      <Input
                         value={form.specialization}
                         onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                         className="h-12 rounded-xl bg-white/80 border-slate-200 font-medium"
                         placeholder="масалан: Информатика"
                      />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Санаи шурӯи кор</Label>
                      <Input
                         type="date"
                         value={form.work_start_date}
                         onChange={(e) => setForm({ ...form, work_start_date: e.target.value })}
                         className="h-12 rounded-xl bg-white/80 border-slate-200 font-medium"
                      />
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ҳадди соат (ҳафта)</Label>
                      <Input 
                         type="number" 
                         value={form.weekly_hours_limit} 
                         onChange={(e) => setForm({ ...form, weekly_hours_limit: e.target.value })} 
                         className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                      />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Реҷаи корӣ</Label>
                      <Select value={form.is_full_time ? "true" : "false"} onValueChange={(v) => setForm({ ...form, is_full_time: v === "true" })}>
                         <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                            <SelectValue />
                         </SelectTrigger>
                         <SelectContent className="rounded-xl shadow-2xl">
                            <SelectItem value="true">Штатӣ (Full-time)</SelectItem>
                            <SelectItem value="false">Ҳамкор (Part-time)</SelectItem>
                         </SelectContent>
                      </Select>
                   </div>
                </div>
             </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
               Бекор
            </Button>
            <Button onClick={saveTeacher} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
               {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Сабт ва навсозӣ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* ── Add Modal ──────────────────────────────────────── */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                   <UserPlus className="h-5 w-5" />
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">Иловаи омӯзгор</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Ҷустуҷӯ ва вобастакунӣ</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={() => setAddOpen(false)} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-6">
             {addStep === 1 ? (
                <Tabs value={addTab} onValueChange={setAddTab} className="w-full">
                   <TabsList className="grid w-full grid-cols-2 rounded-xl bg-slate-100/80 p-1 mb-6">
                      <TabsTrigger value="search" className="rounded-lg font-bold text-[10px] uppercase tracking-widest py-2">Ҷустуҷӯ</TabsTrigger>
                      <TabsTrigger value="new" className="rounded-lg font-bold text-[10px] uppercase tracking-widest py-2">Бақайдгирии нав</TabsTrigger>
                   </TabsList>

                   <TabsContent value="search" className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
                      <div className="space-y-2">
                         <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ҷустуҷӯи корбар</Label>
                         <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                              placeholder="Ном ё почтаи корбар..."
                              value={userSearch}
                              onChange={(e) => setUserSearch(e.target.value)}
                              className="h-12 pl-10 rounded-xl bg-white/80 border-slate-200 font-medium"
                            />
                         </div>
                         <p className="text-[9px] text-muted-foreground ml-1">Ҳадди ақал 3 ҳарф ворид кунед</p>
                      </div>

                      <div className="space-y-2 min-h-[160px]">
                         {searchLoading ? (
                            <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary/40" /></div>
                         ) : userSearch.length > 2 && searchResults.length === 0 ? (
                            <div className="text-center py-8 text-[11px] text-muted-foreground italic">Корбар ёфт нашуд</div>
                         ) : (
                            <div className="space-y-2">
                               {searchResults.map((u: any) => (
                                  <div 
                                     key={u.user_id} 
                                     onClick={() => setSelectedUser(u)}
                                     className={cn(
                                        "p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between",
                                        selectedUser?.user_id === u.user_id 
                                          ? "border-primary bg-primary/5 ring-1 ring-primary/20" 
                                          : "border-slate-100 hover:border-slate-200 hover:bg-slate-50"
                                     )}
                                  >
                                     <div className="flex flex-col">
                                        <span className="font-bold text-xs">{u.last_name} {u.first_name}</span>
                                        <span className="text-[10px] text-muted-foreground">{u.email}</span>
                                     </div>
                                     {selectedUser?.user_id === u.user_id && <Check className="h-4 w-4 text-primary" />}
                                  </div>
                               ))}
                            </div>
                         )}
                      </div>
                   </TabsContent>

                   <TabsContent value="new" className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Насаб</Label>
                            <Input 
                               value={regForm.last_name}
                               onChange={(e) => setRegForm({ ...regForm, last_name: e.target.value })}
                               className="h-12 rounded-xl border-slate-200 font-bold"
                            />
                         </div>
                         <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ном</Label>
                            <Input 
                               value={regForm.first_name}
                               onChange={(e) => setRegForm({ ...regForm, first_name: e.target.value })}
                               className="h-12 rounded-xl border-slate-200 font-bold"
                            />
                         </div>
                      </div>
                      <div className="space-y-2">
                         <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Почтаи электронӣ (Login)</Label>
                         <Input 
                            type="email"
                            placeholder="teacher@smartums.tj"
                            value={regForm.email}
                            onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                            className="h-12 rounded-xl border-slate-200 font-bold"
                         />
                      </div>
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                         <p className="text-[10px] text-muted-foreground font-medium leading-relaxed">Пас аз бақайдгирӣ, барои корбар гузарвожаи муваққатӣ сохта мешавад ва ӯ бояд ҳангоми воридшавӣ онро иваз кунад.</p>
                      </div>
                   </TabsContent>
                </Tabs>
             ) : (
                <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
                   <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10 mb-4">
                      <div className="flex items-center gap-3">
                         <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-black text-xs">
                            {initials(selectedUser?.last_name, selectedUser?.first_name)}
                         </div>
                         <div>
                            <p className="font-bold text-xs leading-none">{selectedUser?.last_name} {selectedUser?.first_name}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">{selectedUser?.email}</p>
                         </div>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                         <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Вазифа</Label>
                         <Input 
                            value={form.position} 
                            onChange={(e) => setForm({ ...form, position: e.target.value })} 
                            className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold text-xs"
                            placeholder="масалан: Муаллим"
                         />
                      </div>
                      <div className="space-y-2">
                         <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Дараҷа</Label>
                         <Select value={form.academic_degree} onValueChange={(v) => setForm({ ...form, academic_degree: v })}>
                            <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200 font-bold text-xs">
                               <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                               <SelectItem value="none">Мавҷуд нест</SelectItem>
                               <SelectItem value="bachelor">Бакалавр</SelectItem>
                               <SelectItem value="specialist">Специалист</SelectItem>
                               <SelectItem value="master">Магистр</SelectItem>
                               <SelectItem value="phd">PhD / Номзади илм</SelectItem>
                               <SelectItem value="professor">Профессор / Доктори илм</SelectItem>
                            </SelectContent>
                         </Select>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                         <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Ихтисос</Label>
                         <Input
                            value={form.specialization}
                            onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                            className="h-11 rounded-xl bg-white/80 border-slate-200 font-medium text-xs"
                            placeholder="масалан: Информатика"
                         />
                      </div>
                      <div className="space-y-2">
                         <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Санаи шурӯи кор</Label>
                         <Input
                            type="date"
                            value={form.work_start_date}
                            onChange={(e) => setForm({ ...form, work_start_date: e.target.value })}
                            className="h-11 rounded-xl bg-white/80 border-slate-200 font-medium text-xs"
                         />
                      </div>
                   </div>
                </div>
             )}
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setAddOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
               Бекор
            </Button>
            {addStep === 1 ? (
               addTab === "search" ? (
                  <Button onClick={() => setAddStep(2)} disabled={!selectedUser} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
                     Давом додан <ChevronRight className="h-4 w-4" />
                  </Button>
               ) : (
                  <Button onClick={handleRegisterTeacher} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
                     {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Бақайдгирӣ"}
                  </Button>
               )
            ) : (
               <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setAddStep(1)} className="h-11 px-4 rounded-xl font-black text-xs">
                     Ба ақиб
                  </Button>
                  <Button onClick={handleAddTeacher} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
                     {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Илова кардан"}
                  </Button>
               </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
