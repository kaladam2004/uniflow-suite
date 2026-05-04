import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { PremiumRoleDashboard } from "@/components/premium/PremiumRoleDashboard";
import { 
  BookOpen, 
  CalendarDays, 
  CheckCircle2, 
  CreditCard, 
  TrendingUp, 
  Sparkles, 
  AlertCircle, 
  Bell,
  GraduationCap,
  ScrollText,
  FileSpreadsheet,
  Clock,
  ArrowRight,
  UserCheck
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";

export default function StudentDashboardPage() {
  const { profile } = useAuth();

  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ["student-dashboard-main", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      // 1. Fetch student record
      const { data: student } = await supabase
        .from("students")
        .select("id, group_id, course, total_credits_earned, group:groups(id, name, faculty:faculties(name_tg))")
        .eq("user_id", profile.user_id)
        .maybeSingle();

      if (!student) return null;

      // 2. Parallel fetching for widgets
      const [
        { data: attendance },
        { data: contract },
        { data: homework },
        { data: schedule },
        { data: results },
        { data: notifs },
        { data: risks }
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount, status").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id, title, due_date, subject:subjects(name_tg)").eq("group_id", student.group_id).eq("status", "published").order("due_date", { ascending: true }).limit(3),
        supabase.from("schedule_lessons").select("id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name)").eq("group_id", student.group_id),
        supabase.from("final_results").select("numeric_grade, subject:subjects(name_tg), letter_grade").eq("student_id", student.id).order("created_at", { ascending: false }).limit(4),
        supabase.from("notifications").select("*").eq("user_id", profile?.user_id || "").eq("status", "unread").order("created_at", { ascending: false }).limit(3),
        supabase.from("risk_alerts").select("*").eq("student_id", student.id).eq("is_resolved", false)
      ]);

      // Calculations
      const totalAtt = attendance?.length || 0;
      const present = attendance?.filter(a => a.status === "present").length || 0;
      const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 100;

      const validGrades = results?.filter(r => r.numeric_grade != null) || [];
      const gpa = validGrades.length > 0 
        ? (validGrades.reduce((sum, r) => sum + (r.numeric_grade || 0), 0) / validGrades.length).toFixed(2)
        : "0.00";

      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons = schedule?.filter(s => s.weekday === today).sort((a: any, b: any) => 
        (a.slot?.start_time || "").localeCompare(b.slot?.start_time || "")
      ) || [];

      return {
        student,
        gpa,
        attRate,
        contract,
        homework: homework || [],
        todayLessons,
        recentResults: results || [],
        notifications: notifs || [],
        risks: risks || []
      };
    },
    enabled: !!profile?.id
  });

  const stats = [
    { 
      icon: <TrendingUp className="h-5 w-5" />, 
      label: "GPA Миёна", 
      value: dashboardData?.gpa || "0.00", 
      tone: "violet" as const,
      description: "Нишондиҳандаи академӣ"
    },
    { 
      icon: <UserCheck className="h-5 w-5" />, 
      label: "Давомот", 
      value: `${dashboardData?.attRate || 100}%`, 
      tone: "success" as const,
      description: "Иштирок дар дарсҳо"
    },
    { 
      icon: <ScrollText className="h-5 w-5" />, 
      label: "Кредитҳо", 
      value: dashboardData?.student?.total_credits_earned || 0, 
      tone: "info" as const,
      description: "Ҷамъи кредитҳои бадастомада"
    },
    { 
      icon: <Bell className="h-5 w-5" />, 
      label: "Огоҳиҳо", 
      value: dashboardData?.notifications.length || 0, 
      tone: "warning" as const,
      description: "Хабарҳои нави хонданашуда"
    },
  ];

  const quickActions = [
    { label: "Ҷадвали дарсӣ", icon: CalendarDays, path: "/student/schedule", color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Вазифаҳо", icon: BookOpen, path: "/student/homework", color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Натиҷаҳо", icon: FileSpreadsheet, path: "/student/results", color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Шартнома", icon: CreditCard, path: "/student/contracts", color: "text-rose-600", bg: "bg-rose-50" },
    { label: "Транскрипт", icon: ScrollText, path: "/student/transcript", color: "text-violet-600", bg: "bg-violet-50" },
    { label: "Маҷалла", icon: CheckCircle2, path: "/student/journal", color: "text-indigo-600", bg: "bg-indigo-50" },
  ];

  return (
    <PremiumRoleDashboard
      loading={isLoading}
      eyebrow="Кабинети донишҷӯ"
      title={`Хуш омадед, ${profile?.first_name || "Донишҷӯ"}!`}
      subtitle={dashboardData?.student?.group?.name ? `${dashboardData.student.group.faculty?.name_tg} · Гурӯҳи ${dashboardData.student.group.name}` : "Системаи идоракунии таълим"}
      stats={stats}
      sections={[
        {
          id: "quick-actions",
          title: "Амалҳои фаврӣ",
          description: "Дастрасии тез ба бахшҳои асосӣ",
          span: 2,
          children: (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {quickActions.map((action, idx) => (
                <Link 
                  key={idx} 
                  to={action.path}
                  className="flex flex-col items-center justify-center p-4 rounded-3xl border border-border/50 bg-background hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 group"
                >
                  <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300", action.bg)}>
                    <action.icon className={cn("h-6 w-6", action.color)} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-center">{action.label}</span>
                </Link>
              ))}
            </div>
          )
        },
        {
          id: "today-schedule",
          title: "Ҷадвали имрӯз",
          description: new Date().toLocaleDateString("ru-RU", { weekday: 'long', day: 'numeric', month: 'long' }),
          icon: <Clock className="h-4 w-4" />,
          children: (
            <div className="space-y-4">
              {dashboardData?.todayLessons.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center gap-3 bg-muted/20 rounded-2xl border border-dashed">
                  <CalendarDays className="h-10 w-10 text-muted-foreground/20" />
                  <p className="text-sm font-bold text-muted-foreground italic">Имрӯз дарс нест</p>
                </div>
              ) : (
                dashboardData?.todayLessons.map((lesson: any) => (
                  <div key={lesson.id} className="flex items-center gap-4 p-3 rounded-2xl bg-muted/30 border border-transparent hover:border-primary/10 transition-all group">
                    <div className="h-12 w-16 rounded-xl bg-background border flex flex-col items-center justify-center shadow-sm group-hover:bg-primary group-hover:text-white transition-colors">
                      <span className="text-[9px] font-black opacity-60">ОҒОЗ</span>
                      <span className="text-sm font-black">{lesson.slot?.start_time?.slice(0, 5)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black truncate group-hover:text-primary transition-colors">{lesson.subject?.name_tg}</p>
                      <p className="text-[10px] font-bold text-muted-foreground truncate italic">
                        {lesson.teacher?.last_name} {lesson.teacher?.first_name}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[9px] font-black uppercase tracking-tighter">Курсӣ</Badge>
                  </div>
                ))
              )}
              <Button asChild variant="ghost" className="w-full h-10 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary/5 hover:text-primary">
                <Link to="/student/schedule">Ҷадвали пурра <ArrowRight className="h-3 w-3 ml-2" /></Link>
              </Button>
            </div>
          )
        },
        {
          id: "ai-coach",
          title: "AI Машваратчӣ",
          description: "Таҳлили зеҳнии пешрафт",
          icon: <Sparkles className="h-4 w-4" />,
          children: (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-violet-500/5 border border-violet-500/10 relative overflow-hidden group">
                <div className="absolute -right-4 -top-4 h-24 w-24 bg-violet-500/5 rounded-full group-hover:scale-150 transition-transform duration-700" />
                <Sparkles className="h-5 w-5 text-violet-600 mb-3" />
                <p className="text-[11px] font-medium text-violet-900 leading-relaxed relative z-10">
                  Салом! Дар асоси натиҷаҳои охирин, GPA-и шумо <b className="text-violet-700">{dashboardData?.gpa}</b> аст. Барои баланд бардоштани он, тавсия медиҳам ба вазифаҳои хонагии фанни <b>{dashboardData?.recentResults[0]?.subject?.name_tg || "муҳим"}</b> диққати бештар диҳед.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  <span>Сатҳи фаъолият</span>
                  <span>{dashboardData?.attRate}%</span>
                </div>
                <Progress value={dashboardData?.attRate} className="h-1.5 bg-violet-500/10" />
              </div>
            </div>
          )
        },
        {
          id: "homework",
          title: "Вазифаҳои хонагӣ",
          description: "Муҳлатҳои наздиктарин",
          icon: <BookOpen className="h-4 w-4" />,
          children: (
            <div className="space-y-3">
              {dashboardData?.homework.length === 0 ? (
                <p className="py-6 text-center text-xs font-bold text-muted-foreground italic opacity-50">Вазифаи фаъол нест</p>
              ) : (
                dashboardData?.homework.map((hw: any) => (
                  <div key={hw.id} className="p-3 rounded-xl border border-border/50 hover:border-amber-500/30 hover:bg-amber-500/5 transition-all group">
                    <div className="flex justify-between items-start mb-2">
                      <p className="text-[11px] font-black truncate max-w-[150px]">{hw.title}</p>
                      <Badge variant="outline" className="text-[8px] bg-background border-amber-200 text-amber-700">ТО {new Date(hw.due_date).toLocaleDateString("ru-RU")}</Badge>
                    </div>
                    <p className="text-[10px] font-bold text-muted-foreground truncate">{hw.subject?.name_tg}</p>
                  </div>
                ))
              )}
              <Button asChild variant="ghost" className="w-full h-10 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-amber-500/5 hover:text-amber-600">
                <Link to="/student/homework">Ҳамаи вазифаҳо <ArrowRight className="h-3 w-3 ml-2" /></Link>
              </Button>
            </div>
          )
        },
        {
          id: "results",
          title: "Баҳоҳои охирин",
          description: "Натиҷаҳои сессия ва рейтинг",
          icon: <TrendingUp className="h-4 w-4" />,
          children: (
            <div className="space-y-3">
              {dashboardData?.recentResults.length === 0 ? (
                <p className="py-6 text-center text-xs font-bold text-muted-foreground italic opacity-50">Натиҷа нест</p>
              ) : (
                dashboardData?.recentResults.map((res: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-muted/20 border border-transparent hover:border-primary/5 transition-all">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-black truncate">{res.subject?.name_tg}</p>
                      <p className="text-[9px] font-bold text-muted-foreground uppercase">{res.letter_grade || "—"} • {res.numeric_grade || 0}</p>
                    </div>
                    <div className="h-8 w-8 rounded-lg bg-background border flex items-center justify-center font-black text-xs text-primary shadow-sm">
                      {res.numeric_grade || 0}
                    </div>
                  </div>
                ))
              )}
              <Button asChild variant="ghost" className="w-full h-10 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary/5 hover:text-primary">
                <Link to="/student/results">Дидани ҳама <ArrowRight className="h-3 w-3 ml-2" /></Link>
              </Button>
            </div>
          )
        },
        {
          id: "finance",
          title: "Шартнома",
          description: "Ҳолати пардохт",
          icon: <CreditCard className="h-4 w-4" />,
          children: (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Пардохт шуд</p>
                  <p className="text-xl font-black text-emerald-600">{(dashboardData?.contract?.paid_amount || 0).toLocaleString()} TJS</p>
                </div>
                <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <CreditCard className="h-5 w-5 text-emerald-600" />
                </div>
              </div>
              <Progress value={dashboardData?.contract?.amount > 0 ? (dashboardData.contract.paid_amount / dashboardData.contract.amount) * 100 : 0} className="h-1.5 bg-emerald-500/10" />
              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                <span>Бақия: {(dashboardData?.contract?.balance_amount || 0).toLocaleString()} TJS</span>
                <span>Статус: {dashboardData?.contract?.status === "active" ? "Фаъол" : "Қарздор"}</span>
              </div>
              <Button asChild className="w-full h-11 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-emerald-500/10 bg-emerald-600 hover:bg-emerald-700">
                <Link to="/student/contracts">Ҳисобнома барои пардохт</Link>
              </Button>
            </div>
          )
        }
      ]}
    />
  );
}
