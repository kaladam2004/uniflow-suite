import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  Building2, Users2, GraduationCap, BookOpen, TrendingUp,
  AlertTriangle, ChevronRight, Sparkles, Receipt,
  ClipboardCheck, FileText, Calendar, ArrowUpRight,
  ScrollText, Zap, Activity, Clock, ShieldAlert,
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

const SEVERITY_OPTIONS = [
  { value: "warning", label: "Огоҳӣ" },
  { value: "probation", label: "Испытательный срок" },
  { value: "hearing", label: "Ҷаласаи баррасӣ" },
  { value: "expulsion_recommended", label: "Тавсияи хориҷкунӣ" },
];

export default function DeanDashboard() {
  const { user, roles, profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [disciplineOpen, setDisciplineOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<{ id: string; name: string } | null>(null);
  const [caseForm, setCaseForm] = useState({ category: "", severity: "warning", description: "" });

  const { data: studentResults = [] } = useQuery({
    queryKey: ["dean-discipline-student-search", facultyId, studentSearch],
    enabled: disciplineOpen && studentSearch.trim().length >= 2 && !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students").select("id, user_id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("faculty_id", facultyId!).ilike("student_id_number", `%${studentSearch}%`).limit(8);
      return (data ?? []) as { id: string; user_id: string; student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null }[];
    },
  });

  const createCase = useMutation({
    mutationFn: async () => {
      if (!selectedStudent) throw new Error("Донишҷӯро интихоб кунед");
      if (!caseForm.category.trim() || !caseForm.description.trim()) throw new Error("Категория ва тавзеҳ ҳатмианд");
      const { error } = await fromTable("discipline_cases").insert({
        student_id: selectedStudent.id, category: caseForm.category.trim(), severity: caseForm.severity,
        description: caseForm.description.trim(), reported_by: user!.id, status: "open",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Кейси интизомӣ сабт шуд");
      setDisciplineOpen(false); setSelectedStudent(null); setStudentSearch(""); setCaseForm({ category: "", severity: "warning", description: "" });
      qc.invalidateQueries({ queryKey: ["dean-discipline-cases"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { data: faculty, isLoading: facLoading } = useQuery({
    queryKey: ["dean-faculty-info", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg, code").eq("id", facultyId!).maybeSingle();
      return data;
    },
  });

  const { data: dashboardData, isLoading: statsLoading } = useQuery({
    queryKey: ["dean-dashboard-strategic-metrics", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const [
        { count: depCount }, { count: grpCount }, { count: stuCount },
        { count: teaCount }, { count: pendingC }, { count: riskC },
        { count: curC },    { count: examC },
      ] = await Promise.all([
        supabase.from("departments").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!).is("deleted_at", null),
        supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!).is("deleted_at", null),
        supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId!),
        supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId!),
        supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", facultyId!),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!),
        supabase.from("exams").select("groups!inner(faculty_id)", { count: "exact", head: true }).eq("groups.faculty_id", facultyId!),
      ]);

      const { data: attendanceData } = await supabase.from("attendance").select("status, students!inner(faculty_id)").eq("students.faculty_id", facultyId!).limit(2000);
      let attendanceRate = "—";
      if (attendanceData && attendanceData.length > 0) {
        const present = attendanceData.filter(a => a.status === "present").length;
        attendanceRate = ((present / attendanceData.length) * 100).toFixed(1) + "%";
      }

      const { data: deps } = await supabase.from("departments").select("id, name_tg, code").eq("faculty_id", facultyId!).is("deleted_at", null).limit(6);
      const { data: grps } = await supabase.from("groups").select("id, name, course").eq("faculty_id", facultyId!).is("deleted_at", null).order("course", { ascending: false }).limit(6);

      return {
        counts: {
          departments: depCount ?? 0, groups: grpCount ?? 0, students: stuCount ?? 0,
          teachers: teaCount ?? 0, pendingContracts: pendingC ?? 0, riskAlerts: riskC ?? 0,
          curriculum: curC ?? 0, exams: examC ?? 0, attendance: attendanceRate
        },
        departments: deps ?? [],
        groups: grps ?? []
      };
    },
  });

  if (!facultyId && !facLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <PremiumCard className="max-w-md text-center p-12 border-none shadow-2xl space-y-6">
          <div className="w-20 h-20 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
            <AlertTriangle className="h-10 w-10" />
          </div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-tight">{t('dean.noFaculty')}</h2>
          <p className="text-slate-500 font-medium leading-relaxed">
            {t('dean.noFacultyDesc')}
          </p>
          <Button variant="outline" onClick={() => navigate("/")} className="w-full h-12 rounded-2xl font-black border-2">{t('dean.backBtn')}</Button>
        </PremiumCard>
      </div>
    );
  }

  const mainStats = [
    { label: t('dean.statStudents'), value: dashboardData?.counts.students, icon: GraduationCap, color: "blue", sub: t('dean.statStudentsSub') },
    { label: t('dean.statGroups'), value: dashboardData?.counts.groups, icon: Users2, color: "violet", sub: t('dean.statGroupsSub') },
    { label: t('dean.statDepts'), value: dashboardData?.counts.departments, icon: Building2, color: "emerald", sub: t('dean.statDeptsSub') },
    { label: t('dean.statAttendance'), value: dashboardData?.counts.attendance, icon: Activity, color: "rose", sub: t('dean.statAttendanceSub') },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('dean.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{faculty?.code}</span>
             <span className="truncate max-w-[400px]">{faculty?.name_tg || t('dean.facultyDefault')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/dean/approvals">
                <ClipboardCheck className="h-5 w-5" />
                {t('dean.approvalsBtn')} {dashboardData?.counts.pendingContracts ? <Badge className="bg-white text-primary ml-2 rounded-lg font-black">{dashboardData.counts.pendingContracts}</Badge> : ""}
             </Link>
           </Button>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
             <PremiumCard className="p-6 h-48 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
                <div className="flex justify-between items-start">
                   <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                      s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                      s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                      s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                      "bg-rose-50 text-rose-600 shadow-rose-100"
                   )}>
                      <s.icon className="h-6 w-6" />
                   </div>
                   <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
                <div>
                   <h3 className="text-4xl font-black text-slate-900 leading-none">
                      {statsLoading ? <Skeleton className="h-10 w-20" /> : s.value}
                   </h3>
                   <div className="mt-2 flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                      <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                   </div>
                </div>
             </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* ── Secondary Alerts ───────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <AlertCard label={t('dean.alertContracts')} value={dashboardData?.counts.pendingContracts} icon={Receipt} color="amber" sub={t('dean.alertContractsSub')} onClick={() => navigate("/dean/approvals")} />
          <AlertCard label={t('dean.alertRisks')} value={dashboardData?.counts.riskAlerts} icon={AlertTriangle} color="rose" sub={t('dean.alertRisksSub')} onClick={() => navigate("/dean/blocked")} />
          <AlertCard label={t('dean.alertCurriculum')} value={dashboardData?.counts.curriculum} icon={FileText} color="blue" sub={t('dean.alertCurriculumSub')} onClick={() => navigate("/dean/curriculum")} />
          <AlertCard label={t('dean.alertExams')} value={dashboardData?.counts.exams} icon={Calendar} color="violet" sub={t('dean.alertExamsSub')} onClick={() => navigate("/dean/exams")} />
      </div>

      {/* ── Кейси интизомӣ (сабти зинаи пеш аз фармони расмӣ) ── */}
      <PremiumCard className="p-6 border-none shadow-xl flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shadow-sm flex-shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <p className="font-black text-slate-900 text-sm">Сабти кейси интизомӣ</p>
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wide mt-0.5">Огоҳӣ, испытательный срок ё ҷаласаи баррасӣ — пеш аз фармони расмӣ</p>
          </div>
        </div>
        <Button variant="outline" className="h-10 rounded-xl font-bold gap-2" onClick={() => setDisciplineOpen(true)}>
          <ShieldAlert className="h-4 w-4" />Кейси нав
        </Button>
      </PremiumCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Departments */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <Building2 className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('dean.departments')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/dean/departments">{t('dashboard.viewAll')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="overflow-x-auto">
                <table className="w-full">
                   <thead>
                      <tr className="bg-slate-50/50">
                         <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dean.tableCode')}</th>
                         <th className="py-5 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dean.tableName')}</th>
                         <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dean.tableStatus')}</th>
                         <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400"></th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {statsLoading ? (
                        Array.from({ length: 4 }).map((_, i) => <tr key={i}><td colSpan={4} className="p-6"><Skeleton className="h-6 w-full" /></td></tr>)
                      ) : (
                        dashboardData?.departments.map((d: any) => (
                           <tr key={d.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate("/dean/departments")}>
                              <td className="py-5 px-8 font-black text-xs text-slate-400 tabular-nums">{d.code}</td>
                              <td className="py-5 font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{d.name_tg}</td>
                              <td className="py-5 text-center">
                                 <Badge variant="secondary" className="bg-emerald-50 text-emerald-600 border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest">{t('dean.activeStatus')}</Badge>
                              </td>
                              <td className="py-5 px-8 text-right">
                                 <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <ArrowUpRight className="h-4 w-4 text-slate-400" />
                                 </div>
                              </td>
                           </tr>
                        ))
                      )}
                   </tbody>
                </table>
             </div>
          </PremiumCard>
        </div>

        {/* ── Side panel ─────────────────────────────────────── */}
        <div className="space-y-8">
           <PremiumCard className="bg-slate-900 text-white border-none shadow-2xl p-8 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full blur-3xl transition-transform group-hover:scale-150 duration-1000" />
              <div className="relative z-10">
                 <div className="flex items-center gap-4 mb-8">
                    <div className="p-3 bg-white/10 rounded-2xl">
                       <Zap className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="text-2xl font-black tracking-tight">{t('dashboard.quickActions')}</h3>
                 </div>
                 <div className="space-y-3">
                    <QuickLink label={t('dean.studentsLink')} icon={GraduationCap} href="/dean/students" />
                    <QuickLink label={t('dean.teachersLink')} icon={BookOpen} href="/dean/teachers" />
                    <QuickLink label={t('dean.scheduleLink')} icon={Calendar} href="/dean/schedule" />
                    <QuickLink label={t('dean.ordersLink')} icon={ScrollText} href="/dean/orders" />
                    <QuickLink label={t('dean.reportsLink', 'Гузоришҳо')} icon={FileText} href="/dean/reports" />
                 </div>
              </div>
           </PremiumCard>

           <PremiumCard className="bg-primary text-white border-none shadow-2xl p-8 relative overflow-hidden text-center group">
              <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
              <div className="relative z-10 flex flex-col items-center">
                 <div className="w-20 h-20 rounded-[30px] bg-white/20 backdrop-blur-md flex items-center justify-center mb-6 border border-white/20 shadow-xl group-hover:scale-110 transition-transform duration-500">
                    <Sparkles className="h-10 w-10 text-white" />
                 </div>
                 <h4 className="text-2xl font-black mb-2 leading-none">AI Assistant</h4>
                 <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-8">Strategic Analysis</p>
                 <Button asChild className="w-full h-14 bg-white text-primary hover:bg-white/90 rounded-[20px] font-black shadow-xl text-xs uppercase tracking-[0.2em]">
                    <Link to="/dean/ai-assistant">{t('dean.aiAnalysis')}</Link>
                 </Button>
              </div>
           </PremiumCard>
        </div>
      </div>

      {/* ── Диалоги кейси интизомӣ ── */}
      <Dialog open={disciplineOpen} onOpenChange={o => { setDisciplineOpen(o); if (!o) { setSelectedStudent(null); setStudentSearch(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-rose-600" />Кейси нави интизомӣ</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {selectedStudent ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-sm font-bold text-slate-800">{selectedStudent.name}</span>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelectedStudent(null)}>Иваз кардан</Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Input value={studentSearch} onChange={e => setStudentSearch(e.target.value)} placeholder="Рақами донишҷӯӣ..." className="h-9 rounded-lg" />
                {studentResults.length > 0 && (
                  <div className="rounded-lg border border-slate-100 max-h-32 overflow-y-auto divide-y divide-slate-50">
                    {studentResults.map(s => {
                      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || s.student_id_number;
                      return (
                        <button key={s.id} onClick={() => setSelectedStudent({ id: s.id, name })} className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-slate-50">
                          {name} <span className="text-slate-400 font-mono">· {s.student_id_number}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <Input value={caseForm.category} onChange={e => setCaseForm(f => ({ ...f, category: e.target.value }))} placeholder="Категория (масалан: интизоми таълимӣ)" className="h-9 rounded-lg" />
            <Select value={caseForm.severity} onValueChange={v => setCaseForm(f => ({ ...f, severity: v }))}>
              <SelectTrigger className="h-9 rounded-lg"><SelectValue /></SelectTrigger>
              <SelectContent>{SEVERITY_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            <Textarea value={caseForm.description} onChange={e => setCaseForm(f => ({ ...f, description: e.target.value }))} placeholder="Тавзеҳи ҳодиса" rows={3} className="rounded-lg" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setDisciplineOpen(false)}>Бекор</Button>
            <Button className="rounded-lg" onClick={() => createCase.mutate()} disabled={createCase.isPending || !selectedStudent}>Сабт</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AlertCard({ label, value, icon: Icon, color, sub, onClick }: any) {
  return (
    <PremiumCard
      onClick={onClick}
      className={cn(
        "p-6 h-40 border-none shadow-xl transition-all cursor-pointer hover:shadow-2xl hover:-translate-y-1 group",
        color === "amber" ? "bg-amber-50/50 text-amber-700" :
        color === "rose" ? "bg-rose-50/50 text-rose-700" :
        color === "blue" ? "bg-blue-50/50 text-blue-700" :
        "bg-violet-50/50 text-violet-700"
      )}
    >
      <div className="flex justify-between items-start">
        <div className="w-10 h-10 rounded-xl bg-white/80 backdrop-blur-md flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
          <Icon className="h-5 w-5" />
        </div>
        <ArrowUpRight className="h-4 w-4 opacity-20 group-hover:opacity-100 transition-opacity" />
      </div>
      <div className="mt-4">
        <h3 className="text-3xl font-black leading-none">{value ?? 0}</h3>
        <p className="text-[10px] font-black uppercase tracking-widest mt-2 opacity-60">{label}</p>
        <p className="text-[9px] font-bold uppercase tracking-tight opacity-40">{sub}</p>
      </div>
    </PremiumCard>
  );
}

function QuickLink({ label, icon: Icon, href }: any) {
  return (
    <Link
      to={href}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-all border border-white/5 group/link"
    >
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover/link:bg-primary/20 transition-colors">
          <Icon className="h-5 w-5 text-primary/70 group-hover/link:text-primary" />
        </div>
        <span className="text-sm font-black text-white/80 group-hover/link:text-white transition-colors">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-white/20 group-hover/link:text-white transition-colors" />
    </Link>
  );
}
