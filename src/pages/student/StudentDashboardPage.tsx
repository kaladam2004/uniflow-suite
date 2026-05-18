import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  TrendingUp,
  Sparkles,
  Bell,
  GraduationCap,
  Clock,
  ArrowRight,
  UserCheck,
  Zap,
  Brain,
  ChevronRight,
  AlertTriangle,
  ScrollText,
  FileSpreadsheet,
  ArrowUpRight,
  Activity,
  Target,
  History,
  Star,
  MapPin
} from "lucide-react";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

export default function StudentDashboardPage() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: d, isLoading } = useQuery({
    queryKey: ["student-dashboard-premium", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      const { data: student } = await supabase
        .from("students")
        .select("id, group_id, course, total_credits_earned, group:groups(id, name, faculty:faculties(name_tg))")
        .eq("user_id", profile.user_id)
        .maybeSingle();

      if (!student) return null;

      const [
        { data: attendance },
        { data: contract },
        { data: homework },
        { data: schedule },
        { data: results },
        { data: notifs },
        { data: risks },
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount, status").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id, title, due_date, status, subject:subjects(name_tg)").eq("group_id", student.group_id).eq("status", "published").order("due_date", { ascending: true }).limit(5),
        supabase.from("schedule_lessons").select("id, weekday, lesson_kind, slot:time_slots(start_time, end_time, slot_number), subject:subjects(name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name), classroom:classrooms(building, number)").eq("group_id", student.group_id),
        supabase.from("final_results").select("final_score, subject:subjects(name_tg), letter_grade").eq("student_id", student.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("notifications").select("*").eq("user_id", profile?.user_id || "").eq("status", "unread").order("created_at", { ascending: false }).limit(3),
        supabase.from("risk_alerts").select("*").eq("student_id", student.id).eq("is_resolved", false),
      ]);

      const totalAtt = attendance?.length || 0;
      const present = attendance?.filter((a) => a.status === "present").length || 0;
      const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 100;

      const validGrades = results?.filter((r) => r.final_score != null) || [];
      const gpa = validGrades.length > 0
        ? (validGrades.reduce((s, r) => s + (r.final_score || 0), 0) / validGrades.length).toFixed(1)
        : "0.0";

      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons = schedule
        ?.filter((s) => s.weekday === today)
        .sort((a: any, b: any) => (a.slot?.start_time || "").localeCompare(b.slot?.start_time || "")) || [];

      return { student, gpa, attRate, contract, homework: homework || [], todayLessons, recentResults: results || [], notifications: notifs || [], risks: risks || [] };
    },
    enabled: !!profile?.id,
  });

  const mainStats = [
    { label: t('student.statGpa'), value: d?.gpa || "0.0", icon: TrendingUp, color: "blue", sub: t('student.statGpaSub') },
    { label: t('student.statAttendance'), value: `${d?.attRate ?? 100}%`, icon: UserCheck, color: "violet", sub: t('student.statAttendanceSub') },
    { label: t('student.statCredits'), value: d?.student?.total_credits_earned ?? 0, icon: GraduationCap, color: "emerald", sub: t('student.statCreditsSub') },
    { label: t('student.statNotifs'), value: d?.notifications.length ?? 0, icon: Bell, color: "rose", sub: t('student.statNotifsSub') },
  ];

  const quickActions = [
    { label: t('student.scheduleLink'), icon: CalendarDays, href: "/student/schedule", color: "blue" },
    { label: t('student.homeworkLink'), icon: BookOpen, href: "/student/homework", color: "violet" },
    { label: t('student.gradesLink'), icon: FileSpreadsheet, href: "/student/results", color: "emerald" },
    { label: t('student.contractLink'), icon: CreditCard, href: "/student/contracts", color: "rose" },
    { label: t('student.transcriptLink'), icon: ScrollText, href: "/student/transcript", color: "amber" },
    { label: t('student.journalLink'), icon: CheckCircle2, href: "/student/journal", color: "slate" },
  ];

  const paidPct = d?.contract?.amount > 0 ? Math.min(100, Math.round((d.contract.paid_amount / d.contract.amount) * 100)) : 0;

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('student.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{d?.student?.group?.name || t('students.group')}</span>
             <span className="truncate max-w-[400px]">{d?.student?.group?.faculty?.name_tg || t('roles.student')}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           {d?.risks && d.risks.length > 0 && (
             <Badge variant="destructive" className="h-10 px-4 rounded-xl font-black gap-2 animate-pulse">
               <AlertTriangle className="h-4 w-4" />
               {t('student.riskAlert', { count: d.risks.length })}
             </Badge>
           )}
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/student/schedule">
                <CalendarDays className="h-5 w-5" />
                {t('dashboard.scheduleButton')}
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
                      {isLoading ? <Skeleton className="h-10 w-20" /> : s.value}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Today's Lessons */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
             <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <Clock className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('dashboard.todaySchedule')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/student/schedule">{t('dashboard.viewAll')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="overflow-x-auto">
                {isLoading ? (
                  <div className="p-8 space-y-4">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                  </div>
                ) : !d?.todayLessons?.length ? (
                  <div className="p-20 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-slate-300">
                      <CalendarDays className="h-8 w-8" />
                    </div>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">{t('dashboard.noLessonsToday')}</p>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead>
                        <tr className="bg-slate-50/50">
                          <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableTime')}</th>
                          <th className="py-5 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableSubjectTeacher')}</th>
                          <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableType')}</th>
                          <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableClassroom')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {d.todayLessons.map((lesson: any) => (
                            <tr key={lesson.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate("/student/schedule")}>
                              <td className="py-5 px-8">
                                <div className="flex flex-col">
                                  <span className="font-black text-sm text-slate-900">{lesson.slot?.start_time?.slice(0, 5)}</span>
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{lesson.slot?.end_time?.slice(0, 5)}</span>
                                </div>
                              </td>
                              <td className="py-5">
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{lesson.subject?.name_tg}</span>
                                  <span className="text-xs font-black text-primary/60">{lesson.teacher?.last_name} {lesson.teacher?.first_name}</span>
                                </div>
                              </td>
                              <td className="py-5 text-center">
                                  <Badge variant="secondary" className={cn(
                                    "border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest",
                                    lesson.lesson_kind === "lab" ? "bg-rose-50 text-rose-600" :
                                    lesson.lesson_kind === "seminar" ? "bg-emerald-50 text-emerald-600" :
                                    "bg-blue-50 text-blue-600"
                                  )}>
                                    {lesson.lesson_kind === "lab" ? t('dashboard.lessonLab') : lesson.lesson_kind === "seminar" ? t('dashboard.lessonSeminar') : t('dashboard.lessonLecture')}
                                  </Badge>
                              </td>
                              <td className="py-5 px-8 text-right">
                                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-[11px] font-black uppercase">
                                    <MapPin className="h-3 w-3" />
                                    {lesson.classroom?.building}-{lesson.classroom?.number}
                                  </div>
                              </td>
                            </tr>
                        ))}
                    </tbody>
                  </table>
                )}
             </div>
          </PremiumCard>

          {/* AI Coach & Contract Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Brain className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">AI Coach</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('student.aiCoachDesc', { gpa: d?.gpa ?? "0.0" })}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('dashboard.fullAnalysis')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <CreditCard className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">{t('student.contractLink')}</h4>
                   </div>
                   <div className="space-y-2">
                     <div className="flex justify-between text-xs font-black uppercase tracking-widest text-white/60">
                       <span>{t('dashboard.payment')}</span>
                       <span>{paidPct}%</span>
                     </div>
                     <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                       <div className="h-full bg-white transition-all duration-1000" style={{ width: `${paidPct}%` }} />
                     </div>
                   </div>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('dashboard.makePayment')}</Button>
                </div>
             </PremiumCard>
          </div>
        </div>

        {/* ── Side panel ─────────────────────────────────────── */}
        <div className="space-y-8">
           <PremiumCard className="p-8 border-none shadow-2xl space-y-8">
              <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                    <Zap className="h-5 w-5" />
                 </div>
                 <h3 className="text-xl font-black tracking-tight">{t('dashboard.quickActions')}</h3>
              </div>
              <div className="space-y-3">
                 {quickActions.map((a) => (
                    <QuickLink key={a.label} label={a.label} icon={a.icon} href={a.href} color={a.color} />
                 ))}
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('student.homeworkLink')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{d?.homework?.length || 0}</Badge>
              </div>
              <div className="space-y-4">
                 {isLoading ? (
                   Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)
                 ) : !d?.homework?.length ? (
                   <p className="text-center py-4 text-xs font-bold text-slate-400 italic">{t('dashboard.noActiveHomework')}</p>
                 ) : (
                   d.homework.map((hw: any) => (
                     <div key={hw.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-white transition-all group cursor-pointer border border-transparent hover:border-slate-100 hover:shadow-sm" onClick={() => navigate("/student/homework")}>
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                              <BookOpen className="h-4 w-4" />
                           </div>
                           <div className="flex flex-col">
                             <span className="font-bold text-xs text-slate-700 truncate max-w-[120px]">{hw.title}</span>
                             <span className="text-[9px] font-black text-slate-400 uppercase">{hw.subject?.name_tg}</span>
                           </div>
                        </div>
                        <ArrowUpRight className="h-3 w-3 text-slate-300 group-hover:text-primary" />
                     </div>
                   ))
                 )}
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/student/homework")}>
                 {t('dashboard.allHomework')}
              </Button>
           </PremiumCard>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ label, icon: Icon, href, color }: any) {
  return (
    <Link
      to={href}
      className="w-full flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all group border border-transparent hover:border-slate-100"
    >
      <div className="flex items-center gap-4">
        <div className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
          color === "blue" ? "bg-blue-50 text-blue-600" :
          color === "violet" ? "bg-violet-50 text-violet-600" :
          color === "emerald" ? "bg-emerald-50 text-emerald-600" :
          color === "rose" ? "bg-rose-50 text-rose-600" :
          color === "amber" ? "bg-amber-50 text-amber-600" :
          "bg-slate-100 text-slate-600"
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <span className="text-sm font-black text-slate-700">{label}</span>
      </div>
      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-primary transition-colors" />
    </Link>
  );
}
