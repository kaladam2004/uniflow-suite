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
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { InsightWidgets } from "@/components/dashboard/InsightWidgets";

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, primaryRole, roles } = useAuth();

  // Redirect each role to its dedicated workspace
  useEffect(() => {
    if (primaryRole && primaryRole !== "student") {
      const redirectMap: Record<string, string> = {
        super_admin: "/super-admin",
        rector: "/rector",
        dean: "/dean",
        vice_dean: "/vice-dean",
        teacher: "/teacher-dashboard",
        curator: "/curator-dashboard",
        parent: "/parent-portal",
        head_of_department: "/head-of-department",
        registrar: "/registrar",
        librarian: "/library",
        dormitory_manager: "/dormitory",
        exam_manager: "/exams",
        test_center_admin: "/test-center",
      };

      const redirectPath = redirectMap[primaryRole];
      if (redirectPath && !["academic_council"].includes(primaryRole)) {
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
        </Card>
      </div>
    );
  }

  // --- Student UI ---
  if (isStudent && studentData) {
    return (
      <div className="space-y-6 max-w-7xl">
        {/* Welcome banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 p-6 md:p-8 text-white shadow-xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-200" />
                <span className="text-xs uppercase tracking-wider text-blue-100 font-semibold">
                  ХУШ ОМАДЕД БА SMART UMS
                </span>
              </div>
              <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight">
                Салом, {profile?.first_name}!
              </h1>
              <div className="flex items-center gap-2 text-blue-100 italic">
                <GraduationCap className="h-4 w-4" />
                <span>Гурӯҳи {studentData.student.group?.name} • Курси {studentData.student.course}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <Button asChild variant="secondary" className="bg-white/10 hover:bg-white/20 border-0 text-white backdrop-blur-md">
                <Link to="/profile"><Users className="h-4 w-4 mr-2" />Профил</Link>
              </Button>
            </div>
          </div>
          <div className="absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-blue-400/20 blur-3xl" />
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-white/50 backdrop-blur-sm border-blue-100 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">GPA</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">{studentData.gpa}</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                <TrendingUp className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/50 backdrop-blur-sm border-green-100 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">Иштирок</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{studentData.attendance}%</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-green-100 text-green-600 flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="px-5 pb-4">
              <Progress value={studentData.attendance} className="h-1.5 bg-green-100" />
            </div>
          </Card>

          <Card className="bg-white/50 backdrop-blur-sm border-amber-100 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">Бақияи қарз</p>
                <p className="text-3xl font-bold text-amber-600 mt-1">{studentData.balance} TJS</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                <CreditCard className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/50 backdrop-blur-sm border-purple-100 hover:shadow-md transition-all">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">Вазифаҳо</p>
                <p className="text-3xl font-bold text-purple-600 mt-1">{studentData.hwCount}</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                <BookOpen className="h-6 w-6" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Today's Schedule */}
          <Card className="lg:col-span-2 border-none shadow-premium bg-white/80">
            <CardHeader className="flex flex-row items-center justify-between border-b border-gray-50 pb-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-blue-600" />
                <CardTitle className="text-lg">Ҷадвали имрӯз</CardTitle>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/schedule" className="text-blue-600">Ҳамааш <ChevronRight className="h-4 w-4 ml-1" /></Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {studentData.todayLessons.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground italic">
                  Имрӯз дарс нест. Истироҳат кунед!
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {studentData.todayLessons.map((lesson) => (
                    <div key={lesson.id} className="flex items-center gap-4 p-4 hover:bg-blue-50/50 transition-colors">
                      <div className="w-16 text-center font-mono text-sm font-semibold text-blue-600 bg-blue-50 py-1 rounded">
                        {lesson.slot?.start_time?.slice(0, 5)}
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-gray-800">{lesson.subject?.name_tg}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {lesson.slot?.start_time?.slice(0, 5)} - {lesson.slot?.end_time?.slice(0, 5)}
                        </p>
                      </div>
                      <Badge variant="outline" className="bg-white">Дарсӣ</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions & Notifications */}
          <div className="space-y-6">
            <Card className="border-none shadow-premium bg-gradient-to-br from-indigo-50 to-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" /> Амалҳои зуд
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2">
                <Button asChild variant="outline" className="justify-start bg-white hover:bg-indigo-50 border-indigo-100">
                  <Link to="/homework"><BookOpen className="h-4 w-4 mr-2 text-indigo-600" /> Вазифаҳои хонагӣ</Link>
                </Button>
                <Button asChild variant="outline" className="justify-start bg-white hover:bg-indigo-50 border-indigo-100">
                  <Link to="/contracts"><CreditCard className="h-4 w-4 mr-2 text-indigo-600" /> Пардохти таҳсил</Link>
                </Button>
                <Button asChild variant="outline" className="justify-start bg-white hover:bg-indigo-50 border-indigo-100">
                  <Link to="/my-courses"><BookOpen className="h-4 w-4 mr-2 text-indigo-600" /> Курсҳои ман</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="border-none shadow-premium">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Bell className="h-4 w-4 text-rose-500" /> Огоҳиҳо
                </CardTitle>
                {studentData.notifications.length > 0 && (
                  <Badge variant="destructive" className="animate-pulse">{studentData.notifications.length}</Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {studentData.notifications.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Огоҳии нав нест</p>
                ) : (
                  studentData.notifications.map((n) => (
                    <div key={n.id} className="flex gap-3 text-sm p-2 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="h-2 w-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                      <div className="space-y-0.5">
                        <p className="font-medium leading-none line-clamp-1">{n.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2">{n.body}</p>
                      </div>
                    </div>
                  ))
                )}
                <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground" asChild>
                  <Link to="/notifications">Ҳамаи огоҳиҳо</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // --- Admin UI ---
  const statCards = adminStats ? [
    {
      label: t("nav.faculties"),
      value: adminStats.faculties,
      icon: Building2,
      gradient: "from-primary/10 to-primary/5",
      iconColor: "text-primary",
    },
    {
      label: t("nav.departments"),
      value: adminStats.departments,
      icon: GraduationCap,
      gradient: "from-secondary/10 to-secondary/5",
      iconColor: "text-secondary",
    },
    {
      label: "Донишҷӯён дар хатар",
      value: adminStats.studentsAtRisk,
      icon: Users,
      gradient: "from-destructive/10 to-destructive/5",
      iconColor: "text-destructive",
    },
    {
      label: "Қарзи умумӣ (TJS)",
      value: adminStats.totalDebt.toLocaleString(),
      icon: TrendingUp,
      gradient: "from-success/10 to-success/5",
      iconColor: "text-success",
    },
  ] : [];


  return (
    <div className="space-y-6 max-w-7xl">
      {/* Welcome banner */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-hero p-6 md:p-8 text-primary-foreground shadow-elegant">
        <div className="ums-accent-strip absolute top-0 left-0 right-0" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <span className="text-xs uppercase tracking-wider text-primary-foreground/80">
                SMART UMS
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">
              {t("dashboard.welcome")}, {fullName}
            </h1>
            {primaryRole && (
              <Badge variant="secondary" className="bg-accent text-accent-foreground border-0">
                {t(`roles.${primaryRole}`)}
              </Badge>
            )}
          </div>
        </div>
        <div className="absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-primary-glow/20 blur-3xl" />
      </div>

      {/* Insight Widgets */}
      <InsightWidgets />

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Card key={s.label} className={`bg-gradient-to-br ${s.gradient} border-border/60`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {s.label}
                  </p>
                  <p className="text-3xl font-bold mt-2">{s.value}</p>
                </div>
                <div className={`h-10 w-10 rounded-md bg-background/80 flex items-center justify-center ${s.iconColor}`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Roles overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("nav.roles")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <Badge key={r.id} variant="outline" className="text-xs">
                {t(`roles.${r.role}`)}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


