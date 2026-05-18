import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { 
  Briefcase, Users, ScrollText, Plus, CheckCircle, XCircle, 
  TrendingUp, Calendar, ArrowUpRight, Zap, GraduationCap,
  Clock, BookOpen, AlertCircle, ChevronRight, Activity, UserCheck
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SmartBadge } from "@/components/smart";
import { initials, cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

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
        supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", userIds),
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

  // Teacher loads
  const { data: loads = [] } = useQuery({
    queryKey: ["head-loads", headRole?.department_id, teacherIdsKey],
    queryFn: async () => {
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("teacher_loads").select("*, teacher:profiles(first_name, last_name), subject:subjects(name_tg), group:groups(name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).is("deleted_at", null).order("created_at", { ascending: false });
      return data ?? [];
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

  // Department Performance — average rating score for this department's teachers
  const { data: deptPerformance } = useQuery({
    queryKey: ["head-performance-score", headRole?.department_id, teacherIdsKey],
    queryFn: async () => {
      if (!teacherIds.length) return 0;
      const { data: ratings } = await supabase
        .from("ratings")
        .select("score")
        .in("teacher_id", teacherIds);
      if (!ratings?.length) return 0;
      const avg = ratings.reduce((acc, curr) => acc + (curr.score || 0), 0) / ratings.length;
      return Math.round(avg * 10) / 10;
    },
    enabled: teacherIds.length > 0,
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
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: form.teacher_id,
        subject_id: form.subject_id,
        group_id: form.group_id,
        semester_id: form.semester_id,
        hours_per_week: Number(form.hours_per_week) || 2,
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
    onError: (e: any) => toast.error(e.message),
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
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = { status };
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      if (notes) update.review_notes = notes;
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-syllabi"] }); toast.success(t('hodPortal.toastStatusUpdated')); },
    onError: () => toast.error(t('hodPortal.toastError')),
  });

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10 pb-20">
      {/* ── Header Section ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="premium-eyebrow">
             <Zap className="h-3 w-3 mr-1" />
             Department Command Center
          </div>
          <h1 className="premium-h1">
            {department?.name_tg ?? t('hodPortal.defaultDept')}
          </h1>
          <p className="premium-subtitle">
            {department?.faculty?.name_tg || t('hodPortal.defaultFaculty')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={() => setAssignDialog(true)} className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 gap-2 font-bold text-xs uppercase tracking-wider">
            <Plus className="h-4 w-4" />
            {t('hodPortal.assignLoadBtn')}
          </Button>
        </div>
      </div>

      {/* ── Strategic Stats Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: t('hodPortal.statStaff'), value: teachers.length, icon: Users, color: "indigo", sub: t('hodPortal.statStaffSub'), delay: 0 },
          { label: t('hodPortal.statFullTime'), value: teachers.filter((tr: any) => tr.is_full_time).length, icon: UserCheck, color: "emerald", sub: t('hodPortal.statFullTimeSub'), delay: 0.1 },
          { label: t('hodPortal.statPartTime'), value: teachers.filter((tr: any) => !tr.is_full_time).length, icon: Activity, color: "violet", sub: t('hodPortal.statPartTimeSub'), delay: 0.2 },
          { label: t('hodPortal.statScientific'), value: teachers.filter((tr: any) => tr.academic_degree === "phd" || tr.academic_degree === "professor").length, icon: GraduationCap, color: "rose", sub: t('hodPortal.statScientificSub'), delay: 0.3 },
        ].map((s) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: s.delay, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -5, transition: { duration: 0.2 } }}
            className="premium-card p-6 group cursor-default relative overflow-hidden border-none shadow-[0_20px_50px_-20px_rgba(0,0,0,0.1)] hover:shadow-[0_40px_80px_-30px_rgba(0,0,0,0.15)]"
          >
            {/* Glossy Overlay */}
            <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            
            {/* Ghost Icon Background */}
            <div className={cn(
              "absolute -right-6 -bottom-6 p-4 opacity-[0.03] group-hover:opacity-[0.08] group-hover:scale-110 transition-all duration-1000",
              s.color === "indigo" ? "text-indigo-600" :
              s.color === "emerald" ? "text-emerald-500" :
              s.color === "violet" ? "text-violet-500" :
              "text-rose-500"
            )}>
               <s.icon className="h-32 w-32" />
            </div>

            <div className="relative z-10">
              <div className={cn(
                "w-12 h-12 rounded-[18px] flex items-center justify-center text-white shadow-2xl mb-5 group-hover:rotate-6 transition-transform duration-500",
                s.color === "indigo" ? "bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-indigo-500/30" :
                s.color === "emerald" ? "bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-500/30" :
                s.color === "violet" ? "bg-gradient-to-br from-violet-500 to-violet-700 shadow-violet-500/30" :
                "bg-gradient-to-br from-rose-400 to-rose-600 shadow-rose-500/30"
              )}>
                <s.icon className="h-6 w-6" />
              </div>

              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 group-hover:text-slate-900 transition-colors duration-500">{s.label}</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-4xl font-black text-slate-900 tracking-tighter leading-none">{s.value}</span>
                </div>
                <p className="text-[10px] font-bold text-slate-400 mt-3 uppercase tracking-wider group-hover:text-slate-500 transition-colors">{s.sub}</p>
              </div>
            </div>

            {/* Bottom Progress Hint (Decorative) */}
            <div className="absolute bottom-0 left-0 h-[2px] bg-slate-100 w-full">
               <motion.div 
                 initial={{ width: 0 }}
                 animate={{ width: "100%" }}
                 transition={{ delay: s.delay + 0.5, duration: 1.5 }}
                 className={cn(
                   "h-full",
                   s.color === "indigo" ? "bg-indigo-600" :
                   s.color === "emerald" ? "bg-emerald-500" :
                   s.color === "violet" ? "bg-violet-500" :
                   "bg-rose-500"
                 )}
               />
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Tabs defaultValue="teachers" className="w-full">
            <div className="flex items-center justify-between mb-6">
              <TabsList className="bg-slate-100/50 p-1 rounded-2xl border border-slate-200/50 h-12">
                <TabsTrigger value="teachers" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-white data-[state=active]:shadow-md">
                  {t('hodPortal.tabTeachers')}
                </TabsTrigger>
                <TabsTrigger value="groups" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-white data-[state=active]:shadow-md">
                  {t('hodPortal.tabGroups')}
                </TabsTrigger>
                <TabsTrigger value="loads" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-white data-[state=active]:shadow-md">
                  {t('hodPortal.tabLoads')}
                </TabsTrigger>
                <TabsTrigger value="syllabi" className="rounded-xl px-6 font-bold text-xs data-[state=active]:bg-white data-[state=active]:shadow-md gap-2">
                  {t('hodPortal.tabSyllabi')}
                  {pendingSyllabi.length > 0 && (
                    <div className="w-5 h-5 rounded-full bg-rose-500 text-[10px] text-white flex items-center justify-center">
                      {pendingSyllabi.length}
                    </div>
                  )}
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="teachers">
              <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
                <Table>
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">{t('hodPortal.colTeacher')}</TableHead>
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colPosition')}</TableHead>
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colLoad')}</TableHead>
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">{t('hodPortal.colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teachers.map((tr: any) => {
                      const tLoads = loads.filter((l: any) => l.teacher_id === tr.user_id);
                      return (
                        <TableRow
                          key={tr.id}
                          className="border-slate-50 hover:bg-slate-50/50 transition-colors cursor-pointer group"
                          onClick={() => navigate(`/hod/teachers/${tr.user_id}`)}
                        >
                          <TableCell className="py-4 px-6">
                            <div className="flex items-center gap-4">
                              <Avatar className="h-12 w-12 rounded-[14px] border border-slate-200 shrink-0 shadow-sm group-hover:shadow-md group-hover:border-indigo-600/20 transition-all">
                                {tr.profile?.avatar_url && <AvatarImage src={tr.profile.avatar_url} className="object-cover" />}
                                <AvatarFallback className="bg-indigo-600/5 text-indigo-600 text-[10px] font-black uppercase">
                                  {initials(tr.profile?.last_name, tr.profile?.first_name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-black text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">{tr.profile?.last_name} {tr.profile?.first_name}</p>
                                <p className="text-[10px] text-slate-400 font-bold mt-0.5">{tr.profile?.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-4">
                             <SmartBadge variant="success" className="text-[9px] px-2.5 py-0.5 font-black uppercase tracking-widest">
                                {tr.position || t('hodPortal.defaultPosition')}
                             </SmartBadge>
                          </TableCell>
                          <TableCell className="py-4">
                            <div className="inline-flex items-center justify-center h-6 px-3 rounded-lg font-black text-[10px] bg-slate-50 border border-slate-100 text-slate-600 uppercase tracking-widest">
                              {t('hodPortal.subjectsCount', { n: tLoads.length })}
                            </div>
                          </TableCell>
                          <TableCell className="py-4 text-right px-6">
                            <div className="flex justify-end">
                               <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center group-hover:bg-indigo-600 text-slate-300 group-hover:text-white transition-all shadow-sm border border-slate-100/50 group-hover:border-transparent">
                                  <ArrowUpRight className="h-4 w-4" />
                               </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </PremiumCard>
            </TabsContent>

            <TabsContent value="groups">
               <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
                  <Table>
                     <TableHeader className="bg-slate-50/50">
                        <TableRow className="hover:bg-transparent border-slate-100">
                           <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">{t('hodPortal.colGroup')}</TableHead>
                           <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colCourse')}</TableHead>
                           <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colDeptSubjects')}</TableHead>
                           <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">{t('hodPortal.colActions')}</TableHead>
                        </TableRow>
                     </TableHeader>
                     <TableBody>
                        {groups.map((g: any) => {
                           const groupLoads = loads.filter((l: any) => l.group_id === g.id);
                           return (
                              <TableRow 
                                 key={g.id} 
                                 className="border-slate-50 hover:bg-slate-50/50 transition-colors cursor-pointer group"
                                 onClick={() => { setSelectedGroupId(g.id); setSheetOpen(true); }}
                              >
                                 <TableCell className="py-4 px-6">
                                    <div className="flex items-center gap-3">
                                       <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center font-black text-xs group-hover:bg-violet-600 group-hover:text-white transition-all">
                                          {g.name?.slice(0, 2)}
                                       </div>
                                       <p className="font-bold text-slate-900 text-sm group-hover:text-violet-600 transition-colors">{g.name}</p>
                                    </div>
                                 </TableCell>
                                 <TableCell className="py-4 font-bold text-slate-600 text-xs">{t('hodPortal.courseLabel', { n: g.course })}</TableCell>
                                 <TableCell className="py-4">
                                    <div className="flex flex-wrap gap-1">
                                       {groupLoads.map((l: any) => (
                                          <Badge key={l.id} variant="outline" className="text-[9px] font-bold border-slate-100 text-slate-400">
                                             {l.subject?.name_tg}
                                          </Badge>
                                       ))}
                                       {groupLoads.length === 0 && <span className="text-[10px] text-slate-300 italic font-medium">{t('hodPortal.noLoads')}</span>}
                                    </div>
                                 </TableCell>
                                 <TableCell className="py-4 text-right px-6">
                                    <div className="flex justify-end">
                                       <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center group-hover:bg-violet-50 transition-colors">
                                          <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-violet-600 transition-all" />
                                       </div>
                                    </div>
                                 </TableCell>
                              </TableRow>
                           );
                        })}
                     </TableBody>
                  </Table>
               </PremiumCard>
            </TabsContent>

            <TabsContent value="loads">
               <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
                  <Table>
                    <TableHeader className="bg-slate-50/50">
                      <TableRow className="hover:bg-transparent border-slate-100">
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">{t('hodPortal.colSubjectGroup')}</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colTeacher')}</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colHours')}</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">{t('hodPortal.colActions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loads.map((l: any) => (
                        <TableRow key={l.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <TableCell className="py-4 px-6">
                            <p className="font-bold text-slate-900 text-sm">{l.subject?.name_tg}</p>
                            <p className="text-[10px] text-indigo-500 font-black uppercase tracking-widest">{l.group?.name}</p>
                          </TableCell>
                          <TableCell className="py-4 font-bold text-slate-600 text-xs">
                            {l.teacher?.last_name} {l.teacher?.first_name}
                          </TableCell>
                          <TableCell className="py-4">
                            <div className="flex items-center gap-1.5 font-black text-slate-900 text-xs">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {l.hours_per_week}
                            </div>
                          </TableCell>
                          <TableCell className="py-4 text-right px-6">
                            <Button variant="ghost" size="icon" onClick={() => removeLoad.mutate(l.id)} className="text-rose-500 hover:bg-rose-50 rounded-xl h-8 w-8">
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
               </PremiumCard>
            </TabsContent>

            <TabsContent value="syllabi">
               <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
                  <Table>
                    <TableHeader className="bg-slate-50/50">
                      <TableRow className="hover:bg-transparent border-slate-100">
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">{t('hodPortal.colSyllabus')}</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">{t('hodPortal.colTeacher')}</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">{t('hodPortal.colActions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingSyllabi.map((s: any) => (
                        <TableRow key={s.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <TableCell className="py-4 px-6">
                            <p className="font-bold text-slate-900 text-sm">{s.title || s.subject?.name_tg}</p>
                            <p className="text-[10px] text-slate-400 font-medium">{s.semester?.academic_year?.name}</p>
                          </TableCell>
                          <TableCell className="py-4 font-bold text-slate-600 text-xs">
                            {s.teacher?.last_name} {s.teacher?.first_name}
                          </TableCell>
                          <TableCell className="py-4 text-right px-6">
                            <div className="flex justify-end gap-2">
                              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold gap-2 text-[10px] h-8 px-4" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "approved" })}>
                                <CheckCircle className="h-3.5 w-3.5" /> {t('hodPortal.approveBtn')}
                              </Button>
                              <Button size="sm" variant="outline" className="text-rose-500 border-rose-100 hover:bg-rose-50 rounded-xl font-bold text-[10px] h-8 px-4" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "rejected" })}>
                                <XCircle className="h-3.5 w-3.5" /> {t('hodPortal.rejectBtn')}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
               </PremiumCard>
            </TabsContent>
          </Tabs>
        </div>

        {/* ── Side Actions ── */}
        <div className="space-y-6">
          <PremiumCard className="bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden group">
             <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl group-hover:bg-indigo-500/20 transition-colors duration-1000" />
             <div className="relative z-10">
               <h3 className="text-lg font-black mb-6 flex items-center gap-2">
                 <Zap className="h-5 w-5 text-indigo-400" />
                 {t('hodPortal.sideTitle')}
               </h3>
               <div className="space-y-3">
                 <QuickAction
                   label={t('hodPortal.quickSchedule')}
                   icon={Calendar}
                   onClick={() => navigate("/hod/schedule")}
                 />
                 <QuickAction
                   label={t('hodPortal.quickTeachers')}
                   icon={Clock}
                   onClick={() => navigate("/hod/teachers")}
                 />
                 <QuickAction
                   label={t('hodPortal.quickJournals')}
                   icon={BookOpen}
                   onClick={() => navigate("/hod/journals")}
                 />
                 <QuickAction
                   label={t('hodPortal.quickLoads')}
                   icon={ArrowUpRight}
                   onClick={() => navigate("/hod/loads")}
                 />
               </div>
             </div>
          </PremiumCard>

          {missingCount > 0 && (
            <PremiumCard className="border-rose-100 bg-rose-50/30 shadow-none">
              <div className="flex items-center gap-3 text-rose-600 mb-4">
                <AlertCircle className="h-5 w-5" />
                <h3 className="font-black uppercase tracking-[0.2em] text-[10px]">{t('hodPortal.alertTitle')}</h3>
              </div>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                {t('hodPortal.alertText', { n: missingCount })}
              </p>
              <Button variant="link" onClick={() => navigate("/hod/syllabi")} className="text-rose-600 font-black p-0 h-auto mt-4 text-[10px] uppercase tracking-widest hover:no-underline flex items-center gap-1 group">
                {t('hodPortal.viewSyllabiBtn')} <ChevronRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
              </Button>
            </PremiumCard>
          )}

          <PremiumCard className="bg-gradient-to-br from-indigo-600 to-violet-700 text-white border-none p-6 shadow-xl relative overflow-hidden">
             <div className="absolute -top-10 -left-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
             <h4 className="text-sm font-black uppercase tracking-widest opacity-60 mb-2">{t('hodPortal.planLabel')}</h4>
             <p className="text-xl font-bold mb-6 leading-tight">{t('hodPortal.planText')}</p>
             <Button className="w-full bg-white text-indigo-600 hover:bg-white/90 rounded-xl font-bold text-xs h-10 shadow-lg shadow-black/10">
               {t('hodPortal.planStartBtn')}
             </Button>
          </PremiumCard>
        </div>
      </div>

      {/* Assign load dialog */}
      <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
        <DialogContent className="max-w-lg rounded-[30px] border-none shadow-2xl p-0 overflow-hidden">
          <div className="p-8 bg-slate-50/50 border-b border-slate-100">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black text-slate-900">{t('hodPortal.dialogTitle')}</DialogTitle>
              <p className="text-sm font-medium text-slate-500">{t('hodPortal.dialogSubtitle')}</p>
            </DialogHeader>
          </div>
          <div className="p-8 space-y-5">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('hodPortal.labelTeacher')}</Label>
              <Select value={form.teacher_id} onValueChange={v => setForm(p => ({ ...p, teacher_id: v }))}>
                <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white font-bold text-sm">
                  <SelectValue placeholder={t('hodPortal.selectPlaceholder')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl shadow-2xl">
                  {(teachers as any[]).map(tr => <SelectItem key={tr.user_id} value={tr.user_id}>{tr.profile?.last_name} {tr.profile?.first_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('hodPortal.labelSubject')}</Label>
              <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white font-bold text-sm">
                  <SelectValue placeholder={t('hodPortal.selectPlaceholder')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl shadow-2xl">
                  {(subjects as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('hodPortal.labelGroup')}</Label>
                 <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                   <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white font-bold text-sm">
                     <SelectValue placeholder={t('hodPortal.selectShort')} />
                   </SelectTrigger>
                   <SelectContent className="rounded-xl shadow-2xl">
                     {(groups as any[]).map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                   </SelectContent>
                 </Select>
               </div>
               <div className="space-y-2">
                 <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('hodPortal.labelHoursPerWeek')}</Label>
                 <Input type="number" className="h-12 rounded-xl border-slate-200 bg-white font-bold text-sm" value={form.hours_per_week} onChange={e => setForm(p => ({ ...p, hours_per_week: e.target.value }))} />
               </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('hodPortal.labelSemester')}</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger className="h-12 rounded-xl border-slate-200 bg-white font-bold text-sm">
                  <SelectValue placeholder={t('hodPortal.selectSemester')} />
                </SelectTrigger>
                <SelectContent className="rounded-xl shadow-2xl">
                  {(semesters as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="p-8 bg-slate-50/50 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button variant="ghost" className="rounded-xl font-bold text-xs px-6" onClick={() => setAssignDialog(false)}>{t('hodPortal.cancelBtn')}</Button>
            <Button onClick={() => {
              if (!form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id) return;
              assignLoad.mutate();
            }} disabled={assignLoad.isPending} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl px-8 font-black text-xs h-11 border-none shadow-lg shadow-indigo-500/20">{t('hodPortal.assignBtn')}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Group Details Sheet ───────────────────────────── */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-xl p-0 border-none bg-slate-50/50 backdrop-blur-3xl overflow-hidden">
          <div className="h-full flex flex-col">
            <div className="p-10 bg-white border-b border-slate-100 shadow-sm relative">
               <div className="absolute top-0 right-0 w-64 h-64 bg-violet-500/5 rounded-full blur-3xl -mr-32 -mt-32" />
               <div className="relative z-10">
                  <div className="flex items-center gap-4 mb-4">
                     <div className="w-12 h-12 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-xl shadow-violet-500/20">
                        <Users className="h-6 w-6" />
                     </div>
                     <div>
                        <SheetTitle className="text-3xl font-black text-slate-900 leading-none">
                           {groups.find(g => g.id === selectedGroupId)?.name}
                        </SheetTitle>
                        <SheetDescription className="text-slate-400 font-bold mt-1 uppercase tracking-widest text-[10px]">
                           {t('hodPortal.sheetStudentsTitle')}
                        </SheetDescription>
                     </div>
                  </div>
               </div>
            </div>

            <div className="flex-1 overflow-y-auto p-10">
               <div className="space-y-4">
                  {studentsLoading ? (
                     Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="bg-white p-6 rounded-3xl flex items-center gap-4">
                           <Skeleton className="h-12 w-12 rounded-2xl" />
                           <div className="space-y-2">
                              <Skeleton className="h-4 w-32" />
                              <Skeleton className="h-3 w-24" />
                           </div>
                        </div>
                     ))
                  ) : groupStudents.length === 0 ? (
                     <div className="text-center py-20 bg-white rounded-[40px] border-2 border-dashed border-slate-100">
                        <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
                        <p className="text-slate-400 font-bold">{t('hodPortal.noStudents')}</p>
                     </div>
                  ) : (
                     groupStudents.map((s: any) => (
                        <div 
                           key={s.id} 
                           onClick={() => navigate(`/shared/students/${s.id}`)}
                           className="bg-white p-6 rounded-[32px] flex items-center justify-between group cursor-pointer hover:shadow-xl hover:shadow-indigo-500/5 transition-all border border-transparent hover:border-indigo-500/10"
                        >
                           <div className="flex items-center gap-5">
                              <div className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center font-black text-slate-400 border border-slate-100 group-hover:bg-indigo-50 group-hover:text-indigo-600 group-hover:border-indigo-100 transition-all overflow-hidden relative">
                                 {s.profile?.avatar_url ? (
                                    <img src={s.profile.avatar_url} className="w-full h-full object-cover" />
                                 ) : (
                                    <span>{s.profile?.last_name?.[0]}{s.profile?.first_name?.[0]}</span>
                                 )}
                              </div>
                              <div>
                                 <p className="font-black text-slate-900 group-hover:text-indigo-600 transition-colors leading-tight">
                                    {s.profile?.last_name} {s.profile?.first_name}
                                 </p>
                                 <p className="text-xs font-bold text-slate-400 mt-1">{s.profile?.email}</p>
                              </div>
                           </div>
                           <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center group-hover:bg-indigo-500 group-hover:text-white transition-all">
                              <ArrowUpRight className="h-5 w-5" />
                           </div>
                        </div>
                     ))
                  )}
               </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
      </div>
    </div>
  );
}

function QuickAction({ label, icon: Icon, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-all border border-white/5 group"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover:bg-indigo-500/20 transition-colors shadow-inner">
          <Icon className="h-5 w-5 text-indigo-400" />
        </div>
        <span className="text-xs font-bold text-indigo-100/80 group-hover:text-white transition-colors">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-white/10 group-hover:text-white transition-all group-hover:translate-x-1" />
    </button>
  );
}
