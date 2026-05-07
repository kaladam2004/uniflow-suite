import { useState } from "react";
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
import { 
  Briefcase, Users, ScrollText, Plus, CheckCircle, XCircle, 
  TrendingUp, Calendar, ArrowUpRight, Zap, GraduationCap,
  Clock, BookOpen, AlertCircle, ChevronRight
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

export default function HeadOfDepartmentPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [assignDialog, setAssignDialog] = useState(false);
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

  // Teachers in department
  const { data: teachers = [] } = useQuery({
    queryKey: ["head-teachers", headRole?.department_id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("*, profile:profiles(first_name, last_name, email), department:departments(name_tg)").eq("department_id", headRole!.department_id!);
      return data ?? [];
    },
    enabled: !!headRole?.department_id,
  });

  // Teacher loads
  const { data: loads = [] } = useQuery({
    queryKey: ["head-loads", headRole?.department_id],
    queryFn: async () => {
      const teacherIds = teachers.map((t: any) => t.user_id).filter(Boolean);
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("teacher_loads").select("*, teacher:profiles(first_name, last_name), subject:subjects(name_tg), group:groups(name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).is("deleted_at", null).order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: teachers.length > 0,
  });

  // Syllabi pending approval
  const { data: pendingSyllabi = [] } = useQuery({
    queryKey: ["head-syllabi", headRole?.department_id],
    queryFn: async () => {
      const teacherIds = teachers.map((t: any) => t.user_id).filter(Boolean);
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("syllabi").select("*, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).eq("status", "submitted").order("created_at");
      return data ?? [];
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
      toast.success("Юклама таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const removeLoad = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_loads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-loads"] }); toast.success("Юклама бардошта шуд"); },
    onError: () => toast.error("Хато"),
  });

  const reviewSyllabus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = { status };
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      if (notes) update.review_notes = notes;
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-syllabi"] }); toast.success("Ҳолат навсозӣ шуд"); },
    onError: () => toast.error("Хато"),
  });

  const stats = [
    { label: "Омӯзгорон", value: teachers.length, icon: Users, color: "from-blue-500 to-indigo-600", subtitle: "Фаъол дар кафедра" },
    { label: "Юкламаҳо", value: loads.length, icon: Briefcase, color: "from-emerald-500 to-teal-600", subtitle: "Таъиншуда" },
    { label: "Силлабусҳо", value: pendingSyllabi.length, icon: ScrollText, color: "from-amber-500 to-orange-600", subtitle: "Дар интизор", badge: pendingSyllabi.length > 0 ? "НАВ" : null },
    { label: "Силлабусҳо (умум)", value: pendingSyllabi.length, icon: TrendingUp, color: "from-rose-500 to-pink-600", subtitle: "Бо ҳолати ҷорӣ" },
  ];

  return (
    <div className="space-y-10 pb-20">
      {/* ── Header Section ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-indigo-500">
             <div className="w-8 h-[2px] bg-indigo-500" />
             Department Command Center
          </div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight leading-none">
            {department?.name_tg ?? "Кафедраи ман"}
          </h1>
          <p className="text-slate-400 font-medium text-lg">
            {department?.faculty?.name_tg || "Факултети донишгоҳ"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={() => setAssignDialog(true)} className="h-12 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 gap-2 font-bold">
            <Plus className="h-5 w-5" />
            Таъини юклама
          </Button>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <PremiumCard className="group h-44 border-none shadow-2xl shadow-slate-200/40 cursor-default">
                <div className="flex justify-between items-start">
                  <div className={`w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center group-hover:scale-110 transition-transform duration-500`}>
                    <Icon className="h-6 w-6 text-slate-600" />
                  </div>
                  {stat.badge && (
                    <Badge className="bg-rose-500 text-white border-none animate-pulse">
                      {stat.badge}
                    </Badge>
                  )}
                </div>
                <div className="mt-4">
                  <h3 className="text-3xl font-black text-slate-900 leading-none">{stat.value}</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">{stat.label}</p>
                  <p className="text-xs font-bold text-slate-500 mt-1">{stat.subtitle}</p>
                </div>
              </PremiumCard>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <Tabs defaultValue="teachers" className="w-full">
            <div className="flex items-center justify-between mb-6">
              <TabsList className="bg-slate-100/50 p-1 rounded-2xl border border-slate-200/50 h-12">
                <TabsTrigger value="teachers" className="rounded-xl px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-md">
                  Омӯзгорон
                </TabsTrigger>
                <TabsTrigger value="loads" className="rounded-xl px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-md">
                  Юкламаҳо
                </TabsTrigger>
                <TabsTrigger value="syllabi" className="rounded-xl px-6 font-bold data-[state=active]:bg-white data-[state=active]:shadow-md gap-2">
                  Силлабусҳо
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
                  <TableHeader className="bg-slate-50">
                    <TableRow className="hover:bg-transparent border-slate-100">
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">Омӯзгор</TableHead>
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">Унвон</TableHead>
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">Юклама</TableHead>
                      <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">Амал</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teachers.map((t: any) => {
                      const tLoads = loads.filter((l: any) => l.teacher_id === t.user_id);
                      return (
                        <TableRow key={t.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <TableCell className="py-4 px-6">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xs">
                                {t.profile?.first_name?.[0]}{t.profile?.last_name?.[0]}
                              </div>
                              <div>
                                <p className="font-bold text-slate-900">{t.profile?.last_name} {t.profile?.first_name}</p>
                                <p className="text-[11px] text-slate-400 font-medium">{t.profile?.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-4 font-bold text-slate-600 text-sm">{t.position || "Омӯзгор"}</TableCell>
                          <TableCell className="py-4">
                            <Badge variant="secondary" className="rounded-lg font-bold bg-slate-100 text-slate-600 border-none">
                              {tLoads.length} фан
                            </Badge>
                          </TableCell>
                          <TableCell className="py-4 text-right px-6">
                            <Button variant="ghost" size="sm" onClick={() => navigate(`/hod/teachers`)} className="rounded-xl font-bold text-indigo-600">
                              Профил
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </PremiumCard>
            </TabsContent>

            <TabsContent value="loads">
               {/* Similar premium table for loads */}
               <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/40">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow className="hover:bg-transparent border-slate-100">
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">Фан / Гурӯҳ</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">Омӯзгор</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">Соат</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">Амал</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loads.map((l: any) => (
                        <TableRow key={l.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <TableCell className="py-4 px-6">
                            <p className="font-bold text-slate-900">{l.subject?.name_tg}</p>
                            <p className="text-[11px] text-indigo-500 font-black uppercase tracking-widest">{l.group?.name}</p>
                          </TableCell>
                          <TableCell className="py-4 font-bold text-slate-600 text-sm">
                            {l.teacher?.last_name} {l.teacher?.first_name}
                          </TableCell>
                          <TableCell className="py-4">
                            <div className="flex items-center gap-1.5 font-black text-slate-900">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {l.hours_per_week}
                            </div>
                          </TableCell>
                          <TableCell className="py-4 text-right px-6">
                            <Button variant="ghost" size="icon" onClick={() => removeLoad.mutate(l.id)} className="text-rose-500 hover:bg-rose-50 rounded-xl">
                              <XCircle className="h-5 w-5" />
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
                    <TableHeader className="bg-slate-50">
                      <TableRow className="hover:bg-transparent border-slate-100">
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 px-6">Силлабус</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5">Омӯзгор</TableHead>
                        <TableHead className="font-black text-[10px] uppercase tracking-widest py-5 text-right px-6">Амал</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingSyllabi.map((s: any) => (
                        <TableRow key={s.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <TableCell className="py-4 px-6">
                            <p className="font-bold text-slate-900">{s.title || s.subject?.name_tg}</p>
                            <p className="text-[11px] text-slate-400 font-medium">{s.semester?.academic_year?.name}</p>
                          </TableCell>
                          <TableCell className="py-4 font-bold text-slate-600 text-sm">
                            {s.teacher?.last_name} {s.teacher?.first_name}
                          </TableCell>
                          <TableCell className="py-4 text-right px-6">
                            <div className="flex justify-end gap-2">
                              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold gap-2" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "approved" })}>
                                <CheckCircle className="h-4 w-4" /> Тасдиқ
                              </Button>
                              <Button size="sm" variant="outline" className="text-rose-500 border-rose-100 hover:bg-rose-50 rounded-xl font-bold" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "rejected" })}>
                                <XCircle className="h-4 w-4" /> Рад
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
          <PremiumCard className="bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl" />
             <div className="relative z-10">
               <h3 className="text-xl font-black mb-4">Назорати кафедра</h3>
               <div className="space-y-4">
                 <QuickAction 
                   label="Ҷадвали кафедра" 
                   icon={Calendar} 
                   onClick={() => navigate("/hod/schedule")} 
                 />
                 <QuickAction 
                   label="Навбатдории омӯзгорон" 
                   icon={Clock} 
                   onClick={() => navigate("/hod/teachers")} 
                 />
                 <QuickAction 
                   label="Журналҳои дарсӣ" 
                   icon={BookOpen} 
                   onClick={() => navigate("/hod/journals")} 
                 />
                 <QuickAction 
                   label="AI Таҳлилгари борҳо" 
                   icon={Zap} 
                   onClick={() => navigate("/hod/loads")} 
                 />
               </div>
             </div>
          </PremiumCard>

          <PremiumCard className="border-rose-100 bg-rose-50/30">
            <div className="flex items-center gap-3 text-rose-600 mb-4">
              <AlertCircle className="h-5 w-5" />
              <h3 className="font-black uppercase tracking-widest text-[10px]">Диққат</h3>
            </div>
            <p className="text-xs font-bold text-slate-600 leading-relaxed">
              3 омӯзгор то ҳол силлабуси худро барои семестри ҷорӣ пешниҳод накардаанд.
            </p>
            <Button variant="link" className="text-rose-600 font-black p-0 h-auto mt-4 text-[10px] uppercase tracking-widest">
              Огоҳӣ фиристед <ChevronRight className="h-3 w-3" />
            </Button>
          </PremiumCard>
        </div>
      </div>

      {/* Assign load dialog */}
      <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
        <DialogContent className="max-w-lg rounded-[30px] border-none shadow-2xl">
          <DialogHeader><DialogTitle className="text-2xl font-black">Юклама таъин кардан</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="font-bold text-slate-700">Омӯзгор</Label>
              <Select value={form.teacher_id} onValueChange={v => setForm(p => ({ ...p, teacher_id: v }))}>
                <SelectTrigger className="h-12 rounded-xl border-slate-100"><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(teachers as any[]).map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.profile?.last_name} {t.profile?.first_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="font-bold text-slate-700">Фан</Label>
              <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                <SelectTrigger className="h-12 rounded-xl border-slate-100"><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(subjects as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2">
                 <Label className="font-bold text-slate-700">Гурӯҳ</Label>
                 <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                   <SelectTrigger className="h-12 rounded-xl border-slate-100"><SelectValue placeholder="Интихоб…" /></SelectTrigger>
                   <SelectContent>
                     {(groups as any[]).map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                   </SelectContent>
                 </Select>
               </div>
               <div className="space-y-2">
                 <Label className="font-bold text-slate-700">Соат / ҳафта</Label>
                 <Input type="number" className="h-12 rounded-xl border-slate-100" value={form.hours_per_week} onChange={e => setForm(p => ({ ...p, hours_per_week: e.target.value }))} />
               </div>
            </div>
            <div className="space-y-2">
              <Label className="font-bold text-slate-700">Семестр</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger className="h-12 rounded-xl border-slate-100"><SelectValue placeholder="Семестрро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(semesters as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" className="rounded-xl font-bold" onClick={() => setAssignDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id) return;
              assignLoad.mutate();
            }} disabled={assignLoad.isPending} className="bg-indigo-600 hover:bg-indigo-700 rounded-xl px-8 font-black">Таъин кардан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QuickAction({ label, icon: Icon, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors border border-white/5 group"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
          <Icon className="h-5 w-5 text-indigo-400" />
        </div>
        <span className="text-sm font-bold text-indigo-100">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-white transition-colors" />
    </button>
  );
}
