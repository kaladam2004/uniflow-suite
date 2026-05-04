import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import {
  Users,
  GraduationCap,
  Building2,
  TrendingUp,
  ShieldOff,
  Sparkles,
  BookOpen,
  CalendarDays,
  CreditCard,
  ChevronRight,
  CheckCircle2,
  Bell,
  AlertCircle,
  ArrowUpRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { InsightWidgets } from "@/components/dashboard/InsightWidgets";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { SmartCard } from "@/components/smart/SmartCard";
import { SmartHero } from "@/components/smart/SmartHero";
import { PremiumRoleDashboard } from "@/components/premium/PremiumRoleDashboard";

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, primaryRole, roles, signOut } = useAuth();

  useEffect(() => {
    if (primaryRole) {
      const redirectMap: Record<string, string> = {
        super_admin: "/super-admin",
        rector: "/rector",
        dean: "/dean",
        vice_dean: "/vice-dean",
        teacher: "/teacher",
        head_of_department: "/head-of-department",
        curator: "/curator",
        student: "/student",
        parent: "/parent",
        registrar: "/registrar",
        librarian: "/librarian",
        dormitory_manager: "/dormitory-manager",
        exam_manager: "/exam-manager",
        test_center_admin: "/test-center",
        academic_council: "/academic-council",
      };
      const redirectPath = redirectMap[primaryRole];
      if (redirectPath) navigate(redirectPath, { replace: true });
    }
  }, [primaryRole, navigate]);

  /* ── Student Data ───────────────────────────────────────── */
  const isStudent = primaryRole === "student";

  const { data: studentData } = useQuery({
    queryKey: ["dashboard-student-data", profile?.id],
    queryFn: async () => {
      if (!isStudent || !profile?.id) return null;
      const { data: student } = await supabase
        .from("students")
        .select("*, group:groups(id, name)")
        .eq("user_id", profile?.id)
        .maybeSingle();

      if (!student) return null;

      const [
        { data: attendance },
        { data: contract },
        { data: homework },
        { data: schedule },
        { data: notifs },
        { data: results },
        { data: riskAlerts },
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id").eq("group_id", student.group_id).eq("status", "published"),
        supabase.from("schedule_lessons").select("id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg)").eq("group_id", student.group_id),
        supabase.from("notifications").select("*").eq("user_id", profile?.id).eq("status", "unread").order("created_at", { ascending: false }).limit(5),
        supabase.from("final_results").select("numeric_grade").eq("student_id", student.id),
        supabase.from("risk_alerts").select("*").eq("student_id", student.id).eq("is_resolved", false),
      ]);

      const totalLessons = attendance?.length || 0;
      const presentCount = attendance?.filter((a) => a.status === "present").length || 0;
      const attPct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 100;

      const validGrades = results?.filter((r) => r.numeric_grade != null) || [];
      const gpa = validGrades.length > 0
          ? (validGrades.reduce((acc, r) => acc + (r.numeric_grade || 0), 0) / validGrades.length).toFixed(2)
          : "0.00";

      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons = schedule?.filter((s) => s.weekday === today) || [];

      return {
        student,
        gpa,
        attendance: attPct,
        balance: contract?.balance_amount || 0,
        paid: contract?.paid_amount || 0,
        total: contract?.amount || 0,
        hwCount: homework?.length || 0,
        todayLessons,
        notifications: notifs || [],
        riskAlerts: riskAlerts || [],
      };
    },
    enabled: !!profile?.id && isStudent,
  });

  const { data: adminStats } = useQuery({
    queryKey: ["dashboard-admin-stats"],
    queryFn: async () => {
      if (isStudent) return null;
      const [
        { count: facCount },
        { count: depCount },
        { count: riskCount },
        { data: financeData },
      ] = await Promise.all([
        supabase.from("faculties").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("departments").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("risk_alerts").select("*", { count: "exact", head: true }).eq("is_resolved", false),
        supabase.from("student_contracts").select("balance_amount").is("deleted_at", null),
      ]);
      return {
        faculties: facCount ?? 0,
        departments: depCount ?? 0,
        studentsAtRisk: riskCount ?? 0,
        totalDebt: financeData?.reduce((acc, c) => acc + (Number(c.balance_amount) || 0), 0) ?? 0,
      };
    },
    enabled: !!primaryRole && !isStudent,
  });

  const fullName = [profile?.last_name, profile?.first_name].filter(Boolean).join(" ") || profile?.email;

  const handleBackToLogin = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  if (roles.length === 0) {
    return (
      <div className="max-w-2xl mx-auto mt-12">
        <Card className="border-warning/40">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-warning/15 text-warning flex items-center justify-center">
                <ShieldOff className="h-5 w-5" />
              </div>
              <CardTitle>{t("dashboard.noRoleTitle")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t("dashboard.noRoleDescription")}</p>
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={handleBackToLogin}>
              {t("dashboard.backToLogin")}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  /* ── Student UI ─────────────────────────────────────────── */
  if (isStudent && studentData) {
    const stats = [
      { 
        icon: <TrendingUp className="h-5 w-5" />, 
        label: "GPA", 
        value: studentData.gpa, 
        tone: "violet" as const,
        description: "Нишондиҳандаи миёна"
      },
      { 
        icon: <CheckCircle2 className="h-5 w-5" />, 
        label: "Давомот", 
        value: `${studentData.attendance}%`, 
        tone: "green" as const,
        description: "Иштирок дар дарсҳо"
      },
      { 
        icon: <BookOpen className="h-5 w-5" />, 
        label: "Вазифаҳо", 
        value: studentData.hwCount, 
        tone: "amber" as const,
        description: "Вазифаҳои фаъол"
      },
      { 
        icon: <CreditCard className="h-5 w-5" />, 
        label: "Бақия", 
        value: `${studentData.balance} TJS`, 
        tone: "rose" as const,
        description: "Қарзи шартнома"
      },
    ];

    return (
      <PremiumRoleDashboard
        eyebrow="Кабинети донишҷӯ"
        title={`Салом, ${profile?.first_name || "Донишҷӯ"}!`}
        subtitle={`Гурӯҳи ${studentData.student.group?.name} · Курси ${studentData.student.course}`}
        stats={stats}
        sections={[
          {
            id: "schedule",
            title: "Ҷадвали имрӯз",
            description: "Дарсҳои дарпешистода",
            icon: <CalendarDays className="h-4 w-4" />,
            span: 2,
            children: (
              <div className="grid sm:grid-cols-2 gap-4">
                {studentData.todayLessons.length === 0 ? (
                  <div className="col-span-2 py-12 text-center bg-muted/20 rounded-3xl border border-dashed flex flex-col items-center gap-3">
                    <CalendarDays className="h-10 w-10 text-muted-foreground/30" />
                    <p className="text-sm font-bold text-muted-foreground italic">Имрӯз дарс нест. Истироҳат кунед!</p>
                  </div>
                ) : (
                  studentData.todayLessons.map((lesson: any) => (
                    <div
                      key={lesson.id}
                      className="group flex items-center gap-4 rounded-2xl border border-primary/5 p-4 bg-background/50 hover:bg-primary/5 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5"
                    >
                      <div className="flex h-12 w-20 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-300 shadow-inner">
                        <span className="text-[10px] font-black uppercase tracking-tighter opacity-70">Оғоз</span>
                        <span className="text-sm font-black">{lesson.slot?.start_time?.slice(0, 5)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-black text-sm text-foreground group-hover:text-primary transition-colors">
                          {lesson.subject?.name_tg}
                        </p>
                        <p className="text-[10px] font-bold text-muted-foreground mt-0.5">
                          {lesson.slot?.start_time?.slice(0, 5)} – {lesson.slot?.end_time?.slice(0, 5)}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest bg-background/80 border-primary/10">Дарсӣ</Badge>
                    </div>
                  ))
                )}
              </div>
            )
          },
          {
            id: "ai-analysis",
            title: "AI Таҳлил",
            description: "Сатҳи дониш ва тавсияҳо",
            icon: <Sparkles className="h-4 w-4" />,
            children: (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Пуррагии курс</span>
                    <Badge variant="outline" className="bg-violet-500/10 text-violet-600 border-violet-500/20 font-black">65%</Badge>
                  </div>
                  <Progress value={65} className="h-2 bg-violet-500/10" />
                </div>
                <div className="p-4 rounded-2xl bg-violet-500/5 border border-violet-500/10 relative overflow-hidden group">
                  <Sparkles className="absolute -right-2 -top-2 h-12 w-12 text-violet-500/10 group-hover:scale-125 transition-transform duration-700" />
                  <p className="text-[11px] font-medium text-violet-900 leading-relaxed relative z-10">
                    Шумо дар фанни <b className="text-violet-700">Математика</b> пешрафти хуб доред. Барои баланд бардоштани GPA ба вазифаҳои фанни <b className="text-violet-700">Физика</b> диққат диҳед.
                  </p>
                </div>
              </div>
            )
          },
          {
            id: "finance",
            title: "Ҳолати молиявӣ",
            description: "Тафсилоти шартнома",
            icon: <CreditCard className="h-4 w-4" />,
            children: (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-foreground">Пардохт шуд</span>
                  <span className="text-emerald-600">{(studentData.paid || 0).toLocaleString()} TJS</span>
                </div>
                <Progress value={studentData.total > 0 ? (studentData.paid / studentData.total) * 100 : 0} className="h-1.5 bg-emerald-500/10" />
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  <span>Умумӣ: {(studentData.total || 0).toLocaleString()} TJS</span>
                  <span className="text-rose-600">Бақия: {studentData.balance.toLocaleString()} TJS</span>
                </div>
              </div>
            )
          },
          {
            id: "risks",
            title: "Огоҳиҳои система",
            description: "Масъалаҳои муҳим",
            icon: <AlertCircle className="h-4 w-4" />,
            children: (
              <div className="space-y-3">
                {studentData.riskAlerts.length === 0 ? (
                  <div className="py-8 text-center flex flex-col items-center gap-2">
                    <CheckCircle2 className="h-8 w-8 text-emerald-500/30" />
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Ягон огоҳӣ нест</p>
                  </div>
                ) : (
                  studentData.riskAlerts.map((risk: any) => (
                    <div key={risk.id} className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/10 flex items-start gap-3">
                      <AlertCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="text-[11px] font-black text-rose-900 leading-tight">{risk.alert_type}</p>
                        <p className="text-[10px] font-bold text-rose-700 opacity-80">{risk.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )
          },
          {
            id: "quick-actions",
            title: "Амалҳои зуд",
            description: "Дастрасии фаврӣ",
            children: (
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="outline" className="h-14 flex-col gap-1 rounded-2xl border-primary/5 hover:bg-primary/5 hover:border-primary/20 transition-all font-black text-[10px] uppercase tracking-wider group">
                  <Link to="/student/homework">
                    <BookOpen className="h-4 w-4 text-primary group-hover:scale-110 transition-transform" />
                    Вазифаҳо
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-14 flex-col gap-1 rounded-2xl border-emerald-500/5 hover:bg-emerald-500/5 hover:border-emerald-500/20 transition-all font-black text-[10px] uppercase tracking-wider group">
                  <Link to="/student/journal">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 group-hover:scale-110 transition-transform" />
                    Журнал
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-14 flex-col gap-1 rounded-2xl border-rose-500/5 hover:bg-rose-500/5 hover:border-rose-500/20 transition-all font-black text-[10px] uppercase tracking-wider group">
                  <Link to="/student/contracts">
                    <CreditCard className="h-4 w-4 text-rose-600 group-hover:scale-110 transition-transform" />
                    Шартнома
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-14 flex-col gap-1 rounded-2xl border-violet-500/5 hover:bg-violet-500/5 hover:border-violet-500/20 transition-all font-black text-[10px] uppercase tracking-wider group">
                  <Link to="/student/courses">
                    <Sparkles className="h-4 w-4 text-violet-600 group-hover:scale-110 transition-transform" />
                    Курсҳо
                  </Link>
                </Button>
              </div>
            )
          },
          {
            id: "notifs",
            title: "Огоҳиҳо",
            description: "Хабарҳои охирин",
            icon: <Bell className="h-4 w-4" />,
            children: (
              <div className="space-y-3">
                {studentData.notifications.length === 0 ? (
                  <p className="py-8 text-center text-xs font-bold text-muted-foreground/30 italic">Огоҳии нав нест</p>
                ) : (
                  studentData.notifications.map((n: any) => (
                    <div key={n.id} className="group flex gap-4 rounded-xl p-3 hover:bg-muted/30 transition-all duration-300 border border-transparent hover:border-border/50">
                      <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary/40 group-hover:bg-primary group-hover:scale-125 transition-all duration-300" />
                      <div className="space-y-1">
                        <p className="font-black text-xs text-foreground group-hover:text-primary transition-colors leading-none">{n.title}</p>
                        <p className="text-[10px] font-bold text-muted-foreground line-clamp-1">{n.body}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )
          }
        ]}
      />
    );
  }

  /* ── Admin/staff fallback (Premium) ─────────────────────── */
  const premiumStats = adminStats
    ? [
        { icon: <Building2 className="h-5 w-5" />, label: t("nav.faculties"),    value: adminStats.faculties,       tone: "info"    as const },
        { icon: <GraduationCap className="h-5 w-5" />, label: t("nav.departments"), value: adminStats.departments,     tone: "success" as const },
        { icon: <AlertCircle className="h-5 w-5" />, label: "Донишҷӯён дар хатар", value: adminStats.studentsAtRisk,   tone: "rose"    as const },
        { icon: <TrendingUp className="h-5 w-5" />, label: "Қарзи умумӣ (TJS)",  value: adminStats.totalDebt.toLocaleString(), tone: "warning" as const },
      ]
    : [];

  return (
    <PremiumRoleDashboard
      eyebrow="Smart UMS"
      title={`${t("dashboard.welcome")}, ${fullName}`}
      subtitle={primaryRole ? `${t(`roles.${primaryRole}`)} · Система дар ҳолати муқаррарӣ` : undefined}
      stats={premiumStats}
      sections={[
        {
          id: "insights",
          title: "Таҳлили зеҳнӣ",
          description: "Шохисҳои асосии система",
          icon: <Sparkles className="h-4 w-4" />,
          span: 2,
          children: <InsightWidgets />,
        },
        {
          id: "roles",
          title: t("nav.roles"),
          description: "Масъулиятҳои ҷории шумо",
          children: (
            <div className="flex flex-wrap gap-2">
              {roles.map((r) => (
                <Badge key={r.id} variant="secondary" className="text-xs">
                  {t(`roles.${r.role}`)}
                </Badge>
              ))}
            </div>
          ),
        },
        {
          id: "system",
          title: "Ҳолати система",
          children: (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Сервер</span>
                <Badge className="bg-emerald-500 hover:bg-emerald-600 border-0 text-xs">ONLINE</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Базаи маълумот</span>
                <Badge className="bg-emerald-500 hover:bg-emerald-600 border-0 text-xs">STABLE</Badge>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
