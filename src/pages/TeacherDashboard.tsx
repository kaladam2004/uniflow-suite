import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutGrid,
  Sparkles,
  Star,
  Users,
  ChevronRight,
  Zap,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function TeacherDashboard() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const teacherId = user?.id;

  // 1. Active semester
  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type, is_current")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });
  const semesterId = semester?.id ?? null;

  // 2. Teacher loads
  const { data: loads, isLoading: loadsLoading } = useQuery({
    queryKey: ["teacher-loads", teacherId, semesterId],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select("id, hours_per_week, subject:subjects(id,name,code), group:groups(id,name)")
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  // 3. Today's schedule
  const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const todayKey = weekdays[new Date().getDay()];

  const { data: schedule, isLoading: scheduleLoading } = useQuery({
    queryKey: ["teacher-today-schedule", teacherId, semesterId, todayKey],
    enabled: !!teacherId && !!semesterId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_lessons")
        .select(`
          id, lesson_kind,
          subject:subjects(id, name, code),
          group:groups(id, name),
          classroom:classrooms(id, name),
          time_slot:time_slots(id, slot_number, start_time, end_time)
        `)
        .eq("teacher_id", teacherId!)
        .eq("semester_id", semesterId!)
        .eq("weekday", todayKey as any);
      if (error) throw error;
      return (data ?? []).sort((a: any, b: any) => 
        (a.time_slot?.start_time || "").localeCompare(b.time_slot?.start_time || "")
      );
    },
  });

  // Aggregated stats for the first row
  const stats = useMemo(() => {
    const subjectIds = new Set((loads ?? []).map((l: any) => l.subject?.id));
    const groupIds = new Set((loads ?? []).map((l: any) => l.group?.id));
    const totalHours = (loads ?? []).reduce((acc: number, l: any) => acc + (l.hours_per_week ?? 0), 0);
    return {
      subjects: subjectIds.size,
      groups: groupIds.size,
      hours: totalHours,
      lessonsToday: schedule?.length ?? 0,
    };
  }, [loads, schedule]);

  return (
    <div className="space-y-8 pb-10">
      {/* Top Welcome Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-gradient-to-br from-primary/5 via-primary/2 to-transparent p-8 rounded-3xl border border-primary/10 relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="flex items-center gap-2 text-primary/80 font-bold text-xs uppercase tracking-widest">
            <Zap className="h-4 w-4" />
            {semester?.type === "autumn" ? "Семестри тирамоҳ" : "Семестри баҳор"} · {format(new Date(), "yyyy")}
          </div>
          <h2 className="text-3xl font-black text-foreground">
            {t("dashboard.welcome")}, {profile?.first_name || "Устод"}!
          </h2>
          <p className="text-muted-foreground font-medium">
            Имрӯз {format(new Date(), "EEEE, d MMMM")}. Шумо {stats.lessonsToday} дарс доред.
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-3">
          <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/20">
            <Link to="/teacher/journal">
              <BookOpen className="h-4 w-4 mr-2" />
              Журнали электронӣ
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="rounded-full bg-white/50 backdrop-blur-sm border-primary/20">
            <Link to="/teacher/quizzes/new">
              <Sparkles className="h-4 w-4 mr-2 text-amber-500" />
              AI Quiz
            </Link>
          </Button>
        </div>
        {/* Background Sparkle */}
        <div className="absolute right-[-20px] top-[-20px] w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      <EightBlockGrid>
        {/* Block 1: Active Subjects */}
        <PremiumCard
          title={t("teacher.stats.subjects", "Фанҳо")}
          description="Фанҳои ҷорӣ"
          icon={BookOpen}
          iconColor="text-blue-500"
          className="bg-blue-50/30 border-blue-100"
        >
          {loadsLoading ? (
            <Skeleton className="h-10 w-16 rounded-lg" />
          ) : (
            <div className="flex items-end justify-between">
              <span className="text-4xl font-black text-blue-600">{stats.subjects}</span>
              <Badge variant="outline" className="bg-blue-100/50 border-blue-200 text-blue-700">Актив</Badge>
            </div>
          )}
        </PremiumCard>

        {/* Block 2: Student Groups */}
        <PremiumCard
          title={t("teacher.stats.groups", "Гурӯҳҳо")}
          description="Гурӯҳҳои таълимӣ"
          icon={Users}
          iconColor="text-emerald-500"
          className="bg-emerald-50/30 border-emerald-100"
        >
          {loadsLoading ? (
            <Skeleton className="h-10 w-16 rounded-lg" />
          ) : (
            <div className="flex items-end justify-between">
              <span className="text-4xl font-black text-emerald-600">{stats.groups}</span>
              <Badge variant="outline" className="bg-emerald-100/50 border-emerald-200 text-emerald-700">Гурӯҳ</Badge>
            </div>
          )}
        </PremiumCard>

        {/* Block 3: Weekly Hours */}
        <PremiumCard
          title={t("teacher.stats.hours", "Сарборӣ")}
          description="Соат дар як ҳафта"
          icon={CalendarClock}
          iconColor="text-amber-500"
          className="bg-amber-50/30 border-amber-100"
        >
          {loadsLoading ? (
            <Skeleton className="h-10 w-16 rounded-lg" />
          ) : (
            <div className="flex items-end justify-between">
              <span className="text-4xl font-black text-amber-600">{stats.hours}</span>
              <span className="text-xs font-semibold text-amber-700">соат / ҳафта</span>
            </div>
          )}
        </PremiumCard>

        {/* Block 4: Today's Lessons */}
        <PremiumCard
          title={scheduleLoading ? "Дарсҳои имрӯз" : (stats.lessonsToday > 0 ? "Дарсҳои имрӯз" : "Озод")}
          description={format(new Date(), "EEEE")}
          icon={LayoutGrid}
          iconColor="text-indigo-500"
          className="bg-indigo-50/30 border-indigo-100"
        >
          {scheduleLoading ? (
            <Skeleton className="h-10 w-16 rounded-lg" />
          ) : (
            <div className="flex items-end justify-between">
              <span className="text-4xl font-black text-indigo-600">{stats.lessonsToday}</span>
              <Link to="/teacher/schedule" className="text-xs font-bold text-indigo-700 flex items-center hover:underline">
                Ҷадвал <ChevronRight className="h-3 w-3 ml-0.5" />
              </Link>
            </div>
          )}
        </PremiumCard>

        {/* Block 5: Today's Schedule List (Spans 2 blocks) */}
        <PremiumCard
          title="Ҷадвали дарсҳои имрӯз"
          className="lg:col-span-2"
          glass
          actions={
            <Button variant="ghost" size="sm" asChild className="text-xs font-bold">
              <Link to="/teacher/schedule">Ҳамааш <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
            </Button>
          }
        >
          {scheduleLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-3 rounded-xl">
                  <Skeleton className="w-16 h-10 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-2/3 rounded" />
                    <Skeleton className="h-3 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : !schedule || schedule.length === 0 ? (
            <div className="py-10 flex flex-col items-center text-center gap-2">
              <CalendarClock className="h-10 w-10 text-muted-foreground/30" />
              <p className="text-sm font-medium text-muted-foreground">Имрӯз дарс нест</p>
              <p className="text-xs text-muted-foreground/60">Рӯзи истироҳат ё ҷадвал пур нашудааст</p>
            </div>
          ) : (
            <div className="space-y-3">
              {schedule.map((lesson: any) => (
                <div key={lesson.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-primary/5 transition-colors border border-transparent hover:border-primary/10">
                  <div className="w-16 h-10 flex items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                    {lesson.time_slot?.start_time?.slice(0, 5)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{lesson.subject?.name}</p>
                    <p className="text-xs text-muted-foreground italic">{lesson.group?.name} · {lesson.classroom?.name} · {lesson.lesson_kind}</p>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" asChild>
                    <Link to={`/teacher/journal?lesson=${lesson.id}`}>
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </PremiumCard>

        {/* Block 6: Quick Access */}
        <PremiumCard title="Дастрасии тез" className="lg:col-span-1">
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: BookOpen, label: "Журнал", to: "/teacher/journal", color: "bg-blue-50 text-blue-600" },
              { icon: Star, label: "Рейтинг", to: "/teacher/ratings", color: "bg-amber-50 text-amber-600" },
              { icon: ClipboardList, label: "Имтиҳон", to: "/teacher/exams", color: "bg-rose-50 text-rose-600" },
              { icon: FileText, label: "Вазифа", to: "/teacher/homework", color: "bg-violet-50 text-violet-600" },
              { icon: GraduationCap, label: "Силлабус", to: "/teacher/syllabus", color: "bg-emerald-50 text-emerald-600" },
              { icon: Sparkles, label: "AI Quiz", to: "/teacher/quizzes", color: "bg-indigo-50 text-indigo-600" },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-transparent hover:border-current/10 transition-all hover:scale-105",
                  item.color
                )}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
              </Link>
            ))}
          </div>
        </PremiumCard>

        {/* Block 7: AI Insights (Premium Look) */}
        <PremiumCard
          title="AI Тавсияҳо"
          description="Таҳлили суръати гузаштан"
          icon={Sparkles}
          iconColor="text-purple-500"
          className="border-purple-200/50 bg-gradient-to-br from-white to-purple-50/30"
          glass
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="mt-1 h-2 w-2 rounded-full bg-amber-500 shrink-0" />
              <p className="text-xs text-muted-foreground">Гурӯҳи <b>2501А</b> дар фанни Математика аз нақша 1 мавзӯъ ақиб мондааст.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-1 h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
              <p className="text-xs text-muted-foreground">Силлабуси <b>Физика</b> барои нимсолаи ҷорӣ 100% пурра шудааст.</p>
            </div>
          </div>
        </PremiumCard>

        {/* Block 8: Reports & Exports */}
        <PremiumCard
          title="Ҳисоботҳо"
          description="Экспорт ба PDF/Excel"
          icon={FileText}
          iconColor="text-slate-500"
        >
          <div className="space-y-2">
            <Button variant="outline" className="w-full justify-start text-xs font-semibold h-9 rounded-xl border-slate-200 hover:bg-slate-50">
              <FileText className="h-3.5 w-3.5 mr-2" />
              Ҳисоботи ҳафтаина
            </Button>
            <Button variant="outline" className="w-full justify-start text-xs font-semibold h-9 rounded-xl border-slate-200 hover:bg-slate-50">
              <Users className="h-3.5 w-3.5 mr-2" />
              Рӯйхати донишҷӯён
            </Button>
          </div>
        </PremiumCard>
      </EightBlockGrid>
    </div>
  );
}
