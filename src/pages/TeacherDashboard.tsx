import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowUpRight, BookOpen, CalendarDays, Clock, ClipboardList,
  FileText, GraduationCap, Sparkles, Users, ChevronRight, MapPin,
  Zap, Activity, LayoutDashboard, Target, History, Star
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { useTranslation } from "react-i18next";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export default function TeacherDashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const teacherId = user?.id;

  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () =>
      (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });

  const { data: loads = [], isLoading: loadsL } = useQuery({
    queryKey: ["td-loads", teacherId, semester?.id],
    enabled: !!teacherId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, hours_per_week, subject:subjects(id,name_tg,code), group:groups(id,name)")
        .eq("teacher_id", teacherId!).eq("semester_id", semester!.id).is("deleted_at", null);
      return data ?? [];
    },
  });

  const todayKey = WEEKDAY_KEYS[new Date().getDay()];
  const { data: today = [], isLoading: todayL } = useQuery({
    queryKey: ["td-today", teacherId, semester?.id, todayKey],
    enabled: !!teacherId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`id, lesson_kind,
          subject:subjects(name_tg,code),
          group:groups(name),
          classroom:classrooms(building,number),
          time_slot:time_slots(start_time,end_time,slot_number)`)
        .eq("teacher_id", teacherId!).eq("semester_id", semester!.id).eq("weekday", todayKey as never);
      return (data ?? []).sort((a: any, b: any) =>
        (a.time_slot?.start_time ?? "").localeCompare(b.time_slot?.start_time ?? ""));
    },
  });

  const stats = useMemo(() => {
    const subjects = new Set(loads.map((l: any) => l.subject?.id));
    const groups = new Set(loads.map((l: any) => l.group?.id));
    const hours = loads.reduce((s: number, l: any) => s + (l.hours_per_week ?? 0), 0);
    return { subjects: subjects.size, groups: groups.size, hours, today: today.length };
  }, [loads, today]);

  const groupRows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; subjects: Set<string> }>();
    (loads as any[]).forEach((load) => {
      if (!load.group?.id) return;
      const r = map.get(load.group.id) ?? { id: load.group.id, name: load.group.name ?? "", subjects: new Set<string>() };
      if (load.subject?.name_tg) r.subjects.add(load.subject.name_tg);
      map.set(load.group.id, r);
    });
    return Array.from(map.values());
  }, [loads]);

  const mainStats = [
    { label: t('teacher.statTodayLessons'), value: stats.today, icon: CalendarDays, color: "blue", sub: t(`weekday.${todayKey}`) },
    { label: t('teacher.statActiveGroups'), value: stats.groups, icon: Users, color: "violet", sub: t('teacher.statSubTeach') },
    { label: t('teacher.statMySubjects'), value: stats.subjects, icon: BookOpen, color: "emerald", sub: t('teacher.statSubAcad') },
    { label: t('teacher.statHoursWeek'), value: stats.hours, icon: Clock, color: "rose", sub: t('teacher.statSubLoad') },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
             <div className="h-1 w-10 bg-primary rounded-full" />
             <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">{t('teacher.portal')}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
          </h1>
          <div className="flex items-center gap-3 text-slate-400 font-bold text-lg">
             <span className="px-3 py-1 bg-slate-100 rounded-lg text-slate-600 text-xs font-black uppercase tracking-widest">{format(new Date(), "yyyy")}</span>
             <span className="truncate max-w-[400px]">{format(new Date(), "EEEE, d MMMM")}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <Button asChild className="h-14 px-8 rounded-2xl premium-shadow font-black gap-3 text-sm">
             <Link to="/teacher/journal">
                <ClipboardList className="h-5 w-5" />
                {t('dashboard.journalButton')}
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
                      {loadsL || todayL ? <Skeleton className="h-10 w-20" /> : s.value}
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
                      <CalendarDays className="h-5 w-5" />
                   </div>
                   <h3 className="text-xl font-black tracking-tight">{t('dashboard.todaySchedule')}</h3>
                </div>
                <Button variant="ghost" asChild className="font-black text-xs uppercase tracking-widest text-primary hover:bg-primary/5 px-6 rounded-xl">
                   <Link to="/teacher/schedule">{t('dashboard.viewAll')} <ChevronRight className="ml-2 h-4 w-4" /></Link>
                </Button>
             </div>
             <div className="overflow-x-auto">
                {todayL ? (
                  <div className="p-8 space-y-4">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                  </div>
                ) : today.length === 0 ? (
                  <div className="p-20 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-slate-300">
                      <Clock className="h-8 w-8" />
                    </div>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">{t('dashboard.noLessonsToday')}</p>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead>
                        <tr className="bg-slate-50/50">
                          <th className="py-5 px-8 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableTime')}</th>
                          <th className="py-5 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableSubjectGroup')}</th>
                          <th className="py-5 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableType')}</th>
                          <th className="py-5 px-8 text-right text-[10px] font-black uppercase tracking-widest text-slate-400">{t('dashboard.tableClassroom')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {today.map((lesson: any) => (
                            <tr key={lesson.id} className="group hover:bg-slate-50/80 transition-all cursor-pointer" onClick={() => navigate("/teacher/journal")}>
                              <td className="py-5 px-8">
                                <div className="flex flex-col">
                                  <span className="font-black text-sm text-slate-900">{lesson.time_slot?.start_time?.slice(0, 5)}</span>
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{lesson.time_slot?.end_time?.slice(0, 5)}</span>
                                </div>
                              </td>
                              <td className="py-5">
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{lesson.subject?.name_tg}</span>
                                  <span className="text-xs font-black text-primary/60">{lesson.group?.name}</span>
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

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <PremiumCard className="p-8 border-none shadow-xl bg-slate-900 text-white overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Target className="h-6 w-6 text-primary" />
                      </div>
                      <h4 className="text-xl font-black">{t('dashboard.teacherResults')}</h4>
                   </div>
                   <p className="text-white/60 text-sm leading-relaxed">
                      {t('dashboard.teacherResultsDesc')}
                   </p>
                   <Button variant="outline" className="w-full border-white/10 hover:bg-white/10 text-white font-black rounded-xl">{t('dashboard.viewResults')}</Button>
                </div>
             </PremiumCard>

             <PremiumCard className="p-8 border-none shadow-xl bg-primary text-white overflow-hidden relative group">
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
                <div className="relative z-10 space-y-6">
                   <div className="flex items-center gap-4">
                      <div className="p-3 bg-white/10 rounded-2xl">
                         <Sparkles className="h-6 w-6 text-white" />
                      </div>
                      <h4 className="text-xl font-black">AI Quiz</h4>
                   </div>
                   <p className="text-white/80 text-sm leading-relaxed">
                      {t('dashboard.aiQuizDesc')}
                   </p>
                   <Button className="w-full bg-white text-primary hover:bg-white/90 font-black rounded-xl">{t('dashboard.startQuiz')}</Button>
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
                 <QuickLink label={t('teacher.journalLink')} icon={ClipboardList} href="/teacher/journal" color="blue" />
                 <QuickLink label={t('teacher.scheduleLink')} icon={CalendarDays} href="/teacher/schedule" color="violet" />
                 <QuickLink label={t('teacher.examsLink')} icon={GraduationCap} href="/teacher/exams" color="emerald" />
                 <QuickLink label={t('teacher.homeworkLink')} icon={ClipboardList} href="/teacher/homework" color="rose" />
                 <QuickLink label={t('teacher.syllabiLink')} icon={FileText} href="/teacher/syllabi" color="amber" />
                 <QuickLink label={t('teacher.reportsLink')} icon={History} href="/teacher/reports" color="slate" />
              </div>
           </PremiumCard>

           <PremiumCard className="p-8 border-none shadow-2xl bg-gradient-to-br from-indigo-50 to-white">
              <div className="flex items-center justify-between mb-6">
                 <h4 className="font-black text-slate-900">{t('dashboard.groups')}</h4>
                 <Badge className="bg-primary text-white rounded-lg font-black">{groupRows.length}</Badge>
              </div>
              <div className="space-y-4">
                 {loadsL ? (
                   Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)
                 ) : (
                   groupRows.slice(0, 5).map((g) => (
                     <div key={g.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-white transition-all group cursor-pointer border border-transparent hover:border-slate-100 hover:shadow-sm" onClick={() => navigate("/teacher/groups")}>
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                              <Users className="h-4 w-4" />
                           </div>
                           <span className="font-bold text-sm text-slate-700">{g.name}</span>
                        </div>
                        <ArrowUpRight className="h-3 w-3 text-slate-300 group-hover:text-primary" />
                     </div>
                   ))
                 )}
              </div>
              <Button variant="ghost" className="w-full mt-6 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-primary" onClick={() => navigate("/teacher/groups")}>
                 {t('dashboard.allGroups')}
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
