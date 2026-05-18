import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users, Edit, Trash2, UserPlus, Search, Mail, Filter,
  GraduationCap, ChevronRight, Loader2, X, Check, BookOpen,
  UserCircle, CheckCircle, Zap, UserCheck, ArrowUpRight,
  ShieldCheck, MapPin, Activity
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SmartBadge } from "@/components/smart";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

const ROLE_LABEL_TONES: Record<string, "success" | "info" | "warn" | "violet" | "neutral"> = {
  head_of_department: "warn",
  teacher: "success",
};

export default function HodTeachersPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  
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

  const filtered = useMemo(() => {
    const s = search.toLowerCase().trim();
    if (!s) return teachers;
    return teachers.filter(t => 
      t.fullName.toLowerCase().includes(s) || 
      (t.position ?? "").toLowerCase().includes(s) ||
      (t.specialization ?? "").toLowerCase().includes(s)
    );
  }, [teachers, search]);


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

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <ShieldCheck className="h-3 w-3 mr-1" />
              Personnel Management
            </div>
            <h1 className="premium-h1">{t('hodTeachersPage.title')}</h1>
            <p className="premium-subtitle">{t('hodTeachersPage.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder={t('hodTeachersPage.searchPlaceholder')}
                className="h-10 pl-10 w-[240px] bg-white/80 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all rounded-xl font-bold"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button onClick={() => setAddOpen(true)} className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 gap-2 font-black text-[10px] uppercase tracking-widest text-white border-none">
                <UserPlus className="h-4 w-4" />
                {t('hodTeachersPage.addBtn')}
            </Button>
          </div>
        </div>


        {/* ── Teachers Grid ─────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {isLoading ? (
              Array.from({ length: 9 }).map((_, i) => (
                 <div key={i} className="premium-card p-6 space-y-4">
                    <Skeleton className="h-14 w-14 rounded-2xl" />
                    <Skeleton className="h-8 w-full rounded-xl" />
                 </div>
              ))
           ) : filtered.length === 0 ? (
              <div className="col-span-full py-24 text-center bg-slate-50/50 rounded-[40px] border-2 border-dashed border-slate-100">
                 <Users className="h-12 w-12 text-slate-100 mx-auto mb-4" />
                 <p className="text-muted-foreground italic text-sm">{t('hodTeachersPage.emptyState')}</p>
              </div>
           ) : (
              filtered.map((t: any) => {
                 const roleLabel = t.role === "head_of_department" ? t('hodTeachersPage.roleHod') : t.role === "teacher" ? t('hodTeachersPage.roleTeacher') : t.role;
              const roleTone = ROLE_LABEL_TONES[t.role] ?? "neutral";
                 return (
                    <div 
                      key={t.id} 
                      onClick={() => navigate(`/hod/teachers/${t.user_id}`)}
                      className="premium-card p-6 group hover:border-indigo-600/30 transition-all hover:shadow-2xl hover:-translate-y-1 relative overflow-hidden cursor-pointer"
                    >
                       <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                          <ShieldCheck className="h-16 w-16 text-indigo-600" />
                       </div>

                       <div className="flex items-start justify-between relative z-10 mb-5">
                          <div className="flex items-start gap-4">
                             <Avatar className="h-16 w-16 rounded-[22px] ring-2 ring-white shadow-xl group-hover:ring-indigo-600/10 transition-all">
                                {t.profile?.avatar_url && <AvatarImage src={t.profile.avatar_url} className="object-cover" />}
                                <AvatarFallback className="bg-indigo-600/5 text-indigo-600 text-sm font-black">
                                   {initials(t.profile?.last_name, t.profile?.first_name)}
                                </AvatarFallback>
                             </Avatar>
                             <div className="min-w-0">
                                <h4 className="font-black text-slate-900 text-[15px] leading-tight group-hover:text-indigo-600 transition-colors truncate mb-2">
                                   {t.profile?.last_name} {t.profile?.first_name}
                                </h4>
                                <SmartBadge variant={roleTone} className="text-[9px] px-2.5 py-0.5 font-black uppercase tracking-widest">
                                   {t.position || t('hodTeachersPage.roleTeacher')}
                                </SmartBadge>
                             </div>
                          </div>
                          <div className="flex flex-col gap-2">
                             <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={(e) => { e.stopPropagation(); handleEdit(t); }} 
                                className="h-8 w-8 rounded-lg bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 text-slate-400 border border-slate-100 transition-all"
                             >
                                <Edit className="h-4 w-4" />
                             </Button>
                          </div>
                       </div>

                       <div className="space-y-3 relative z-10">
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 font-bold">
                             <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600/5 transition-colors">
                                <BookOpen className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                             </div>
                             <span className="truncate italic">{t.specialization || t('hodTeachersPage.noSpecialization')}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 font-bold">
                             <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600/5 transition-colors">
                                <Mail className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                             </div>
                             <span className="truncate">{t.profile?.email || t('hodTeachersPage.noEmail')}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 font-bold">
                             <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600/5 transition-colors">
                                <Users className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                             </div>
                             <span className="truncate">{t('hodTeachersPage.loadCount', { n: (loadsCount as any)[t.user_id] || 0 })}</span>
                          </div>
                       </div>

                       <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between relative z-10">
                          <div className="flex items-center gap-2">
                             <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={(e) => { e.stopPropagation(); deleteTeacher(t.id, t.user_id); }}
                                className="h-8 px-3 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 font-black text-[9px] uppercase tracking-widest border border-transparent hover:border-rose-100"
                             >
                                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                                {t('hodTeachersPage.deleteBtn')}
                             </Button>
                             <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => { e.stopPropagation(); handleAssignClick(t); }}
                                className="h-8 px-3 rounded-lg text-indigo-600 hover:bg-indigo-50 font-black text-[9px] uppercase tracking-widest border border-transparent hover:border-indigo-100"
                             >
                                <Zap className="h-3.5 w-3.5 mr-1.5" />
                                {t('hodTeachersPage.assignBtn')}
                             </Button>
                          </div>
                          <div className="w-10 h-10 rounded-[14px] bg-slate-50 flex items-center justify-center group-hover:bg-indigo-600 text-slate-400 group-hover:text-white transition-all shadow-sm">
                             <ArrowUpRight className="h-5 w-5" />
                          </div>
                       </div>
                    </div>
                 )
              })
           )}
        </div>
      </div>

      {/* Re-using your existing modals with slight premium updates to their titles/spacing */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl rounded-[40px] border-none shadow-2xl p-0 overflow-hidden bg-white">
          <div className="p-10 bg-slate-900 text-white relative">
             <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -mr-32 -mt-32" />
             <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-5">
                   <div className="w-16 h-16 rounded-[24px] bg-white/10 backdrop-blur-md flex items-center justify-center shadow-2xl shadow-black/20">
                      <ShieldCheck className="h-8 w-8 text-white" />
                   </div>
                   <div>
                      <DialogTitle className="text-3xl font-black tracking-tight leading-none">{t('hodTeachersPage.dialogTitle')}</DialogTitle>
                      <p className="text-slate-400 font-bold mt-2">{editingTeacher?.profile?.last_name} {editingTeacher?.profile?.first_name}</p>
                   </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-12 w-12 hover:bg-white/10 text-white">
                   <X className="h-6 w-6" />
                </Button>
             </div>
          </div>
          {/* Content from previous version maintained for functional correctness */}
          <div className="p-10 space-y-8">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{t('hodTeachersPage.labelPosition')}</Label>
                   <Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="h-14 rounded-2xl bg-slate-50 border-none font-bold text-sm" />
                </div>
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{t('hodTeachersPage.labelDegree')}</Label>
                   <Select value={form.academic_degree} onValueChange={(v) => setForm({ ...form, academic_degree: v })}>
                      <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none font-bold text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-2xl shadow-2xl border-none">
                         <SelectItem value="none" className="rounded-xl font-bold py-3">{t('hodTeachersPage.degreeNone')}</SelectItem>
                         <SelectItem value="phd" className="rounded-xl font-bold py-3">{t('hodTeachersPage.degreePhd')}</SelectItem>
                         <SelectItem value="professor" className="rounded-xl font-bold py-3">{t('hodTeachersPage.degreeProfessor')}</SelectItem>
                      </SelectContent>
                   </Select>
                </div>
             </div>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{t('hodTeachersPage.labelSpecialization')}</Label>
                   <Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="h-14 rounded-2xl bg-slate-50 border-none font-medium" />
                </div>
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 ml-1">{t('hodTeachersPage.labelWorkStart')}</Label>
                   <Input type="date" value={form.work_start_date} onChange={(e) => setForm({ ...form, work_start_date: e.target.value })} className="h-14 rounded-2xl bg-slate-50 border-none font-medium" />
                </div>
             </div>
          </div>
          <div className="p-10 bg-slate-50 flex items-center justify-end gap-4 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-14 px-10 rounded-[20px] font-bold text-slate-500">{t('hodTeachersPage.cancelBtn')}</Button>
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
            }} disabled={saving} className="h-14 px-12 rounded-[20px] bg-indigo-600 text-white font-black text-sm border-none gap-3 shadow-xl shadow-indigo-500/20">
              {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />} {t('hodTeachersPage.saveBtn')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
