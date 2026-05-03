import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
  Clock,
  CheckCircle2,
  Bell,
  AlertCircle,
  Zap,
  ArrowUpRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { InsightWidgets } from "@/components/dashboard/InsightWidgets";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { PremiumRoleDashboard } from "@/components/premium/PremiumRoleDashboard";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, primaryRole, roles, signOut } = useAuth();

  // Redirect each role to its dedicated workspace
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
      if (redirectPath) {
        navigate(redirectPath, { replace: true });
      }
    }
  }, [primaryRole, navigate]);

  // --- Student Data Fetching ---
  const isStudent = primaryRole === "student";

  const { data: studentData } = useQuery({
    queryKey: ["dashboard-student-data", profile?.id],
    queryFn: async () => {
      if (!isStudent) return null;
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
        { data: results }
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id").eq("group_id", student.group_id).eq("status", "published"),
        supabase.from("schedule_lessons")
          .select("id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg)")
          .eq("group_id", student.group_id),
        supabase.from("notifications").select("*").eq("user_id", profile?.id).eq("status", "unread").order("created_at", { ascending: false }).limit(5),
        supabase.from("final_results").select("numeric_grade").eq("student_id", student.id)
      ]);

      const totalLessons = attendance?.length || 0;
      const presentCount = attendance?.filter(a => a.status === "present").length || 0;
      const attPct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 100;

      // GPA Calculation from final_results
      const validGrades = results?.filter(r => r.numeric_grade != null) || [];
      const gpa = validGrades.length > 0 
        ? (validGrades.reduce((acc, r) => acc + (r.numeric_grade || 0), 0) / validGrades.length).toFixed(2)
        : "0.00";

      // Filter today's schedule
      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons = schedule?.filter(s => s.weekday === today) || [];

      return {
        student,
        gpa,
        attendance: attPct,
        balance: contract?.balance_amount || 0,
        hwCount: homework?.length || 0,
        todayLessons,
        notifications: notifs || []
      };
    },
    enabled: !!profile?.id && isStudent
  });

  // --- Admin Stats Fetching ---
  const { data: adminStats } = useQuery({
    queryKey: ["dashboard-admin-stats"],
    queryFn: async () => {
      if (isStudent) return null;
      const [
        { count: facCount },
        { count: depCount },
        { count: riskCount },
        { data: financeData }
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
    enabled: !!primaryRole && !isStudent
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

  // --- Student UI ---
  if (isStudent && studentData) {
    return (
      <div className="space-y-8 pb-10">
        {/* Welcome Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-gradient-to-br from-indigo-600 via-blue-600 to-blue-700 p-8 rounded-3xl text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 space-y-2">
            <div className="flex items-center gap-2 text-blue-100 font-bold text-xs uppercase tracking-widest">
              <Zap className="h-4 w-4" />
              Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон
            </div>
            <h2 className="text-3xl md:text-4xl font-black">
              Салом, {profile?.first_name}!
            </h2>
            <p className="text-blue-100 font-medium">
              Гурӯҳи <b>{studentData.student.group?.name}</b> · Курси <b>{studentData.student.course}</b>
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full bg-white text-blue-600 hover:bg-blue-50 border-0 shadow-lg">
              <Link to="/student/profile">
                <Users className="h-4 w-4 mr-2" />
                Профили ман
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-full bg-white/10 hover:bg-white/20 border-white/20 text-white backdrop-blur-md">
              <Link to="/student/notifications">
                <Bell className="h-4 w-4 mr-2" />
                Огоҳиҳо
              </Link>
            </Button>
          </div>
          {/* Background Orbs */}
          <div className="absolute right-[-40px] top-[-40px] w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute left-[-40px] bottom-[-40px] w-48 h-48 bg-blue-400/20 rounded-full blur-2xl pointer-events-none" />
        </div>

        <EightBlockGrid>
          {/* Block 1: GPA */}
          <PremiumCard
            title="GPA"
            description="Нишондиҳандаи миёна"
            icon={TrendingUp}
            iconColor="text-indigo-500"
            className="bg-indigo-50/30 border-indigo-100"
          >
            <div className="flex items-end justify-between">
              <span className="text-4xl font-black text-indigo-600">{studentData.gpa}</span>
              <Badge variant="outline" className="bg-indigo-100/50 border-indigo-200 text-indigo-700">Аъло</Badge>
            </div>
          </PremiumCard>

          {/* Block 2: Attendance */}
          <PremiumCard
            title="Иштирок"
            description="Давомот дар дарсҳо"
            icon={CheckCircle2}
            iconColor="text-emerald-500"
            className="bg-emerald-50/30 border-emerald-100"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-end justify-between">
                <span className="text-4xl font-black text-emerald-600">{studentData.attendance}%</span>
                <span className="text-xs font-bold text-emerald-700">Муқаррарӣ</span>
              </div>
              <Progress value={studentData.attendance} className="h-1.5 bg-emerald-100" />
            </div>
          </PremiumCard>

          {/* Block 3: Debt / Balance */}
          <PremiumCard
            title="Шартнома"
            description="Бақияи қарз"
            icon={CreditCard}
            iconColor="text-rose-500"
            className="bg-rose-50/30 border-rose-100"
          >
            <div className="flex items-end justify-between">
              <span className="text-3xl font-black text-rose-600">{studentData.balance} <small className="text-sm">TJS</small></span>
              <Link to="/student/contracts" className="text-xs font-bold text-rose-700 flex items-center hover:underline">
                Пардохт <ChevronRight className="h-3 w-3 ml-0.5" />
              </Link>
            </div>
          </PremiumCard>

          {/* Block 4: Homework */}
          <PremiumCard
            title="Вазифаҳо"
            description="Вазифаҳои фаъол"
            icon={BookOpen}
            iconColor="text-amber-500"
            className="bg-amber-50/30 border-amber-100"
          >
            <div className="flex items-end justify-between">
              <span className="text-4xl font-black text-amber-600">{studentData.hwCount}</span>
              <Link to="/student/homework" className="text-xs font-bold text-amber-700 flex items-center hover:underline">
                Ҳамааш <ChevronRight className="h-3 w-3 ml-0.5" />
              </Link>
            </div>
          </PremiumCard>

          {/* Block 5: Today's Schedule (Spans 2) */}
          <PremiumCard
            title="Ҷадвали имрӯз"
            className="lg:col-span-2"
            glass
            actions={
              <Button variant="ghost" size="sm" asChild className="text-xs font-bold">
                <Link to="/student/schedule">Ҳамааш <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
              </Button>
            }
          >
            {studentData.todayLessons.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground italic">Имрӯз дарс нест. Истироҳат кунед!</div>
            ) : (
              <div className="space-y-3">
                {studentData.todayLessons.map((lesson) => (
                  <div key={lesson.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-blue-50/50 transition-colors border border-transparent hover:border-blue-100">
                    <div className="w-16 h-10 flex items-center justify-center rounded-lg bg-blue-50 text-blue-600 font-bold text-sm">
                      {lesson.slot?.start_time?.slice(0, 5)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{lesson.subject?.name_tg}</p>
                      <p className="text-xs text-muted-foreground italic">{lesson.slot?.start_time?.slice(0, 5)} - {lesson.slot?.end_time?.slice(0, 5)}</p>
                    </div>
                    <Badge variant="outline" className="bg-white">Дарсӣ</Badge>
                  </div>
                ))}
              </div>
            )}
          </PremiumCard>

          {/* Block 6: Quick Actions */}
          <PremiumCard title="Амалҳои зуд" className="bg-gradient-to-br from-indigo-50 to-white border-indigo-100/50">
            <div className="grid grid-cols-1 gap-2">
              <Button asChild variant="outline" className="justify-start h-11 bg-white hover:bg-indigo-50 border-indigo-100 text-indigo-700 font-bold rounded-xl">
                <Link to="/student/homework"><BookOpen className="h-4 w-4 mr-2" /> Вазифаҳои хонагӣ</Link>
              </Button>
              <Button asChild variant="outline" className="justify-start h-11 bg-white hover:bg-indigo-50 border-indigo-100 text-indigo-700 font-bold rounded-xl">
                <Link to="/student/contracts"><CreditCard className="h-4 w-4 mr-2" /> Пардохти таҳсил</Link>
              </Button>
              <Button asChild variant="outline" className="justify-start h-11 bg-white hover:bg-indigo-50 border-indigo-100 text-indigo-700 font-bold rounded-xl">
                <Link to="/student/courses"><BookOpen className="h-4 w-4 mr-2" /> Курсҳои ман</Link>
              </Button>
            </div>
          </PremiumCard>

          {/* Block 7: Notifications */}
          <PremiumCard
            title="Огоҳиҳо"
            actions={
              <Button variant="ghost" size="sm" asChild className="text-xs">
                <Link to="/student/notifications">Ҳамааш</Link>
              </Button>
            }
          >
            <div className="space-y-3">
              {studentData.notifications.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Огоҳии нав нест</p>
              ) : (
                studentData.notifications.map((n) => (
                  <div key={n.id} className="flex gap-3 text-xs p-2 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="h-2 w-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="font-bold leading-none line-clamp-1">{n.title}</p>
                      <p className="text-[10px] text-muted-foreground line-clamp-1">{n.body}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </PremiumCard>

          {/* Block 8: AI Risk / Progress */}
          <PremiumCard
            title="AI Таҳлил"
            description="Сатҳи дониш"
            icon={Sparkles}
            iconColor="text-purple-500"
            className="border-purple-200/50 bg-gradient-to-br from-white to-purple-50/30"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground">Пуррагии курс</span>
                <span className="font-bold text-purple-600">65%</span>
              </div>
              <Progress value={65} className="h-1.5 bg-purple-100" />
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Шумо дар фанни <b>Математика</b> пешрафти хуб доред. Барои баланд бардоштани GPA ба вазифаҳои фанни <b>Физика</b> диққат диҳед.
              </p>
            </div>
          </PremiumCard>
        </EightBlockGrid>
      </div>
    );
  }
  // --- Admin / Staff UI (Default — Premium) ---
  const premiumStats = adminStats ? [
    {
      icon: <Building2 className="h-5 w-5" />,
      label: t("nav.faculties"),
      value: adminStats.faculties,
      tone: "info" as const,
    },
    {
      icon: <GraduationCap className="h-5 w-5" />,
      label: t("nav.departments"),
      value: adminStats.departments,
      tone: "success" as const,
    },
    {
      icon: <AlertCircle className="h-5 w-5" />,
      label: "Донишҷӯён дар хатар",
      value: adminStats.studentsAtRisk,
      tone: "rose" as const,
    },
    {
      icon: <TrendingUp className="h-5 w-5" />,
      label: "Қарзи умумӣ (TJS)",
      value: adminStats.totalDebt.toLocaleString(),
      tone: "warning" as const,
    },
  ] : [];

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


